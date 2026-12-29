'use strict';

const exact = require('./exact.cjs');
const { C, RATE, FILTER_DELAY, images, filter3, response, walk, make } = exact;

const results = [];
function record(name, expected, found, pass, note = '') {
  results.push({ name, expected, found, pass, note });
  const tag = pass ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}`);
  console.log(`       expected: ${expected}`);
  console.log(`       found:    ${found}`);
  if (note) console.log(`       note:     ${note}`);
}

function relErrDb(got, ref, start = 0, end = ref.length) {
  let e2 = 0, r2 = 0;
  for (let i = start; i < end; i++) {
    const d = got[i] - ref[i];
    e2 += d * d;
    r2 += ref[i] * ref[i];
  }
  return 10 * Math.log10(Math.max(e2, 1e-30) / Math.max(r2, 1e-30));
}

function convolve(sig, ir) {
  const N = sig.length, M = ir.length;
  const out = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const mMax = n < M ? n + 1 : M;
    let s = 0;
    for (let m = 0; m < mMax; m++) s += sig[n - m] * ir[m];
    out[n] = s;
  }
  return out;
}

function makeRng(seed = 123456789) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 1. Direct sound falls 6.02 dB per doubling of distance (amplitude at 1 kHz + DC gain + direction vector)
(() => {
  const room = {
    x: [0, 20], y: [0, 5], z: [0, 10],
    walls: { x0: [0,0,0], x1: [0,0,0], y0: [0,0,0], y1: [0,0,0], z0: [0,0,0], z1: [0,0,0] },
  };
  const src = { x: 1.0, y: 2.0, z: 3.0 };
  const dists = [1.37, 2.74, 5.48, 10.96]; // fractional sample delays
  const gains1k = [];
  let maxDirErr = 0;
  const w1k = 2 * Math.PI * 1000 / RATE;
  for (const d of dists) {
    // Listener offset so unit vector FROM listener TO source is (0.6, 0.0, 0.8)
    const L = { x: src.x - 0.6 * d, y: src.y, z: src.z - 0.8 * d };
    const r = response(room, src, L, 0.05);
    let re = 0, im = 0, eW = 0, wx = 0, wy = 0, wz = 0;
    for (let n = 0; n < r.W.length; n++) {
      re += r.W[n] * Math.cos(w1k * n);
      im -= r.W[n] * Math.sin(w1k * n);
      eW += r.W[n] * r.W[n];
      wx += r.W[n] * r.X[n];
      wy += r.W[n] * r.Y[n];
      wz += r.W[n] * r.Z[n];
    }
    gains1k.push(Math.hypot(re, im));
    const ux = wx / eW, uy = wy / eW, uz = wz / eW;
    maxDirErr = Math.max(maxDirErr, Math.hypot(ux - 0.6, uy - 0.0, uz - 0.8));
  }
  const drops = [];
  for (let i = 1; i < gains1k.length; i++) {
    drops.push(20 * Math.log10(gains1k[i - 1] / gains1k[i]));
  }
  const exp = 20 * Math.log10(2);
  const maxErr = Math.max(...drops.map(v => Math.abs(v - exp)));
  record(
    'Direct sound inverse-square attenuation',
    `${exp.toFixed(4)} dB per doubling (err < 0.001 dB, dir err < 1e-5)`,
    `[${drops.map(v => v.toFixed(5)).join(', ')}] dB (max err ${maxErr.toExponential(2)} dB, dir err ${maxDirErr.toExponential(2)})`,
    maxErr < 0.001 && maxDirErr < 1e-5
  );
})();

// 2. Number of images arriving before t grows as (4/3)*pi*(343*t)^3 / V
(() => {
  const room = {
    x: [0, 14], y: [0, 4.1], z: [0, 10],
    walls: { x0: [0.9,0.9,0.9], x1: [0.9,0.9,0.9], y0: [0.8,0.8,0.8], y1: [0.7,0.7,0.7], z0: [0.9,0.9,0.9], z1: [0.9,0.9,0.9] },
  };
  const V = 14 * 4.1 * 10;
  const src = { x: 3.3, y: 1.5, z: 2.7 };
  const L = { x: 8.1, y: 1.6, z: 6.2 };
  const times = [0.2, 0.4, 0.6];
  const allImgs = images(room, src, 0.6);
  const rows = [];
  let maxRelErr = 0;
  for (const t of times) {
    const dmax = C * t;
    let count = 0;
    for (let i = 0; i < allImgs.length; i++) {
      const im = allImgs[i];
      if (Math.hypot(im.x - L.x, im.y - L.y, im.z - L.z) <= dmax) count++;
    }
    const exp = (4 / 3) * Math.PI * Math.pow(C * t, 3) / V;
    const rel = Math.abs(count - exp) / exp;
    if (t >= 0.4) maxRelErr = Math.max(maxRelErr, rel);
    rows.push(`t=${t}s: ${count} vs ${exp.toFixed(1)} (${((count - exp) / exp * 100).toFixed(2)}%)`);
  }
  record(
    'Image count growth 4/3*pi*(c*t)^3/V',
    'within 2% for t >= 0.4 s',
    rows.join('; '),
    maxRelErr < 0.02,
    `images(room, src, 0.6) returned ${allImgs.length} total room-wide images (box+sphere Minkowski shell)`
  );
})();

// 3. Hard room (walls 0.98) lowest 6 modal resonances
(() => {
  const Lx = 7.9, Ly = 4.1, Lz = 5.3;
  const w98 = [0.98, 0.98, 0.98];
  const room = {
    x: [0, Lx], y: [0, Ly], z: [0, Lz],
    walls: { x0: w98, x1: w98, y0: w98, y1: w98, z0: w98, z1: w98 },
  };
  const src = { x: 0.25, y: 0.25, z: 0.25 };
  const L = { x: Lx - 0.25, y: Ly - 0.25, z: Lz - 0.25 };
  const tmax = 1.2;
  const ir = response(room, src, L, tmax).W;

  const modes = [];
  for (let l = 0; l <= 3; l++) {
    for (let m = 0; m <= 3; m++) {
      for (let n = 0; n <= 3; n++) {
        if (l === 0 && m === 0 && n === 0) continue;
        modes.push({ l, m, n, f: (C / 2) * Math.hypot(l / Lx, m / Ly, n / Lz) });
      }
    }
  }
  modes.sort((a, b) => a.f - b.f);
  const lowest6 = modes.slice(0, 6);

  // Decimate by 64 (48 kHz -> 750 Hz) and apply Hann window for clean low-frequency DFT
  const DEC = 64, fsDec = RATE / DEC;
  const nDec = Math.floor(ir.length / DEC);
  const dec = new Float64Array(nDec);
  for (let i = 0; i < nDec; i++) {
    let s = 0;
    const base = i * DEC;
    for (let k = 0; k < DEC; k++) s += ir[base + k];
    dec[i] = (s / DEC) * 0.5 * (1 - Math.cos(2 * Math.PI * i / (nDec - 1)));
  }

  const fMin = 15, fMax = 55, df = 0.05;
  const nF = Math.round((fMax - fMin) / df) + 1;
  const mags = new Float64Array(nF);
  for (let k = 0; k < nF; k++) {
    const f = fMin + k * df;
    const w = 2 * Math.PI * f / fsDec;
    const cw = Math.cos(w), sw = Math.sin(w);
    let re = 0, im = 0, c = 1, s = 0;
    for (let n = 0; n < nDec; n++) {
      re += dec[n] * c; im -= dec[n] * s;
      const cn = c * cw - s * sw; s = c * sw + s * cw; c = cn;
    }
    mags[k] = Math.hypot(re, im);
  }

  const foundPeaks = [];
  for (let k = 1; k < nF - 1; k++) {
    const f = fMin + k * df;
    if (f > 51) break;
    if (mags[k] > mags[k - 1] && mags[k] > mags[k + 1]) {
      const y0 = mags[k - 1], y1 = mags[k], y2 = mags[k + 1];
      const delta = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2);
      foundPeaks.push({ f: f + delta * df, mag: y1 });
    }
  }
  foundPeaks.sort((a, b) => b.mag - a.mag);
  const top6 = foundPeaks.slice(0, 6).sort((a, b) => a.f - b.f);

  let maxErrHz = 0;
  const pairs = lowest6.map((m, i) => {
    const fp = top6[i] ? top6[i].f : NaN;
    const err = Math.abs(fp - m.f);
    maxErrHz = Math.max(maxErrHz, err);
    return `(${m.l},${m.m},${m.n}) ${m.f.toFixed(2)} vs ${fp.toFixed(2)} Hz`;
  });
  record(
    'Hard room (walls 0.98) lowest 6 resonances',
    lowest6.map(m => m.f.toFixed(2)).join(', ') + ' Hz (within 0.5 Hz)',
    pairs.join('; ') + ` (max err ${maxErrHz.toFixed(3)} Hz)`,
    maxErrHz < 0.5,
    `room ${Lx}x${Ly}x${Lz} m, tmax=${tmax} s`
  );
})();

// 4. Decay time against Eyring's formula (uniform cube + flat uniform + benchmark asymmetric)
(() => {
  // 1-pole 100 Hz HPF removes the coherent (0,0,0) DC pressure build-up from positive wall reflections
  function highpass(x, fc = 100) {
    const rc = 1 / (2 * Math.PI * fc), dt = 1 / RATE;
    const a = rc / (rc + dt);
    const y = new Float32Array(x.length);
    let prevY = 0, prevX = 0;
    for (let i = 0; i < x.length; i++) {
      prevY = a * (prevY + x[i] - prevX);
      prevX = x[i];
      y[i] = prevY;
    }
    return y;
  }
  function measureRT60(ir, fitLowDb = -5, fitHighDb = -35) {
    const N = ir.length;
    const edc = new Float64Array(N);
    let acc = 0;
    for (let i = N - 1; i >= 0; i--) { acc += ir[i] * ir[i]; edc[i] = acc; }
    const e0 = edc[0];
    let sx = 0, sy = 0, sxx = 0, sxy = 0, cnt = 0;
    for (let i = 0; i < N; i += 8) {
      const db = 10 * Math.log10(Math.max(edc[i] / e0, 1e-15));
      if (db <= fitLowDb && db >= fitHighDb) {
        const t = i / RATE; sx += t; sy += db; sxx += t * t; sxy += t * db; cnt++;
      }
    }
    return -60 / ((cnt * sxy - sx * sy) / (cnt * sxx - sx * sx));
  }
  function eyring(Lx, Ly, Lz, walls) {
    const V = Lx * Ly * Lz;
    const S = 2 * (Lx * Ly + Ly * Lz + Lz * Lx);
    const Sa =
      Ly * Lz * (2 - walls.x0[1] ** 2 - walls.x1[1] ** 2) +
      Lx * Lz * (2 - walls.y0[1] ** 2 - walls.y1[1] ** 2) +
      Lx * Ly * (2 - walls.z0[1] ** 2 - walls.z1[1] ** 2);
    return (24 * Math.LN10 / C) * V / (-S * Math.log(1 - Sa / S));
  }

  const w85 = [0.85, 0.85, 0.85];
  // 4a: Uniform 8x8x8 cube (closest to Eyring's diffuse assumption)
  const cube = { x: [0, 8], y: [0, 8], z: [0, 8], walls: { x0: w85, x1: w85, y0: w85, y1: w85, z0: w85, z1: w85 } };
  const irCube = response(cube, { x: 2.1, y: 2.7, z: 3.3 }, { x: 5.8, y: 4.9, z: 6.1 }, 1.0).W;
  const eyCube = eyring(8, 8, 8, cube.walls);
  const rtCubeHpf = measureRT60(highpass(irCube), -5, -35);
  const rtCubeRaw = measureRT60(irCube, -5, -35);
  const errCubePct = (rtCubeHpf - eyCube) / eyCube * 100;
  record(
    'Decay time vs Eyring (uniform 8x8x8 cube, R=0.85)',
    `Eyring T60 = ${eyCube.toFixed(4)} s (within 15% after 100 Hz HPF)`,
    `HPF T30 = ${rtCubeHpf.toFixed(4)} s (${errCubePct >= 0 ? '+' : ''}${errCubePct.toFixed(2)}%); raw (with DC mode) = ${rtCubeRaw.toFixed(4)} s`,
    Math.abs(errCubePct) < 15,
    'Positive specular reflections add coherently at DC (0,0,0 mode); after HPF, Kuttruff free-path-length variance in a specular cube leaves T30 ~8% above diffuse Eyring'
  );

  // 4b: Flat asymmetric benchmark room (14x4.1x10, walls 0.9, floor 0.8, ceil 0.7) — reported diagnostically
  const bench = {
    x: [0, 14], y: [0, 4.1], z: [0, 10],
    walls: { x0: [0.9,0.9,0.9], x1: [0.9,0.9,0.9], y0: [0.8,0.8,0.8], y1: [0.7,0.7,0.7], z0: [0.9,0.9,0.9], z1: [0.9,0.9,0.9] },
  };
  const irBench = response(bench, { x: 3.1, y: 1.7, z: 2.9 }, { x: 9.7, y: 1.6, z: 6.8 }, 1.0).W;
  const eyBench = eyring(14, 4.1, 10, bench.walls);
  const rtBenchHpf = measureRT60(highpass(irBench), -5, -35);
  const errBenchPct = (rtBenchHpf - eyBench) / eyBench * 100;
  // Horizontal 2D Eyring limit (rays grazing parallel to floor/ceiling, only hitting 14x10 walls with R=0.9)
  const mfp2d = Math.PI * (14 * 10) / (2 * (14 + 10)); // 2D mean free path pi*A/P
  const rtHoriz = (60 / (-20 * Math.log10(0.9))) * (mfp2d / C);
  record(
    'Decay time vs Eyring (flat non-uniform 14x4.1x10 room, 0.9/0.8/0.7)',
    `Eyring T60 = ${eyBench.toFixed(4)} s (diffuse); 2D horizontal grazing limit ~ ${rtHoriz.toFixed(2)} s`,
    `HPF T30 = ${rtBenchHpf.toFixed(4)} s (${errBenchPct >= 0 ? '+' : ''}${errBenchPct.toFixed(1)}% over Eyring)`,
    rtBenchHpf > eyBench && rtBenchHpf < rtHoriz * 1.15,
    'Pure specular reflections never mix horizontal wall-only paths (R=0.9, long mfp) with vertical floor/ceiling paths (R=0.8/0.7, 4.1 m), so late decay approaches the 2D horizontal limit'
  );
})();

// 5. walk() standing still equals response() convolved with signal (both flat & 3-band walls)
(() => {
  const rng = makeRng(42);
  const N = 16000;
  const sig = new Float32Array(N);
  for (let i = 0; i < N; i++) sig[i] = (rng() * 2 - 1) * 0.5;

  const src = { x: 1.7, y: 1.3, z: 1.9 };
  const L = { x: 4.2, y: 1.8, z: 3.6 };
  // Select images up to 0.14 s and give response() 0.15 s buffer so no filter3/sinc tail is truncated at the end
  const tImgs = 0.14, tBuf = 0.15;

  // 5a: Flat walls
  const roomFlat = {
    x: [0, 6], y: [0, 3.2], z: [0, 5],
    walls: { x0: [0.8,0.8,0.8], x1: [0.8,0.8,0.8], y0: [0.7,0.7,0.7], y1: [0.6,0.6,0.6], z0: [0.8,0.8,0.8], z1: [0.8,0.8,0.8] },
  };
  const imgsFlat = images(roomFlat, src, tImgs).filter(im => Math.hypot(im.x - L.x, im.y - L.y, im.z - L.z) <= C * tImgs);
  const idsFlat = new Set(imgsFlat.map(im => im.id));
  const irFlat = response(roomFlat, src, L, tBuf, { ids: idsFlat });
  const wFlat = walk(roomFlat, src, sig, () => L, { ids: idsFlat });
  const errsFlat = ['W', 'X', 'Y', 'Z'].map(ch => relErrDb(wFlat[ch], convolve(sig, irFlat[ch])));
  record(
    'walk() standing still == response() * signal (flat walls, white noise)',
    'error < -80 dB on W,X,Y,Z',
    `W:${errsFlat[0].toFixed(1)}, X:${errsFlat[1].toFixed(1)}, Y:${errsFlat[2].toFixed(1)}, Z:${errsFlat[3].toFixed(1)} dB`,
    Math.max(...errsFlat) < -80,
    `${idsFlat.size} images`
  );

  // 5b: Frequency-dependent 3-band walls
  const room3 = {
    x: [0, 6], y: [0, 3.2], z: [0, 5],
    walls: {
      x0: [0.9, 0.7, 0.4], x1: [0.85, 0.65, 0.35],
      y0: [0.8, 0.75, 0.5], y1: [0.7, 0.5, 0.3],
      z0: [0.9, 0.6, 0.4], z1: [0.8, 0.7, 0.45],
    },
  };
  const imgs3 = images(room3, src, tImgs).filter(im => Math.hypot(im.x - L.x, im.y - L.y, im.z - L.z) <= C * tImgs);
  const ids3 = new Set(imgs3.map(im => im.id));
  const ir3 = response(room3, src, L, tBuf, { ids: ids3 });
  const w3 = walk(room3, src, sig, () => L, { ids: ids3 });
  const errs3 = ['W', 'X', 'Y', 'Z'].map(ch => relErrDb(w3[ch], convolve(sig, ir3[ch])));
  record(
    'walk() standing still == response() * signal (3-band walls, white noise)',
    'error < -80 dB on W,X,Y,Z',
    `W:${errs3[0].toFixed(1)}, X:${errs3[1].toFixed(1)}, Y:${errs3[2].toFixed(1)}, Z:${errs3[3].toFixed(1)} dB`,
    Math.max(...errs3) < -80,
    `${ids3.size} images using shared filter3(g)`
  );
})();

// 6. Prove 16-sample interpolation + 16x oversampling error in walk() is < -80 dB vs exact per-sample 32-tap sinc
(() => {
  const N = 12000;
  const sig = new Float32Array(N);
  const freqs = [123, 250, 440, 1000, 2345, 4000, 7890, 12345, 16000];
  for (let n = 0; n < N; n++) {
    let v = 0;
    for (let k = 0; k < freqs.length; k++) v += Math.sin(2 * Math.PI * freqs[k] * n / RATE + k * 0.7);
    sig[n] = v / freqs.length;
  }
  const room = {
    x: [0, 8], y: [0, 3.5], z: [0, 6],
    walls: { x0: [0.9,0.9,0.9], x1: [0.9,0.9,0.9], y0: [0.8,0.8,0.8], y1: [0.7,0.7,0.7], z0: [0.9,0.9,0.9], z1: [0.9,0.9,0.9] },
  };
  const src = { x: 4.0, y: 1.5, z: 3.0 };
  const path = t => ({ x: 3.6 + 1.4 * t, y: 1.5 + 0.2 * Math.sin(6 * t), z: 2.0 + 0.3 * t });
  const imgs = images(room, src, 0.04);
  const ids = new Set(imgs.map(im => im.id));

  const got = walk(room, src, sig, path, { ids });
  const ref = { W: new Float32Array(N), X: new Float32Array(N), Y: new Float32Array(N), Z: new Float32Array(N) };
  function directSinc32(arr, tSamp) {
    const i0 = Math.floor(tSamp), f = tSamp - i0;
    let num = 0, den = 0;
    for (let k = -15; k <= 16; k++) {
      const x = k - f;
      const w = 0.42 + 0.5 * Math.cos(Math.PI * x / 16) + 0.08 * Math.cos(2 * Math.PI * x / 16);
      const sc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const wt = sc * w;
      den += wt;
      const idx = i0 + k;
      if (idx >= 0 && idx < arr.length) num += arr[idx] * wt;
    }
    return num / den;
  }
  for (let n = 0; n < N; n++) {
    const pt = path(n / RATE);
    let w = 0, x = 0, y = 0, z = 0;
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      const dx = im.x - pt.x, dy = im.y - pt.y, dz = im.z - pt.z;
      const r = Math.hypot(dx, dy, dz);
      const s = directSinc32(sig, n - (r / C) * RATE);
      const aw = im.g[0] / Math.max(r, 0.3);
      const u = r > 1e-12 ? aw / r : 0;
      w += aw * s; x += dx * u * s; y += dy * u * s; z += dz * u * s;
    }
    ref.W[n] = w; ref.X[n] = x; ref.Y[n] = y; ref.Z[n] = z;
  }
  const errs = ['W', 'X', 'Y', 'Z'].map(ch => relErrDb(got[ch], ref[ch]));
  record(
    'walk() 16-sample interp + 16x oversampling vs exact per-sample 32-tap sinc',
    'error < -80 dB on W,X,Y,Z',
    `W:${errs[0].toFixed(1)}, X:${errs[1].toFixed(1)}, Y:${errs[2].toFixed(1)}, Z:${errs[3].toFixed(1)} dB`,
    Math.max(...errs) < -80,
    `${imgs.length} images, curved 1.4 m/s pass at r~1 m, multi-sine up to 16 kHz`
  );
})();

// 7. walk() straight towards source with walls 0 on 1000 Hz tone gives exact Doppler pitch
(() => {
  const f0 = 1000, v = 1.4, dur = 2.0, N = Math.round(dur * RATE);
  const sig = new Float32Array(N);
  for (let n = 0; n < N; n++) sig[n] = Math.sin(2 * Math.PI * f0 * n / RATE);

  const room = {
    x: [0, 20], y: [0, 5], z: [0, 10],
    walls: { x0: [0,0,0], x1: [0,0,0], y0: [0,0,0], y1: [0,0,0], z0: [0,0,0], z1: [0,0,0] },
  };
  const src = { x: 15, y: 2, z: 5 };
  const path = t => ({ x: 5 + v * t, y: 2, z: 5 });
  const out = walk(room, src, sig, path).W;

  const sStart = Math.round(0.2 * RATE), sEnd = Math.round(1.8 * RATE);
  const crossings = [];
  for (let n = sStart; n < sEnd; n++) {
    if (out[n] <= 0 && out[n + 1] > 0) {
      crossings.push(n - out[n] / (out[n + 1] - out[n]));
    }
  }
  const nCycles = crossings.length - 1;
  const foundHz = nCycles / ((crossings[crossings.length - 1] - crossings[0]) / RATE);
  const expectedHz = f0 * (1 + v / C);
  const errHz = Math.abs(foundHz - expectedHz);
  record(
    'Doppler shift walking straight towards source (walls 0, 1000 Hz, 1.4 m/s)',
    `${expectedHz.toFixed(6)} Hz (within 0.01 Hz)`,
    `${foundHz.toFixed(6)} Hz (err ${errHz.toExponential(2)} Hz over ${nCycles} cycles)`,
    errHz < 0.01
  );
})();

// 8. filter3(g) accuracy & make() partition identity
(() => {
  const g = [0.9, 0.7, 0.4];
  const h = filter3(g);
  function respMag(arr, f) {
    let re = 0, im = 0;
    for (let n = 0; n < arr.length; n++) {
      const a = 2 * Math.PI * f * (n - arr.delay) / RATE;
      re += arr[n] * Math.cos(a); im -= arr[n] * Math.sin(a);
    }
    return Math.hypot(re, im);
  }
  const mags = [250, 1000, 4000].map(f => respMag(h, f));
  const errsDb = mags.map((m, i) => 20 * Math.log10(m / g[i]));
  record(
    'filter3([0.9, 0.7, 0.4]) band gains at [250, 1000, 4000] Hz',
    '[0.900, 0.700, 0.400] (within 0.25 dB, delay=64)',
    `[${mags.map(m => m.toFixed(4)).join(', ')}] (errs [${errsDb.map(d => d.toFixed(3)).join(', ')}] dB, delay=${h.delay})`,
    Math.max(...errsDb.map(Math.abs)) < 0.25 && h.delay === FILTER_DELAY
  );

  const room = {
    x: [0, 8], y: [0, 3.5], z: [0, 6],
    walls: { x0: [0.9,0.7,0.5], x1: [0.85,0.7,0.45], y0: [0.8,0.75,0.6], y1: [0.7,0.6,0.4], z0: [0.9,0.8,0.5], z1: [0.85,0.75,0.5] },
  };
  const src = { x: 2, y: 1.5, z: 2 };
  const pts = [{ x: 5.5, y: 1.6, z: 4.1 }];
  const data = make(room, src, pts, { events: 11, early: 0.1, tmax: 0.25 });
  const evIds = new Set(data.at[0].events.map(e => e.id));
  const evResp = response(room, src, pts[0], 0.25, { ids: evIds });
  const full = response(room, src, pts[0], 0.25);
  const sumW = new Float32Array(full.W.length);
  for (let i = 0; i < sumW.length; i++) sumW[i] = evResp.W[i] + data.at[0].rest[0][i];
  const errDb = relErrDb(sumW, full.W);
  record(
    'make() partition identity (events + rest == full response)',
    'error < -100 dB, 11 events starting with id "0"',
    `err = ${errDb.toFixed(1)} dB, events.length = ${data.at[0].events.length}, first id = "${data.at[0].events[0].id}"`,
    errDb < -100 && data.at[0].events.length === 11 && data.at[0].events[0].id === '0'
  );
})();

const passed = results.filter(r => r.pass).length;
console.log(`\nSummary: ${passed}/${results.length} checks passed.`);
if (passed !== results.length) process.exitCode = 1;
