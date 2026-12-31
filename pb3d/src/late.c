/* late.c: everything a room gives back, in one go, with no delay added.
   L = a1*s1L + a2*s2L + a3*s3L + a4*s4L + d*(endL, D samples later), and the same for R, 128 samples at a time, for up to 48 rooms.
   Plain convolution in blocks of growing size (128, 512, 2048, 8192). Every size but the first starts at least two of its blocks in,
   so its work is spread evenly over a whole block's time and never comes all at once. Each input is turned into pitches once however
   many responses it goes through, two real inputs to a transform, and both ears come back in one.
   Silence costs nothing. A response is taken in a little at a time, earliest first, while the room plays.
   Checked against plain convolution in double precision by tests/late.c. Built by build.sh */
#include <math.h>
#include <stdint.h>
#include <string.h>

#define API __attribute__((visibility("default")))
#define B 128
#define MAX_ROOMS 160   /* a room kept by direction takes up to five of these */
#define MAX_STAGES 4
#define MAX_FFT_N 16384
#define LOAD_MAX 8192
#define PI_D 3.14159265358979323846


typedef float f4 __attribute__((vector_size(16)));
typedef float f4u __attribute__((vector_size(16), aligned(4)));
#define L4(p) (*(const f4u*)(p))
#define S4(p, v) (*(f4u*)(p) = (v))
#define REV4(v) __builtin_shufflevector((v), (v), 3, 2, 1, 0)
#define TURN(a,b,c,d) do { \
  f4 l=__builtin_shufflevector(a,b,0,4,1,5), m=__builtin_shufflevector(a,b,2,6,3,7), \
     n=__builtin_shufflevector(c,d,0,4,1,5), o=__builtin_shufflevector(c,d,2,6,3,7); \
  a=__builtin_shufflevector(l,n,0,1,4,5); b=__builtin_shufflevector(l,n,2,3,6,7); \
  c=__builtin_shufflevector(m,o,0,1,4,5); d=__builtin_shufflevector(m,o,2,3,6,7); \
} while (0)

typedef struct { f4 re, im; } X4;           /* 4 complex bins of a real input half-spectrum */
typedef struct { f4 lr, li, rr, ri; } H4;   /* 4 complex bins of stereo IR (L, R) half-spectra */

/* Exported I/O and incremental load staging buffers (pb3d.c style) */
API float in[5 * B];                        /* 5 mono inputs: a1, a2, a3, a4, d (128 floats each) */
API float out[2 * B];                       /* stereo output: L[0..127], R[0..127] */
API float ir_in[2 * LOAD_MAX];              /* load staging: L[0..n-1], R[0..n-1] */
API int load_info[4];                       /* [part (0..4), start_frame, n_frames, remaining_steps] */
API float n_in[B];                          /* one mono block for sound_run */

/* Which piece of a response is done in which size of block. Every size but the first starts at least two of its blocks in, which leaves a whole block's time to spread its work over */
typedef struct { int bs, o_start, o_end; } PlanStage;
static const PlanStage PLAN[MAX_STAGES] = { { 128, 0, 1024 }, { 512, 1024, 4096 }, { 2048, 4096, 20480 }, { 8192, 20480, 1 << 30 } };

/* Inter-stage phase offsets: spread stage cycles across distinct residues so OLA/MAC/FFT peaks never align */
static const uint32_t STAGE_PHASE_OFF[MAX_STAGES] = { 0, 0, 1, 5 };

/* ---- 16-byte-aligned static coalescing pool allocator (no libc heap, wasm-safe) ---- */
/* Memory for rooms, first fit. It grows when a room does not fit, never before, so a place with two small rooms costs two small rooms */
typedef struct { size_t size; int free; int pad[3 - sizeof(size_t) / 4]; } BlkHdr;
_Static_assert(sizeof(BlkHdr) == 16, "a header is 16 bytes");
#ifdef __wasm__
extern unsigned char __heap_base;
static unsigned char *pool_mem; static size_t pool_size;
static int pool_more(size_t n) {
  size_t pages = (n + 65535) >> 16;
  if (__builtin_wasm_memory_grow(0, pages) == (size_t)-1) return 0;
  pool_size += pages << 16; return 1;
}
static void pool_start(void) { size_t a = ((size_t)&__heap_base + 15) & ~(size_t)15; pool_mem = (unsigned char *)a; pool_size = (__builtin_wasm_memory_size(0) << 16) - a; }
#else
static _Alignas(16) unsigned char pool_mem[96 << 20]; static size_t pool_size;
static int pool_more(size_t n) { size_t k = (n + 65535) & ~(size_t)65535; if (pool_size + k > sizeof pool_mem) return 0; pool_size += k; return 1; }
static void pool_start(void) { pool_size = 65536; }
#endif
static int pool_ready; static size_t pool_used_bytes;
#define HDR(off) ((BlkHdr *)(pool_mem + (off)))
static void pool_init(void) { if (pool_ready) return; pool_start(); HDR(0)->size = (pool_size & ~(size_t)15) - 16; HDR(0)->free = 1; pool_ready = 1; }
static void *pool_alloc(size_t nbytes, size_t *charged) {
  size_t need = (nbytes + 15) & ~(size_t)15, off, last; if (!need) need = 16;
  pool_init();
  for (int again = 0; again < 2; again++) {
    for (off = last = 0; off + 16 <= pool_size; off += 16 + HDR(off)->size) {
      BlkHdr *h = HDR(off); last = off;
      if (!h->free || h->size < need) continue;
      if (h->size >= need + 32) { BlkHdr *nx = HDR(off + 16 + need); nx->size = h->size - need - 16; nx->free = 1; h->size = need; }
      h->free = 0; pool_used_bytes += h->size + 16; *charged = h->size + 16;
      return h + 1;
    }
    size_t had = pool_size; if (!pool_more(need + 32)) return 0;
    if (HDR(last)->free) HDR(last)->size += pool_size - had; else { HDR(had)->size = pool_size - had - 16; HDR(had)->free = 1; }
  }
  return 0;
}
static void pool_free(void *ptr) {
  if (!ptr) return; BlkHdr *h = (BlkHdr *)ptr - 1; if (h->free) return;
  h->free = 1; pool_used_bytes -= h->size + 16;
  for (size_t off = 0; off + 16 <= pool_size;) { BlkHdr *a = HDR(off); size_t nx = off + 16 + a->size; if (a->free && nx + 16 <= pool_size && HDR(nx)->free) a->size += 16 + HDR(nx)->size; else off = nx; }
}

/* ---- Precomputed contiguous SIMD twiddle tables up to N = 32768 (shared globally) ---- */
typedef struct { f4 w1r, w1i, w2r, w2i, w3r, w3i; } Tw4;
static Tw4 tw4_pool[2048];
static Tw4 *tw4_by_log2s[14]; /* 4 to 4096 */
static float tw_r_pool[8192], tw_i_pool[8192];
static float *tw_r_by_log2n[16], *tw_i_by_log2n[16];
static int fft_ready = 0;

static inline int ilog2(int x) {
  return 31 - __builtin_clz((unsigned int)x);
}

static void fft_init_tables(void) {
  if (fft_ready) return;
  Tw4 *dst = tw4_pool;
  for (int ls = 2; ls <= 12; ls++) {
    int s = 1 << ls;
    int N4 = 4 * s;
    tw4_by_log2s[ls] = dst;
    for (int j = 0; j < s; j += 4) {
      f4 w1r, w1i, w2r, w2i, w3r, w3i;
      for (int lane = 0; lane < 4; lane++) {
        int jj = j + lane;
        double a1 = -2.0 * PI_D * jj / N4;
        double a2 = -4.0 * PI_D * jj / N4;
        double a3 = -6.0 * PI_D * jj / N4;
        w1r[lane] = (float)cos(a1); w1i[lane] = (float)sin(a1);
        w2r[lane] = (float)cos(a2); w2i[lane] = (float)sin(a2);
        w3r[lane] = (float)cos(a3); w3i[lane] = (float)sin(a3);
      }
      dst->w1r = w1r; dst->w1i = w1i;
      dst->w2r = w2r; dst->w2i = w2i;
      dst->w3r = w3r; dst->w3i = w3i;
      dst++;
    }
  }
  int off = 0;
  for (int ln = 8; ln <= 14; ln++) {
    int N = 1 << ln;
    int q = N >> 2;
    tw_r_by_log2n[ln] = tw_r_pool + off;
    tw_i_by_log2n[ln] = tw_i_pool + off;
    for (int k = 0; k < q; k++) {
      double a = -2.0 * PI_D * k / N;
      tw_r_pool[off + k] = (float)cos(a);
      tw_i_pool[off + k] = (float)sin(a);
    }
    off += q;
  }
  fft_ready = 1;
}

/* ---- Sliceable Stockham Auto-Sort Split-Complex FFT stages ---- */
static void stockham_r4_s1_range(const float *ar, const float *ai, float *br, float *bi,
                                 int m, int inv, int half_zero, int k0, int k1) {
  const float sgn = inv ? 1.f : -1.f;
  if (half_zero) {
    for (int k = k0; k < k1; k += 4) {
      f4 r0 = L4(ar + k),     i0 = L4(ai + k);
      f4 r1 = L4(ar + k + m), i1 = L4(ai + k + m);
      f4 y0r = r0 + r1,        y0i = i0 + i1;
      f4 y1r = r0 - sgn * i1,  y1i = i0 + sgn * r1;
      f4 y2r = r0 - r1,        y2i = i0 - i1;
      f4 y3r = r0 + sgn * i1,  y3i = i0 - sgn * r1;
      TURN(y0r, y1r, y2r, y3r);
      TURN(y0i, y1i, y2i, y3i);
      S4(br + 4*k,      y0r); S4(bi + 4*k,      y0i);
      S4(br + 4*k + 4,  y1r); S4(bi + 4*k + 4,  y1i);
      S4(br + 4*k + 8,  y2r); S4(bi + 4*k + 8,  y2i);
      S4(br + 4*k + 12, y3r); S4(bi + 4*k + 12, y3i);
    }
  } else {
    for (int k = k0; k < k1; k += 4) {
      f4 r0 = L4(ar + k),       i0 = L4(ai + k);
      f4 r1 = L4(ar + k + m),   i1 = L4(ai + k + m);
      f4 r2 = L4(ar + k + 2*m), i2 = L4(ai + k + 2*m);
      f4 r3 = L4(ar + k + 3*m), i3 = L4(ai + k + 3*m);
      f4 pr = r0 + r2, pi = i0 + i2, mr = r0 - r2, mi = i0 - i2;
      f4 rr = r1 + r3, ri = i1 + i3, dr = r1 - r3, di = i1 - i3;
      f4 y0r = pr + rr,       y0i = pi + ri;
      f4 y1r = mr - sgn * di, y1i = mi + sgn * dr;
      f4 y2r = pr - rr,       y2i = pi - ri;
      f4 y3r = mr + sgn * di, y3i = mi - sgn * dr;
      TURN(y0r, y1r, y2r, y3r);
      TURN(y0i, y1i, y2i, y3i);
      S4(br + 4*k,      y0r); S4(bi + 4*k,      y0i);
      S4(br + 4*k + 4,  y1r); S4(bi + 4*k + 4,  y1i);
      S4(br + 4*k + 8,  y2r); S4(bi + 4*k + 8,  y2i);
      S4(br + 4*k + 12, y3r); S4(bi + 4*k + 12, y3i);
    }
  }
}

static void stockham_r2_s1_range(const float *ar, const float *ai, float *br, float *bi,
                                 int m, int half_zero, int k0, int k1) {
  if (half_zero) {
    for (int k = k0; k < k1; k += 4) {
      f4 r0 = L4(ar + k), i0 = L4(ai + k);
      S4(br + 2*k,     __builtin_shufflevector(r0, r0, 0, 4, 1, 5));
      S4(bi + 2*k,     __builtin_shufflevector(i0, i0, 0, 4, 1, 5));
      S4(br + 2*k + 4, __builtin_shufflevector(r0, r0, 2, 6, 3, 7));
      S4(bi + 2*k + 4, __builtin_shufflevector(i0, i0, 2, 6, 3, 7));
    }
  } else {
    for (int k = k0; k < k1; k += 4) {
      f4 r0 = L4(ar + k), i0 = L4(ai + k);
      f4 r1 = L4(ar + k + m), i1 = L4(ai + k + m);
      f4 y0r = r0 + r1, y0i = i0 + i1, y1r = r0 - r1, y1i = i0 - i1;
      S4(br + 2*k,     __builtin_shufflevector(y0r, y1r, 0, 4, 1, 5));
      S4(bi + 2*k,     __builtin_shufflevector(y0i, y1i, 0, 4, 1, 5));
      S4(br + 2*k + 4, __builtin_shufflevector(y0r, y1r, 2, 6, 3, 7));
      S4(bi + 2*k + 4, __builtin_shufflevector(y0i, y1i, 2, 6, 3, 7));
    }
  }
}

static void stockham_r4_s2_range(const float *ar, const float *ai, float *br, float *bi,
                                 int m, int inv, int k0, int k1) {
  const float c45 = 0.7071067811865475244f;
  const float s45 = inv ? c45 : -c45;
  const float sgn = inv ? 1.f : -1.f;
  const int sm = 2 * m;
  for (int k = k0; k < k1; k++) {
    const float *a0r = ar + 2*k, *a0i = ai + 2*k;
    const float *a1r = a0r + sm, *a1i = a0i + sm;
    const float *a2r = a1r + sm, *a2i = a1i + sm;
    const float *a3r = a2r + sm, *a3i = a2i + sm;
    float *b0r = br + 8*k, *b0i = bi + 8*k;
    {
      float pr = a0r[0]+a2r[0], pi = a0i[0]+a2i[0], mr = a0r[0]-a2r[0], mi = a0i[0]-a2i[0];
      float rr = a1r[0]+a3r[0], ri = a1i[0]+a3i[0], dr = a1r[0]-a3r[0], di = a1i[0]-a3i[0];
      b0r[0] = pr+rr;     b0i[0] = pi+ri;
      b0r[2] = mr-sgn*di; b0i[2] = mi+sgn*dr;
      b0r[4] = pr-rr;     b0i[4] = pi-ri;
      b0r[6] = mr+sgn*di; b0i[6] = mi-sgn*dr;
    }
    {
      float t0r = a0r[1], t0i = a0i[1];
      float t1r = a1r[1]*c45 - a1i[1]*s45, t1i = a1r[1]*s45 + a1i[1]*c45;
      float t2r = -a2i[1]*sgn,             t2i = a2r[1]*sgn;
      float t3r = -a3r[1]*c45 - a3i[1]*s45, t3i = a3r[1]*s45 - a3i[1]*c45;
      float pr = t0r+t2r, pi = t0i+t2i, mr = t0r-t2r, mi = t0i-t2i;
      float rr = t1r+t3r, ri = t1i+t3i, dr = t1r-t3r, di = t1i-t3i;
      b0r[1] = pr+rr;     b0i[1] = pi+ri;
      b0r[3] = mr-sgn*di; b0i[3] = mi+sgn*dr;
      b0r[5] = pr-rr;     b0i[5] = pi-ri;
      b0r[7] = mr+sgn*di; b0i[7] = mi-sgn*dr;
    }
  }
}

/* Specialized s=4 stage: keeps the single Tw4 in SIMD registers across the entire k loop */
static void stockham_r4_s4_range(const float *ar, const float *ai, float *br, float *bi,
                                 int m, int inv, int k0, int k1) {
  const Tw4 tw = *tw4_by_log2s[2];
  const f4 w1r = tw.w1r, w1i = inv ? -tw.w1i : tw.w1i;
  const f4 w2r = tw.w2r, w2i = inv ? -tw.w2i : tw.w2i;
  const f4 w3r = tw.w3r, w3i = inv ? -tw.w3i : tw.w3i;
  const float sgn = inv ? 1.f : -1.f;
  const int sm = 4 * m;
  for (int k = k0; k < k1; k++) {
    const float *a0r = ar + 4*k, *a0i = ai + 4*k;
    f4 t0r = L4(a0r),        t0i = L4(a0i);
    f4 x1r = L4(a0r + sm),   x1i = L4(a0i + sm);
    f4 x2r = L4(a0r + 2*sm), x2i = L4(a0i + 2*sm);
    f4 x3r = L4(a0r + 3*sm), x3i = L4(a0i + 3*sm);
    f4 t1r = x1r * w1r - x1i * w1i, t1i = x1r * w1i + x1i * w1r;
    f4 t2r = x2r * w2r - x2i * w2i, t2i = x2r * w2i + x2i * w2r;
    f4 t3r = x3r * w3r - x3i * w3i, t3i = x3r * w3i + x3i * w3r;
    f4 pr = t0r + t2r, pi = t0i + t2i, mr = t0r - t2r, mi = t0i - t2i;
    f4 rr = t1r + t3r, ri = t1i + t3i, dr = t1r - t3r, di = t1i - t3i;
    float *b0r = br + 16*k, *b0i = bi + 16*k;
    S4(b0r,      pr + rr);       S4(b0i,      pi + ri);
    S4(b0r + 4,  mr - sgn * di); S4(b0i + 4,  mi + sgn * dr);
    S4(b0r + 8,  pr - rr);       S4(b0i + 8,  pi - ri);
    S4(b0r + 12, mr + sgn * di); S4(b0i + 12, mi - sgn * dr);
  }
}

static void stockham_r4_ge4_range(const float *ar, const float *ai, float *br, float *bi,
                                  int s, int m, int inv, int k0, int k1, int j0, int j1) {
  if (s == 4 && j0 == 0 && j1 == 4) {
    stockham_r4_s4_range(ar, ai, br, bi, m, inv, k0, k1);
    return;
  }
  const Tw4 *tw_base = tw4_by_log2s[ilog2(s)];
  const int sm = s * m;
  if (!inv) {
    for (int k = k0; k < k1; k++) {
      const float *a0r = ar + s*k, *a0i = ai + s*k;
      const float *a1r = a0r + sm, *a1i = a0i + sm;
      const float *a2r = a1r + sm, *a2i = a1i + sm;
      const float *a3r = a2r + sm, *a3i = a2i + sm;
      float *b0r = br + 4*s*k, *b0i = bi + 4*s*k;
      float *b1r = b0r + s,    *b1i = b0i + s;
      float *b2r = b1r + s,    *b2i = b1i + s;
      float *b3r = b2r + s,    *b3i = b2i + s;
      for (int j = j0; j < j1; j += 4) {
        const Tw4 *tw = tw_base + (j >> 2);
        f4 t0r = L4(a0r + j), t0i = L4(a0i + j);
        f4 x1r = L4(a1r + j), x1i = L4(a1i + j);
        f4 x2r = L4(a2r + j), x2i = L4(a2i + j);
        f4 x3r = L4(a3r + j), x3i = L4(a3i + j);
        f4 t1r = x1r * tw->w1r - x1i * tw->w1i, t1i = x1r * tw->w1i + x1i * tw->w1r;
        f4 t2r = x2r * tw->w2r - x2i * tw->w2i, t2i = x2r * tw->w2i + x2i * tw->w2r;
        f4 t3r = x3r * tw->w3r - x3i * tw->w3i, t3i = x3r * tw->w3i + x3i * tw->w3r;
        f4 pr = t0r + t2r, pi = t0i + t2i, mr = t0r - t2r, mi = t0i - t2i;
        f4 rr = t1r + t3r, ri = t1i + t3i, dr = t1r - t3r, di = t1i - t3i;
        S4(b0r + j, pr + rr); S4(b0i + j, pi + ri);
        S4(b1r + j, mr + di); S4(b1i + j, mi - dr);
        S4(b2r + j, pr - rr); S4(b2i + j, pi - ri);
        S4(b3r + j, mr - di); S4(b3i + j, mi + dr);
      }
    }
  } else {
    for (int k = k0; k < k1; k++) {
      const float *a0r = ar + s*k, *a0i = ai + s*k;
      const float *a1r = a0r + sm, *a1i = a0i + sm;
      const float *a2r = a1r + sm, *a2i = a1i + sm;
      const float *a3r = a2r + sm, *a3i = a2i + sm;
      float *b0r = br + 4*s*k, *b0i = bi + 4*s*k;
      float *b1r = b0r + s,    *b1i = b0i + s;
      float *b2r = b1r + s,    *b2i = b1i + s;
      float *b3r = b2r + s,    *b3i = b2i + s;
      for (int j = j0; j < j1; j += 4) {
        const Tw4 *tw = tw_base + (j >> 2);
        f4 t0r = L4(a0r + j), t0i = L4(a0i + j);
        f4 x1r = L4(a1r + j), x1i = L4(a1i + j);
        f4 x2r = L4(a2r + j), x2i = L4(a2i + j);
        f4 x3r = L4(a3r + j), x3i = L4(a3i + j);
        f4 t1r = x1r * tw->w1r + x1i * tw->w1i, t1i = x1i * tw->w1r - x1r * tw->w1i;
        f4 t2r = x2r * tw->w2r + x2i * tw->w2i, t2i = x2i * tw->w2r - x2r * tw->w2i;
        f4 t3r = x3r * tw->w3r + x3i * tw->w3i, t3i = x3i * tw->w3r - x3r * tw->w3i;
        f4 pr = t0r + t2r, pi = t0i + t2i, mr = t0r - t2r, mi = t0i - t2i;
        f4 rr = t1r + t3r, ri = t1i + t3i, dr = t1r - t3r, di = t1i - t3i;
        S4(b0r + j, pr + rr); S4(b0i + j, pi + ri);
        S4(b1r + j, mr - di); S4(b1i + j, mi + dr);
        S4(b2r + j, pr - rr); S4(b2i + j, pi - ri);
        S4(b3r + j, mr + di); S4(b3i + j, mi - dr);
      }
    }
  }
}

static void fft256_fast(float *r0, float *i0, float *r1, float *i1, int inv, int half_zero) {
  stockham_r4_s1_range(r0, i0, r1, i1, 64, inv, half_zero, 0, 64);
  stockham_r4_s4_range(r1, i1, r0, i0, 16, inv, 0, 16);
  stockham_r4_ge4_range(r0, i0, r1, i1, 16, 4, inv, 0, 4, 0, 16);
  stockham_r4_ge4_range(r1, i1, r0, i0, 64, 1, inv, 0, 1, 0, 64);
}

static void fft128_fast(float *r0, float *i0, float *r1, float *i1, int inv, int half_zero) {
  stockham_r2_s1_range(r0, i0, r1, i1, 64, half_zero, 0, 64);
  stockham_r4_s2_range(r1, i1, r0, i0, 16, inv, 0, 16);
  stockham_r4_ge4_range(r0, i0, r1, i1, 8, 4, inv, 0, 4, 0, 8);
  stockham_r4_ge4_range(r1, i1, r0, i0, 32, 1, inv, 0, 1, 0, 32);
}

static inline int fft_num_stages(int N) {
  return (ilog2(N) + 1) >> 1;
}

static void fft_exec_stage_slice(int N, int st_idx, int inv, int half_zero,
                                 float *r0, float *i0, float *r1, float *i1,
                                 int slice_idx, int n_slices) {
  const float *ar = (st_idx & 1) ? r1 : r0, *ai = (st_idx & 1) ? i1 : i0;
  float       *br = (st_idx & 1) ? r0 : r1, *bi = (st_idx & 1) ? i0 : i1;
  int lg = ilog2(N);
  int odd = lg & 1;
  if (odd && st_idx == 0) {
    int m = N >> 1;
    int k0 = ((m >> 2) * slice_idx / n_slices) << 2;
    int k1 = ((m >> 2) * (slice_idx + 1) / n_slices) << 2;
    stockham_r2_s1_range(ar, ai, br, bi, m, half_zero, k0, k1);
    return;
  }
  int s = odd ? (2 << (2 * (st_idx - 1))) : (1 << (2 * st_idx));
  int m = N / (4 * s);
  if (s == 1) {
    int k0 = ((m >> 2) * slice_idx / n_slices) << 2;
    int k1 = ((m >> 2) * (slice_idx + 1) / n_slices) << 2;
    stockham_r4_s1_range(ar, ai, br, bi, m, inv, half_zero, k0, k1);
  } else if (s == 2) {
    int k0 = (m * slice_idx) / n_slices;
    int k1 = (m * (slice_idx + 1)) / n_slices;
    stockham_r4_s2_range(ar, ai, br, bi, m, inv, k0, k1);
  } else if (m >= n_slices) {
    int k0 = (m * slice_idx) / n_slices;
    int k1 = (m * (slice_idx + 1)) / n_slices;
    stockham_r4_ge4_range(ar, ai, br, bi, s, m, inv, k0, k1, 0, s);
  } else {
    int j0 = ((s >> 2) * slice_idx / n_slices) << 2;
    int j1 = ((s >> 2) * (slice_idx + 1) / n_slices) << 2;
    stockham_r4_ge4_range(ar, ai, br, bi, s, m, inv, 0, m, j0, j1);
  }
}

/* ---- Sliceable SIMD Unpack / Pack / MAC helpers ---- */
static void unpack_pair_range(int N, const float *ar, const float *ai, X4 *ox, X4 *oy, int g0, int g1) {
  for (int g = g0; g < g1; g++) {
    int k = g << 2;
    f4 a_r = L4(ar + k), a_i = L4(ai + k);
    f4 b_r, b_i;
    if (k == 0) {
      b_r = (f4){0, ar[N - 1], ar[N - 2], ar[N - 3]};
      b_i = (f4){0, ai[N - 1], ai[N - 2], ai[N - 3]};
    } else {
      b_r = REV4(L4(ar + N - k - 3));
      b_i = REV4(L4(ai + N - k - 3));
    }
    ox[g].re = (a_r + b_r) * 0.5f;
    ox[g].im = (a_i - b_i) * 0.5f;
    oy[g].re = (a_i + b_i) * 0.5f;
    oy[g].im = (b_r - a_r) * 0.5f;
  }
  if (g0 == 0 && g1 > 0) {
    ox[0].re[0] = ar[0]; ox[0].im[0] = ar[N >> 1];
    oy[0].re[0] = ai[0]; oy[0].im[0] = ai[N >> 1];
  }
}

static void unpack_pair_to_H4(int N, const float *ar, const float *ai, H4 *oh) {
  int G = N >> 3;
  const float invN = 1.0f / (float)N;
  const float hinv = 0.5f * invN;
  float l0 = ar[0] * invN, r0 = ai[0] * invN;
  float lN = ar[N >> 1] * invN, rN = ai[N >> 1] * invN;
  for (int g = 0; g < G; g++) {
    int k = g << 2;
    f4 a_r = L4(ar + k), a_i = L4(ai + k);
    f4 b_r, b_i;
    if (k == 0) {
      b_r = (f4){0, ar[N - 1], ar[N - 2], ar[N - 3]};
      b_i = (f4){0, ai[N - 1], ai[N - 2], ai[N - 3]};
    } else {
      b_r = REV4(L4(ar + N - k - 3));
      b_i = REV4(L4(ai + N - k - 3));
    }
    oh[g].lr = (a_r + b_r) * hinv;
    oh[g].li = (a_i - b_i) * hinv;
    oh[g].rr = (a_i + b_i) * hinv;
    oh[g].ri = (b_r - a_r) * hinv;
  }
  oh[0].lr[0] = l0; oh[0].li[0] = lN;
  oh[0].rr[0] = r0; oh[0].ri[0] = rN;
}

static void pack_real_evenodd(int N, const float *x, float *ar, float *ai) {
  int halfM = N >> 2;
  for (int i = 0; i < halfM; i += 4) {
    f4 v0 = L4(x + 2 * i), v1 = L4(x + 2 * i + 4);
    S4(ar + i, __builtin_shufflevector(v0, v1, 0, 2, 4, 6));
    S4(ai + i, __builtin_shufflevector(v0, v1, 1, 3, 5, 7));
  }
}

static void unpack_single_range(int N, const float *ar, const float *ai, X4 *ox, int q0, int q1) {
  int M = N >> 1;
  int q = M >> 1;
  const float *twr = tw_r_by_log2n[ilog2(N)];
  const float *twi = tw_i_by_log2n[ilog2(N)];
  int k = q0;
  if (k == 0 && q0 < q1) {
    ox[0].re[0] = ar[0] + ai[0];
    ox[0].im[0] = ar[0] - ai[0];
    for (int j = 1; j < 4; j++) {
      float a_r = ar[j], a_i = ai[j], b_r = ar[M - j], b_i = ai[M - j];
      float er = 0.5f * (a_r + b_r), ei = 0.5f * (a_i - b_i);
      float or_ = 0.5f * (a_i + b_i), oi = 0.5f * (b_r - a_r);
      float c = twr[j], s = twi[j];
      float tr = c * or_ - s * oi, ti = s * or_ + c * oi;
      ox[0].re[j] = er + tr; ox[0].im[j] = ei + ti;
      int mk = M - j;
      ox[mk >> 2].re[mk & 3] = er - tr;
      ox[mk >> 2].im[mk & 3] = ti - ei;
    }
    k = 4;
  }
  for (; k < q1; k += 4) {
    f4 a_r = L4(ar + k), a_i = L4(ai + k);
    f4 b_r = REV4(L4(ar + M - k - 3)), b_i = REV4(L4(ai + M - k - 3));
    f4 er = (a_r + b_r) * 0.5f, ei = (a_i - b_i) * 0.5f;
    f4 or_ = (a_i + b_i) * 0.5f, oi = (b_r - a_r) * 0.5f;
    f4 c = L4(twr + k), s = L4(twi + k);
    f4 tr = c * or_ - s * oi, ti = s * or_ + c * oi;
    ox[k >> 2].re = er + tr;
    ox[k >> 2].im = ei + ti;
    f4 mr = er - tr, mi = ti - ei;
    int mg = (M - k) >> 2;
    ox[mg].re[0] = mr[0]; ox[mg].im[0] = mi[0];
    ox[mg - 1].re[3] = mr[1]; ox[mg - 1].im[3] = mi[1];
    ox[mg - 1].re[2] = mr[2]; ox[mg - 1].im[2] = mi[2];
    ox[mg - 1].re[1] = mr[3]; ox[mg - 1].im[1] = mi[3];
  }
  if (q1 >= q) {
    ox[q >> 2].re[0] = ar[q];
    ox[q >> 2].im[0] = -ai[q];
  }
}

/* Every part of a response times its part of the sound, added up, and packed for the way back.
   A few parts at a time, each from end to end: between two blocks a room's numbers have mostly gone from the fast memory, and the processor
   fetches a few long runs ahead of time where it can't follow eighty short ones. The sums are the same, in the same order */
#define RUNS 2
#define MAC_G 512
static _Alignas(16) H4 mac_a[MAC_G];
static inline __attribute__((always_inline)) void mac_run(const X4 *const *aF, const H4 *const *aH, const int n, H4 *A, int g0, int g1, int first) {
  const X4 *x[RUNS]; const H4 *h[RUNS]; for (int a = 0; a < n; a++) { x[a] = aF[a]; h[a] = aH[a]; }
  for (int g = g0; g < g1; g++, A++) {
    f4 lr, li, rr, ri; if (first) lr = li = rr = ri = (f4){0, 0, 0, 0}; else { lr = A->lr; li = A->li; rr = A->rr; ri = A->ri; }
    for (int a = 0; a < n; a++) {
      const f4 xr = x[a][g].re, xi = x[a][g].im, hlr = h[a][g].lr, hli = h[a][g].li, hrr = h[a][g].rr, hri = h[a][g].ri;
      lr += xr * hlr - xi * hli; li += xr * hli + xi * hlr; rr += xr * hrr - xi * hri; ri += xr * hri + xi * hrr;
    }
    A->lr = lr; A->li = li; A->rr = rr; A->ri = ri;
  }
}
static void mac_multi_pack(const X4 *const *aF, const H4 *const *aH, int na, int N, float *ar, float *ai, int g0, int g1) {
  while (g0 < g1) {
    const int g2 = g1 - g0 > MAC_G ? g0 + MAC_G : g1; int a = 0;
    if (!na) memset(mac_a, 0, (size_t)(g2 - g0) * sizeof(H4));
    for (; a + RUNS <= na; a += RUNS) { if (a) mac_run(aF + a, aH + a, RUNS, mac_a, g0, g2, 0); else mac_run(aF, aH, RUNS, mac_a, g0, g2, 1); }
    for (; a < na; a++) { if (a) mac_run(aF + a, aH + a, 1, mac_a, g0, g2, 0); else mac_run(aF, aH, 1, mac_a, g0, g2, 1); }
    int g = g0; const H4 *A = mac_a;
    if (!g) {
      /* the first of all is the lowest and the highest pitch in one place, and neither turns */
      float dcL = 0, nyL = 0, dcR = 0, nyR = 0;
      for (int b = 0; b < na; b++) { const X4 *x = aF[b]; const H4 *h = aH[b]; dcL += x->re[0] * h->lr[0]; nyL += x->im[0] * h->li[0]; dcR += x->re[0] * h->rr[0]; nyR += x->im[0] * h->ri[0]; }
      const f4 pr = A->lr - A->ri, pi = A->li + A->rr, mr = A->lr + A->ri, mi = A->rr - A->li;
      ar[0] = dcL; ai[0] = dcR; ar[N >> 1] = nyL; ai[N >> 1] = nyR;
      for (int j = 1; j < 4; j++) { ar[j] = pr[j]; ai[j] = pi[j]; ar[N - j] = mr[j]; ai[N - j] = mi[j]; }
      g++; A++;
    }
    for (; g < g2; g++, A++) {
      const int k = g << 2; S4(ar + k, A->lr - A->ri); S4(ai + k, A->li + A->rr); S4(ar + N - k - 3, REV4(A->lr + A->ri)); S4(ai + N - k - 3, REV4(A->rr - A->li));
    }
    g0 = g2;
  }
}

/* Global shared scratch for Stage 0 and incremental IR loading */
static _Alignas(16) float g_r0[MAX_FFT_N + 48], g_i0[MAX_FFT_N + 48], g_r1[MAX_FFT_N + 48], g_i1[MAX_FFT_N + 48];

/* ---- Stage & Room State ---- */
typedef struct {
  int bs, ns, ks, log2_ks, gs, hs, fs, ws;
  int o_start, o_blk;
  uint32_t phase_off;
  int active;
  int chan_mask;
  int first_p[5], nparts[5], fdl_len[5], fdl_wr[5], have[5];   /* have: how many pieces are in so far. A piece that is not in yet is left out */
  H4 *H[5];
  X4 *F[5];
  unsigned char *fnz[5];
  int fdl_nz_cnt, acc_dirty_cnt, ready_nz_cnt, out_ring_cnt;
  float *in_buf[2][5];
  unsigned char acc_dirty[5], ready_nz[5];
  int out_ring_blks;
  float *out_ring_L, *out_ring_R;
  unsigned char *out_ring_nz;
  float *ola_L, *ola_R;
  int ola_nz;
  float *wr0, *wi0, *wr1, *wi1;
  int cycle_has_mac, n_act_mac;
  int all; const X4 **act_F; const H4 **act_H;   /* the pieces with something in them this time: room for all */
  int n_fwd_jobs, fwd_c0[3], fwd_c1[3];
  int fwd_job_idx, fwd_op_in_job, inv_op_idx, mac_g_done;
  int k_fwd_end, k_inv_start;
  int fft_sl, pack_sl, ola_sl;
  int total_fwd_ops, fwd_ops_done, total_inv_ops, inv_ops_done;
} Stage;

typedef struct { int s, c, q, sub_step, total_steps; } LoadState;   /* q: which block of the stage, counted from the stage's own start */

#define MAX_SOUNDS 128
#define NEAR_TAU 0.028
#define NEAR_S0_GS (256 / 8)
#define NEAR_S0_HS (NEAR_S0_GS + 3)
#define NEAR_S0_FS (NEAR_S0_GS + 6)
#define NEAR_S1_GS (1024 / 8)
#define NEAR_S1_HS (NEAR_S1_GS + 3)
#define NEAR_S1_FS (NEAR_S1_GS + 6)

/* Step 2: NearRoom shares Stage 0 & Stage 1 transforms, spectra, and IFFTs with late.c
   using P0 + P1 = P2 and P2 == S before the 25 ms fade.
   - Stage 0 (0..1023) gets in[c] + V[c] + D[c] (c=0,1) and in[c] + V[c] (c=2,3).
     Only D[0..1] needs delta H4 for p = first_w .. np0-1 (p < 8: -S*w; p >= 8: +S*(1-w)).
   - Stage 1 (1024..4095) gets in[c] + V[c] (c=0..3).
     Only V[0..3] needs delta H4 for p = s1_first_p .. s1_last_p (p < 6: P2-S; p >= 6: +P2).
   - Stage 2 & 3 get original in[0..4] unchanged: zero extra work. */
typedef struct {
  int sr;
  int a, z, fade, ms95;
  int N[4];
  /* Stage 0 delta for D[0..1] = U0 - U1 (FD + d_ring lazy-allocated on first mine=1 sound) */
  int first_w, np0[2], d_nparts[2], d_ring_len, d_ring_wr, d_wr[2];
  int d_fdl_nz_cnt, d_ring_nz_cnt;
  H4 *HD[2];
  unsigned char *d_have[2];
  void *d_mem;
  size_t d_bytes;
  X4 *FD[2];
  float *d_ring[2];
  unsigned char *d_fnz[2];
  unsigned char *d_ring_nz[2];
  /* Stage 1 delta for V[0..3] = U1 + U2 (c=0,1) or U2 (c=2,3) with time-domain delay ring */
  int s1_first_p[4], s1_nparts[4], v_ring_len[4], v_ring_wr[4], v_wr[4];
  int v_fdl_nz_cnt, v_ring_nz_cnt, v_acc_dirty_cnt;
  H4 *HV[4];
  X4 *FV[4];
  float *v_ring[4];
  unsigned char *v_fnz[4];
  unsigned char *v_ring_nz[4];
  unsigned char *v_ring_same[4];
  unsigned char *s1_have[4];
  unsigned char v_acc_dirty[4], in_was_nz[4], v_cur_same[4];
  /* Stage 1 extended scheduler buffers (for up to 5 + 4 channels) */
  int s1_all;
  const X4 **s1_act_F;
  const H4 **s1_act_H;
  int s1_n_fwd_jobs, s1_fwd_c0[5], s1_fwd_c1[5];
  float s1_w_fwd, s1_w_mac, s1_w_inv;
  /* Per-block mix buses: V[0..3] and D[0..1] */
  float bus_v[4][B];
  float bus_d[2][B];
  int bus_dirty; /* bits 0..3: V[0..3], bits 4..5: D[0..1] */
  _Alignas(16) float decay_tab[B];
  double decay128;
  double cw_lo, sw_lo, cw_hi, sw_hi;
  double g_lo_base, g_hi_base;
} NearRoom;

typedef struct {
  float x1, x2, y1, y2, ic1, ic2;
} NearBiquad;

typedef struct {
  int used;
  int room;
  int mine, seat;   /* seat: 1 + its Seat, if it has one */
  uint16_t moving;
  unsigned char dirty_coef, dirty_pan, bq_nz[2], queued;
  double tgt[10];
  double dif[10];
  float lo_svf[2][5]; /* g, a1, a2, m1, m2 (m0 is always 1) */
  float hi_svf[2][6]; /* g, a1, a2, m0, m1, m2 */
  float pan_c[2], pan_s[2];
  NearBiquad lo[2], hi[2];
} NearSound;

static NearSound n_sounds[MAX_SOUNDS];

/* Global 4-lane SIMD biquad shelf batch queue (zero extra memory per room) */
typedef struct {
  int cnt;
  int sid[4];
  unsigned char band[4];
  unsigned char silent[4];
  _Alignas(16) float x[4][B];
  _Alignas(16) float z[4][B];
} BandQueue;

static BandQueue g_bq;
static void flush_band_queue(void);

#define DR_H 384     /* the longest a start or a sound in it can be held back, and a little over */
typedef struct {
  int used;
  size_t bytes, bytes_H, bytes_F, bytes_io, bytes_work;
  void *mem;
  int n_stages;
  Stage st[MAX_STAGES];
  int delay, len[5];
  uint32_t blk;
  int asleep;
  float s0_tailL[B], s0_tailR[B];
  int s0_tail_nz;
  LoadState ld;
  NearRoom *near;
  size_t near_bytes;
  int loaded_any;
  /* a ring kept by direction: up to four pairs of channels, each a room of its own that borrows the first one's inputs, already turned into pitches */
  int pairs, on, want, kin[3], lead, pick;   /* lead: 1 + the first one's number, for the others */
  /* how late each of the four starts gets the sound, in samples: now and where that is going (room_drift). hist: the last of what each input was, for in, V and D */
  int drift; float late_now[4], late_by[4], late_to[4], hist[10][DR_H]; unsigned char hist_nz[10];
} Room;

static Room rooms[MAX_ROOMS];
static int l_who = -1;   /* the room part way through loading a long piece */

static int is_block_nonzero_n(const float *x, int n) { for (int i = 0; i < n; i++) if (x[i] != 0) return 1; return 0; }
static int is_block_nonzero(const float *x) {
  f4 acc = {0, 0, 0, 0};
  for (int n = 0; n < B; n += 4) { f4 v = L4(x + n); acc += v * v; }
  return ((acc[0] + acc[1]) + (acc[2] + acc[3])) > 0.0f;
}

static inline void set_fnz(Stage *st, int c, int wr, unsigned char val) {
  unsigned char old = st->fnz[c][wr];
  if (old != val) { st->fnz[c][wr] = val; st->fdl_nz_cnt += val ? 1 : -1; }
}

static inline void set_oring_nz(Stage *st, int slot, unsigned char val) {
  unsigned char old = st->out_ring_nz[slot];
  if (old != val) { st->out_ring_nz[slot] = val; st->out_ring_cnt += val ? 1 : -1; }
}

static inline int stage_is_idle(const Stage *st) {
  return st->fdl_nz_cnt == 0 && st->acc_dirty_cnt == 0 && st->ready_nz_cnt == 0 &&
         st->out_ring_cnt == 0 && !st->ola_nz && !st->cycle_has_mac && st->total_fwd_ops == 0;
}

API void tails_init(void) {
  pool_init();
  fft_init_tables();
}

/* Finer load sub-stepping so every room_load_step call stays well under 0.2 ms even on old iPhones */
static int load_substeps_for_ns(int ns) {
  if (ns <= 4096) return 1;  /* B <= 2048: <= 12 us native */
  if (ns == 8192) return 4;  /* B = 4096: ~1-2 stages/call */
  if (ns == 16384) return 7; /* B = 8192: 1 stage/call */
  return 8;
}

static int open_room(int l0, int l1, int l2, int l3, int lend, int delay, int lead) {
  tails_init();
  int id = -1;
  for (int i = 0; i < MAX_ROOMS; i++) {
    if (!rooms[i].used) { id = i; break; }
  }
  if (id < 0) return -1;

  Room *r = &rooms[id];
  memset(r, 0, sizeof(*r));
  int ls[5] = {l0 > 0 ? l0 : 0, l1 > 0 ? l1 : 0, l2 > 0 ? l2 : 0, l3 > 0 ? l3 : 0, lend > 0 ? lend : 0};
  if (delay < 0) delay = 0;
  r->delay = delay;
  for (int c = 0; c < 5; c++) r->len[c] = ls[c];

  r->n_stages = MAX_STAGES;

  size_t need = 0, bH = 0, bF = 0, bIO = 0, bW = 0;
  int total_load_steps = 0;

  for (int s = 0; s < r->n_stages; s++) {
    Stage *st = &r->st[s];
    st->bs = PLAN[s].bs;
    st->ns = 2 * st->bs;
    st->ks = st->bs / B;
    st->log2_ks = ilog2(st->ks);
    st->gs = st->ns / 8; st->hs = st->gs + 3; st->fs = st->gs + 6; st->ws = st->ns + 48;
    st->o_start = PLAN[s].o_start;
    st->o_blk = st->o_start / B;
    st->phase_off = STAGE_PHASE_OFF[s];
    int o_end = PLAN[s].o_end;

    int any = 0;
    for (int c = 0; c < 5; c++) {
      if (ls[c] <= 0) continue;
      int cs = (c == 4) ? delay : 0;
      int ce = cs + ls[c];
      int ov_s = cs > st->o_start ? cs : st->o_start;
      int ov_e = ce < o_end ? ce : o_end;
      if (ov_s >= ov_e) continue;
      int fp = (ov_s - st->o_start) / st->bs;
      int lp = (ov_e - 1 - st->o_start) / st->bs;
      st->first_p[c] = fp;
      st->nparts[c] = lp - fp + 1;
      st->fdl_len[c] = lp + 1;
      st->chan_mask |= (1 << c); st->all += st->nparts[c];
      any = 1;
      size_t szH = (size_t)st->nparts[c] * st->hs * sizeof(H4);
      size_t szF = lead ? 0 : (size_t)st->fdl_len[c] * st->fs * sizeof(X4);
      size_t szFnz = lead ? 0 : ((size_t)st->fdl_len[c] + 15u) & ~(size_t)15u;
      bH += szH; bF += szF + szFnz;
      need += szH + szF + szFnz;
      if (s > 0 && !lead) {
        size_t szIn = 2u * (size_t)st->bs * sizeof(float);
        bIO += szIn; need += szIn;
      }
      total_load_steps += st->nparts[c] * load_substeps_for_ns(st->ns);
    }
    st->active = any;
    if (!any) continue;
    need += ((size_t)st->all * 2 * sizeof(void *) + 15) & ~(size_t)15;

    if (s > 0) {
      st->out_ring_blks = st->o_blk - st->ks;
      size_t szOr = 2u * (size_t)st->out_ring_blks * B * sizeof(float) +
                    (((size_t)st->out_ring_blks + 15u) & ~(size_t)15u);
      size_t szOla = 2u * (size_t)st->bs * sizeof(float);
      size_t szWk = (st->ks == 2 ? 2u : 4u) * (size_t)st->ws * sizeof(float);
      bIO += szOr + szOla; bW += szWk;
      need += szOr + szOla + szWk;
    }
  }

  size_t charged = 0;
  void *mem = need > 0 ? pool_alloc(need, &charged) : 0;
  if (need > 0 && !mem) return -1;

  unsigned char *p = (unsigned char*)mem;
  for (int s = 0; s < r->n_stages; s++) {
    Stage *st = &r->st[s];
    if (!st->active) continue;
    st->act_F = (const X4 **)p; st->act_H = (const H4 **)p + st->all; p += ((size_t)st->all * 2 * sizeof(void *) + 15) & ~(size_t)15;
    for (int c = 0; c < 5; c++) {
      if (st->nparts[c] > 0) {
        st->H[c] = (H4*)p; p += (size_t)st->nparts[c] * st->hs * sizeof(H4);
        if (lead) { Stage *own = &rooms[lead - 1].st[s]; st->F[c] = own->F[c]; st->fnz[c] = own->fnz[c]; continue; }
        st->F[c] = (X4*)p; p += (size_t)st->fdl_len[c] * st->fs * sizeof(X4);
        memset(p, 0, (size_t)st->fdl_len[c]); st->fnz[c] = p;    p += ((size_t)st->fdl_len[c] + 15u) & ~(size_t)15u;
        if (s > 0) {
          st->in_buf[0][c] = (float*)p; p += (size_t)st->bs * sizeof(float);
          st->in_buf[1][c] = (float*)p; p += (size_t)st->bs * sizeof(float);
        }
      }
    }
    if (s > 0) {
      st->out_ring_L = (float*)p; p += (size_t)st->out_ring_blks * B * sizeof(float);
      st->out_ring_R = (float*)p; p += (size_t)st->out_ring_blks * B * sizeof(float);
      memset(p, 0, (size_t)st->out_ring_blks); st->out_ring_nz = p;        p += ((size_t)st->out_ring_blks + 15u) & ~(size_t)15u;
      st->ola_L = (float*)p;      p += (size_t)st->bs * sizeof(float);
      st->ola_R = (float*)p;      p += (size_t)st->bs * sizeof(float);
      memset(st->ola_L, 0, 2 * (size_t)st->bs * sizeof(float));
      if (st->ks == 2) {
        st->wr0 = (float*)p; p += (size_t)st->ws * sizeof(float);
        st->wi0 = (float*)p; p += (size_t)st->ws * sizeof(float);
        st->wr1 = g_r1; st->wi1 = g_i1;
      } else {
        st->wr0 = (float*)p; p += (size_t)st->ws * sizeof(float);
        st->wi0 = (float*)p; p += (size_t)st->ws * sizeof(float);
        st->wr1 = (float*)p; p += (size_t)st->ws * sizeof(float);
        st->wi1 = (float*)p; p += (size_t)st->ws * sizeof(float);
      }
    }
  }

  r->used = 1;
  r->mem = mem;
  r->bytes = charged + sizeof(Room);
  r->bytes_H = bH; r->bytes_F = bF; r->bytes_io = bIO; r->bytes_work = bW;
  r->lead = lead; r->pairs = 1;
  r->blk = lead ? rooms[lead - 1].blk : (uint32_t)((id * 21) & 127);
  r->asleep = 1;
  
  r->ld.total_steps = total_load_steps;
  return id;
}

API int room_open(int l0, int l1, int l2, int l3, int lend, int delay) { return open_room(l0, l1, l2, l3, lend, delay, 0); }

API void near_close(int id);

API void room_close(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return;
  for (int k = 1; k < rooms[id].pairs; k++) room_close(rooms[id].kin[k - 1]);
  near_close(id);
  pool_free(rooms[id].mem); if (l_who == id) l_who = -1;
  memset(&rooms[id], 0, sizeof(Room));
}

API int room_bytes(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  return (int)rooms[id].bytes;
}

/* Writes [bytes_H, bytes_F, bytes_io, bytes_work, total_bytes] into load_info[0..3] + return total */
API int room_mem_breakdown(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
  load_info[0] = (int)r->bytes_H;
  load_info[1] = (int)r->bytes_F;
  load_info[2] = (int)r->bytes_io;
  load_info[3] = (int)r->bytes_work;
  return (int)r->bytes;
}

API int room_pool_used(void) {
  return (int)pool_used_bytes;
}

/* ---- Loading, a little at a time, earliest sound first. A block of a stage is not needed until that much sound has gone in, so a room can play while the rest of it is still coming ---- */
static void load_advance(Room *r) {
  LoadState *l = &r->ld;
  for (; l->s < r->n_stages; l->s++, l->q = l->c = 0) {
    Stage *st = &r->st[l->s];
    int most = 0; for (int c = 0; c < 5; c++) if (st->nparts[c] && st->fdl_len[c] > most) most = st->fdl_len[c];
    for (; l->q < most; l->q++, l->c = 0) for (; l->c < 5; l->c++) if (st->nparts[l->c] && l->q >= st->first_p[l->c] && l->q < st->fdl_len[l->c]) return;
  }
}

/* which of a room's pairs has the earliest sound still to come */
static int load_pick(Room *r) {
  int best = -1; long when = 0;
  for (int k = 0; k < r->pairs; k++) {
    Room *q = k ? &rooms[r->kin[k - 1]] : r; load_advance(q); if (q->ld.s >= q->n_stages) continue;
    long t = ((long)(q->st[q->ld.s].o_start + q->ld.q * q->st[q->ld.s].bs) << 3) + q->ld.c; if (best < 0 || t < when) { best = k; when = t; }
  }
  return best;
}

/* load_info[0] is the part, 0 to 4, plus 5 for every pair of channels before this one */
API int room_load_next(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
  if (r->pairs > 1) {
    int k = r->pick = load_pick(r); if (k < 0) { load_info[0] = load_info[1] = load_info[2] = load_info[3] = 0; return 0; }
    if (k) { room_load_next(r->kin[k - 1]); load_info[0] += 5 * k; return 1; }
  }
  load_advance(r);
  if (r->ld.s >= r->n_stages) {
    load_info[0] = load_info[1] = load_info[2] = load_info[3] = 0;
    return 0;
  }
  Stage *st = &r->st[r->ld.s];
  int c = r->ld.c;
  int part_start = st->o_start + r->ld.q * st->bs - ((c == 4) ? r->delay : 0);
  load_info[0] = c;
  load_info[1] = part_start;
  load_info[2] = (r->ld.sub_step == 0) ? st->bs : 0;
  load_info[3] = r->ld.total_steps;
  return 1;
}

/* The longest pieces take several goes, so they have a workspace of their own that nothing else writes in. One room uses it at a time: another that wants it finishes that one's piece first, which needs nothing more from outside */
static _Alignas(16) float l_r0[MAX_FFT_N], l_i0[MAX_FFT_N], l_r1[MAX_FFT_N], l_i1[MAX_FFT_N];

static void near_load_piece(NearRoom *nr, int c, int part_start, int bs, const float *irL, const float *irR) {
  if (c < 0 || c >= 4) return;
  int N = nr->N[c];
  if (N <= 0) return;
  int a = nr->a, z = nr->z, fade = nr->fade;

  /* 1. Stage 0 delta HD[c] for c < 2 (p = first_w .. np0[c]-1, bs = 128) */
  if (c < 2 && nr->d_nparts[c] > 0) {
    for (int p = nr->first_w; p < nr->np0[c]; p++) {
      int k0 = p * B, k1 = k0 + B;
      if (k0 >= part_start && k1 <= part_start + bs) {
        int off0 = k0 - part_start;
        for (int i = 0; i < B; i++) {
          int n = k0 + i;
          double sL = (n < N) ? (double)irL[off0 + i] : 0.0;
          double sR = (n < N) ? (double)irR[off0 + i] : 0.0;
          double w = (z > a) ? (double)(n - a) / (double)(z - a) : (n >= a ? 1.0 : 0.0);
          if (w < 0.0) w = 0.0; if (w > 1.0) w = 1.0;
          double g;
          if (p < 8) {
            /* Inside Stage 0 (0..1023): subtract D * (S * w) */
            g = -w;
          } else {
            /* Past Stage 0 (>= 1024): add D * (S * (1 - w)) for n < z */
            g = (n < z) ? (1.0 - w) : 0.0;
          }
          g_r0[i] = (float)(sL * g);
          g_i0[i] = (float)(sR * g);
        }
        fft256_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
        unpack_pair_to_H4(256, g_r0, g_i0, nr->HD[c] + (size_t)(p - nr->first_w) * NEAR_S0_HS);
      }
    }
  }

  /* 2. Stage 1 delta HV[c] for c = 0..3 (p = s1_first_p[c] .. s1_first_p[c]+s1_nparts[c]-1, bs = 512) */
  if (nr->s1_nparts[c] > 0) {
    int nst1 = fft_num_stages(1024); /* 5 */
    for (int pi = 0; pi < nr->s1_nparts[c]; pi++) {
      int p = nr->s1_first_p[c] + pi;
      int k0 = 1024 + p * 512, k1 = k0 + 512;
      if (k0 >= part_start && k1 <= part_start + bs) {
        int off0 = k0 - part_start;
        for (int i = 0; i < 512; i++) {
          int n = k0 + i;
          double sL = (double)irL[off0 + i];
          double sR = (double)irR[off0 + i];
          double f = (fade > 0) ? (double)(N - n) / (double)fade : 1.0;
          if (f > 1.0) f = 1.0; if (f < 0.0) f = 0.0;
          double p2_w = (n < N) ? f : 0.0;
          double g = (p < 6) ? (p2_w - 1.0) : p2_w;
          g_r0[i] = (float)(sL * g);
          g_i0[i] = (float)(sR * g);
        }
        for (int k = 0; k < nst1; k++) {
          fft_exec_stage_slice(1024, k, 0, k == 0, g_r0, g_i0, g_r1, g_i1, 0, 1);
        }
        unpack_pair_to_H4(1024, (nst1 & 1) ? g_r1 : g_r0, (nst1 & 1) ? g_i1 : g_i0,
                          nr->HV[c] + (size_t)pi * NEAR_S1_HS);
      }
    }
  }
}

static void near_mark_piece_have(NearRoom *nr, int c, int part_start, int bs) {
  if (c < 0 || c >= 4 || nr->N[c] <= 0) return;
  if (c < 2 && nr->d_nparts[c] > 0) {
    for (int p = nr->first_w; p < nr->np0[c]; p++) {
      int k0 = p * B, k1 = k0 + B;
      if (k0 >= part_start && k1 <= part_start + bs) nr->d_have[c][p - nr->first_w] = 1;
    }
  }
  if (nr->s1_nparts[c] > 0) {
    for (int pi = 0; pi < nr->s1_nparts[c]; pi++) {
      int p = nr->s1_first_p[c] + pi;
      int k0 = 1024 + p * 512, k1 = k0 + 512;
      if (k0 >= part_start && k1 <= part_start + bs) nr->s1_have[c][pi] = 1;
    }
  }
}

API int room_load_step(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
  if (r->pairs > 1 && r->pick > 0) return room_load_step(r->kin[r->pick - 1]);
  load_advance(r);
  if (r->ld.s >= r->n_stages) return 0;
  r->loaded_any = 1;
  Stage *st = &r->st[r->ld.s];
  int c = r->ld.c, p = r->ld.q - st->first_p[c], ns = st->ns, bs = st->bs;
  int part_start = st->o_start + r->ld.q * bs - ((c == 4) ? r->delay : 0);
  int nst = fft_num_stages(ns), nsub = load_substeps_for_ns(ns), sub = r->ld.sub_step;
  if (nsub > 1) { while (l_who >= 0 && l_who != id) room_load_step(l_who); l_who = id; }
  float *r0 = nsub > 1 ? l_r0 : g_r0, *i0 = nsub > 1 ? l_i0 : g_i0, *r1 = nsub > 1 ? l_r1 : g_r1, *i1 = nsub > 1 ? l_i1 : g_i1;
  if (sub == 0) {
    memcpy(r0, ir_in, (size_t)bs * sizeof(float));
    memcpy(i0, ir_in + bs, (size_t)bs * sizeof(float));
    if (r->near && c < 4 && nsub > 1) near_load_piece(r->near, c, part_start, bs, ir_in, ir_in + bs);
  }
  for (int k = nst * sub / nsub; k < nst * (sub + 1) / nsub; k++) fft_exec_stage_slice(ns, k, 0, k == 0, r0, i0, r1, i1, 0, 1);
  r->ld.total_steps--;
  if (++r->ld.sub_step >= nsub) {
    unpack_pair_to_H4(ns, nst & 1 ? r1 : r0, nst & 1 ? i1 : i0, st->H[c] + (size_t)p * st->hs);
    if (r->near && c < 4) {
      if (nsub == 1) near_load_piece(r->near, c, part_start, bs, ir_in, ir_in + bs);
      near_mark_piece_have(r->near, c, part_start, bs);
    }
    r->ld.sub_step = 0; st->have[c]++; r->ld.c++; if (l_who == id) l_who = -1;
    load_advance(r);
  }
  return r->ld.total_steps;
}

/* Would the next block want a piece that isn't in yet? Then it has to be taken in first. Rooms keep different times, so that their work doesn't all fall together, and one that has just been made can want its first pieces at once */
API int room_need(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id]; const Room *own = r->lead ? &rooms[r->lead - 1] : r;   /* own: whose inputs these are */
  for (int k = 1; k < r->pairs; k++) if (room_need(r->kin[k - 1])) return 1;
  for (int s = 0; s < r->n_stages; s++) {
    const Stage *st = &r->st[s], *of = &own->st[s];
    if (!st->active || ((own->blk + st->phase_off) & (uint32_t)(st->ks - 1) && s)) continue;
    for (int c = 0; c < 5; c++) for (int p = st->have[c]; p < st->nparts[c]; p++) {
      int back = st->first_p[c] + p, slot = of->fdl_wr[c] - back;
      if (back == 0 ? s == 0 || of->ready_nz[c] : of->fnz[c][slot < 0 ? slot + st->fdl_len[c] : slot]) return 1;
    }
  }
  if (r->near && own->near) {
    const NearRoom *nr = r->near, *of = own->near;
    /* Stage 0 delta D[0..1] */
    if (of->d_mem) {
      for (int c = 0; c < 2; c++) {
        int np = nr->d_nparts[c];
        for (int pi = 0; pi < np; pi++) {
          if (nr->d_have[c][pi]) continue;
          if (pi == 0) {
            if (of->d_ring_len == 0 || of->d_ring_nz[c][of->d_ring_wr]) return 1;
          } else {
            int slot = of->d_wr[c] - pi; if (slot < 0) slot += np;
            if (of->d_fnz[c][slot]) return 1;
          }
        }
      }
    }
    /* Stage 1 delta V[0..3] (checked on Stage 1 sub == 0) */
    const Stage *st1 = &own->st[1];
    if (st1->active && ((own->blk + st1->phase_off) & (uint32_t)(st1->ks - 1)) == 0) {
      for (int c = 0; c < 4; c++) {
        int np = nr->s1_nparts[c];
        if (np == 0) continue;
        int rd = of->v_ring_wr[c] + 1; if (rd >= nr->v_ring_len[c]) rd = 0;
        for (int pi = 0; pi < np; pi++) {
          if (nr->s1_have[c][pi]) continue;
          if (pi == 0) {
            if (of->v_ring_nz[c][rd]) return 1;
          } else {
            int slot = of->v_wr[c] - pi; if (slot < 0) slot += np;
            if (of->v_fnz[c][slot]) return 1;
          }
        }
      }
    }
  }
  return 0;
}

/* ---- Stage 0 (B=128, N=256, zero latency) ---- */
static void run_stage0(Room *r, int nz_mask) {
  Stage *st = &r->st[0];
  if (!st->active || ((nz_mask & st->chan_mask) == 0 && st->fdl_nz_cnt == 0 && !r->s0_tail_nz)) {
    memset(out, 0, sizeof(out));
    return;
  }
  int act[5], n_act = 0;
  for (int c = 0; c < 5; c++) {
    if (st->nparts[c] == 0) continue;
    int wr = st->fdl_wr[c];
    if (nz_mask & (1 << c)) { set_fnz(st, c, wr, 1); act[n_act++] = c; }
    else                    { set_fnz(st, c, wr, 0); }
  }
  int i = 0;
  while (i + 1 < n_act) {
    int c0 = act[i], c1 = act[i + 1];
    memcpy(g_r0, in + c0 * B, B * sizeof(float));
    memcpy(g_i0, in + c1 * B, B * sizeof(float));
    fft256_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
    unpack_pair_range(256, g_r0, g_i0,
                      st->F[c0] + (size_t)st->fdl_wr[c0] * st->fs,
                      st->F[c1] + (size_t)st->fdl_wr[c1] * st->fs, 0, st->gs);
    i += 2;
  }
  if (i < n_act) {
    int c0 = act[i];
    pack_real_evenodd(256, in + c0 * B, g_r0, g_i0);
    fft128_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
    unpack_single_range(256, g_r0, g_i0,
                        st->F[c0] + (size_t)st->fdl_wr[c0] * st->fs, 0, 64);
  }
  const X4 **aF = st->act_F; const H4 **aH = st->act_H;
  int na = 0;
  if (st->fdl_nz_cnt > 0) {
    for (int c = 0; c < 5; c++) {
      int np = st->nparts[c];
      if (np == 0) continue;
      int wr = st->fdl_wr[c], flen = st->fdl_len[c], fp = st->first_p[c];
      const unsigned char *fnz = st->fnz[c];
      for (int p = 0; p < np; p++) {
        int slot = wr - (fp + p);
        if (slot < 0) slot += flen;
        if (fnz[slot] && p < st->have[c]) {
          aF[na] = st->F[c] + (size_t)slot * st->fs;
          aH[na] = st->H[c] + (size_t)p * st->hs;
          na++;
        }
      }
      int nwr = wr + 1; if (nwr >= flen) nwr = 0;
      st->fdl_wr[c] = nwr;
    }
  }
  if (na > 0) {
    mac_multi_pack(aF, aH, na, 256, g_r0, g_i0, 0, st->gs);
    fft256_fast(g_r0, g_i0, g_r1, g_i1, 1, 0);
    for (int n = 0; n < B; n += 4) {
      S4(out + n,         L4(g_r0 + n) + L4(r->s0_tailL + n));
      S4(out + B + n,     L4(g_i0 + n) + L4(r->s0_tailR + n));
      S4(r->s0_tailL + n, L4(g_r0 + B + n));
      S4(r->s0_tailR + n, L4(g_i0 + B + n));
    }
    r->s0_tail_nz = 1;
  } else if (r->s0_tail_nz) {
    memcpy(out, r->s0_tailL, B * sizeof(float));
    memcpy(out + B, r->s0_tailR, B * sizeof(float));
    memset(r->s0_tailL, 0, B * sizeof(float));
    memset(r->s0_tailR, 0, B * sizeof(float));
    r->s0_tail_nz = 0;
  } else {
    memset(out, 0, sizeof(out));
  }
}

/* ---- Non-uniform stage (s >= 1, ks >= 2) ---- */
static void stage_step_fwd_ops(Stage *st, int prev_buf, int target_ops) {
  int ns = st->ns, sl = st->fft_sl, usl = st->pack_sl;
  float *r0 = st->wr0, *i0 = st->wi0, *r1 = st->wr1, *i1 = st->wi1;
  while (st->fwd_ops_done < target_ops && st->fwd_job_idx < st->n_fwd_jobs) {
    int c0 = st->fwd_c0[st->fwd_job_idx];
    int c1 = st->fwd_c1[st->fwd_job_idx];
    int is_pair = (c1 >= 0);
    int fft_n = is_pair ? ns : (ns >> 1);
    int nst = fft_num_stages(fft_n);
    int fft_ops = nst * sl;
    int op = st->fwd_op_in_job;
    if (op == 0) {
      if (is_pair) {
        memcpy(r0, st->in_buf[prev_buf][c0], (size_t)st->bs * sizeof(float));
        memcpy(i0, st->in_buf[prev_buf][c1], (size_t)st->bs * sizeof(float));
      } else {
        pack_real_evenodd(ns, st->in_buf[prev_buf][c0], r0, i0);
      }
    }
    if (op < fft_ops) {
      int st_i = op / sl;
      int sl_i = op - st_i * sl;
      fft_exec_stage_slice(fft_n, st_i, 0, (st_i == 0), r0, i0, r1, i1, sl_i, sl);
    } else {
      int ui = op - fft_ops;
      const float *rr = (nst & 1) ? r1 : r0;
      const float *ri = (nst & 1) ? i1 : i0;
      if (is_pair) {
        int g0 = (st->gs * ui) / usl;
        int g1 = (st->gs * (ui + 1)) / usl;
        unpack_pair_range(ns, rr, ri,
                          st->F[c0] + (size_t)st->fdl_wr[c0] * st->fs,
                          st->F[c1] + (size_t)st->fdl_wr[c1] * st->fs, g0, g1);
      } else {
        int q = ns >> 2;
        int q0 = ((q >> 2) * ui / usl) << 2;
        int q1 = ((q >> 2) * (ui + 1)) / usl << 2;
        unpack_single_range(ns, rr, ri,
                            st->F[c0] + (size_t)st->fdl_wr[c0] * st->fs, q0, q1);
      }
    }
    st->fwd_op_in_job++;
    st->fwd_ops_done++;
    if (st->fwd_op_in_job >= fft_ops + usl) {
      st->fwd_job_idx++;
      st->fwd_op_in_job = 0;
    }
  }
}

static void stage_step_inv_ops(Stage *st, uint32_t dst_blk0, int target_ops) {
  int ns = st->ns, sl = st->fft_sl, osl = st->ola_sl;
  int nst = fft_num_stages(ns);
  int fft_ops = nst * sl;
  int or_blks = st->out_ring_blks;
  while (st->inv_ops_done < target_ops) {
    int op = st->inv_op_idx;
    if (op < fft_ops) {
      int st_i = op / sl;
      int sl_i = op - st_i * sl;
      fft_exec_stage_slice(ns, st_i, 1, 0, st->wr1, st->wi1, st->wr0, st->wi0, sl_i, sl);
    } else {
      int oi = op - fft_ops;
      const float *ar = (nst & 1) ? st->wr0 : st->wr1;
      const float *ai = (nst & 1) ? st->wi0 : st->wi1;
      int j0 = (st->ks * oi) / osl;
      int j1 = (st->ks * (oi + 1)) / osl;
      for (int j = j0; j < j1; j++) {
        int slot = (int)((dst_blk0 + (uint32_t)j) % (uint32_t)or_blks);
        float *dL = st->out_ring_L + slot * B;
        float *dR = st->out_ring_R + slot * B;
        const float *sL = ar + j * B, *sR = ai + j * B;
        float *tL = st->ola_L + j * B, *tR = st->ola_R + j * B;
        for (int n = 0; n < B; n += 4) {
          S4(dL + n, L4(sL + n) + L4(tL + n));
          S4(dR + n, L4(sR + n) + L4(tR + n));
          S4(tL + n, L4(sL + st->bs + n));
          S4(tR + n, L4(sR + st->bs + n));
        }
        set_oring_nz(st, slot, 1);
      }
      st->ola_nz = 1;
    }
    st->inv_op_idx++;
    st->inv_ops_done++;
  }
}

static void run_stage_large(Room *r, Stage *st, int nz_mask) {
  Stage *own = r->lead ? &rooms[r->lead - 1].st[st - r->st] : 0;   /* whose inputs these are, when they are not its own */
  int stage_in_nz = nz_mask & st->chan_mask;
  if (!stage_in_nz && stage_is_idle(st) && (!own || stage_is_idle(own))) return;

  uint32_t blk_s = r->blk + st->phase_off;
  int ks = st->ks;
  int sub = (int)(blk_s & (uint32_t)(ks - 1));
  int cur = (int)((blk_s >> st->log2_ks) & 1u);
  int prev = cur ^ 1;
  uint32_t dst_blk0 = (blk_s - (uint32_t)sub) + (uint32_t)(st->o_blk - ks);

  /* Step A: Read output block for `blk_s` from out_ring and add to `out` */
  if (st->out_ring_cnt > 0) {
    int ridx = (int)(blk_s % (uint32_t)st->out_ring_blks);
    if (st->out_ring_nz[ridx]) {
      const float *srcL = st->out_ring_L + ridx * B;
      const float *srcR = st->out_ring_R + ridx * B;
      for (int n = 0; n < B; n += 4) {
        S4(out + n,     L4(out + n) + L4(srcL + n));
        S4(out + B + n, L4(out + B + n) + L4(srcR + n));
      }
      set_oring_nz(st, ridx, 0);
    }
  }

  /* Step B: Scheduled micro-ops for `sub` */
  if (sub == 0) {
    int act[5], n_act = 0;
    for (int c = 0; c < 5; c++) {
      if (st->nparts[c] == 0) continue;
      int wr = st->fdl_wr[c];
      if (own) continue;
      if (st->ready_nz[c]) { set_fnz(st, c, wr, 1); act[n_act++] = c; }
      else                 { set_fnz(st, c, wr, 0); }
    }
    if (own) st->fdl_nz_cnt = own->fdl_nz_cnt;
    st->n_fwd_jobs = 0;
    int ai = 0;
    while (ai + 1 < n_act) {
      st->fwd_c0[st->n_fwd_jobs] = act[ai];
      st->fwd_c1[st->n_fwd_jobs] = act[ai + 1];
      st->n_fwd_jobs++; ai += 2;
    }
    if (ai < n_act) {
      st->fwd_c0[st->n_fwd_jobs] = act[ai];
      st->fwd_c1[st->n_fwd_jobs] = -1;
      st->n_fwd_jobs++;
    }
    int na = 0;
    if (st->fdl_nz_cnt > 0) {
      for (int c = 0; c < 5; c++) {
        int np = st->nparts[c];
        if (np == 0) continue;
        int wr = st->fdl_wr[c], flen = st->fdl_len[c], fp = st->first_p[c];
        const unsigned char *fnz = st->fnz[c];
        for (int p = 0; p < np; p++) {
          int slot = wr - (fp + p);
          if (slot < 0) slot += flen;
          if (fnz[slot] && p < st->have[c]) {
            st->act_F[na] = st->F[c] + (size_t)slot * st->fs;
            st->act_H[na] = st->H[c] + (size_t)p * st->hs;
            na++;
          }
        }
      }
    }
    st->n_act_mac = na;
    st->cycle_has_mac = (na > 0);
    st->fwd_job_idx = 0; st->fwd_op_in_job = 0; st->fwd_ops_done = 0;
    st->inv_op_idx = 0;  st->inv_ops_done = 0;
    st->mac_g_done = 0;

    int sl  = (st->ns >= 32768) ? 16 : (st->ns >= 16384) ? 8 : (st->ns >= 8192) ? 4 : (st->ns >= 4096) ? 2 : 1;
    int psl = (st->ns >= 32768) ? 4  : (st->ns >= 16384) ? 2 : 1;
    int osl = (st->bs >= 16384) ? 4  : (st->bs >= 8192)  ? 2 : 1;
    st->fft_sl = sl; st->pack_sl = psl; st->ola_sl = osl;

    int fwd_ops = 0;
    for (int j = 0; j < st->n_fwd_jobs; j++) {
      int fn = (st->fwd_c1[j] >= 0) ? st->ns : (st->ns >> 1);
      fwd_ops += fft_num_stages(fn) * sl + psl;
    }
    st->total_fwd_ops = fwd_ops;
    st->total_inv_ops = st->cycle_has_mac ? (fft_num_stages(st->ns) * sl + osl) : 0;

    if (ks == 2) {
      st->k_fwd_end = 1;
      st->k_inv_start = 1;
    } else {
      /* Calibrated cost weights (in units of 1 Stockham stage): MAC ~ 1.15 * na, FFT stage ~ 1.0 */
      double w_fwd = 0.0;
      for (int j = 0; j < st->n_fwd_jobs; j++) {
        double fn = (st->fwd_c1[j] >= 0) ? 1.0 : 0.5;
        w_fwd += fn * (double)fft_num_stages(st->ns) * 1.0 + 0.35;
      }
      double w_inv = st->cycle_has_mac ? ((double)fft_num_stages(st->ns) * 1.0 + 0.85) : 0.0;
      double w_mac = (double)na * 1.15;
      double w_tot = w_fwd + w_inv + w_mac;
      int kf = 0, ki = 0;
      if (w_tot > 0.0) {
        if (fwd_ops > 0) {
          kf = (int)floor(ks * (w_fwd / w_tot) + 0.5);
          if (kf < 1) kf = 1;
          if (kf > fwd_ops) kf = fwd_ops;
        }
        if (st->cycle_has_mac) {
          ki = (int)floor(ks * (w_inv / w_tot) + 0.5);
          if (ki < osl) ki = osl;
          if (ki > st->total_inv_ops) ki = st->total_inv_ops;
        }
        int min_mac = st->cycle_has_mac ? 1 : 0;
        while (kf + ki + min_mac > ks) {
          if (kf >= ki && kf > 1) kf--;
          else if (ki > 1) ki--;
          else break;
        }
      }
      if (own) { kf = own->k_fwd_end; if (kf > ks - ki - 1) ki = ks - kf - 1; }   /* its inputs are ready when the first one has seen to them */
      st->k_fwd_end = kf;
      st->k_inv_start = ks - ki;
    }
  }

  if (ks == 2) {
    if (sub == 0) {
      if (st->total_fwd_ops > 0) stage_step_fwd_ops(st, prev, st->total_fwd_ops);
      if (st->cycle_has_mac) {
        int g_split = 0;
        if (st->n_fwd_jobs < 2) g_split = st->gs / 2;
        else if (st->n_act_mac > 10) g_split = (st->gs * (st->n_act_mac - 10)) / (2 * st->n_act_mac);
        if (g_split > 0) {
          mac_multi_pack(st->act_F, st->act_H, st->n_act_mac, st->ns, st->wr1, st->wi1, 0, g_split);
          st->mac_g_done = g_split;
        }
      }
    } else {
      if (st->cycle_has_mac) {
        mac_multi_pack(st->act_F, st->act_H, st->n_act_mac, st->ns, st->wr1, st->wi1, st->mac_g_done, st->gs);
        st->mac_g_done = st->gs;
        stage_step_inv_ops(st, dst_blk0, st->total_inv_ops);
      } else if (st->ola_nz) {
        int or_blks = st->out_ring_blks;
        for (int j = 0; j < ks; j++) {
          int slot = (int)((dst_blk0 + (uint32_t)j) % (uint32_t)or_blks);
          memcpy(st->out_ring_L + slot * B, st->ola_L + j * B, B * sizeof(float));
          memcpy(st->out_ring_R + slot * B, st->ola_R + j * B, B * sizeof(float));
          set_oring_nz(st, slot, 1);
        }
        memset(st->ola_L, 0, (size_t)st->bs * sizeof(float));
        memset(st->ola_R, 0, (size_t)st->bs * sizeof(float));
        st->ola_nz = 0;
      }
    }
  } else {
    int kf = st->k_fwd_end;
    int ki_start = st->k_inv_start;
    if (sub < kf && st->total_fwd_ops > 0) {
      int target = (st->total_fwd_ops * (sub + 1)) / kf;
      stage_step_fwd_ops(st, prev, target);
    }
    if (st->cycle_has_mac && sub >= kf && sub < ki_start) {
      int m_steps = ki_start - kf;
      int m_idx = sub - kf;
      int g1 = (st->gs * (m_idx + 1)) / m_steps;
      if (g1 > st->mac_g_done) {
        mac_multi_pack(st->act_F, st->act_H, st->n_act_mac, st->ns, st->wr1, st->wi1, st->mac_g_done, g1);
        st->mac_g_done = g1;
      }
    }
    if (st->cycle_has_mac && sub >= ki_start) {
      int ki = ks - ki_start;
      int i_idx = sub - ki_start;
      int target = (st->total_inv_ops * (i_idx + 1)) / ki;
      int pre_ola = st->total_inv_ops - st->ola_sl;
      int steps_left = (ks - 1) - sub;
      if (steps_left >= st->ola_sl && target > pre_ola) target = pre_ola;
      else if (steps_left < st->ola_sl) {
        int max_allowed = st->total_inv_ops - steps_left;
        if (target > max_allowed) target = max_allowed;
        if (steps_left == 0) target = st->total_inv_ops;
      }
      stage_step_inv_ops(st, dst_blk0, target);
    } else if (!st->cycle_has_mac && st->ola_nz && sub == ks - 1) {
      int or_blks = st->out_ring_blks;
      for (int j = 0; j < ks; j++) {
        int slot = (int)((dst_blk0 + (uint32_t)j) % (uint32_t)or_blks);
        memcpy(st->out_ring_L + slot * B, st->ola_L + j * B, B * sizeof(float));
        memcpy(st->out_ring_R + slot * B, st->ola_R + j * B, B * sizeof(float));
        set_oring_nz(st, slot, 1);
      }
      memset(st->ola_L, 0, (size_t)st->bs * sizeof(float));
      memset(st->ola_R, 0, (size_t)st->bs * sizeof(float));
      st->ola_nz = 0;
    }
  }

  /* End of cycle: clear cycle state and advance FDL write pointers */
  if (sub == ks - 1) {
    st->cycle_has_mac = 0;
    st->total_fwd_ops = 0;
    st->total_inv_ops = 0;
    for (int c = 0; c < 5; c++) {
      if (st->fdl_len[c] == 0) continue;
      int nwr = st->fdl_wr[c] + 1;
      if (nwr >= st->fdl_len[c]) nwr = 0;
      st->fdl_wr[c] = nwr;
    }
  }

  /* Step C: Accumulate current 128-sample input into in_buf[cur] with lazy silence zeroing */
  if (!own && (stage_in_nz || st->acc_dirty_cnt > 0 || (sub == ks - 1 && st->ready_nz_cnt > 0))) {
    for (int c = 0; c < 5; c++) {
      if (st->nparts[c] == 0) continue;
      float *dst = st->in_buf[cur][c];
      if (nz_mask & (1 << c)) {
        if (!st->acc_dirty[c]) {
          if (sub > 0) memset(dst, 0, (size_t)(sub * B) * sizeof(float));
          st->acc_dirty[c] = 1;
          st->acc_dirty_cnt++;
        }
        memcpy(dst + sub * B, in + c * B, B * sizeof(float));
      } else if (st->acc_dirty[c]) {
        memset(dst + sub * B, 0, B * sizeof(float));
      }
      if (sub == ks - 1) {
        unsigned char new_r = st->acc_dirty[c];
        if (st->ready_nz[c] != new_r) {
          st->ready_nz[c] = new_r;
          st->ready_nz_cnt += new_r ? 1 : -1;
        }
        if (st->acc_dirty[c]) {
          st->acc_dirty[c] = 0;
          st->acc_dirty_cnt--;
        }
      }
    }
  }
}

static int near_ms(int t_ms, int sr) {
  return (int)floor((double)t_ms * (double)sr / 1000.0 + 0.5);
}

API int near_open(int id, int sr_hz) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id]; const int lead = r->lead;
  if (r->near || r->loaded_any || sr_hz < 8000 || sr_hz > 384000) return 0;

  int ms95 = near_ms(95, sr_hz);
  int a = near_ms(16, sr_hz);
  int z = near_ms(24, sr_hz);
  int fade = near_ms(25, sr_hz);
  int first_w = a / B;

  int N[4], np0[2], d_nparts[2];
  int s1_first_p[4], s1_nparts[4], v_ring_len[4];
  int v_all = 0;
  size_t need = (sizeof(NearRoom) + 15u) & ~(size_t)15u;

  for (int c = 0; c < 4; c++) {
    N[c] = r->len[c] < ms95 ? r->len[c] : ms95;
    if (c < 2) {
      int n0 = N[c] < z ? N[c] : z;
      np0[c] = n0 > 0 ? (n0 + B - 1) / B : 0;
      d_nparts[c] = (np0[c] > first_w) ? (np0[c] - first_w) : 0;
      if (d_nparts[c] > 0) {
        need += (size_t)d_nparts[c] * NEAR_S0_HS * sizeof(H4);
        need += ((size_t)d_nparts[c] + 15u) & ~(size_t)15u;  /* d_have */
      }
    }
    if (N[c] > 1024) {
      int fade_start = N[c] - fade;
      int fp = (fade_start > 1024) ? ((fade_start - 1024) / 512) : 0;
      int lp = (N[c] - 1 - 1024) / 512;
      int s1_end = r->len[c] < 4096 ? r->len[c] : 4096;
      if (s1_end > N[c]) {
        int lp2 = (s1_end - 1 - 1024) / 512;
        if (lp2 > lp) lp = lp2;
      }
      s1_first_p[c] = fp;
      s1_nparts[c] = lp - fp + 1;
      v_ring_len[c] = fp + 2;
      v_all += s1_nparts[c];
      need += (size_t)s1_nparts[c] * NEAR_S1_HS * sizeof(H4);
      if (!lead) {
        need += (size_t)s1_nparts[c] * NEAR_S1_FS * sizeof(X4);
        need += (size_t)v_ring_len[c] * 512u * sizeof(float);
        need += ((size_t)s1_nparts[c] + 15u) & ~(size_t)15u;  /* v_fnz */
        need += ((size_t)v_ring_len[c] + 15u) & ~(size_t)15u; /* v_ring_nz */
        need += ((size_t)v_ring_len[c] + 15u) & ~(size_t)15u; /* v_ring_same */
      }
      need += ((size_t)s1_nparts[c] + 15u) & ~(size_t)15u;  /* s1_have */
    } else {
      s1_first_p[c] = 0;
      s1_nparts[c] = 0;
      v_ring_len[c] = 0;
    }
  }
  int s1_all = r->st[1].all + v_all;
  if (s1_all > 0) {
    need += ((size_t)s1_all * 2u * sizeof(void *) + 15u) & ~(size_t)15u;
  }

  size_t charged = 0;
  void *mem = pool_alloc(need, &charged);
  if (!mem) return 0;
  memset(mem, 0, need);

  NearRoom *nr = (NearRoom *)mem;
  unsigned char *p = (unsigned char *)mem + ((sizeof(NearRoom) + 15u) & ~(size_t)15u);

  nr->sr = sr_hz;
  nr->a = a; nr->z = z; nr->fade = fade; nr->ms95 = ms95;
  nr->first_w = first_w;
  nr->d_ring_len = first_w;
  nr->s1_all = s1_all;
  nr->decay128 = exp(-128.0 / (NEAR_TAU * (double)sr_hz));
  for (int n = 0; n < B; n++) nr->decay_tab[n] = (float)exp(-(double)n / (NEAR_TAU * (double)sr_hz));
  double wlo = 2.0 * PI_D * 500.0 / (double)sr_hz;
  double whi = 2.0 * PI_D * 2000.0 / (double)sr_hz;
  nr->cw_lo = cos(wlo); nr->sw_lo = sin(wlo);
  nr->cw_hi = cos(whi); nr->sw_hi = sin(whi);
  nr->g_lo_base = tan(PI_D * 500.0 / (double)sr_hz);
  nr->g_hi_base = tan(PI_D * 2000.0 / (double)sr_hz);

  if (s1_all > 0) {
    nr->s1_act_F = (const X4 **)p;
    nr->s1_act_H = (const H4 **)p + s1_all;
    p += ((size_t)s1_all * 2u * sizeof(void *) + 15u) & ~(size_t)15u;
  }
  for (int c = 0; c < 4; c++) {
    nr->N[c] = N[c];
    if (c < 2) {
      nr->np0[c] = np0[c];
      nr->d_nparts[c] = d_nparts[c];
      if (d_nparts[c] > 0) {
        nr->HD[c] = (H4 *)p;     p += (size_t)d_nparts[c] * NEAR_S0_HS * sizeof(H4);
        nr->d_have[c] = p;       p += ((size_t)d_nparts[c] + 15u) & ~(size_t)15u;
      }
    }
    nr->s1_first_p[c] = s1_first_p[c];
    nr->s1_nparts[c] = s1_nparts[c];
    nr->v_ring_len[c] = v_ring_len[c];
    if (s1_nparts[c] > 0) {
      nr->HV[c] = (H4 *)p;          p += (size_t)s1_nparts[c] * NEAR_S1_HS * sizeof(H4);
      if (!lead) {
        nr->FV[c] = (X4 *)p;          p += (size_t)s1_nparts[c] * NEAR_S1_FS * sizeof(X4);
        nr->v_ring[c] = (float *)p;   p += (size_t)v_ring_len[c] * 512u * sizeof(float);
        nr->v_fnz[c] = p;             p += ((size_t)s1_nparts[c] + 15u) & ~(size_t)15u;
        nr->v_ring_nz[c] = p;         p += ((size_t)v_ring_len[c] + 15u) & ~(size_t)15u;
        nr->v_ring_same[c] = p;       p += ((size_t)v_ring_len[c] + 15u) & ~(size_t)15u;
      }
      nr->s1_have[c] = p;           p += ((size_t)s1_nparts[c] + 15u) & ~(size_t)15u;
    }
  }

  r->near = nr;
  r->near_bytes = charged;
  r->bytes += charged;
  for (int k = 1; k < r->pairs; k++) if (!near_open(r->kin[k - 1], sr_hz)) { near_close(id); return 0; }
  return 1;
}

static int near_ensure_d_mem(Room *r, NearRoom *nr) {
  if (nr->d_mem) return 1;
  if (nr->d_nparts[0] == 0 && nr->d_nparts[1] == 0) return 1;
  size_t need = 0;
  for (int c = 0; c < 2; c++) {
    if (nr->d_nparts[c] == 0) continue;
    need += (size_t)nr->d_nparts[c] * NEAR_S0_FS * sizeof(X4);
    need += ((size_t)nr->d_nparts[c] + 15u) & ~(size_t)15u; /* d_fnz */
    if (nr->d_ring_len > 0) {
      need += (size_t)nr->d_ring_len * B * sizeof(float);
      need += ((size_t)nr->d_ring_len + 15u) & ~(size_t)15u; /* d_ring_nz */
    }
  }
  size_t charged = 0;
  void *mem = pool_alloc(need, &charged);
  if (!mem) return 0;
  memset(mem, 0, need);
  unsigned char *p = (unsigned char *)mem;
  for (int c = 0; c < 2; c++) {
    if (nr->d_nparts[c] == 0) continue;
    nr->FD[c] = (X4 *)p;        p += (size_t)nr->d_nparts[c] * NEAR_S0_FS * sizeof(X4);
    nr->d_fnz[c] = p;           p += ((size_t)nr->d_nparts[c] + 15u) & ~(size_t)15u;
    if (nr->d_ring_len > 0) {
      nr->d_ring[c] = (float *)p; p += (size_t)nr->d_ring_len * B * sizeof(float);
      nr->d_ring_nz[c] = p;       p += ((size_t)nr->d_ring_len + 15u) & ~(size_t)15u;
    }
  }
  nr->d_mem = mem;
  nr->d_bytes = charged;
  r->near_bytes += charged;
  r->bytes += charged;
  return 1;
}

API void near_close(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return;
  Room *r = &rooms[id];
  for (int k = 1; k < r->pairs; k++) near_close(r->kin[k - 1]);
  if (!r->near) return;
  if (g_bq.cnt) flush_band_queue();
  for (int s = 0; s < MAX_SOUNDS; s++) {
    if (n_sounds[s].used && n_sounds[s].room == id) {
      memset(&n_sounds[s], 0, sizeof(NearSound));
    }
  }
  if (r->near->d_mem) pool_free(r->near->d_mem);
  pool_free(r->near);
  r->bytes -= r->near_bytes;
  r->near = 0;
  r->near_bytes = 0;
}

API int sound_open(int room, int mine) {
  if (room < 0 || room >= MAX_ROOMS || !rooms[room].used || !rooms[room].near) return -1;
  if (mine && !near_ensure_d_mem(&rooms[room], rooms[room].near)) return -1;
  for (int i = 0; i < MAX_SOUNDS; i++) {
    if (!n_sounds[i].used) {
      NearSound *s = &n_sounds[i];
      memset(s, 0, sizeof(*s));
      s->used = 1;
      s->room = room;
      s->mine = mine ? 1 : 0;
      s->tgt[6] = 1.0;
      s->tgt[9] = 1.0;
      s->dirty_coef = 0x0F;
      s->dirty_pan = 0x03;
      return i;
    }
  }
  return -1;
}

API void sound_close(int s) {
  if (s < 0 || s >= MAX_SOUNDS || !n_sounds[s].used) return;
  if (n_sounds[s].queued) flush_band_queue();
  memset(&n_sounds[s], 0, sizeof(NearSound));
}

API void sound_set(int s, int which, float value, int snap) {
  if (s < 0 || s >= MAX_SOUNDS || !n_sounds[s].used) return;
  if (which < 0 || which >= 10) return;
  NearSound *sn = &n_sounds[s];
  if (sn->queued) flush_band_queue();
  if (snap) {
    sn->tgt[which] = (double)value;
    sn->dif[which] = 0.0;
    sn->moving &= (uint16_t)~(1u << which);
  } else {
    double cur = sn->tgt[which] + sn->dif[which];
    sn->tgt[which] = (double)value;
    double d = cur - sn->tgt[which];
    if (fabs(d) <= 1e-12 * (fabs(sn->tgt[which]) + 1.0)) {
      sn->dif[which] = 0.0;
      sn->moving &= (uint16_t)~(1u << which);
    } else {
      sn->dif[which] = d;
      sn->moving |= (uint16_t)(1u << which);
    }
  }
  if (which == 4) sn->dirty_coef |= 1;
  else if (which == 5) sn->dirty_coef |= 2;
  else if (which == 7) sn->dirty_coef |= 4;
  else if (which == 8) sn->dirty_coef |= 8;
  else if (which == 1) sn->dirty_pan |= 1;
  else if (which == 3) sn->dirty_pan |= 2;
}

static inline f4 splat4(float x) {
  return (f4){x, x, x, x};
}

/* ---- The way a ring changes with every step. In a room sound comes from everywhere, and as you walk it gets to you sooner from ahead and later from behind, so what adds up at one place cancels a hand's
   width on. The four starts each stand for sound from some direction, and each is made as much sooner or later as it would be from there. In 41 places 5 cm apart in a real room the ring at 2 kHz has nothing in
   common with itself 5 cm on. It goes into the inputs, so whatever rings already stays as it was ---- */
#define DR_T 12
#define DR_P 128
static _Alignas(16) float dr_k[DR_P + 1][DR_T]; static int dr_made;
static double dr_i0(double x) { double t = 1, s = 1; for (int k = 1; k < 24; k++) { t *= x * x / (4.0 * k * k); s += t; } return s; }
static void dr_make(void) {
  if (dr_made) return; dr_made = 1;
  for (int p = 0; p <= DR_P; p++) { double sum = 0; for (int k = 0; k < DR_T; k++) {
    double u = k - (DR_T / 2 - 1) - (double)p / DR_P, w = u / (DR_T / 2), v = fabs(w) >= 1 ? 1 / dr_i0(5) : dr_i0(5 * sqrt(1 - w * w)) / dr_i0(5), q = M_PI * u;
    dr_k[p][k] = (float)(v * (fabs(q) < 1e-9 ? 1 : sin(q) / q)); sum += dr_k[p][k]; }
    for (int k = 0; k < DR_T; k++) dr_k[p][k] /= (float)sum; }
}
/* four delays in samples, 6 to 57. A room that is still gets them at once */
API void room_drift(int id, float a, float b, float c, float d) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return;
  Room *r = &rooms[id]; const float v[4] = {a, b, c, d}; dr_make();
  for (int i = 0; i < 4; i++) { r->late_to[i] = v[i] < 6 ? 6 : v[i] > DR_H - 7 ? DR_H - 7 : v[i]; if (!r->drift || r->asleep) r->late_now[i] = r->late_by[i] = r->late_to[i]; }
  r->drift = 1;
}
/* y gets b, read d0 to d1 samples late, times g0 to g1. b: the last DR_H samples and then this block. A whole number of samples that stays put needs no working out */
static void dr_add(float *y, const float *b, float d0, float d1, float g0, float g1) {
  const float gs = (g1 - g0) / B; const f4 up = splat4(4 * gs); f4 g = {g0 + gs, g0 + 2 * gs, g0 + 3 * gs, g0 + 4 * gs};
  if (d0 == d1 && d0 == (int)d0) { const float *s = b + DR_H - (int)d0; for (int n = 0; n < B; n += 4) { S4(y + n, L4(y + n) + g * L4(s + n)); g += up; } return; }
  const float step = (d1 - d0) / B; float d = d0;
  for (int n = 0; n < B; n++) {
    d += step; const float at = DR_H + n - d; const int i = (int)at; const float f = (at - i) * DR_P; const int p = (int)f; const f4 u = splat4(f - p);
    const float *k = dr_k[p], *q = dr_k[p + 1], *s = b + i - (DR_T / 2 - 1);
    f4 v = {0, 0, 0, 0}; for (int j = 0; j < DR_T; j += 4) v += (L4(k + j) + u * (L4(q + j) - L4(k + j))) * L4(s + j);
    y[n] += (g0 + gs * (n + 1)) * (v[0] + v[1] + v[2] + v[3]);
  }
}
/* x behind what came before it. Whether there is anything in either */
static int dr_join(float *b, const float *x, float *hist, unsigned char *nz) {
  const int on = is_block_nonzero(x); if (!on && !*nz) return 0;
  memcpy(b, hist, DR_H * sizeof(float)); memcpy(b + DR_H, x, B * sizeof(float));
  memcpy(hist, b + B, DR_H * sizeof(float)); *nz = (unsigned char)is_block_nonzero_n(hist, DR_H); return 1;
}
static int dr_run(float *x, float *hist, unsigned char *nz, float d0, float d1) {
  _Alignas(16) float b[DR_H + B + 16]; if (!dr_join(b, x, hist, nz)) return 0;
  memset(x, 0, B * sizeof(float)); dr_add(x, b, d0, d1, 1, 1); return 1;
}
/* over some 30 ms, evenly, or the sixty steps a second of a game are heard as a buzz round a steady note */
static inline float dr_glide(float now, float *by, float to) { *by += .1f * (to - *by); return fabsf(to - now) < .01f && fabsf(to - *by) < .01f ? to : now + .1f * (*by - now); }
static void drift(Room *r) {
  NearRoom *nr = r->near; if (nr && g_bq.cnt) flush_band_queue();
  for (int i = 0; i < 4; i++) {
    const float d0 = r->late_now[i], d1 = dr_glide(d0, &r->late_by[i], r->late_to[i]);
    if (r->len[i] > 0) dr_run(in + i * B, r->hist[i], &r->hist_nz[i], d0, d1);
    if (nr) { if (dr_run(nr->bus_v[i], r->hist[4 + i], &r->hist_nz[4 + i], d0, d1)) nr->bus_dirty |= 1 << i;
      if (i < 2 && dr_run(nr->bus_d[i], r->hist[8 + i], &r->hist_nz[8 + i], d0, d1)) nr->bus_dirty |= 1 << (4 + i); }
    r->late_now[i] = d1;
  }
}

/* ---- A sound's own place in a room's four starts: how loud it is in each, and how late, by where it stands, as its echo changes with its steps just as with yours. Its first answer (NearSound) goes the same way */
typedef struct { int used, moves; float g0[4], g1[4], to[4], d0[4], d1[4], by[4], late[4], k, hx[DR_H], hu[DR_H], hd[DR_H]; unsigned char nx, nu, nd; } Seat;
static Seat seats[MAX_SOUNDS];
API int seat_open(int sr_hz) {
  for (int i = 0; i < MAX_SOUNDS; i++) if (!seats[i].used) { Seat *t = &seats[i]; memset(t, 0, sizeof(*t)); dr_make(); t->used = 1; t->k = 1 - expf(-(float)B / ((float)NEAR_TAU * sr_hz)); for (int c = 0; c < 4; c++) t->d0[c] = t->d1[c] = t->by[c] = t->late[c] = 32; return i; }
  return -1;
}
API void seat_close(int i) { if (i >= 0 && i < MAX_SOUNDS) { if (g_bq.cnt) flush_band_queue(); memset(&seats[i], 0, sizeof(Seat)); } }
/* which: 0 to 3 how loud in each, 4 to 7 how late, in samples, 6 to DR_H - 7 */
API void seat_set(int i, int which, float v, int snap) {
  if (i < 0 || i >= MAX_SOUNDS || !seats[i].used || which < 0 || which > 7) return; Seat *t = &seats[i];
  if (which < 4) { t->to[which] = v; if (snap) t->g0[which] = t->g1[which] = v; }
  else { const int c = which - 4; t->late[c] = v < 6 ? 6 : v > DR_H - 7 ? DR_H - 7 : v; if (snap) t->d0[c] = t->d1[c] = t->by[c] = t->late[c]; }
}
static void seat_add(Seat *t, const float *x, float *hist, unsigned char *nz, float *y0, float *y1, float *y2, float *y3) {
  _Alignas(16) float b[DR_H + B + 16]; if (!dr_join(b, x, hist, nz)) return; float *y[4] = {y0, y1, y2, y3};
  for (int c = 0; c < 4; c++) if (y[c] && (t->g0[c] != 0 || t->g1[c] != 0)) dr_add(y[c], b, t->d0[c], t->d1[c], t->g0[c], t->g1[c]);
}
/* the sound in n_in goes into the room whose turn it is, before room_run. First of all that is done for it in a block */
API void seat_run(int i, int silent) {
  if (i < 0 || i >= MAX_SOUNDS || !seats[i].used) return; Seat *t = &seats[i];
  for (int c = 0; c < 4; c++) { t->d0[c] = t->d1[c]; t->d1[c] = dr_glide(t->d0[c], &t->by[c], t->late[c]); t->g0[c] = t->g1[c]; const float gap = t->to[c] - t->g0[c]; t->g1[c] = fabsf(gap) < 1e-6f ? t->to[c] : t->g0[c] + t->k * gap; }
  if (silent) memset(n_in, 0, sizeof(n_in));
  seat_add(t, n_in, t->hx, &t->nx, in, in + B, in + 2 * B, in + 3 * B);
}
/* u: its answer. first: of your own, what the first 20 ms get on top */
static void seat_answer(NearSound *sn, const float *u, const float *first, NearRoom *nr) {
  Seat *t = &seats[sn->seat - 1]; seat_add(t, u, t->hu, &t->nu, nr->bus_v[0], nr->bus_v[1], nr->bus_v[2], nr->bus_v[3]); nr->bus_dirty |= 0x0F;
  if (first) { seat_add(t, first, t->hd, &t->nd, nr->bus_d[0], nr->bus_d[1], 0, 0); nr->bus_dirty |= 0x30; }
}
/* and its first answer goes the way it goes itself */
API void sound_seat(int s, int seat) { if (s >= 0 && s < MAX_SOUNDS && n_sounds[s].used && seat >= 0 && seat < MAX_SOUNDS) n_sounds[s].seat = seat + 1; }

/* Fast inline 10^(db/40) = 2^(db * log2(10)/40), relative error < 1e-11 (>220 dB), no libm call */
static inline double fast_pow10_40(double db) {
  double x = db * 0.08304820237218405869; /* log2(10) / 40 */
  if (x > 20.0) x = 20.0;
  if (x < -20.0) x = -20.0;
  int k = (int)floor(x + 0.5);
  double u = (x - (double)k) * 0.69314718055994530942; /* ln(2) */
  double p = 1.0 / 362880.0;
  p = p * u + 1.0 / 40320.0;
  p = p * u + 1.0 / 5040.0;
  p = p * u + 1.0 / 720.0;
  p = p * u + 1.0 / 120.0;
  p = p * u + 1.0 / 24.0;
  p = p * u + 1.0 / 6.0;
  p = p * u + 0.5;
  p = p * u + 1.0;
  p = p * u + 1.0;
  union { double d; uint64_t u; } sc;
  sc.u = (uint64_t)(k + 1023) << 52;
  return p * sc.d;
}

/* Compute both DF-I and Cytomic SVF shelf coefficients from a single fast_pow10_40/sqrt */
static inline void near_lowshelf_both(double cw, double sw, double g_base, double db_gain,
                                      double c[5], double s[6]) {
  double A = fast_pow10_40(db_gain);
  double sA = sqrt(A);
  double beta = 1.4142135623730950488 * sA * sw;
  double ap1 = A + 1.0, am1 = A - 1.0;
  double am1c = am1 * cw, ap1c = ap1 * cw;
  double inv_a0 = 1.0 / (ap1 + am1c + beta);
  c[0] = (A * (ap1 - am1c + beta)) * inv_a0;
  c[1] = (2.0 * A * (am1 - ap1c)) * inv_a0;
  c[2] = (A * (ap1 - am1c - beta)) * inv_a0;
  c[3] = (-2.0 * (am1 + ap1c)) * inv_a0;
  c[4] = (ap1 + am1c - beta) * inv_a0;

  double g = g_base / sA;
  double k = 1.4142135623730950488;
  double a1 = 1.0 / (1.0 + g * (g + k));
  s[0] = g;
  s[1] = a1;
  s[2] = g * a1;
  s[3] = 1.0;
  s[4] = k * (A - 1.0);
  s[5] = A * A - 1.0;
}

static inline void near_highshelf_both(double cw, double sw, double g_base, double db_gain,
                                       double c[5], double s[6]) {
  double A = fast_pow10_40(db_gain);
  double sA = sqrt(A);
  double beta = 1.4142135623730950488 * sA * sw;
  double ap1 = A + 1.0, am1 = A - 1.0;
  double am1c = am1 * cw, ap1c = ap1 * cw;
  double inv_a0 = 1.0 / (ap1 - am1c + beta);
  c[0] = (A * (ap1 + am1c + beta)) * inv_a0;
  c[1] = (-2.0 * A * (am1 + ap1c)) * inv_a0;
  c[2] = (A * (ap1 + am1c - beta)) * inv_a0;
  c[3] = (2.0 * (am1 - ap1c)) * inv_a0;
  c[4] = (ap1 - am1c - beta) * inv_a0;

  double g = g_base * sA;
  double k = 1.4142135623730950488;
  double a1 = 1.0 / (1.0 + g * (g + k));
  s[0] = g;
  s[1] = a1;
  s[2] = g * a1;
  s[3] = A * A;
  s[4] = k * (1.0 - A) * A;
  s[5] = 1.0 - A * A;
}

/* Convert DF-I state (x1,x2,y1,y2) to SVF state (ic1,ic2) matching zero-input response */
static inline int df1_to_svf_state(NearBiquad *q, const double c[5], const double s[6]) {
  double x1 = (double)q->x1, x2 = (double)q->x2, y1 = (double)q->y1, y2 = (double)q->y2;
  double y0_zi = c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
  double y1_zi = c[2] * x1 - c[3] * y0_zi - c[4] * y1;
  if (fabs(y0_zi) + fabs(y1_zi) < 1e-25) {
    q->ic1 = 0.f; q->ic2 = 0.f;
    return 1;
  }
  double g = s[0], a1 = s[1], a2 = s[2], m1 = s[4], m2 = s[5];
  double v1a = a1, v2a = a2;
  double c10 = m1 * v1a + m2 * v2a;
  double s1a = 2.0 * v1a - 1.0, s2a = 2.0 * v2a;
  double v1a2 = a1 * s1a - a2 * s2a, v2a2 = s2a + g * v1a2;
  double c11 = m1 * v1a2 + m2 * v2a2;
  double v1b = -a2, v2b = 1.0 - g * a2;
  double c20 = m1 * v1b + m2 * v2b;
  double s1b = 2.0 * v1b, s2b = 2.0 * v2b - 1.0;
  double v1b2 = a1 * s1b - a2 * s2b, v2b2 = s2b + g * v1b2;
  double c21 = m1 * v1b2 + m2 * v2b2;
  double det = c10 * c21 - c20 * c11;
  if (fabs(det) < 1e-7) return 0;
  q->ic1 = (float)((y0_zi * c21 - c20 * y1_zi) / det);
  q->ic2 = (float)((c10 * y1_zi - y0_zi * c11) / det);
  return 1;
}

static inline int flush_bq(NearBiquad *q) {
  if (fabsf(q->ic1) + fabsf(q->ic2) + fabsf(q->x1) + fabsf(q->x2) + fabsf(q->y1) + fabsf(q->y2) < 1e-18f) {
    q->x1 = q->x2 = q->y1 = q->y2 = q->ic1 = q->ic2 = 0.f;
    return 0;
  }
  return 1;
}


/* Equal-power mono panner cos/sin for 4 pan values in [-1, 1], accurate to < 2e-8 (>150 dB) */
static inline void pan_sincos4(f4 p, f4 *oc, f4 *os) {
  const f4 lo = {-1.f, -1.f, -1.f, -1.f}, hi = {1.f, 1.f, 1.f, 1.f};
  p = __builtin_elementwise_min(__builtin_elementwise_max(p, lo), hi);
  const f4 pi4 = splat4((float)(PI_D * 0.25));
  const f4 s12 = splat4(0.7071067811865475244f);
  f4 u = p * pi4;
  f4 u2 = u * u;
  /* cos(u) = 1 - u^2/2 + u^4/24 - u^6/720 + u^8/40320 */
  f4 cu = splat4(2.48015873e-5f);
  cu = cu * u2 + splat4(-1.38888889e-3f);
  cu = cu * u2 + splat4(4.16666667e-2f);
  cu = cu * u2 + splat4(-0.5f);
  cu = cu * u2 + splat4(1.0f);
  /* sin(u) = u * (1 - u^2/6 + u^4/120 - u^6/5040 + u^8/362880) */
  f4 su = splat4(2.75573192e-6f);
  su = su * u2 + splat4(-1.98412698e-4f);
  su = su * u2 + splat4(8.33333333e-3f);
  su = su * u2 + splat4(-0.166666667f);
  su = su * u2 + splat4(1.0f);
  su = su * u;
  *oc = (cu - su) * s12;
  *os = (cu + su) * s12;
}

static inline void advance_param(NearSound *sn, int w, double decay128, int coef_bit, int pan_bit) {
  if (sn->moving & (1u << w)) {
    double d = sn->dif[w] * decay128;
    if (fabs(d) <= 1e-12 * (fabs(sn->tgt[w]) + 1.0)) {
      sn->dif[w] = 0.0;
      sn->moving &= (uint16_t)~(1u << w);
      if (coef_bit) sn->dirty_coef |= (unsigned char)coef_bit;
      if (pan_bit) sn->dirty_pan |= (unsigned char)pan_bit;
    } else {
      sn->dif[w] = d;
    }
  }
}

static inline void mix_pair_const(const float *u, float gL, float gR, float *dstL, float *dstR) {
  f4 vL = splat4(gL), vR = splat4(gR);
  for (int n = 0; n < B; n += 4) {
    f4 vu = L4(u + n);
    S4(dstL + n, L4(dstL + n) + vu * vL);
    S4(dstR + n, L4(dstR + n) + vu * vR);
  }
}

static inline void mix_pair_moving(const float *u, const float *dtab,
                                   float gt, float gd, int g_mov,
                                   float pt, float pd, int p_mov,
                                   float pc_const, float ps_const,
                                   float *dstL, float *dstR) {
  if (!p_mov) {
    f4 vgtL = splat4(gt * pc_const), vgdL = splat4(gd * pc_const);
    f4 vgtR = splat4(gt * ps_const), vgdR = splat4(gd * ps_const);
    for (int n = 0; n < B; n += 4) {
      f4 dt = L4(dtab + n), vu = L4(u + n);
      S4(dstL + n, L4(dstL + n) + vu * (vgtL + vgdL * dt));
      S4(dstR + n, L4(dstR + n) + vu * (vgtR + vgdR * dt));
    }
  } else if (!g_mov) {
    f4 vgt = splat4(gt), vpt = splat4(pt), vpd = splat4(pd);
    for (int n = 0; n < B; n += 4) {
      f4 dt = L4(dtab + n), c, s;
      pan_sincos4(vpt + vpd * dt, &c, &s);
      f4 vg = L4(u + n) * vgt;
      S4(dstL + n, L4(dstL + n) + vg * c);
      S4(dstR + n, L4(dstR + n) + vg * s);
    }
  } else {
    f4 vgt = splat4(gt), vgd = splat4(gd), vpt = splat4(pt), vpd = splat4(pd);
    for (int n = 0; n < B; n += 4) {
      f4 dt = L4(dtab + n), c, s;
      pan_sincos4(vpt + vpd * dt, &c, &s);
      f4 vg = L4(u + n) * (vgt + vgd * dt);
      S4(dstL + n, L4(dstL + n) + vg * c);
      S4(dstR + n, L4(dstR + n) + vg * s);
    }
  }
}

/* Run up to 4 queued sound bands side-by-side using f32x4 Cytomic SVF shelves */
static void flush_band_queue(void) {
  int cnt = g_bq.cnt;
  if (cnt == 0) return;
  g_bq.cnt = 0;

  f4 lg = {0}, la1 = {0}, la2 = {0}, lm1 = {0}, lm2 = {0}, lic1 = {0}, lic2 = {0};
  f4 hg = {0}, ha1 = {0}, ha2 = {0}, hm0 = {0}, hm1 = {0}, hm2 = {0}, hic1 = {0}, hic2 = {0};
  int fallback_mask = 0;
  double fb_lo_db[4], fb_hi_db[4];

  for (int L = 0; L < cnt; L++) {
    NearSound *sn = &n_sounds[g_bq.sid[L]];
    NearRoom *nr = rooms[sn->room].near;
    int b = g_bq.band[L];
    double decay128 = nr->decay128;
    uint16_t mov = sn->moving;
    int w_lo = b ? 7 : 4, w_hi = b ? 8 : 5;
    unsigned char bit_lo = b ? 4 : 1, bit_hi = b ? 8 : 2;

    double db_lo = sn->tgt[w_lo] + sn->dif[w_lo];
    double db_hi = sn->tgt[w_hi] + sn->dif[w_hi];
    fb_lo_db[L] = db_lo;
    fb_hi_db[L] = db_hi;

    int lo_chg = ((sn->dirty_coef & bit_lo) || (mov & (1u << w_lo)));
    int hi_chg = ((sn->dirty_coef & bit_hi) || (mov & (1u << w_hi)));

    if (lo_chg) {
      double lc[5], ls[6];
      near_lowshelf_both(nr->cw_lo, nr->sw_lo, nr->g_lo_base, db_lo, lc, ls);
      sn->lo_svf[b][0] = (float)ls[0]; sn->lo_svf[b][1] = (float)ls[1];
      sn->lo_svf[b][2] = (float)ls[2]; sn->lo_svf[b][3] = (float)ls[4];
      sn->lo_svf[b][4] = (float)ls[5];
      sn->dirty_coef &= (unsigned char)~bit_lo;
      advance_param(sn, w_lo, decay128, bit_lo, 0);
      if (!df1_to_svf_state(&sn->lo[b], lc, ls)) fallback_mask |= (1 << L);
    }
    if (hi_chg) {
      double hc[5], hs[6];
      near_highshelf_both(nr->cw_hi, nr->sw_hi, nr->g_hi_base, db_hi, hc, hs);
      sn->hi_svf[b][0] = (float)hs[0]; sn->hi_svf[b][1] = (float)hs[1];
      sn->hi_svf[b][2] = (float)hs[2]; sn->hi_svf[b][3] = (float)hs[3];
      sn->hi_svf[b][4] = (float)hs[4]; sn->hi_svf[b][5] = (float)hs[5];
      sn->dirty_coef &= (unsigned char)~bit_hi;
      advance_param(sn, w_hi, decay128, bit_hi, 0);
      if (!df1_to_svf_state(&sn->hi[b], hc, hs)) fallback_mask |= (1 << L);
    }

    const float *ls = sn->lo_svf[b], *hs = sn->hi_svf[b];
    lg[L] = ls[0]; la1[L] = ls[1]; la2[L] = ls[2]; lm1[L] = ls[3]; lm2[L] = ls[4];
    lic1[L] = sn->lo[b].ic1; lic2[L] = sn->lo[b].ic2;

    hg[L] = hs[0]; ha1[L] = hs[1]; ha2[L] = hs[2];
    hm0[L] = hs[3]; hm1[L] = hs[4]; hm2[L] = hs[5];
    hic1[L] = sn->hi[b].ic1; hic2[L] = sn->hi[b].ic2;
  }

  /* 4x unrolled transposed 4-lane f32x4 SVF lowshelf -> highshelf */
  const f4 z4 = {0, 0, 0, 0}, two4 = {2.f, 2.f, 2.f, 2.f};
  f4 y2_end = z4, y3_end = z4, z2_end = z4, z3_end = z4;
  for (int n = 0; n < B; n += 4) {
    f4 x0 = L4(g_bq.x[0] + n);
    f4 x1 = (cnt > 1) ? L4(g_bq.x[1] + n) : z4;
    f4 x2 = (cnt > 2) ? L4(g_bq.x[2] + n) : z4;
    f4 x3 = (cnt > 3) ? L4(g_bq.x[3] + n) : z4;
    TURN(x0, x1, x2, x3);

    f4 v3 = x0 - lic2, v1 = la1 * lic1 + la2 * v3, v2 = lic2 + lg * v1;
    lic1 = two4 * v1 - lic1; lic2 = two4 * v2 - lic2;
    f4 y0 = x0 + lm1 * v1 + lm2 * v2;
    v3 = y0 - hic2; v1 = ha1 * hic1 + ha2 * v3; v2 = hic2 + hg * v1;
    hic1 = two4 * v1 - hic1; hic2 = two4 * v2 - hic2;
    f4 z0 = hm0 * y0 + hm1 * v1 + hm2 * v2;

    v3 = x1 - lic2; v1 = la1 * lic1 + la2 * v3; v2 = lic2 + lg * v1;
    lic1 = two4 * v1 - lic1; lic2 = two4 * v2 - lic2;
    f4 y1 = x1 + lm1 * v1 + lm2 * v2;
    v3 = y1 - hic2; v1 = ha1 * hic1 + ha2 * v3; v2 = hic2 + hg * v1;
    hic1 = two4 * v1 - hic1; hic2 = two4 * v2 - hic2;
    f4 z1 = hm0 * y1 + hm1 * v1 + hm2 * v2;

    v3 = x2 - lic2; v1 = la1 * lic1 + la2 * v3; v2 = lic2 + lg * v1;
    lic1 = two4 * v1 - lic1; lic2 = two4 * v2 - lic2;
    f4 y2 = x2 + lm1 * v1 + lm2 * v2;
    v3 = y2 - hic2; v1 = ha1 * hic1 + ha2 * v3; v2 = hic2 + hg * v1;
    hic1 = two4 * v1 - hic1; hic2 = two4 * v2 - hic2;
    f4 z2 = hm0 * y2 + hm1 * v1 + hm2 * v2;

    v3 = x3 - lic2; v1 = la1 * lic1 + la2 * v3; v2 = lic2 + lg * v1;
    lic1 = two4 * v1 - lic1; lic2 = two4 * v2 - lic2;
    f4 y3 = x3 + lm1 * v1 + lm2 * v2;
    v3 = y3 - hic2; v1 = ha1 * hic1 + ha2 * v3; v2 = hic2 + hg * v1;
    hic1 = two4 * v1 - hic1; hic2 = two4 * v2 - hic2;
    f4 z3 = hm0 * y3 + hm1 * v1 + hm2 * v2;

    if (n == B - 4) { y2_end = y2; y3_end = y3; z2_end = z2; z3_end = z3; }

    TURN(z0, z1, z2, z3);
    S4(g_bq.z[0] + n, z0);
    if (cnt > 1) S4(g_bq.z[1] + n, z1);
    if (cnt > 2) S4(g_bq.z[2] + n, z2);
    if (cnt > 3) S4(g_bq.z[3] + n, z3);
  }

  /* Save SVF + DF-I boundary state (and handle rare near-0 dB jump fallback) */
  for (int L = 0; L < cnt; L++) {
    NearSound *sn = &n_sounds[g_bq.sid[L]];
    int b = g_bq.band[L];
    NearBiquad *lo = &sn->lo[b], *hi = &sn->hi[b];
    if (fallback_mask & (1 << L)) {
      NearRoom *nr = rooms[sn->room].near;
      double lc[5], ls[6], hc[5], hs[6];
      near_lowshelf_both(nr->cw_lo, nr->sw_lo, nr->g_lo_base, fb_lo_db[L], lc, ls);
      near_highshelf_both(nr->cw_hi, nr->sw_hi, nr->g_hi_base, fb_hi_db[L], hc, hs);
      double lx1 = (double)lo->x1, lx2 = (double)lo->x2, ly1 = (double)lo->y1, ly2 = (double)lo->y2;
      double hx1 = (double)hi->x1, hx2 = (double)hi->x2, hy1 = (double)hi->y1, hy2 = (double)hi->y2;
      for (int n = 0; n < B; n++) {
        double x = (double)g_bq.x[L][n];
        double y = lc[0] * x + lc[1] * lx1 + lc[2] * lx2 - lc[3] * ly1 - lc[4] * ly2;
        lx2 = lx1; lx1 = x; ly2 = ly1; ly1 = y;
        double z = hc[0] * y + hc[1] * hx1 + hc[2] * hx2 - hc[3] * hy1 - hc[4] * hy2;
        hx2 = hx1; hx1 = y; hy2 = hy1; hy1 = z;
        g_bq.z[L][n] = (float)z;
      }
      lo->x1 = (float)lx1; lo->x2 = (float)lx2; lo->y1 = (float)ly1; lo->y2 = (float)ly2;
      hi->x1 = (float)hx1; hi->x2 = (float)hx2; hi->y1 = (float)hy1; hi->y2 = (float)hy2;
      lo->ic1 = lo->ic2 = hi->ic1 = hi->ic2 = 0.f;
      sn->dirty_coef |= (unsigned char)(b ? 12 : 3);
    } else {
      lo->ic1 = lic1[L]; lo->ic2 = lic2[L];
      hi->ic1 = hic1[L]; hi->ic2 = hic2[L];
      lo->x2 = g_bq.x[L][B - 2]; lo->x1 = g_bq.x[L][B - 1];
      lo->y2 = y2_end[L];        lo->y1 = y3_end[L];
      hi->x2 = y2_end[L];        hi->x1 = y3_end[L];
      hi->y2 = z2_end[L];        hi->y1 = z3_end[L];
    }
    sn->bq_nz[b] = (unsigned char)(flush_bq(lo) | flush_bq(hi));
    sn->queued = 0;
  }

  /* Apply G, equal-power pan, and accumulate into room mix buses */
  if (cnt == 4) {
    NearSound *s0 = &n_sounds[g_bq.sid[0]], *s1 = &n_sounds[g_bq.sid[1]];
    NearSound *s2 = &n_sounds[g_bq.sid[2]], *s3 = &n_sounds[g_bq.sid[3]];
    int r0 = s0->room;
    if (!s0->seat && !s1->seat && !s2->seat && !s3->seat && !s0->mine && !s1->mine && !s2->mine && !s3->mine &&
        s1->room == r0 && s2->room == r0 && s3->room == r0 &&
        !((s0->moving | s1->moving | s2->moving | s3->moving) & 0x4Fu) &&
        !(g_bq.silent[0] | g_bq.silent[1] | g_bq.silent[2] | g_bq.silent[3])) {
      NearRoom *nr = rooms[r0].near;
      NearSound *ss[4] = {s0, s1, s2, s3};
      f4 vG[4], v0L[4], v0R[4], v1L[4], v1R[4];
      for (int L = 0; L < 4; L++) {
        NearSound *sn = ss[L];
        if (sn->dirty_pan & 1) {
          double pc = sn->tgt[1] < -1.0 ? -1.0 : (sn->tgt[1] > 1.0 ? 1.0 : sn->tgt[1]);
          double a = (pc + 1.0) * (0.25 * PI_D);
          sn->pan_c[0] = (float)cos(a); sn->pan_s[0] = (float)sin(a);
          sn->dirty_pan &= (unsigned char)~1;
        }
        if (sn->dirty_pan & 2) {
          double pc = sn->tgt[3] < -1.0 ? -1.0 : (sn->tgt[3] > 1.0 ? 1.0 : sn->tgt[3]);
          double a = (pc + 1.0) * (0.25 * PI_D);
          sn->pan_c[1] = (float)cos(a); sn->pan_s[1] = (float)sin(a);
          sn->dirty_pan &= (unsigned char)~2;
        }
        float g0 = (float)sn->tgt[0], g1 = (float)sn->tgt[2];
        vG[L] = splat4((float)sn->tgt[6]);
        v0L[L] = splat4(g0 * sn->pan_c[0]); v0R[L] = splat4(g0 * sn->pan_s[0]);
        v1L[L] = splat4(g1 * sn->pan_c[1]); v1R[L] = splat4(g1 * sn->pan_s[1]);
      }
      float *bv0 = nr->bus_v[0], *bv1 = nr->bus_v[1], *bv2 = nr->bus_v[2], *bv3 = nr->bus_v[3];
      for (int n = 0; n < B; n += 4) {
        f4 u0 = vG[0] * L4(g_bq.z[0] + n) - L4(g_bq.x[0] + n);
        f4 u1 = vG[1] * L4(g_bq.z[1] + n) - L4(g_bq.x[1] + n);
        f4 u2 = vG[2] * L4(g_bq.z[2] + n) - L4(g_bq.x[2] + n);
        f4 u3 = vG[3] * L4(g_bq.z[3] + n) - L4(g_bq.x[3] + n);
        S4(bv0 + n, L4(bv0 + n) + u0 * v0L[0] + u1 * v0L[1] + u2 * v0L[2] + u3 * v0L[3]);
        S4(bv1 + n, L4(bv1 + n) + u0 * v0R[0] + u1 * v0R[1] + u2 * v0R[2] + u3 * v0R[3]);
        S4(bv2 + n, L4(bv2 + n) + u0 * v1L[0] + u1 * v1L[1] + u2 * v1L[2] + u3 * v1L[3]);
        S4(bv3 + n, L4(bv3 + n) + u0 * v1R[0] + u1 * v1R[1] + u2 * v1R[2] + u3 * v1R[3]);
      }
      nr->bus_dirty |= 0x0F;
      return;
    }
  }

  for (int L = 0; L < cnt; ) {
    NearSound *sn = &n_sounds[g_bq.sid[L]];
    NearRoom *nr = rooms[sn->room].near;
    double decay128 = nr->decay128;
    uint16_t mov = sn->moving;
    int silent = g_bq.silent[L];
    float *u0 = g_bq.z[L];
    const float *x0 = g_bq.x[L];

    if (mov & (1u << 6)) {
      f4 vGt = splat4((float)sn->tgt[6]), vGd = splat4((float)sn->dif[6]);
      if (silent) {
        for (int n = 0; n < B; n += 4) S4(u0 + n, (vGt + vGd * L4(nr->decay_tab + n)) * L4(u0 + n));
      } else {
        for (int n = 0; n < B; n += 4) S4(u0 + n, (vGt + vGd * L4(nr->decay_tab + n)) * L4(u0 + n) - L4(x0 + n));
      }
      advance_param(sn, 6, decay128, 0, 0);
    } else {
      f4 vG = splat4((float)sn->tgt[6]);
      if (silent) {
        for (int n = 0; n < B; n += 4) S4(u0 + n, vG * L4(u0 + n));
      } else {
        for (int n = 0; n < B; n += 4) S4(u0 + n, vG * L4(u0 + n) - L4(x0 + n));
      }
    }

    if (sn->seat && !sn->mine) { seat_answer(sn, u0, 0, nr); L += 1; continue; }
    int g0_mov = (mov & (1u << 0)) != 0;
    int p0_mov = (mov & (1u << 1)) != 0;
    if (!p0_mov && (sn->dirty_pan & 1)) {
      double p0c = sn->tgt[1] < -1.0 ? -1.0 : (sn->tgt[1] > 1.0 ? 1.0 : sn->tgt[1]);
      double a0 = (p0c + 1.0) * (0.25 * PI_D);
      sn->pan_c[0] = (float)cos(a0);
      sn->pan_s[0] = (float)sin(a0);
      sn->dirty_pan &= (unsigned char)~1;
    }

    if (!sn->mine) {
      if (!g0_mov && !p0_mov) {
        float g0 = (float)sn->tgt[0];
        if (g0 != 0.f) {
          mix_pair_const(u0, g0 * sn->pan_c[0], g0 * sn->pan_s[0], nr->bus_v[0], nr->bus_v[1]);
          nr->bus_dirty |= 0x03;
        }
      } else {
        mix_pair_moving(u0, nr->decay_tab, (float)sn->tgt[0], (float)sn->dif[0], g0_mov,
                        (float)sn->tgt[1], (float)sn->dif[1], p0_mov, sn->pan_c[0], sn->pan_s[0],
                        nr->bus_v[0], nr->bus_v[1]);
        nr->bus_dirty |= 0x03;
      }

      int g1_mov = (mov & (1u << 2)) != 0;
      int p1_mov = (mov & (1u << 3)) != 0;
      if (!p1_mov && (sn->dirty_pan & 2)) {
        double p1c = sn->tgt[3] < -1.0 ? -1.0 : (sn->tgt[3] > 1.0 ? 1.0 : sn->tgt[3]);
        double a1 = (p1c + 1.0) * (0.25 * PI_D);
        sn->pan_c[1] = (float)cos(a1);
        sn->pan_s[1] = (float)sin(a1);
        sn->dirty_pan &= (unsigned char)~2;
      }
      if (!g1_mov && !p1_mov) {
        float g1 = (float)sn->tgt[2];
        if (g1 != 0.f) {
          mix_pair_const(u0, g1 * sn->pan_c[1], g1 * sn->pan_s[1], nr->bus_v[2], nr->bus_v[3]);
          nr->bus_dirty |= 0x0C;
        }
      } else {
        mix_pair_moving(u0, nr->decay_tab, (float)sn->tgt[2], (float)sn->dif[2], g1_mov,
                        (float)sn->tgt[3], (float)sn->dif[3], p1_mov, sn->pan_c[1], sn->pan_s[1],
                        nr->bus_v[2], nr->bus_v[3]);
        nr->bus_dirty |= 0x0C;
      }

      if (g0_mov) advance_param(sn, 0, decay128, 0, 0);
      if (p0_mov) advance_param(sn, 1, decay128, 0, 1);
      if (g1_mov) advance_param(sn, 2, decay128, 0, 0);
      if (p1_mov) advance_param(sn, 3, decay128, 0, 2);
      L += 1;
    } else {
      float *u1 = g_bq.z[L + 1];
      if (mov & (1u << 9)) {
        f4 vGt = splat4((float)sn->tgt[9]), vGd = splat4((float)sn->dif[9]);
        if (silent) {
          for (int n = 0; n < B; n += 4) S4(u1 + n, (vGt + vGd * L4(nr->decay_tab + n)) * L4(u1 + n));
        } else {
          for (int n = 0; n < B; n += 4) S4(u1 + n, (vGt + vGd * L4(nr->decay_tab + n)) * L4(u1 + n) - L4(x0 + n));
        }
        advance_param(sn, 9, decay128, 0, 0);
      } else {
        f4 vG = splat4((float)sn->tgt[9]);
        if (silent) {
          for (int n = 0; n < B; n += 4) S4(u1 + n, vG * L4(u1 + n));
        } else {
          for (int n = 0; n < B; n += 4) S4(u1 + n, vG * L4(u1 + n) - L4(x0 + n));
        }
      }
      for (int n = 0; n < B; n += 4) S4(u0 + n, L4(u0 + n) - L4(u1 + n));
      if (sn->seat) { seat_answer(sn, u1, u0, nr); L += 2; continue; }

      if (!g0_mov && !p0_mov) {
        float g0 = (float)sn->tgt[0];
        if (g0 != 0.f) {
          float gL = g0 * sn->pan_c[0], gR = g0 * sn->pan_s[0];
          mix_pair_const(u1, gL, gR, nr->bus_v[0], nr->bus_v[1]);
          mix_pair_const(u0, gL, gR, nr->bus_d[0], nr->bus_d[1]);
          nr->bus_dirty |= 0x33;
        }
      } else {
        f4 vgt = splat4((float)sn->tgt[0]), vgd = splat4((float)sn->dif[0]);
        f4 vpt = splat4((float)sn->tgt[1]), vpd = splat4((float)sn->dif[1]);
        f4 vc = splat4(sn->pan_c[0]), vs = splat4(sn->pan_s[0]);
        for (int n = 0; n < B; n += 4) {
          f4 dt = L4(nr->decay_tab + n);
          f4 gv = g0_mov ? (vgt + vgd * dt) : vgt;
          f4 c = vc, s_ = vs;
          if (p0_mov) pan_sincos4(vpt + vpd * dt, &c, &s_);
          f4 gL = gv * c, gR = gv * s_;
          f4 vu1 = L4(u1 + n), vdu = L4(u0 + n);
          S4(nr->bus_v[0] + n, L4(nr->bus_v[0] + n) + vu1 * gL);
          S4(nr->bus_v[1] + n, L4(nr->bus_v[1] + n) + vu1 * gR);
          S4(nr->bus_d[0] + n, L4(nr->bus_d[0] + n) + vdu * gL);
          S4(nr->bus_d[1] + n, L4(nr->bus_d[1] + n) + vdu * gR);
        }
        nr->bus_dirty |= 0x33;
      }

      if (g0_mov) advance_param(sn, 0, decay128, 0, 0);
      if (p0_mov) advance_param(sn, 1, decay128, 0, 1);
      L += 2;
    }
  }
}

API void sound_run(int s, int silent) {
  if (s < 0 || s >= MAX_SOUNDS || !n_sounds[s].used) return;
  NearSound *sn = &n_sounds[s];
  Room *r = &rooms[sn->room];
  NearRoom *nr = r->near;
  if (!nr) return;

  if (sn->queued) flush_band_queue();

  /* Fast path: silent sound whose biquad filters have already rung out */
  if (silent && !sn->bq_nz[0] && (!sn->mine || !sn->bq_nz[1])) {
    if (sn->seat && (seats[sn->seat - 1].nu || seats[sn->seat - 1].nd)) { static const float none[B]; seat_answer(sn, none, sn->mine ? none : 0, nr); }
    uint16_t mov = sn->moving;
    if (mov) {
      double decay128 = nr->decay128;
      advance_param(sn, 0, decay128, 0, 0);
      advance_param(sn, 1, decay128, 0, 1);
      advance_param(sn, 4, decay128, 1, 0);
      advance_param(sn, 5, decay128, 2, 0);
      advance_param(sn, 6, decay128, 0, 0);
      if (!sn->mine) {
        advance_param(sn, 2, decay128, 0, 0);
        advance_param(sn, 3, decay128, 0, 2);
      } else {
        advance_param(sn, 7, decay128, 4, 0);
        advance_param(sn, 8, decay128, 8, 0);
        advance_param(sn, 9, decay128, 0, 0);
      }
    }
    return;
  }

  int need = sn->mine ? 2 : 1;
  if (g_bq.cnt + need > 4) flush_band_queue();

  int L = g_bq.cnt;
  g_bq.sid[L] = s;
  g_bq.band[L] = 0;
  g_bq.silent[L] = silent ? 1 : 0;
  if (silent) memset(g_bq.x[L], 0, B * sizeof(float));
  else memcpy(g_bq.x[L], n_in, B * sizeof(float));
  if (sn->mine) {
    g_bq.sid[L + 1] = s;
    g_bq.band[L + 1] = 1;
    g_bq.silent[L + 1] = silent ? 1 : 0;
    if (silent) memset(g_bq.x[L + 1], 0, B * sizeof(float));
    else memcpy(g_bq.x[L + 1], n_in, B * sizeof(float));
  }
  sn->queued = 1;
  g_bq.cnt = L + need;
  if (g_bq.cnt == 4) flush_band_queue();
}

static inline void near_set_dfnz(NearRoom *nr, int c, int wr, unsigned char val) {
  unsigned char old = nr->d_fnz[c][wr];
  if (old != val) { nr->d_fnz[c][wr] = val; nr->d_fdl_nz_cnt += val ? 1 : -1; }
}

static inline void near_set_dring_nz(NearRoom *nr, int c, int slot, unsigned char val) {
  unsigned char old = nr->d_ring_nz[c][slot];
  if (old != val) { nr->d_ring_nz[c][slot] = val; nr->d_ring_nz_cnt += val ? 1 : -1; }
}

static inline void near_set_vfnz(NearRoom *nr, int c, int wr, unsigned char val) {
  unsigned char old = nr->v_fnz[c][wr];
  if (old != val) { nr->v_fnz[c][wr] = val; nr->v_fdl_nz_cnt += val ? 1 : -1; }
}

static inline void near_set_vring_nz(NearRoom *nr, int c, int slot, unsigned char val) {
  unsigned char old = nr->v_ring_nz[c][slot];
  if (old != val) { nr->v_ring_nz[c][slot] = val; nr->v_ring_nz_cnt += val ? 1 : -1; }
}

static inline int near_s1_idle(const NearRoom *nr) {
  return nr->v_fdl_nz_cnt == 0 && nr->v_ring_nz_cnt == 0 && nr->v_acc_dirty_cnt == 0;
}

/* Stage 0 with near fused into the same FFT/MAC/IFFT */
static void run_stage0_near(Room *r, NearRoom *nr, int nz_mask, int v_nz, int d_nz) {
  Stage *st = &r->st[0];
  /* Build Stage 0 combined inputs for c=0..3: in[c] + V[c] (+ D[c] for c=0,1) */
  _Alignas(16) float s0_in[4][B];
  int s0_nz = nz_mask;
  for (int c = 0; c < 4; c++) {
    if (st->nparts[c] == 0) continue;
    int has_in = (nz_mask & (1 << c)) != 0;
    int has_v = (v_nz & (1 << c)) != 0;
    int has_d = (c < 2) && ((d_nz & (1 << c)) != 0);
    if (!has_in && !has_v && !has_d) continue;
    if (has_v || has_d) {
      float *dst = s0_in[c];
      const float *src_in = in + c * B;
      const float *src_v = nr->bus_v[c];
      if (has_in && has_v && has_d) {
        const float *src_d = nr->bus_d[c];
        for (int n = 0; n < B; n += 4) S4(dst + n, L4(src_in + n) + L4(src_v + n) + L4(src_d + n));
      } else if (has_in && has_v) {
        for (int n = 0; n < B; n += 4) S4(dst + n, L4(src_in + n) + L4(src_v + n));
      } else if (has_in && has_d) {
        const float *src_d = nr->bus_d[c];
        for (int n = 0; n < B; n += 4) S4(dst + n, L4(src_in + n) + L4(src_d + n));
      } else if (has_v && has_d) {
        const float *src_d = nr->bus_d[c];
        for (int n = 0; n < B; n += 4) S4(dst + n, L4(src_v + n) + L4(src_d + n));
      } else if (has_v) {
        memcpy(dst, src_v, B * sizeof(float));
      } else {
        memcpy(dst, nr->bus_d[c], B * sizeof(float));
      }
      if (is_block_nonzero(dst)) s0_nz |= (1 << c);
      else s0_nz &= ~(1 << c);
    }
  }

  int d_active = (nr->d_mem != 0);
  int d_in_nz = d_active ? d_nz : 0;

  if ((!st->active || ((s0_nz & st->chan_mask) == 0 && st->fdl_nz_cnt == 0 && !r->s0_tail_nz)) &&
      d_in_nz == 0 && nr->d_fdl_nz_cnt == 0 && nr->d_ring_nz_cnt == 0) {
    memset(out, 0, sizeof(out));
    return;
  }

  const float *act_src[7];
  X4 *act_dst[7];
  int n_act = 0;

  for (int c = 0; c < 5; c++) {
    if (st->nparts[c] == 0) continue;
    int wr = st->fdl_wr[c];
    if (s0_nz & (1 << c)) {
      set_fnz(st, c, wr, 1);
      int modified = (c < 4) && (((v_nz & (1 << c)) != 0) || (c < 2 && (d_nz & (1 << c)) != 0));
      act_src[n_act] = modified ? s0_in[c] : (in + c * B);
      act_dst[n_act] = st->F[c] + (size_t)wr * st->fs;
      n_act++;
    } else {
      set_fnz(st, c, wr, 0);
    }
  }
  if (d_active) {
    int rlen = nr->d_ring_len, rwr = nr->d_ring_wr;
    for (int c = 0; c < 2; c++) {
      if (nr->d_nparts[c] == 0) continue;
      int wr = nr->d_wr[c];
      if (rlen > 0) {
        if (nr->d_ring_nz[c][rwr]) {
          near_set_dfnz(nr, c, wr, 1);
          act_src[n_act] = nr->d_ring[c] + (size_t)rwr * B;
          act_dst[n_act] = nr->FD[c] + (size_t)wr * NEAR_S0_FS;
          n_act++;
        } else {
          near_set_dfnz(nr, c, wr, 0);
        }
      } else {
        if (d_nz & (1 << c)) {
          near_set_dfnz(nr, c, wr, 1);
          act_src[n_act] = nr->bus_d[c];
          act_dst[n_act] = nr->FD[c] + (size_t)wr * NEAR_S0_FS;
          n_act++;
        } else {
          near_set_dfnz(nr, c, wr, 0);
        }
      }
    }
  }

  int i = 0;
  while (i + 1 < n_act) {
    memcpy(g_r0, act_src[i], B * sizeof(float));
    memcpy(g_i0, act_src[i + 1], B * sizeof(float));
    fft256_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
    unpack_pair_range(256, g_r0, g_i0, act_dst[i], act_dst[i + 1], 0, NEAR_S0_GS);
    i += 2;
  }
  if (i < n_act) {
    pack_real_evenodd(256, act_src[i], g_r0, g_i0);
    fft128_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
    unpack_single_range(256, g_r0, g_i0, act_dst[i], 0, 64);
  }

  /* Now push current block's D[0..1] into d_ring (after FFT read the old slot!) */
  if (d_active && nr->d_ring_len > 0) {
    int rwr = nr->d_ring_wr;
    for (int c = 0; c < 2; c++) {
      if (nr->d_nparts[c] == 0) continue;
      if (d_nz & (1 << c)) {
        memcpy(nr->d_ring[c] + (size_t)rwr * B, nr->bus_d[c], B * sizeof(float));
        near_set_dring_nz(nr, c, rwr, 1);
      } else {
        near_set_dring_nz(nr, c, rwr, 0);
      }
    }
    int nrwr = rwr + 1; if (nrwr >= nr->d_ring_len) nrwr = 0;
    nr->d_ring_wr = nrwr;
  }

  const X4 *aF[64];
  const H4 *aH[64];
  int na = 0;

  if (st->fdl_nz_cnt > 0) {
    for (int c = 0; c < 5; c++) {
      int np = st->nparts[c];
      if (np == 0) continue;
      int wr = st->fdl_wr[c], flen = st->fdl_len[c], fp = st->first_p[c];
      const unsigned char *fnz = st->fnz[c];
      for (int p = 0; p < np; p++) {
        int slot = wr - (fp + p);
        if (slot < 0) slot += flen;
        if (fnz[slot] && p < st->have[c]) {
          aF[na] = st->F[c] + (size_t)slot * st->fs;
          aH[na] = st->H[c] + (size_t)p * st->hs;
          na++;
        }
      }
      int nwr = wr + 1; if (nwr >= flen) nwr = 0;
      st->fdl_wr[c] = nwr;
    }
  }
  if (d_active && nr->d_fdl_nz_cnt > 0) {
    for (int c = 0; c < 2; c++) {
      int np = nr->d_nparts[c];
      if (np == 0) continue;
      int wr = nr->d_wr[c];
      const unsigned char *fnz = nr->d_fnz[c], *hv = nr->d_have[c];
      for (int pi = 0; pi < np; pi++) {
        int slot = wr - pi; if (slot < 0) slot += np;
        if (fnz[slot] && hv[pi]) {
          aF[na] = nr->FD[c] + (size_t)slot * NEAR_S0_FS;
          aH[na] = nr->HD[c] + (size_t)pi * NEAR_S0_HS;
          na++;
        }
      }
      int nwr = wr + 1; if (nwr >= np) nwr = 0;
      nr->d_wr[c] = nwr;
    }
  }

  if (na > 0) {
    mac_multi_pack(aF, aH, na, 256, g_r0, g_i0, 0, NEAR_S0_GS);
    fft256_fast(g_r0, g_i0, g_r1, g_i1, 1, 0);
    for (int n = 0; n < B; n += 4) {
      S4(out + n,         L4(g_r0 + n) + L4(r->s0_tailL + n));
      S4(out + B + n,     L4(g_i0 + n) + L4(r->s0_tailR + n));
      S4(r->s0_tailL + n, L4(g_r0 + B + n));
      S4(r->s0_tailR + n, L4(g_i0 + B + n));
    }
    r->s0_tail_nz = 1;
  } else if (r->s0_tail_nz) {
    memcpy(out, r->s0_tailL, B * sizeof(float));
    memcpy(out + B, r->s0_tailR, B * sizeof(float));
    memset(r->s0_tailL, 0, B * sizeof(float));
    memset(r->s0_tailR, 0, B * sizeof(float));
    r->s0_tail_nz = 0;
  } else {
    memset(out, 0, sizeof(out));
  }
}

/* Stage 1 forward ops supporting both late channels (0..4) and near V channels (5..8) */
static void stage1_near_step_fwd_ops(Stage *st, NearRoom *nr, int prev_buf, int target_ops) {
  int ns = st->ns, sl = st->fft_sl, usl = st->pack_sl;
  float *r0 = st->wr0, *i0 = st->wi0, *r1 = st->wr1, *i1 = st->wi1;
  while (st->fwd_ops_done < target_ops && st->fwd_job_idx < nr->s1_n_fwd_jobs) {
    int c0 = nr->s1_fwd_c0[st->fwd_job_idx];
    int c1 = nr->s1_fwd_c1[st->fwd_job_idx];
    int is_pair = (c1 >= 0);
    int fft_n = is_pair ? ns : (ns >> 1);
    int nst = fft_num_stages(fft_n);
    int fft_ops = nst * sl;
    int op = st->fwd_op_in_job;
    if (op == 0) {
      const float *src0;
      if (c0 < 5) src0 = st->in_buf[prev_buf][c0];
      else {
        int vc = c0 - 5;
        int rd = nr->v_ring_wr[vc] + 1; if (rd >= nr->v_ring_len[vc]) rd = 0;
        src0 = nr->v_ring[vc] + (size_t)rd * 512u;
      }
      if (is_pair) {
        const float *src1;
        if (c1 < 5) src1 = st->in_buf[prev_buf][c1];
        else {
          int vc = c1 - 5;
          int rd = nr->v_ring_wr[vc] + 1; if (rd >= nr->v_ring_len[vc]) rd = 0;
          src1 = nr->v_ring[vc] + (size_t)rd * 512u;
        }
        memcpy(r0, src0, (size_t)st->bs * sizeof(float));
        memcpy(i0, src1, (size_t)st->bs * sizeof(float));
      } else {
        pack_real_evenodd(ns, src0, r0, i0);
      }
    }
    if (op < fft_ops) {
      int st_i = op / sl;
      int sl_i = op - st_i * sl;
      fft_exec_stage_slice(fft_n, st_i, 0, (st_i == 0), r0, i0, r1, i1, sl_i, sl);
    } else {
      int ui = op - fft_ops;
      const float *rr = (nst & 1) ? r1 : r0;
      const float *ri = (nst & 1) ? i1 : i0;
      X4 *dst0 = (c0 < 5) ? (st->F[c0] + (size_t)st->fdl_wr[c0] * st->fs)
                          : (nr->FV[c0 - 5] + (size_t)nr->v_wr[c0 - 5] * NEAR_S1_FS);
      if (is_pair) {
        X4 *dst1 = (c1 < 5) ? (st->F[c1] + (size_t)st->fdl_wr[c1] * st->fs)
                            : (nr->FV[c1 - 5] + (size_t)nr->v_wr[c1 - 5] * NEAR_S1_FS);
        int g0 = (st->gs * ui) / usl;
        int g1 = (st->gs * (ui + 1)) / usl;
        unpack_pair_range(ns, rr, ri, dst0, dst1, g0, g1);
      } else {
        int q = ns >> 2;
        int q0 = ((q >> 2) * ui / usl) << 2;
        int q1 = ((q >> 2) * (ui + 1)) / usl << 2;
        unpack_single_range(ns, rr, ri, dst0, q0, q1);
      }
    }
    st->fwd_op_in_job++;
    st->fwd_ops_done++;
    if (st->fwd_op_in_job >= fft_ops + usl) {
      st->fwd_job_idx++;
      st->fwd_op_in_job = 0;
    }
  }
  /* Once all forward FFTs finish, copy any aliased V[c] from st->F[c] */
  if (st->fwd_ops_done == st->total_fwd_ops) {
    for (int c = 0; c < 4; c++) {
      if (nr->s1_nparts[c] > 0 && nr->v_cur_same[c]) {
        int fp = nr->s1_first_p[c];
        int sslot = st->fdl_wr[c] - fp;
        if (sslot < 0) sslot += st->fdl_len[c];
        memcpy(nr->FV[c] + (size_t)nr->v_wr[c] * NEAR_S1_FS,
               st->F[c] + (size_t)sslot * st->fs,
               (size_t)NEAR_S1_GS * sizeof(X4));
        nr->v_cur_same[c] = 0;
      }
    }
  }
}

/* Stage 1 with near V[0..3] fused into the same scheduler, MAC, and IFFT */
static void run_stage1_near(Room *r, Stage *st, NearRoom *nr, int nz_mask, int v_nz) {
  int stage_in_nz = (nz_mask | v_nz) & st->chan_mask;
  if (!stage_in_nz && stage_is_idle(st) && near_s1_idle(nr)) return;

  uint32_t blk_s = r->blk + st->phase_off;
  int ks = st->ks; /* 4 */
  int sub = (int)(blk_s & (uint32_t)(ks - 1));
  int cur = (int)((blk_s >> st->log2_ks) & 1u);
  int prev = cur ^ 1;
  uint32_t dst_blk0 = (blk_s - (uint32_t)sub) + (uint32_t)(st->o_blk - ks);

  /* Step A: Read output block from out_ring */
  if (st->out_ring_cnt > 0) {
    int ridx = (int)(blk_s % (uint32_t)st->out_ring_blks);
    if (st->out_ring_nz[ridx]) {
      const float *srcL = st->out_ring_L + ridx * B;
      const float *srcR = st->out_ring_R + ridx * B;
      for (int n = 0; n < B; n += 4) {
        S4(out + n,     L4(out + n) + L4(srcL + n));
        S4(out + B + n, L4(out + B + n) + L4(srcR + n));
      }
      set_oring_nz(st, ridx, 0);
    }
  }

  /* Step B: Scheduled micro-ops for `sub` */
  if (sub == 0) {
    int act[9], n_act = 0;
    for (int c = 0; c < 5; c++) {
      if (st->nparts[c] == 0) continue;
      int wr = st->fdl_wr[c];
      if (st->ready_nz[c]) { set_fnz(st, c, wr, 1); act[n_act++] = c; }
      else                 { set_fnz(st, c, wr, 0); }
    }
    for (int c = 0; c < 4; c++) {
      if (nr->s1_nparts[c] == 0) continue;
      int wr = nr->v_wr[c];
      int rd = nr->v_ring_wr[c] + 1; if (rd >= nr->v_ring_len[c]) rd = 0;
      nr->v_cur_same[c] = 0;
      if (nr->v_ring_nz[c][rd]) {
        near_set_vfnz(nr, c, wr, 1);
        int fp = nr->s1_first_p[c];
        if (nr->v_ring_same[c][rd] && fp < st->fdl_len[c]) {
          if (fp > 0) {
            /* Already FFT'd in st->F[c] fp cycles ago: copy right now! */
            int sslot = st->fdl_wr[c] - fp;
            if (sslot < 0) sslot += st->fdl_len[c];
            memcpy(nr->FV[c] + (size_t)wr * NEAR_S1_FS,
                   st->F[c] + (size_t)sslot * st->fs,
                   (size_t)NEAR_S1_GS * sizeof(X4));
          } else {
            nr->v_cur_same[c] = 1;
          }
        } else {
          act[n_act++] = 5 + c;
        }
      } else {
        near_set_vfnz(nr, c, wr, 0);
      }
    }

    nr->s1_n_fwd_jobs = 0;
    int ai = 0;
    while (ai + 1 < n_act) {
      nr->s1_fwd_c0[nr->s1_n_fwd_jobs] = act[ai];
      nr->s1_fwd_c1[nr->s1_n_fwd_jobs] = act[ai + 1];
      nr->s1_n_fwd_jobs++; ai += 2;
    }
    if (ai < n_act) {
      nr->s1_fwd_c0[nr->s1_n_fwd_jobs] = act[ai];
      nr->s1_fwd_c1[nr->s1_n_fwd_jobs] = -1;
      nr->s1_n_fwd_jobs++;
    }

    int na = 0;
    if (st->fdl_nz_cnt > 0) {
      for (int c = 0; c < 5; c++) {
        int np = st->nparts[c];
        if (np == 0) continue;
        int wr = st->fdl_wr[c], flen = st->fdl_len[c], fp = st->first_p[c];
        const unsigned char *fnz = st->fnz[c];
        for (int p = 0; p < np; p++) {
          int slot = wr - (fp + p);
          if (slot < 0) slot += flen;
          if (fnz[slot] && p < st->have[c]) {
            nr->s1_act_F[na] = st->F[c] + (size_t)slot * st->fs;
            nr->s1_act_H[na] = st->H[c] + (size_t)p * st->hs;
            na++;
          }
        }
      }
    }
    if (nr->v_fdl_nz_cnt > 0) {
      for (int c = 0; c < 4; c++) {
        int np = nr->s1_nparts[c];
        if (np == 0) continue;
        int wr = nr->v_wr[c];
        const unsigned char *fnz = nr->v_fnz[c], *hv = nr->s1_have[c];
        for (int pi = 0; pi < np; pi++) {
          int slot = wr - pi; if (slot < 0) slot += np;
          if (fnz[slot] && hv[pi]) {
            nr->s1_act_F[na] = nr->FV[c] + (size_t)slot * NEAR_S1_FS;
            nr->s1_act_H[na] = nr->HV[c] + (size_t)pi * NEAR_S1_HS;
            na++;
          }
        }
      }
    }

    st->n_act_mac = na;
    st->cycle_has_mac = (na > 0);
    st->fwd_job_idx = 0; st->fwd_op_in_job = 0; st->fwd_ops_done = 0;
    st->inv_op_idx = 0;  st->inv_ops_done = 0;
    st->mac_g_done = 0;

    int sl = 1, psl = 1, osl = 1;
    st->fft_sl = sl; st->pack_sl = psl; st->ola_sl = osl;

    int fwd_ops = 0;
    for (int j = 0; j < nr->s1_n_fwd_jobs; j++) {
      int fn = (nr->s1_fwd_c1[j] >= 0) ? st->ns : (st->ns >> 1);
      fwd_ops += fft_num_stages(fn) * sl + psl;
    }
    st->total_fwd_ops = fwd_ops;
    st->total_inv_ops = st->cycle_has_mac ? (fft_num_stages(st->ns) * sl + osl) : 0;

    double w_fwd = 0.0;
    for (int j = 0; j < nr->s1_n_fwd_jobs; j++) {
      double fn = (nr->s1_fwd_c1[j] >= 0) ? 1.0 : 0.5;
      w_fwd += fn * (double)fft_num_stages(st->ns) * 1.0 + 0.35;
    }
    double w_inv = st->cycle_has_mac ? ((double)fft_num_stages(st->ns) * 1.0 + 0.85) : 0.0;
    double w_mac = (double)na * 1.15;
    nr->s1_w_fwd = (float)w_fwd;
    nr->s1_w_mac = (float)w_mac;
    nr->s1_w_inv = (float)w_inv;
  }

  float w_tot = nr->s1_w_fwd + nr->s1_w_mac + nr->s1_w_inv;
  float target_w = (sub == ks - 1) ? w_tot : (w_tot * (float)(sub + 1) * 0.25f);

  if (st->fwd_ops_done < st->total_fwd_ops) {
    int target;
    if (sub == ks - 1 || target_w >= nr->s1_w_fwd) {
      target = st->total_fwd_ops;
    } else {
      target = (int)floorf((float)st->total_fwd_ops * (target_w / nr->s1_w_fwd) + 0.5f);
      if (target < st->fwd_ops_done) target = st->fwd_ops_done;
      if (target > st->total_fwd_ops) target = st->total_fwd_ops;
    }
    if (target > st->fwd_ops_done) stage1_near_step_fwd_ops(st, nr, prev, target);
  }
  if (st->fwd_ops_done == st->total_fwd_ops && st->cycle_has_mac && st->mac_g_done < st->gs) {
    float rem_w = target_w - nr->s1_w_fwd;
    if (sub == ks - 1 || rem_w > 0.f) {
      int g1;
      if (sub == ks - 1 || rem_w >= nr->s1_w_mac) {
        g1 = st->gs;
      } else {
        g1 = ((int)floorf((float)st->gs * (rem_w / nr->s1_w_mac) + 0.5f)) & ~1;
        if (g1 > st->gs) g1 = st->gs;
      }
      if (g1 > st->mac_g_done) {
        mac_multi_pack(nr->s1_act_F, nr->s1_act_H, st->n_act_mac, st->ns, st->wr1, st->wi1, st->mac_g_done, g1);
        st->mac_g_done = g1;
      }
    }
  }
  if (st->cycle_has_mac && st->mac_g_done == st->gs && st->inv_ops_done < st->total_inv_ops) {
    float rem_w = target_w - (nr->s1_w_fwd + nr->s1_w_mac);
    if (sub == ks - 1 || rem_w > 0.f) {
      int target;
      if (sub == ks - 1) {
        target = st->total_inv_ops;
      } else {
        int pre_ola = st->total_inv_ops - st->ola_sl;
        target = (int)floorf((float)st->total_inv_ops * (rem_w / nr->s1_w_inv) + 0.5f);
        if (target > pre_ola) target = pre_ola;
        if (target < st->inv_ops_done) target = st->inv_ops_done;
      }
      if (target > st->inv_ops_done) stage_step_inv_ops(st, dst_blk0, target);
    }
  } else if (!st->cycle_has_mac && st->ola_nz && sub == ks - 1) {
    int or_blks = st->out_ring_blks;
    for (int j = 0; j < ks; j++) {
      int slot = (int)((dst_blk0 + (uint32_t)j) % (uint32_t)or_blks);
      memcpy(st->out_ring_L + slot * B, st->ola_L + j * B, B * sizeof(float));
      memcpy(st->out_ring_R + slot * B, st->ola_R + j * B, B * sizeof(float));
      set_oring_nz(st, slot, 1);
    }
    memset(st->ola_L, 0, (size_t)st->bs * sizeof(float));
    memset(st->ola_R, 0, (size_t)st->bs * sizeof(float));
    st->ola_nz = 0;
  }

  /* Step C: Accumulate in[c] + V[c] into st->in_buf[cur][c] and V[c] into nr->v_ring[c][v_ring_wr] */
  if (stage_in_nz || st->acc_dirty_cnt > 0 || nr->v_acc_dirty_cnt > 0 ||
      (sub == ks - 1 && (st->ready_nz_cnt > 0 || nr->v_ring_nz_cnt > 0))) {
    for (int c = 0; c < 5; c++) {
      if (st->nparts[c] == 0) continue;
      float *dst = st->in_buf[cur][c];
      int has_in = (nz_mask & (1 << c)) != 0;
      int has_v = (c < 4) && ((v_nz & (1 << c)) != 0);
      if (has_in || has_v) {
        if (!st->acc_dirty[c]) {
          if (sub > 0) memset(dst, 0, (size_t)(sub * B) * sizeof(float));
          st->acc_dirty[c] = 1;
          st->acc_dirty_cnt++;
        }
        if (has_in && has_v) {
          const float *si = in + c * B, *sv = nr->bus_v[c];
          float *d = dst + sub * B;
          for (int n = 0; n < B; n += 4) S4(d + n, L4(si + n) + L4(sv + n));
        } else if (has_in) {
          memcpy(dst + sub * B, in + c * B, B * sizeof(float));
        } else {
          memcpy(dst + sub * B, nr->bus_v[c], B * sizeof(float));
        }
      } else if (st->acc_dirty[c]) {
        memset(dst + sub * B, 0, B * sizeof(float));
      }

      if (c < 4 && nr->s1_nparts[c] > 0) {
        if (has_in) nr->in_was_nz[c] = 1;
        float *vdst = nr->v_ring[c] + (size_t)nr->v_ring_wr[c] * 512u;
        if (has_v) {
          if (!nr->v_acc_dirty[c]) {
            if (sub > 0) memset(vdst, 0, (size_t)(sub * B) * sizeof(float));
            nr->v_acc_dirty[c] = 1;
            nr->v_acc_dirty_cnt++;
          }
          memcpy(vdst + sub * B, nr->bus_v[c], B * sizeof(float));
        } else if (nr->v_acc_dirty[c]) {
          memset(vdst + sub * B, 0, B * sizeof(float));
        }
      }

      if (sub == ks - 1) {
        unsigned char new_r = st->acc_dirty[c];
        if (st->ready_nz[c] != new_r) {
          st->ready_nz[c] = new_r;
          st->ready_nz_cnt += new_r ? 1 : -1;
        }
        if (st->acc_dirty[c]) {
          st->acc_dirty[c] = 0;
          st->acc_dirty_cnt--;
        }
      }
    }
  }

  /* End of cycle: advance FDL & ring pointers */
  if (sub == ks - 1) {
    st->cycle_has_mac = 0;
    st->total_fwd_ops = 0;
    st->total_inv_ops = 0;
    for (int c = 0; c < 5; c++) {
      if (st->fdl_len[c] == 0) continue;
      int nwr = st->fdl_wr[c] + 1;
      if (nwr >= st->fdl_len[c]) nwr = 0;
      st->fdl_wr[c] = nwr;
    }
    for (int c = 0; c < 4; c++) {
      int np = nr->s1_nparts[c];
      if (np == 0) continue;
      int rwr = nr->v_ring_wr[c];
      int rlen = nr->v_ring_len[c];
      int rd = rwr + 1; if (rd >= rlen) rd = 0;
      /* Clear consumed read slot (about to become next write slot) */
      near_set_vring_nz(nr, c, rd, 0);
      nr->v_ring_same[c][rd] = 0;
      /* Commit accumulated current write slot */
      unsigned char new_vr = nr->v_acc_dirty[c];
      near_set_vring_nz(nr, c, rwr, new_vr);
      nr->v_ring_same[c][rwr] = (new_vr && !nr->in_was_nz[c]) ? 1 : 0;
      if (nr->v_acc_dirty[c]) {
        nr->v_acc_dirty[c] = 0;
        nr->v_acc_dirty_cnt--;
      }
      nr->in_was_nz[c] = 0;
      nr->v_ring_wr[c] = rd;
      int nwr = nr->v_wr[c] + 1; if (nwr >= np) nwr = 0;
      nr->v_wr[c] = nwr;
    }
  }
}

/* ---- The other pairs of a room kept by direction. Their inputs, and those of the sounds' own answers, are the first pair's, in pitches already: it has gone first this block,
   and `follow` has noted where it was writing. All that is left is their own filters and the way back ---- */
static void follow(Room *r, const Room *own) {
  for (int s = 0; s < r->n_stages; s++) memcpy(r->st[s].fdl_wr, own->st[s].fdl_wr, sizeof(own->st[s].fdl_wr));
  if (r->near && own->near) { memcpy(r->near->d_wr, own->near->d_wr, sizeof(own->near->d_wr)); memcpy(r->near->v_wr, own->near->v_wr, sizeof(own->near->v_wr)); }
}

static int pieces(const Stage *st, const Stage *of, const X4 **aF, const H4 **aH) {
  int na = 0; if (!of->fdl_nz_cnt) return 0;
  for (int c = 0; c < 5; c++) for (int p = 0; p < st->nparts[c] && p < st->have[c]; p++) {
    int slot = st->fdl_wr[c] - st->first_p[c] - p; if (slot < 0) slot += st->fdl_len[c];
    if (of->fnz[c][slot]) { aF[na] = of->F[c] + (size_t)slot * st->fs; aH[na++] = st->H[c] + (size_t)p * st->hs; }
  }
  return na;
}

static void follow_stage0(Room *r, const Room *own) {
  const X4 *aF[64]; const H4 *aH[64]; int na = r->st[0].active ? pieces(&r->st[0], &own->st[0], aF, aH) : 0;
  const NearRoom *nr = r->near, *of = own->near;
  if (nr && of && of->d_mem && of->d_fdl_nz_cnt > 0) for (int c = 0; c < 2; c++) for (int p = 0, np = nr->d_nparts[c]; p < np; p++) {
    int slot = nr->d_wr[c] - p; if (slot < 0) slot += np;
    if (of->d_fnz[c][slot] && nr->d_have[c][p]) { aF[na] = of->FD[c] + (size_t)slot * NEAR_S0_FS; aH[na++] = nr->HD[c] + (size_t)p * NEAR_S0_HS; }
  }
  if (na) { mac_multi_pack(aF, aH, na, 256, g_r0, g_i0, 0, NEAR_S0_GS); fft256_fast(g_r0, g_i0, g_r1, g_i1, 1, 0); }
  for (int n = 0; n < B; n += 4) {
    const f4 z = {0, 0, 0, 0}, l = L4(r->s0_tailL + n), q = L4(r->s0_tailR + n);
    S4(out + n, na ? L4(g_r0 + n) + l : l); S4(out + B + n, na ? L4(g_i0 + n) + q : q);
    S4(r->s0_tailL + n, na ? L4(g_r0 + B + n) : z); S4(r->s0_tailR + n, na ? L4(g_i0 + B + n) : z);
  }
  r->s0_tail_nz = na > 0;
}

static void follow_stage1(Room *r, const Room *own) {
  Stage *st = &r->st[1]; const Stage *os = &own->st[1]; NearRoom *nr = r->near; const NearRoom *of = own->near;
  if (stage_is_idle(st) && stage_is_idle(os) && near_s1_idle(of)) return;
  const uint32_t blk = r->blk + st->phase_off; const int ks = st->ks, sub = (int)(blk & (uint32_t)(ks - 1)), slot = (int)(blk % (uint32_t)st->out_ring_blks);
  const uint32_t to = blk - (uint32_t)sub + (uint32_t)(st->o_blk - ks);
  if (st->out_ring_nz[slot]) {
    for (int n = 0; n < B; n += 4) { S4(out + n, L4(out + n) + L4(st->out_ring_L + slot * B + n)); S4(out + B + n, L4(out + B + n) + L4(st->out_ring_R + slot * B + n)); }
    set_oring_nz(st, slot, 0);
  }
  if (sub == 0) {
    int na = pieces(st, os, nr->s1_act_F, nr->s1_act_H);
    if (of->v_fdl_nz_cnt > 0) for (int c = 0; c < 4; c++) for (int p = 0, np = nr->s1_nparts[c]; p < np; p++) {
      int k = nr->v_wr[c] - p; if (k < 0) k += np;
      if (of->v_fnz[c][k] && nr->s1_have[c][p]) { nr->s1_act_F[na] = of->FV[c] + (size_t)k * NEAR_S1_FS; nr->s1_act_H[na++] = nr->HV[c] + (size_t)p * NEAR_S1_HS; }
    }
    st->n_act_mac = na; st->cycle_has_mac = na > 0; st->mac_g_done = st->inv_op_idx = st->inv_ops_done = 0; st->fft_sl = st->pack_sl = st->ola_sl = 1; st->total_inv_ops = na ? fft_num_stages(st->ns) + 1 : 0;
  }
  if (st->cycle_has_mac) {
    /* the filters over the second and third block, the way back in the third and last, once the first pair has its inputs ready */
    const int last = sub == ks - 1, ready = last || (os->fwd_ops_done == os->total_fwd_ops && sub > 0);
    if (ready && st->mac_g_done < st->gs) {
      const int g = sub == 1 ? st->gs / 2 : st->gs;
      mac_multi_pack(nr->s1_act_F, nr->s1_act_H, st->n_act_mac, st->ns, st->wr1, st->wi1, st->mac_g_done, g); st->mac_g_done = g;
    }
    if (last) stage_step_inv_ops(st, to, st->total_inv_ops);
    else if (sub == ks - 2 && st->mac_g_done == st->gs) stage_step_inv_ops(st, to, st->total_inv_ops / 2);
    if (last) st->cycle_has_mac = st->total_inv_ops = 0;
  } else if (st->ola_nz && sub == ks - 1) {
    for (int j = 0; j < ks; j++) {
      const int k = (int)((to + (uint32_t)j) % (uint32_t)st->out_ring_blks);
      memcpy(st->out_ring_L + k * B, st->ola_L + j * B, B * sizeof(float)); memcpy(st->out_ring_R + k * B, st->ola_R + j * B, B * sizeof(float)); set_oring_nz(st, k, 1);
    }
    memset(st->ola_L, 0, (size_t)st->bs * sizeof(float)); memset(st->ola_R, 0, (size_t)st->bs * sizeof(float)); st->ola_nz = 0;
  }
}

static int run_room(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) {
    memset(out, 0, sizeof(out));
    return 0;
  }
  Room *r = &rooms[id];
  if (r->drift && !r->lead) drift(r);
  int nz_mask = 0;
  for (int c = 0; c < 5; c++) {
    if (r->len[c] > 0 && is_block_nonzero(in + c * B)) nz_mask |= (1 << c);
  }
  if (r->lead) {
    Room *own = &rooms[r->lead - 1]; if (own->asleep && r->asleep) { memset(out, 0, sizeof(out)); r->blk++; return 0; }
    r->asleep = 0; follow_stage0(r, own); int busy = r->s0_tail_nz;
    for (int s = 1; s < r->n_stages; s++) if (r->st[s].active) { if (s == 1 && r->near && own->near) follow_stage1(r, own); else run_stage_large(r, &r->st[s], nz_mask); if (!stage_is_idle(&r->st[s])) busy = 1; }
    if (own->asleep && !busy) r->asleep = 1; r->blk++; return 1;
  }
  NearRoom *nr = r->near;
  if (!nr) {
    if (nz_mask) {
      r->asleep = 0;
    } else if (r->asleep) {
      memset(out, 0, sizeof(out));
      r->blk++;
      return 0;
    }

    run_stage0(r, nz_mask);
    int any_busy = (r->st[0].fdl_nz_cnt > 0) || r->s0_tail_nz;
    for (int s = 1; s < r->n_stages; s++) {
      Stage *st = &r->st[s];
      if (!st->active) continue;
      run_stage_large(r, st, nz_mask);
      if (!stage_is_idle(st)) any_busy = 1;
    }
    if (!nz_mask && !any_busy) r->asleep = 1;
    r->blk++;
    return 1;
  }

  if (g_bq.cnt) flush_band_queue();
  int dirty = nr->bus_dirty;
  int v_nz = 0, d_nz = 0;
  if (dirty) {
    for (int c = 0; c < 4; c++) {
      if ((dirty & (1 << c)) && nr->N[c] > 0 && is_block_nonzero(nr->bus_v[c])) v_nz |= (1 << c);
    }
    for (int c = 0; c < 2; c++) {
      if ((dirty & (1 << (4 + c))) && nr->N[c] > 0 && is_block_nonzero(nr->bus_d[c])) d_nz |= (1 << c);
    }
  }

  if (nz_mask || v_nz || d_nz) {
    r->asleep = 0;
  } else if (r->asleep) {
    if (dirty) {
      if (dirty & 0x0F) memset(nr->bus_v, 0, sizeof(nr->bus_v));
      if (dirty & 0x30) memset(nr->bus_d, 0, sizeof(nr->bus_d));
      nr->bus_dirty = 0;
    }
    memset(out, 0, sizeof(out));
    r->blk++;
    return 0;
  }

  run_stage0_near(r, nr, nz_mask, v_nz, d_nz);
  int any_busy = (r->st[0].fdl_nz_cnt > 0) || r->s0_tail_nz || (nr->d_fdl_nz_cnt > 0) || (nr->d_ring_nz_cnt > 0);
  if (r->st[1].active) {
    run_stage1_near(r, &r->st[1], nr, nz_mask, v_nz);
    if (!stage_is_idle(&r->st[1]) || !near_s1_idle(nr)) any_busy = 1;
  }
  for (int s = 2; s < r->n_stages; s++) {
    Stage *st = &r->st[s];
    if (!st->active) continue;
    run_stage_large(r, st, nz_mask);
    if (!stage_is_idle(st)) any_busy = 1;
  }

  if (dirty) {
    if (dirty & 0x0F) memset(nr->bus_v, 0, sizeof(nr->bus_v));
    if (dirty & 0x30) memset(nr->bus_d, 0, sizeof(nr->bus_d));
    nr->bus_dirty = 0;
  }

  if (!nz_mask && !v_nz && !d_nz && !any_busy) r->asleep = 1;
  r->blk++;
  return 1;
}

API int room_run(int id) { return run_room(id); }

/* ---- A ring that stays in the room. Its channels say how much comes from each direction there: all of it, then cos and sin of one, two and three times the bearing,
   clockwise from ahead as the room was drawn. Rooms are added up channel by channel, and the sum is turned against the head and made into two ears once ---- */
API float dirs[8 * B];              /* what dir_run gives and ears_run takes */
API float ears_ir[7 * 2 * 2 * B];   /* what each channel sends to the left and the right ear, 256 samples each: 0 left, 0 right, 1 left ... */
/* Each place has ears of its own, as an old one may still be heard, or still be running, when the next has begun. Up to 2.74 they all wrote over one another, which crackled */
#define MAX_EARS 256
typedef struct { H4 H[7][2][256 / 8 + 3]; X4 F[8][2][256 / 8 + 6]; float tail[2][B]; int wr, tail_nz; unsigned char nz[2]; } Two;
static Two *ears[MAX_EARS];
API int ears_open(void) {
  for (int i = 0; i < MAX_EARS; i++) if (!ears[i]) { size_t n; Two *e = ears[i] = pool_alloc(sizeof(Two), &n); if (!e) return -1; memset(e, 0, sizeof(Two)); return i; }
  return -1;
}
API void ears_close(int id) { if (id >= 0 && id < MAX_EARS && ears[id]) { pool_free(ears[id]); ears[id] = 0; } }

/* pairs: 4 for third order, 3 for second. l0 to l3: how long each start is */
API int dir_open(int l0, int l1, int l2, int l3, int pairs) {
  int id = open_room(l0, l1, l2, l3, 0, 0, 0); if (id < 0) return -1;
  for (int k = 1; k < pairs && k < 4; k++) {
    int q = open_room(l0, l1, l2, l3, 0, 0, id + 1); if (q < 0) { room_close(id); return -1; }
    rooms[id].kin[k - 1] = q; rooms[id].pairs = k + 1;
  }
  rooms[id].on = rooms[id].want = rooms[id].pairs; return id;
}

/* how many of the pairs to play: one where the room is only heard through a doorway, three to go lighter. They come and go over a block */
API void dir_want(int id, int n) { if (id >= 0 && id < MAX_ROOMS && rooms[id].used) rooms[id].want = n < 1 ? 1 : n > rooms[id].pairs ? rooms[id].pairs : n; }

/* a pair that has been left out starts again with nothing left over from before. What it is to play from is all there, as it was never its own */
static void rejoin(Room *r, const Room *own) {
  r->blk = own->blk; r->asleep = 0; r->s0_tail_nz = 0; memset(r->s0_tailL, 0, sizeof(r->s0_tailL)); memset(r->s0_tailR, 0, sizeof(r->s0_tailR));
  for (int s = 0; s < r->n_stages; s++) {
    Stage *st = &r->st[s]; if (!st->active) continue;
    st->cycle_has_mac = st->total_fwd_ops = st->total_inv_ops = 0; if (!s) continue;
    memset(st->out_ring_nz, 0, (size_t)st->out_ring_blks); st->out_ring_cnt = 0; st->ola_nz = 0; memset(st->ola_L, 0, 2 * (size_t)st->bs * sizeof(float));
  }
}

API int dir_run(int id) {
  memset(dirs, 0, sizeof(dirs)); if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id]; int any = 0; const int was = r->on, now = r->want, most = was > now ? was : now;
  for (int k = was > 1 ? was : 1; k < now; k++) rejoin(&rooms[r->kin[k - 1]], r);
  r->on = now; for (int k = 1; k < most; k++) follow(&rooms[r->kin[k - 1]], r);
  for (int k = 0; k < most; k++) {
    if (!run_room(k ? r->kin[k - 1] : id)) continue;
    any = 1; float *p = dirs + 2 * k * B; memcpy(p, out, sizeof(out));
    if (k >= was || k >= now) for (int n = 0; n < B; n++) { const float g = k >= was ? (n + 1) / (float)B : 1 - (n + 1) / (float)B; p[n] *= g; p[B + n] *= g; }
  }
  return any;
}

API void ears_set(int id) {
  if (id < 0 || id >= MAX_EARS || !ears[id]) return;
  Two *e = ears[id]; tails_init();
  for (int c = 0; c < 7; c++) for (int p = 0; p < 2; p++) {
    memcpy(g_r0, ears_ir + (4 * c + p) * B, B * sizeof(float)); memcpy(g_i0, ears_ir + (4 * c + 2 + p) * B, B * sizeof(float));
    fft256_fast(g_r0, g_i0, g_r1, g_i1, 0, 1); unpack_pair_to_H4(256, g_r0, g_i0, e->H[c][p]);
  }
}

/* turns `dirs` from one way of facing to another over the block, radians to the right, and gives two ears */
API int ears_run(int id, float h0, float h1) {
  if (id < 0 || id >= MAX_EARS || !ears[id]) { memset(out, 0, sizeof(out)); return 0; }
  Two *e = ears[id];
  const int nz = is_block_nonzero(dirs) || is_block_nonzero(dirs + B) || is_block_nonzero(dirs + 2 * B);
  if (!nz && !e->nz[0] && !e->nz[1] && !e->tail_nz) { memset(out, 0, sizeof(out)); return 0; }
  if (nz) {
    for (int m = 1; m < 4; m++) {
      const float a = cosf(m * h0), b = sinf(m * h0), da = (cosf(m * h1) - a) / B, db = (sinf(m * h1) - b) / B; float *C = dirs + (2 * m - 1) * B, *D = C + B;
      f4 c = { a, a + da, a + 2 * da, a + 3 * da }, s = { b, b + db, b + 2 * db, b + 3 * db };
      for (int n = 0; n < B; n += 4, c += 4 * da, s += 4 * db) { f4 x = L4(C + n), y = L4(D + n); S4(C + n, c * x + s * y); S4(D + n, c * y - s * x); }
    }
    for (int k = 0; k < 4; k++) {
      memcpy(g_r0, dirs + 2 * k * B, B * sizeof(float)); memcpy(g_i0, dirs + (2 * k + 1) * B, B * sizeof(float));
      fft256_fast(g_r0, g_i0, g_r1, g_i1, 0, 1); unpack_pair_range(256, g_r0, g_i0, e->F[2 * k][e->wr], e->F[2 * k + 1][e->wr], 0, 256 / 8);
    }
  }
  e->nz[e->wr] = nz; const X4 *F[14]; const H4 *H[14]; int na = 0;
  for (int p = 0; p < 2; p++) if (e->nz[e->wr ^ p]) for (int c = 0; c < 7; c++) { F[na] = e->F[c][e->wr ^ p]; H[na++] = e->H[c][p]; }
  e->wr ^= 1;
  if (na) { mac_multi_pack(F, H, na, 256, g_r0, g_i0, 0, 256 / 8); fft256_fast(g_r0, g_i0, g_r1, g_i1, 1, 0); }
  else { memset(g_r0, 0, 2 * B * sizeof(float)); memset(g_i0, 0, 2 * B * sizeof(float)); }
  for (int n = 0; n < B; n++) { out[n] = g_r0[n] + e->tail[0][n]; out[B + n] = g_i0[n] + e->tail[1][n]; e->tail[0][n] = g_r0[B + n]; e->tail[1][n] = g_i0[B + n]; }
  e->tail_nz = na > 0; return 1;
}

/* The deep notes of small rooms (Low in world-worklet.js): two rooms at a time, the one you are in and the one you have just left. A resonator for each note, struck by up to 16 sounds, heard at two ears */
#define LO_K 1536
#define LO_N 16
typedef float lo4 __attribute__((vector_size(16)));
typedef struct{float a[LO_K],b[LO_K],re[LO_K],im[LO_K],now[2][LO_K],to[2][LO_K],hit[16][2][LO_K];}LoBank;
/* two for each place that has any, from the same store as the rooms. Up to 2.74 there were two for all places together */
#define LO_MOST 64
static LoBank*lo_bank[2*LO_MOST];
int low_open(void){for(int i=0;i<2*LO_MOST;i+=2)if(!lo_bank[i]){size_t n;LoBank*q=pool_alloc(2*sizeof(LoBank),&n);if(!q)return -1;memset(q,0,2*sizeof(LoBank));lo_bank[i]=q;lo_bank[i+1]=q+1;return i;}return -1;}
void low_close(int i){if(i>=0&&i<2*LO_MOST&&lo_bank[i]){pool_free(lo_bank[i]);lo_bank[i]=lo_bank[i+1]=0;}}
static float lo_x[16][LO_N],lo_y[2][LO_N];
void*low_bank(int i){return lo_bank[i];}
float*low_in(void){return lo_x[0];}
float*low_out(void){return lo_y[0];}
void low_clear(int i,int all){for(int k=0;k<LO_K;k++)lo_bank[i]->re[k]=lo_bank[i]->im[k]=0;if(all)for(int e=0;e<2;e++)for(int k=0;k<LO_K;k++)lo_bank[i]->now[e][k]=lo_bank[i]->to[e][k];}
/* one stretch of n moments. mask: which sounds. How loud it was */
float low_run(int i,int K,int n,int mask,int moved){LoBank*q=lo_bank[i];const int V=(K+3)>>2;int s[16],S=0;for(int j=0;j<16;j++)if(mask>>j&1)s[S++]=j;
  lo4*re=(lo4*)q->re,*im=(lo4*)q->im;const lo4*a=(lo4*)q->a,*b=(lo4*)q->b;float loud=0;
  for(int t=0;t<n;t++){for(int j=0;j<S;j++){const float v=lo_x[s[j]][t];if(v==0)continue;const lo4*hr=(lo4*)q->hit[s[j]][0],*hi=(lo4*)q->hit[s[j]][1];for(int k=0;k<V;k++){re[k]+=v*hr[k];im[k]+=v*hi[k];}}
    lo4 l={0},r={0};const lo4*l0=(lo4*)q->now[0],*r0=(lo4*)q->now[1],*l1=(lo4*)q->to[0],*r1=(lo4*)q->to[1];
    if(moved){const float u=(t+1.f)/n;for(int k=0;k<V;k++){const lo4 x=re[k],z=im[k],y=x*b[k]+z*a[k];re[k]=x*a[k]-z*b[k];im[k]=y;l+=y*(l0[k]+(l1[k]-l0[k])*u);r+=y*(r0[k]+(r1[k]-r0[k])*u);}}
    else for(int k=0;k<V;k++){const lo4 x=re[k],z=im[k],y=x*b[k]+z*a[k];re[k]=x*a[k]-z*b[k];im[k]=y;l+=y*l0[k];r+=y*r0[k];}
    const float L=l[0]+l[1]+l[2]+l[3],R=r[0]+r[1]+r[2]+r[3];lo_y[0][t]=L;lo_y[1][t]=R;loud+=L*L+R*R;}
  if(moved)for(int e=0;e<2;e++)for(int k=0;k<K;k++)q->now[e][k]=q->to[e][k];return loud;}
