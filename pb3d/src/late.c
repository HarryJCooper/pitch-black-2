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
#define MAX_ROOMS 48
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

static void pack_stereo_range(int N, const f4 *ylr, const f4 *yli, const f4 *yrr, const f4 *yri,
                              float *ar, float *ai, int g0, int g1) {
  for (int g = g0; g < g1; g++) {
    int k = g << 2;
    f4 lr = ylr[g], li = yli[g], rr = yrr[g], ri = yri[g];
    f4 pr = lr - ri, pi = li + rr;
    f4 mr = lr + ri, mi = rr - li;
    if (k == 0) {
      ar[0]      = lr[0]; ai[0]      = rr[0];
      ar[N >> 1] = li[0]; ai[N >> 1] = ri[0];
      for (int j = 1; j < 4; j++) {
        ar[j] = pr[j]; ai[j] = pi[j];
        ar[N - j] = mr[j]; ai[N - j] = mi[j];
      }
    } else {
      S4(ar + k, pr); S4(ai + k, pi);
      S4(ar + N - k - 3, REV4(mr));
      S4(ai + N - k - 3, REV4(mi));
    }
  }
}

static void mac_multi(const X4 *const *aF, const H4 *const *aH, int na,
                      f4 *ylr, f4 *yli, f4 *yrr, f4 *yri, int g0, int g1) {
  const f4 z4 = {0, 0, 0, 0};
  int g = g0;
  if (g == 0 && g0 < g1) {
    float dcL = 0.f, nyL = 0.f, dcR = 0.f, nyR = 0.f;
    f4 lr = z4, li = z4, rr = z4, ri = z4;
    for (int a = 0; a < na; a++) {
      const X4 *x = aF[a];
      const H4 *h = aH[a];
      f4 xr = x->re, xi = x->im;
      dcL += xr[0] * h->lr[0]; nyL += xi[0] * h->li[0];
      dcR += xr[0] * h->rr[0]; nyR += xi[0] * h->ri[0];
      xr[0] = 0.f; xi[0] = 0.f;
      lr += xr * h->lr - xi * h->li;
      li += xr * h->li + xi * h->lr;
      rr += xr * h->rr - xi * h->ri;
      ri += xr * h->ri + xi * h->rr;
    }
    lr[0] = dcL; li[0] = nyL; rr[0] = dcR; ri[0] = nyR;
    ylr[0] = lr; yli[0] = li; yrr[0] = rr; yri[0] = ri;
    g = 1;
  }
  for (; g + 1 < g1; g += 2) {
    f4 lr0 = z4, li0 = z4, rr0 = z4, ri0 = z4;
    f4 lr1 = z4, li1 = z4, rr1 = z4, ri1 = z4;
    for (int a = 0; a < na; a++) {
      const X4 *x = aF[a] + g;
      const H4 *h = aH[a] + g;
      f4 xr0 = x[0].re, xi0 = x[0].im;
      lr0 += xr0 * h[0].lr - xi0 * h[0].li;
      li0 += xr0 * h[0].li + xi0 * h[0].lr;
      rr0 += xr0 * h[0].rr - xi0 * h[0].ri;
      ri0 += xr0 * h[0].ri + xi0 * h[0].rr;
      f4 xr1 = x[1].re, xi1 = x[1].im;
      lr1 += xr1 * h[1].lr - xi1 * h[1].li;
      li1 += xr1 * h[1].li + xi1 * h[1].lr;
      rr1 += xr1 * h[1].rr - xi1 * h[1].ri;
      ri1 += xr1 * h[1].ri + xi1 * h[1].rr;
    }
    ylr[g] = lr0; yli[g] = li0; yrr[g] = rr0; yri[g] = ri0;
    ylr[g+1] = lr1; yli[g+1] = li1; yrr[g+1] = rr1; yri[g+1] = ri1;
  }
  for (; g < g1; g++) {
    f4 lr = z4, li = z4, rr = z4, ri = z4;
    for (int a = 0; a < na; a++) {
      const X4 *x = aF[a] + g;
      const H4 *h = aH[a] + g;
      f4 xr = x->re, xi = x->im;
      lr += xr * h->lr - xi * h->li;
      li += xr * h->li + xi * h->lr;
      rr += xr * h->rr - xi * h->ri;
      ri += xr * h->ri + xi * h->rr;
    }
    ylr[g] = lr; yli[g] = li; yrr[g] = rr; yri[g] = ri;
  }
}

/* Global shared scratch for Stage 0 and incremental IR loading */
static _Alignas(16) float g_r0[MAX_FFT_N], g_i0[MAX_FFT_N], g_r1[MAX_FFT_N], g_i1[MAX_FFT_N];
static _Alignas(16) f4 g_ylr[MAX_FFT_N / 8], g_yli[MAX_FFT_N / 8], g_yrr[MAX_FFT_N / 8], g_yri[MAX_FFT_N / 8];

/* ---- Stage & Room State ---- */
typedef struct {
  int bs, ns, ks, log2_ks, gs;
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
  f4 *ylr, *yli, *yrr, *yri;
  int cycle_has_mac, n_act_mac;
  int all; const X4 **act_F; const H4 **act_H;   /* the pieces with something in them this time: room for all */
  int n_fwd_jobs, fwd_c0[3], fwd_c1[3];
  int fwd_job_idx, fwd_op_in_job, inv_op_idx, mac_g_done;
  int k_fwd_end, k_inv_start;
  int fft_sl, pack_sl, ola_sl;
  int total_fwd_ops, fwd_ops_done, total_inv_ops, inv_ops_done;
} Stage;

typedef struct { int s, c, q, sub_step, total_steps; } LoadState;   /* q: which block of the stage, counted from the stage's own start */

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
} Room;

static Room rooms[MAX_ROOMS];
static int l_who = -1;   /* the room part way through loading a long piece */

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

API int room_open(int l0, int l1, int l2, int l3, int lend, int delay) {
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
    st->gs = st->ns / 8;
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
      size_t szH = (size_t)st->nparts[c] * st->gs * sizeof(H4);
      size_t szF = (size_t)st->fdl_len[c] * st->gs * sizeof(X4);
      size_t szFnz = ((size_t)st->fdl_len[c] + 15u) & ~(size_t)15u;
      bH += szH; bF += szF + szFnz;
      need += szH + szF + szFnz;
      if (s > 0) {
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
      size_t szWk = (st->ks == 2 ? 2u : 4u) * (size_t)st->ns * sizeof(float);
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
        st->H[c] = (H4*)p; p += (size_t)st->nparts[c] * st->gs * sizeof(H4);
        st->F[c] = (X4*)p; p += (size_t)st->fdl_len[c] * st->gs * sizeof(X4);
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
        st->wr0 = (float*)p; p += (size_t)st->ns * sizeof(float);
        st->wi0 = (float*)p; p += (size_t)st->ns * sizeof(float);
        st->wr1 = g_r1; st->wi1 = g_i1;
      } else {
        st->wr0 = (float*)p; p += (size_t)st->ns * sizeof(float);
        st->wi0 = (float*)p; p += (size_t)st->ns * sizeof(float);
        st->wr1 = (float*)p; p += (size_t)st->ns * sizeof(float);
        st->wi1 = (float*)p; p += (size_t)st->ns * sizeof(float);
      }
      st->ylr = (f4*)st->wr0;
      st->yli = (f4*)(st->wr0 + st->ns / 2);
      st->yrr = (f4*)st->wi0;
      st->yri = (f4*)(st->wi0 + st->ns / 2);
    }
  }

  r->used = 1;
  r->mem = mem;
  r->bytes = charged + sizeof(Room);
  r->bytes_H = bH; r->bytes_F = bF; r->bytes_io = bIO; r->bytes_work = bW;
  r->blk = (uint32_t)((id * 21) & 127);
  r->asleep = 1;
  
  r->ld.total_steps = total_load_steps;
  return id;
}

API void room_close(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return;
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

API int room_load_next(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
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

API int room_load_step(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
  load_advance(r);
  if (r->ld.s >= r->n_stages) return 0;
  Stage *st = &r->st[r->ld.s];
  int c = r->ld.c, p = r->ld.q - st->first_p[c], ns = st->ns, bs = st->bs;
  int nst = fft_num_stages(ns), nsub = load_substeps_for_ns(ns), sub = r->ld.sub_step;
  if (nsub > 1) { while (l_who >= 0 && l_who != id) room_load_step(l_who); l_who = id; }
  float *r0 = nsub > 1 ? l_r0 : g_r0, *i0 = nsub > 1 ? l_i0 : g_i0, *r1 = nsub > 1 ? l_r1 : g_r1, *i1 = nsub > 1 ? l_i1 : g_i1;
  if (sub == 0) { memcpy(r0, ir_in, (size_t)bs * sizeof(float)); memcpy(i0, ir_in + bs, (size_t)bs * sizeof(float)); }
  for (int k = nst * sub / nsub; k < nst * (sub + 1) / nsub; k++) fft_exec_stage_slice(ns, k, 0, k == 0, r0, i0, r1, i1, 0, 1);
  r->ld.total_steps--;
  if (++r->ld.sub_step >= nsub) {
    unpack_pair_to_H4(ns, nst & 1 ? r1 : r0, nst & 1 ? i1 : i0, st->H[c] + (size_t)p * st->gs);
    r->ld.sub_step = 0; st->have[c]++; r->ld.c++; if (l_who == id) l_who = -1;
    load_advance(r);
  }
  return r->ld.total_steps;
}

/* Would the next block want a piece that isn't in yet? Then it has to be taken in first. Rooms keep different times, so that their work doesn't all fall together, and one that has just been made can want its first pieces at once */
API int room_need(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) return 0;
  Room *r = &rooms[id];
  for (int s = 0; s < r->n_stages; s++) {
    Stage *st = &r->st[s];
    if (!st->active || ((r->blk + st->phase_off) & (uint32_t)(st->ks - 1) && s)) continue;
    for (int c = 0; c < 5; c++) for (int p = st->have[c]; p < st->nparts[c]; p++) {
      int back = st->first_p[c] + p, slot = st->fdl_wr[c] - back;
      if (back == 0 ? s == 0 || st->ready_nz[c] : st->fnz[c][slot < 0 ? slot + st->fdl_len[c] : slot]) return 1;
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
                      st->F[c0] + (size_t)st->fdl_wr[c0] * st->gs,
                      st->F[c1] + (size_t)st->fdl_wr[c1] * st->gs, 0, st->gs);
    i += 2;
  }
  if (i < n_act) {
    int c0 = act[i];
    pack_real_evenodd(256, in + c0 * B, g_r0, g_i0);
    fft128_fast(g_r0, g_i0, g_r1, g_i1, 0, 1);
    unpack_single_range(256, g_r0, g_i0,
                        st->F[c0] + (size_t)st->fdl_wr[c0] * st->gs, 0, 64);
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
          aF[na] = st->F[c] + (size_t)slot * st->gs;
          aH[na] = st->H[c] + (size_t)p * st->gs;
          na++;
        }
      }
      int nwr = wr + 1; if (nwr >= flen) nwr = 0;
      st->fdl_wr[c] = nwr;
    }
  }
  if (na > 0) {
    mac_multi(aF, aH, na, g_ylr, g_yli, g_yrr, g_yri, 0, st->gs);
    pack_stereo_range(256, g_ylr, g_yli, g_yrr, g_yri, g_r0, g_i0, 0, st->gs);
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
                          st->F[c0] + (size_t)st->fdl_wr[c0] * st->gs,
                          st->F[c1] + (size_t)st->fdl_wr[c1] * st->gs, g0, g1);
      } else {
        int q = ns >> 2;
        int q0 = ((q >> 2) * ui / usl) << 2;
        int q1 = ((q >> 2) * (ui + 1)) / usl << 2;
        unpack_single_range(ns, rr, ri,
                            st->F[c0] + (size_t)st->fdl_wr[c0] * st->gs, q0, q1);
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
  int ns = st->ns, sl = st->fft_sl, psl = st->pack_sl, osl = st->ola_sl;
  int nst = fft_num_stages(ns);
  int fft_ops = nst * sl;
  int or_blks = st->out_ring_blks;
  while (st->inv_ops_done < target_ops) {
    int op = st->inv_op_idx;
    if (op < psl) {
      int g0 = (st->gs * op) / psl;
      int g1 = (st->gs * (op + 1)) / psl;
      pack_stereo_range(ns, st->ylr, st->yli, st->yrr, st->yri, st->wr1, st->wi1, g0, g1);
    } else if (op < psl + fft_ops) {
      int fop = op - psl;
      int st_i = fop / sl;
      int sl_i = fop - st_i * sl;
      fft_exec_stage_slice(ns, st_i, 1, 0, st->wr1, st->wi1, st->wr0, st->wi0, sl_i, sl);
    } else {
      int oi = op - psl - fft_ops;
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
  int stage_in_nz = nz_mask & st->chan_mask;
  if (!stage_in_nz && stage_is_idle(st)) return;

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
      if (st->ready_nz[c]) { set_fnz(st, c, wr, 1); act[n_act++] = c; }
      else                 { set_fnz(st, c, wr, 0); }
    }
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
            st->act_F[na] = st->F[c] + (size_t)slot * st->gs;
            st->act_H[na] = st->H[c] + (size_t)p * st->gs;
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
    st->total_inv_ops = st->cycle_has_mac ? (psl + fft_num_stages(st->ns) * sl + osl) : 0;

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
          mac_multi(st->act_F, st->act_H, st->n_act_mac, st->ylr, st->yli, st->yrr, st->yri, 0, g_split);
          st->mac_g_done = g_split;
        }
      }
    } else {
      if (st->cycle_has_mac) {
        mac_multi(st->act_F, st->act_H, st->n_act_mac, st->ylr, st->yli, st->yrr, st->yri, st->mac_g_done, st->gs);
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
        mac_multi(st->act_F, st->act_H, st->n_act_mac, st->ylr, st->yli, st->yrr, st->yri, st->mac_g_done, g1);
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
  if (stage_in_nz || st->acc_dirty_cnt > 0 || (sub == ks - 1 && st->ready_nz_cnt > 0)) {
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

API int room_run(int id) {
  if (id < 0 || id >= MAX_ROOMS || !rooms[id].used) {
    memset(out, 0, sizeof(out));
    return 0;
  }
  Room *r = &rooms[id];
  int nz_mask = 0;
  for (int c = 0; c < 5; c++) {
    if (r->len[c] > 0 && is_block_nonzero(in + c * B)) nz_mask |= (1 << c);
  }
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

/* ---- What a sound sends into a room. Each used to be seven of the browser's own nodes (a filter, a loudness, a delay, and a loudness and a side for each pair
   of places); here all of a room's are added up in one go. It gives what those nodes gave: the filter follows its control once a block, everything else
   glides sample by sample, worked out exactly every 32 samples and drawn straight between. */
#define SENDS 96
#define DLEN 4096                           /* .06 s at 48000 is 2880 */
typedef struct { double v, to, k; } Glide;   /* where it is, where it is going, and how much of the way is left after 32 samples */
typedef struct { int on, wr, quiet, fresh; Glide c[7]; float g[5], dl, lastf; double b0, b1, b2, a1, a2, x1, x2, y1, y2; float line[DLEN]; } Send;
enum { S_GAIN, S_WAIT, S_CUT, S_G0, S_P0, S_G1, S_P1 };
static Send sends[SENDS]; static float s_rate = 48000;
API float s_in[B];
API int send_open(float rate) {
  s_rate = rate;
  for (int i = 0; i < SENDS; i++) if (!sends[i].on) { memset(&sends[i], 0, sizeof(Send)); sends[i].on = 1; sends[i].quiet = 1 << 20; sends[i].fresh = 1; sends[i].lastf = -1; sends[i].c[S_CUT].v = sends[i].c[S_CUT].to = 20000; return i; }
  return -1;
}
API void send_close(int i) { if (i >= 0 && i < SENDS) sends[i].on = 0; }
/* secs 0: at once. Otherwise that much of the way (as setTargetAtTime counts it) */
API void send_set(int i, int which, float v, float secs) {
  if (i < 0 || i >= SENDS || !sends[i].on) return;
  Glide *c = &sends[i].c[which]; c->to = v;
  if (secs <= 0) { if (c->v != v) sends[i].fresh = 1; c->v = v; c->k = 0; } else c->k = exp(-32.0 / (secs * s_rate));
}
static void send_gains(const Send *s, float *g, float *d) {
  double a = s->c[S_GAIN].v, a0 = a * s->c[S_G0].v, a1 = a * s->c[S_G1].v, p0 = s->c[S_P0].v, p1 = s->c[S_P1].v;
  p0 = (p0 < -1 ? -1 : p0 > 1 ? 1 : p0) + 1; p1 = (p1 < -1 ? -1 : p1 > 1 ? 1 : p1) + 1;
  g[0] = (float)(a0 * cos(p0 * PI_D / 4)); g[1] = (float)(a0 * sin(p0 * PI_D / 4)); g[2] = (float)(a1 * cos(p1 * PI_D / 4)); g[3] = (float)(a1 * sin(p1 * PI_D / 4)); g[4] = (float)a;
  *d = (float)(s->c[S_WAIT].v * s_rate); if (*d < 0) *d = 0; if (*d > DLEN - B - 2) *d = DLEN - B - 2;
}
/* adds s_in, by way of send i, to the five inputs of the room about to run. pairs: 1 leaves the second pair of places out. Returns 1 if there was anything */
API int send_run(int i, int silent, int pairs) {
  if (i < 0 || i >= SENDS || !sends[i].on) return 0;
  Send *s = &sends[i]; float g0[5], d0;
  if (s->quiet > (1 << 19)) { send_gains(s, s->g, &s->dl); }                      /* the first block: start from what it was told */
  if (silent) { if (s->quiet < (1 << 20)) s->quiet += B; } else s->quiet = 0;
  int run = s->quiet <= DLEN;                                                      /* rung out: only the controls go on */
  double f = s->c[S_CUT].v / (s_rate * .5);
  if (run && (float)f != s->lastf) { s->lastf = (float)f;
    if (f >= 1) { s->b0 = 1; s->b1 = s->b2 = s->a1 = s->a2 = 0; }
    else { double w = PI_D * (f < 0 ? 0 : f), al = sin(w) / (2 * 0.70794578438413791), c = cos(w), k = 1 / (1 + al); s->b1 = (1 - c) * k; s->b0 = s->b2 = s->b1 * .5; s->a1 = -2 * c * k; s->a2 = (1 - al) * k; } } /* Q -3 dB */
  float y[B];
  if (run) {
    /* from its own last two in and last two out, as the browser's does it: any other way sounds different while the filter moves */
    double x1 = s->x1, x2 = s->x2, y1 = s->y1, y2 = s->y2, b0 = s->b0, b1 = s->b1, b2 = s->b2, a1 = s->a1, a2 = s->a2;
    for (int n = 0; n < B; n++) { double x = silent ? 0 : s_in[n], o = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = o; y[n] = (float)o; }
    if (silent && fabs(y1) + fabs(y2) < 1e-15) y1 = y2 = 0;
    s->x1 = x1; s->x2 = x2; s->y1 = y1; s->y2 = y2;
    for (int n = 0; n < B; n++) s->line[(s->wr + n) & (DLEN - 1)] = y[n];
  }
  for (int q = 0; q < B; q += 32) {
    memcpy(g0, s->g, sizeof g0); d0 = s->dl; int moved = 0;
    for (int k = 0; k < 7; k++) { Glide *c = &s->c[k]; if (c->v != c->to) { moved |= k != S_CUT; c->v = c->to + (c->v - c->to) * c->k; if (fabs(c->v - c->to) < 1e-7 * (1 + fabs(c->to))) c->v = c->to; } }
    if (moved || s->fresh) { send_gains(s, s->g, &s->dl); s->fresh = moved; }
    if (!run) continue;
    float o[32]; const float d1 = s->dl; 
    if (d0 == d1 && d0 == (int)d0) { int at = s->wr + q - (int)d0; for (int n = 0; n < 32; n++) o[n] = s->line[(at + n) & (DLEN - 1)]; }
    else for (int n = 0; n < 32; n++) { float d = d0 + (d1 - d0) * (n + 1) / 32; int w = (int)d; float u = d - w; int at = s->wr + q + n - w; o[n] = s->line[at & (DLEN - 1)] * (1 - u) + s->line[(at - 1) & (DLEN - 1)] * u; }
    for (int c = 0; c < 5; c++) { if (pairs == 1 && (c == 2 || c == 3)) continue; float a = g0[c], b = (s->g[c] - a) / 32; if (a == 0 && b == 0) continue;
      f4 va = { a + b, a + 2 * b, a + 3 * b, a + 4 * b }, vb = { 4 * b, 4 * b, 4 * b, 4 * b }; float *t = in + c * B + q; for (int n = 0; n < 32; n += 4) { S4(t + n, L4(t + n) + L4(o + n) * va); va += vb; } }
  }
  if (run) s->wr = (s->wr + B) & (DLEN - 1);
  return run;
}
/* the room was not being played for so many blocks: what was gliding has got that much further, and what was waiting has gone */
API void send_skip(int i, int blocks) {
  if (i < 0 || i >= SENDS || !sends[i].on) return;
  Send *s = &sends[i]; for (int k = 0; k < 7; k++) { Glide *c = &s->c[k]; c->v = c->to + (c->v - c->to) * pow(c->k, 4.0 * blocks); }
  memset(s->line, 0, sizeof s->line); s->x1 = s->x2 = s->y1 = s->y2 = 0; s->quiet = 1 << 20; s->fresh = 1;
}
