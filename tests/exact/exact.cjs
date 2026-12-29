'use strict';

const C = 343;
const RATE = 48000;
const R_MIN = 0.3;

// 32-tap Blackman-windowed sinc LUT with linear phase interpolation (error < -115 dB)
const SINC_TAPS = 32;
const SINC_HALF = SINC_TAPS / 2;
const SINC_PHASES = 1024;
const SINC_LUT = new Float32Array((SINC_PHASES + 1) * SINC_TAPS);
for (let p = 0; p <= SINC_PHASES; p++) {
  const f = p / SINC_PHASES;
  let sum = 0;
  const off = p * SINC_TAPS;
  for (let k = 0; k < SINC_TAPS; k++) {
    const x = (k - SINC_HALF + 1) - f;
    const w = 0.42 + 0.5 * Math.cos(Math.PI * x / SINC_HALF) + 0.08 * Math.cos(2 * Math.PI * x / SINC_HALF);
    const sc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const v = sc * w;
    SINC_LUT[off + k] = v;
    sum += v;
  }
  for (let k = 0; k < SINC_TAPS; k++) SINC_LUT[off + k] /= sum;
}

// 3-band linear-phase FIR basis for [250, 1000, 4000] Hz; sums identically to a delta at FILTER_DELAY
const FILTER_LEN = 129;
const FILTER_DELAY = (FILTER_LEN - 1) / 2; // 64 samples (1.33 ms)
const BAND_BASIS = (() => {
  const fc1 = 550 / RATE, fc2 = 2000 / RATE;
  const lo = new Float64Array(FILTER_LEN);
  const lp2 = new Float64Array(FILTER_LEN);
  let s1 = 0, s2 = 0;
  for (let n = 0; n < FILTER_LEN; n++) {
    const k = n - FILTER_DELAY;
    const w = 0.54 - 0.46 * Math.cos(2 * Math.PI * n / (FILTER_LEN - 1));
    const v1 = (k === 0 ? 2 * fc1 : Math.sin(2 * Math.PI * fc1 * k) / (Math.PI * k)) * w;
    const v2 = (k === 0 ? 2 * fc2 : Math.sin(2 * Math.PI * fc2 * k) / (Math.PI * k)) * w;
    lo[n] = v1; lp2[n] = v2;
    s1 += v1; s2 += v2;
  }
  const mid = new Float64Array(FILTER_LEN);
  const hi = new Float64Array(FILTER_LEN);
  for (let n = 0; n < FILTER_LEN; n++) {
    lo[n] /= s1;
    lp2[n] /= s2;
    mid[n] = lp2[n] - lo[n];
    hi[n] = (n === FILTER_DELAY ? 1 : 0) - lp2[n];
  }
  return [lo, mid, hi];
})();

function normWall(w) {
  return typeof w === 'number' ? [w, w, w] : [w[0], w[1], w[2]];
}

function normWalls(walls) {
  return {
    x0: normWall(walls.x0), x1: normWall(walls.x1),
    y0: normWall(walls.y0), y1: normWall(walls.y1),
    z0: normWall(walls.z0), z1: normWall(walls.z1),
  };
}

// Canonical wall-bounce ID independent of listener position: '0' or e.g. 'x1,y0:2,z1:3'
function makeId(nx, ny, nz) {
  if (nx === 0 && ny === 0 && nz === 0) return '0';
  let s = '';
  if (nx !== 0) s += (nx > 0 ? 'x1' : 'x0') + (Math.abs(nx) > 1 ? ':' + Math.abs(nx) : '');
  if (ny !== 0) s += (s ? ',' : '') + (ny > 0 ? 'y1' : 'y0') + (Math.abs(ny) > 1 ? ':' + Math.abs(ny) : '');
  if (nz !== 0) s += (s ? ',' : '') + (nz > 0 ? 'z1' : 'z0') + (Math.abs(nz) > 1 ? ':' + Math.abs(nz) : '');
  return s;
}

function parseId(id) {
  if (id === '0') return [0, 0, 0];
  let nx = 0, ny = 0, nz = 0;
  for (const part of id.split(',')) {
    const colon = part.indexOf(':');
    const wall = colon < 0 ? part : part.slice(0, colon);
    const cnt = colon < 0 ? 1 : parseInt(part.slice(colon + 1), 10);
    const sgn = wall[1] === '1' ? 1 : -1;
    if (wall[0] === 'x') nx = sgn * cnt;
    else if (wall[0] === 'y') ny = sgn * cnt;
    else if (wall[0] === 'z') nz = sgn * cnt;
  }
  return [nx, ny, nz];
}

function axisPos(a, L, s, n) {
  return (n & 1) === 0 ? s + n * L : 2 * a + (n + 1) * L - s;
}

function axisBounces(n) {
  const a = Math.abs(n);
  return [(a + (n < 0 ? 1 : 0)) >> 1, (a + (n > 0 ? 1 : 0)) >> 1];
}

function imageAt(room, src, walls, nx, ny, nz) {
  const Lx = room.x[1] - room.x[0], Ly = room.y[1] - room.y[0], Lz = room.z[1] - room.z[0];
  const [cx0, cx1] = axisBounces(nx);
  const [cy0, cy1] = axisBounces(ny);
  const [cz0, cz1] = axisBounces(nz);
  const g = [
    Math.pow(walls.x0[0], cx0) * Math.pow(walls.x1[0], cx1) *
    Math.pow(walls.y0[0], cy0) * Math.pow(walls.y1[0], cy1) *
    Math.pow(walls.z0[0], cz0) * Math.pow(walls.z1[0], cz1),
    Math.pow(walls.x0[1], cx0) * Math.pow(walls.x1[1], cx1) *
    Math.pow(walls.y0[1], cy0) * Math.pow(walls.y1[1], cy1) *
    Math.pow(walls.z0[1], cz0) * Math.pow(walls.z1[1], cz1),
    Math.pow(walls.x0[2], cx0) * Math.pow(walls.x1[2], cx1) *
    Math.pow(walls.y0[2], cy0) * Math.pow(walls.y1[2], cy1) *
    Math.pow(walls.z0[2], cz0) * Math.pow(walls.z1[2], cz1),
  ];
  return {
    id: makeId(nx, ny, nz),
    x: axisPos(room.x[0], Lx, src.x, nx),
    y: axisPos(room.y[0], Ly, src.y, ny),
    z: axisPos(room.z[0], Lz, src.z, nz),
    g,
    order: Math.abs(nx) + Math.abs(ny) + Math.abs(nz),
  };
}

function images(room, src, tmax) {
  const walls = normWalls(room.walls);
  const [ax, bx] = room.x, [ay, by] = room.y, [az, bz] = room.z;
  const Lx = bx - ax, Ly = by - ay, Lz = bz - az;
  const dmax = C * tmax;
  const dmax2 = dmax * dmax;
  const nxMax = Math.ceil(dmax / Lx) + 1;
  const nyMax = Math.ceil(dmax / Ly) + 1;
  const nzMax = Math.ceil(dmax / Lz) + 1;
  const out = [];

  for (let nx = -nxMax; nx <= nxMax; nx++) {
    const ix = axisPos(ax, Lx, src.x, nx);
    const dx = ix < ax ? ax - ix : (ix > bx ? ix - bx : 0);
    if (dx > dmax) continue;
    const [cx0, cx1] = axisBounces(nx);
    const gx0 = Math.pow(walls.x0[0], cx0) * Math.pow(walls.x1[0], cx1);
    const gx1 = Math.pow(walls.x0[1], cx0) * Math.pow(walls.x1[1], cx1);
    const gx2 = Math.pow(walls.x0[2], cx0) * Math.pow(walls.x1[2], cx1);
    if (nx !== 0 && gx0 === 0 && gx1 === 0 && gx2 === 0) continue;

    for (let ny = -nyMax; ny <= nyMax; ny++) {
      const iy = axisPos(ay, Ly, src.y, ny);
      const dy = iy < ay ? ay - iy : (iy > by ? iy - by : 0);
      const dxy2 = dx * dx + dy * dy;
      if (dxy2 > dmax2) continue;
      const [cy0, cy1] = axisBounces(ny);
      const gxy0 = gx0 * Math.pow(walls.y0[0], cy0) * Math.pow(walls.y1[0], cy1);
      const gxy1 = gx1 * Math.pow(walls.y0[1], cy0) * Math.pow(walls.y1[1], cy1);
      const gxy2 = gx2 * Math.pow(walls.y0[2], cy0) * Math.pow(walls.y1[2], cy1);
      if ((nx !== 0 || ny !== 0) && gxy0 === 0 && gxy1 === 0 && gxy2 === 0) continue;

      for (let nz = -nzMax; nz <= nzMax; nz++) {
        const iz = axisPos(az, Lz, src.z, nz);
        const dz = iz < az ? az - iz : (iz > bz ? iz - bz : 0);
        if (dxy2 + dz * dz > dmax2) continue;
        const [cz0, cz1] = axisBounces(nz);
        const g0 = gxy0 * Math.pow(walls.z0[0], cz0) * Math.pow(walls.z1[0], cz1);
        const g1 = gxy1 * Math.pow(walls.z0[1], cz0) * Math.pow(walls.z1[1], cz1);
        const g2 = gxy2 * Math.pow(walls.z0[2], cz0) * Math.pow(walls.z1[2], cz1);
        const order = Math.abs(nx) + Math.abs(ny) + Math.abs(nz);
        if (order > 0 && g0 === 0 && g1 === 0 && g2 === 0) continue;
        out.push({ id: makeId(nx, ny, nz), x: ix, y: iy, z: iz, g: [g0, g1, g2], order });
      }
    }
  }
  return out;
}

// Delay-compensated linear-phase 3-band FIR; h.delay === FILTER_DELAY (64)
function filter3(g) {
  const [g0, g1, g2] = typeof g === 'number' ? [g, g, g] : g;
  const h = new Float32Array(FILTER_LEN);
  h.delay = FILTER_DELAY;
  if (g0 === g1 && g1 === g2) {
    h[FILTER_DELAY] = g0;
    return h;
  }
  const [b0, b1, b2] = BAND_BASIS;
  for (let n = 0; n < FILTER_LEN; n++) {
    h[n] = g0 * b0[n] + g1 * b1[n] + g2 * b2[n];
  }
  return h;
}

function splatSinc(arr, len, dSamples, amp) {
  const i0 = Math.floor(dSamples);
  const frac = dSamples - i0;
  const pf = frac * SINC_PHASES;
  const p = pf | 0;
  const alpha = pf - p;
  const off0 = p * SINC_TAPS;
  const off1 = off0 + SINC_TAPS;
  const base = i0 - SINC_HALF + 1;
  const kStart = base < 0 ? -base : 0;
  const kEnd = base + SINC_TAPS > len ? len - base : SINC_TAPS;
  for (let k = kStart; k < kEnd; k++) {
    const w0 = SINC_LUT[off0 + k];
    arr[base + k] += amp * (w0 + alpha * (SINC_LUT[off1 + k] - w0));
  }
}

function splatSinc4(W, X, Y, Z, len, dSamples, aw, ax, ay, az) {
  const i0 = Math.floor(dSamples);
  const frac = dSamples - i0;
  const pf = frac * SINC_PHASES;
  const p = pf | 0;
  const alpha = pf - p;
  const off0 = p * SINC_TAPS;
  const off1 = off0 + SINC_TAPS;
  const base = i0 - SINC_HALF + 1;
  const kStart = base < 0 ? -base : 0;
  const kEnd = base + SINC_TAPS > len ? len - base : SINC_TAPS;
  for (let k = kStart; k < kEnd; k++) {
    const w0 = SINC_LUT[off0 + k];
    const w = w0 + alpha * (SINC_LUT[off1 + k] - w0);
    const idx = base + k;
    W[idx] += aw * w;
    X[idx] += ax * w;
    Y[idx] += ay * w;
    Z[idx] += az * w;
  }
}

// Delay-compensated symmetric convolution with a BAND_BASIS filter
function convolveBandAdd(dst, src, basis, len, pad) {
  const M = FILTER_DELAY;
  const b0 = basis[M];
  for (let n = 0; n < len; n++) {
    const c = n + pad;
    let acc = b0 * src[c];
    for (let k = 1; k <= M; k++) {
      acc += basis[M - k] * (src[c - k] + src[c + k]);
    }
    dst[n] += acc;
  }
}

function responseFromImages(imgs, listener, tmax, skip) {
  const N = Math.ceil(tmax * RATE);
  const lx = listener.x, ly = listener.y, lz = listener.z;
  const dmax = C * tmax;
  const dmax2 = dmax * dmax;

  let allFlat = true;
  for (let i = 0; i < imgs.length; i++) {
    const g = imgs[i].g;
    if (g[0] !== g[1] || g[1] !== g[2]) { allFlat = false; break; }
  }

  const W = new Float32Array(N);
  const X = new Float32Array(N);
  const Y = new Float32Array(N);
  const Z = new Float32Array(N);

  if (allFlat) {
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      if (skip && skip.has(im.id)) continue;
      const dx = im.x - lx, dy = im.y - ly, dz = im.z - lz;
      const r2 = dx * dx + dy * dy + dz * dz;
      if (r2 > dmax2) continue;
      const r = Math.sqrt(r2);
      const invR = 1 / (r > R_MIN ? r : R_MIN);
      const aw = im.g[0] * invR;
      const u = r > 1e-12 ? aw / r : 0;
      splatSinc4(W, X, Y, Z, N, (r / C) * RATE, aw, dx * u, dy * u, dz * u);
    }
    return { W, X, Y, Z };
  }

  // Frequency-dependent path: splat into 3 band buffers (padded by FILTER_DELAY), then convolve once per band
  const pad = FILTER_DELAY;
  const plen = N + 2 * pad;
  const bW = [new Float32Array(plen), new Float32Array(plen), new Float32Array(plen)];
  const bX = [new Float32Array(plen), new Float32Array(plen), new Float32Array(plen)];
  const bY = [new Float32Array(plen), new Float32Array(plen), new Float32Array(plen)];
  const bZ = [new Float32Array(plen), new Float32Array(plen), new Float32Array(plen)];

  for (let i = 0; i < imgs.length; i++) {
    const im = imgs[i];
    if (skip && skip.has(im.id)) continue;
    const dx = im.x - lx, dy = im.y - ly, dz = im.z - lz;
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > dmax2) continue;
    const r = Math.sqrt(r2);
    const invR = 1 / (r > R_MIN ? r : R_MIN);
    const u = r > 1e-12 ? invR / r : 0;
    const ux = dx * u, uy = dy * u, uz = dz * u;
    const dSamp = (r / C) * RATE + pad;
    const g = im.g;
    for (let b = 0; b < 3; b++) {
      const gb = g[b];
      if (gb === 0) continue;
      splatSinc4(bW[b], bX[b], bY[b], bZ[b], plen, dSamp, gb * invR, gb * ux, gb * uy, gb * uz);
    }
  }
  for (let b = 0; b < 3; b++) {
    convolveBandAdd(W, bW[b], BAND_BASIS[b], N, pad);
    convolveBandAdd(X, bX[b], BAND_BASIS[b], N, pad);
    convolveBandAdd(Y, bY[b], BAND_BASIS[b], N, pad);
    convolveBandAdd(Z, bZ[b], BAND_BASIS[b], N, pad);
  }
  return { W, X, Y, Z };
}

function response(room, src, listener, tmax, { skip, ids } = {}) {
  let imgs;
  if (ids) {
    const walls = normWalls(room.walls);
    imgs = [];
    for (const id of ids) {
      const [nx, ny, nz] = parseId(id);
      imgs.push(imageAt(room, src, walls, nx, ny, nz));
    }
  } else {
    imgs = images(room, src, tmax);
  }
  return responseFromImages(imgs, listener, tmax, skip);
}

// 16x oversampling via the exact 32-tap Blackman-windowed sinc so walk() achieves < -90 dB error at 8x speed
const OV_K = 16;
const OV_PAD = 32;

function oversampleSignal(sig) {
  const N = sig.length;
  const totalSamp = N + 2 * OV_PAD;
  const ov = new Float32Array(totalSamp * OV_K + 4);
  // Precompute the 16 exact 32-tap sinc phases
  const kernels = new Array(OV_K);
  for (let p = 0; p < OV_K; p++) {
    const f = p / OV_K;
    const ker = new Float64Array(SINC_TAPS);
    let sum = 0;
    for (let k = 0; k < SINC_TAPS; k++) {
      const x = (k - SINC_HALF + 1) - f;
      const w = 0.42 + 0.5 * Math.cos(Math.PI * x / SINC_HALF) + 0.08 * Math.cos(2 * Math.PI * x / SINC_HALF);
      const sc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      ker[k] = sc * w;
      sum += ker[k];
    }
    for (let k = 0; k < SINC_TAPS; k++) ker[k] /= sum;
    kernels[p] = ker;
  }
  for (let n = -OV_PAD; n < N + OV_PAD; n++) {
    const outBase = (n + OV_PAD) * OV_K;
    const base = n - SINC_HALF + 1;
    // Skip regions completely outside the 32-tap support of [0, N-1]
    if (base + SINC_TAPS <= 0 || base >= N) continue;
    const kStart = base < 0 ? -base : 0;
    const kEnd = base + SINC_TAPS > N ? N - base : SINC_TAPS;
    // Phase 0 is an exact Kronecker delta on sig[n]
    ov[outBase] = (n >= 0 && n < N) ? sig[n] : 0;
    for (let p = 1; p < OV_K; p++) {
      const ker = kernels[p];
      let acc = 0;
      for (let k = kStart; k < kEnd; k++) acc += sig[base + k] * ker[k];
      ov[outBase + p] = acc;
    }
  }
  return ov;
}

function prefilterBand(sig, basis) {
  // Pad both ends by FILTER_DELAY so pre-ringing before t=0 matches linear-phase response()
  const N = sig.length;
  const M = FILTER_DELAY;
  const out = new Float32Array(N + 2 * M);
  const b0 = basis[M];
  for (let i = 0; i < out.length; i++) {
    const n = i - M;
    let acc = (n >= 0 && n < N) ? b0 * sig[n] : 0;
    for (let k = 1; k <= M; k++) {
      const iL = n - k, iR = n + k;
      const sL = (iL >= 0 && iL < N) ? sig[iL] : 0;
      const sR = (iR >= 0 && iR < N) ? sig[iR] : 0;
      acc += basis[M - k] * (sL + sR);
    }
    out[i] = acc;
  }
  return out;
}

function walk(room, src, signal, path, { ids, tmax = 0.6 } = {}) {
  const N = signal.length;
  const W = new Float32Array(N);
  const X = new Float32Array(N);
  const Y = new Float32Array(N);
  const Z = new Float32Array(N);

  let imgs;
  if (ids) {
    const walls = normWalls(room.walls);
    imgs = [];
    for (const id of ids) {
      const [nx, ny, nz] = parseId(id);
      const im = imageAt(room, src, walls, nx, ny, nz);
      if (im.order > 0 && im.g[0] === 0 && im.g[1] === 0 && im.g[2] === 0) continue;
      imgs.push(im);
    }
  } else {
    imgs = images(room, src, tmax);
  }

  let allFlat = true;
  for (let i = 0; i < imgs.length; i++) {
    const g = imgs[i].g;
    if (g[0] !== g[1] || g[1] !== g[2]) { allFlat = false; break; }
  }

  // Sample path(t) every 16 samples and linearly interpolate r(t) and direction per block
  const BLOCK = 16;
  const nBlocks = Math.ceil(N / BLOCK);
  const px = new Float64Array(nBlocks + 1);
  const py = new Float64Array(nBlocks + 1);
  const pz = new Float64Array(nBlocks + 1);
  for (let k = 0; k <= nBlocks; k++) {
    const sIdx = k * BLOCK < N ? k * BLOCK : N;
    const pt = path(sIdx / RATE);
    px[k] = pt.x; py[k] = pt.y; pz[k] = pt.z;
  }

  const invC_Rate = RATE / C;
  const minPos = (OV_PAD - SINC_HALF) * OV_K;

  if (allFlat) {
    const ov = oversampleSignal(signal);
    const maxPos = ov.length - 3;
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      const ix = im.x, iy = im.y, iz = im.z;
      const g0 = im.g[0];
      if (g0 === 0) continue;

      let dx = ix - px[0], dy = iy - py[0], dz = iz - pz[0];
      let r = Math.hypot(dx, dy, dz);
      let d0 = r * invC_Rate;
      let invR = g0 / (r > R_MIN ? r : R_MIN);
      let u = r > 1e-12 ? invR / r : 0;
      let w0 = invR, x0 = dx * u, y0 = dy * u, z0 = dz * u;

      for (let b = 0; b < nBlocks; b++) {
        const nStart = b * BLOCK;
        const nEnd = nStart + BLOCK < N ? nStart + BLOCK : N;
        const len = nEnd - nStart;
        const invLen = 1 / len;

        dx = ix - px[b + 1]; dy = iy - py[b + 1]; dz = iz - pz[b + 1];
        r = Math.hypot(dx, dy, dz);
        const d1 = r * invC_Rate;
        invR = g0 / (r > R_MIN ? r : R_MIN);
        u = r > 1e-12 ? invR / r : 0;
        const w1 = invR, x1 = dx * u, y1 = dy * u, z1 = dz * u;

        let pos = (nStart - d0 + OV_PAD) * OV_K;
        const step = (1 - (d1 - d0) * invLen) * OV_K;
        const dw = (w1 - w0) * invLen, dxg = (x1 - x0) * invLen;
        const dyg = (y1 - y0) * invLen, dzg = (z1 - z0) * invLen;

        if (pos + len * step > minPos && pos < maxPos) {
          let gw = w0, gx = x0, gy = y0, gz = z0;
          for (let n = nStart; n < nEnd; n++) {
            if (pos >= minPos && pos < maxPos) {
              const idx = pos | 0;
              const f = pos - idx;
              const a0 = ov[idx - 1], a1 = ov[idx], a2 = ov[idx + 1], a3 = ov[idx + 2];
              const c1 = 0.5 * (a2 - a0);
              const c2 = a0 - 2.5 * a1 + 2 * a2 - 0.5 * a3;
              const c3 = 0.5 * (a3 - a0) + 1.5 * (a1 - a2);
              const s = ((c3 * f + c2) * f + c1) * f + a1;
              W[n] += gw * s;
              X[n] += gx * s;
              Y[n] += gy * s;
              Z[n] += gz * s;
            }
            pos += step;
            gw += dw; gx += dxg; gy += dyg; gz += dzg;
          }
        }
        d0 = d1; w0 = w1; x0 = x1; y0 = y1; z0 = z1;
      }
    }
    return { W, X, Y, Z };
  }

  // Frequency-dependent path: prefilter signal into 3 bands (left-padded by FILTER_DELAY) and oversample each once
  const ov0 = oversampleSignal(prefilterBand(signal, BAND_BASIS[0]));
  const ov1 = oversampleSignal(prefilterBand(signal, BAND_BASIS[1]));
  const ov2 = oversampleSignal(prefilterBand(signal, BAND_BASIS[2]));
  const maxPos = ov0.length - 3;
  const pad3 = OV_PAD + FILTER_DELAY;
  const minPos3 = (OV_PAD - SINC_HALF) * OV_K;

  for (let i = 0; i < imgs.length; i++) {
    const im = imgs[i];
    const ix = im.x, iy = im.y, iz = im.z;
    const g0 = im.g[0], g1 = im.g[1], g2 = im.g[2];
    if (g0 === 0 && g1 === 0 && g2 === 0) continue;

    let dx = ix - px[0], dy = iy - py[0], dz = iz - pz[0];
    let r = Math.hypot(dx, dy, dz);
    let d0 = r * invC_Rate;
    let invR = 1 / (r > R_MIN ? r : R_MIN);
    let u = r > 1e-12 ? invR / r : 0;
    let w0 = invR, x0 = dx * u, y0 = dy * u, z0 = dz * u;

    for (let b = 0; b < nBlocks; b++) {
      const nStart = b * BLOCK;
      const nEnd = nStart + BLOCK < N ? nStart + BLOCK : N;
      const len = nEnd - nStart;
      const invLen = 1 / len;

      dx = ix - px[b + 1]; dy = iy - py[b + 1]; dz = iz - pz[b + 1];
      r = Math.hypot(dx, dy, dz);
      const d1 = r * invC_Rate;
      invR = 1 / (r > R_MIN ? r : R_MIN);
      u = r > 1e-12 ? invR / r : 0;
      const w1 = invR, x1 = dx * u, y1 = dy * u, z1 = dz * u;

      let pos = (nStart - d0 + pad3) * OV_K;
      const step = (1 - (d1 - d0) * invLen) * OV_K;
      const dw = (w1 - w0) * invLen, dxg = (x1 - x0) * invLen;
      const dyg = (y1 - y0) * invLen, dzg = (z1 - z0) * invLen;

      if (pos + len * step > minPos3 && pos < maxPos) {
        let gw = w0, gx = x0, gy = y0, gz = z0;
        for (let n = nStart; n < nEnd; n++) {
          if (pos >= minPos3 && pos < maxPos) {
            const idx = pos | 0;
            const f = pos - idx;
            const f2 = f * f, f3 = f2 * f;
            const k0 = -0.5 * f3 + f2 - 0.5 * f;
            const k1 = 1.5 * f3 - 2.5 * f2 + 1;
            const k2 = -1.5 * f3 + 2 * f2 + 0.5 * f;
            const k3 = 0.5 * f3 - 0.5 * f2;
            const s0 = k0 * ov0[idx - 1] + k1 * ov0[idx] + k2 * ov0[idx + 1] + k3 * ov0[idx + 2];
            const s1 = k0 * ov1[idx - 1] + k1 * ov1[idx] + k2 * ov1[idx + 1] + k3 * ov1[idx + 2];
            const s2 = k0 * ov2[idx - 1] + k1 * ov2[idx] + k2 * ov2[idx + 1] + k3 * ov2[idx + 2];
            const s = g0 * s0 + g1 * s1 + g2 * s2;
            W[n] += gw * s;
            X[n] += gx * s;
            Y[n] += gy * s;
            Z[n] += gz * s;
          }
          pos += step;
          gw += dw; gx += dxg; gy += dyg; gz += dzg;
        }
      }
      d0 = d1; w0 = w1; x0 = x1; y0 = y1; z0 = z1;
    }
  }
  return { W, X, Y, Z };
}

function make(room, src, points, { events = 11, early = 0.1, tmax = 0.6 } = {}) {
  const imgs = images(room, src, tmax);
  const direct = imgs.find(im => im.id === '0');
  const dEarly2 = (C * early) * (C * early);
  const at = new Array(points.length);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    let ptEvents = [];
    let skip = null;

    if (events > 0) {
      const cands = [];
      for (let j = 0; j < imgs.length; j++) {
        const im = imgs[j];
        if (im.id === '0') continue;
        const dx = im.x - p.x, dy = im.y - p.y, dz = im.z - p.z;
        const r2 = dx * dx + dy * dy + dz * dz;
        if (r2 > dEarly2) continue;
        const r = Math.sqrt(r2);
        const g = im.g;
        const amp = Math.sqrt((g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / 3) / (r > R_MIN ? r : R_MIN);
        cands.push({ im, amp });
      }
      cands.sort((a, b) => b.amp - a.amp);
      const take = Math.min(events - 1, cands.length);
      if (direct) ptEvents.push({ id: direct.id, x: direct.x, y: direct.y, z: direct.z, g: direct.g.slice() });
      for (let k = 0; k < take; k++) {
        const im = cands[k].im;
        ptEvents.push({ id: im.id, x: im.x, y: im.y, z: im.z, g: im.g.slice() });
      }
      skip = new Set(ptEvents.map(e => e.id));
    }

    const r = responseFromImages(imgs, p, tmax, skip);
    at[i] = { events: ptEvents, rest: [r.W, r.X, r.Y, r.Z] };
  }

  return { rate: RATE, points, early, at };
}

module.exports = {
  C,
  RATE,
  FILTER_LEN,
  FILTER_DELAY,
  images,
  filter3,
  response,
  walk,
  make,
};
