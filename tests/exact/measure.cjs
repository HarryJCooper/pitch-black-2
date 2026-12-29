'use strict';

// Iterative radix-2 Cooley-Tukey FFT
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
}

function percentile(sorted, p) {
  const m = sorted.length;
  if (m === 0) return null;
  const pos = p * (m - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(m - 1, lo + 1);
  return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
}

function isFoa(x) {
  return x && typeof x === 'object' && x.W && x.X && x.Y && x.Z;
}

// 21 standard IEC 1/3-octave bands from 100 Hz to 10 kHz (10^(k/10) * 100)
function thirdOctaveBands(rate, fftSize) {
  const bands = [];
  const halfStep = Math.pow(10, 1 / 20);
  const binHz = rate / fftSize;
  const maxBin = fftSize >> 1;
  for (let k = 0; k <= 20; k++) {
    const freq = 100 * Math.pow(10, k / 10);
    const fLow = freq / halfStep;
    const fHigh = freq * halfStep;
    const b0 = Math.max(1, Math.ceil(fLow / binHz));
    const b1 = Math.min(maxBin, Math.floor(fHigh / binHz));
    bands.push({ freq, fLow, fHigh, b0, b1 });
  }
  return bands;
}

// 5th-difference click detector: cancels smooth tones (< -85 dB at 1 kHz) while peaking at 1.0 for a unit step
function detectRawClicks(sig, rate, threshold = 8.0) {
  const N = sig.length;
  if (N < 16) return [];
  const h = new Float32Array(N);
  let sigE = 0;
  for (let n = 0; n < N; n++) sigE += sig[n] * sig[n];
  const sigRms = Math.sqrt(sigE / N);
  if (sigRms === 0) return [];

  for (let n = 5; n < N; n++) {
    h[n] = (sig[n] - 5 * sig[n - 1] + 10 * sig[n - 2] - 10 * sig[n - 3] + 5 * sig[n - 4] - sig[n - 5]) / 6;
  }

  // Local noise floor via greatest-of split 10 ms MAD blocks (GO-CFAR: prevents false alarms on smooth onsets)
  const blockLen = Math.max(32, Math.round(0.010 * rate));
  const nBlocks = Math.ceil(N / blockLen);
  const blockSigma = new Float32Array(nBlocks);
  const tmp = new Float32Array(blockLen);
  for (let b = 0; b < nBlocks; b++) {
    const s0 = Math.max(5, b * blockLen);
    const s1 = Math.min(N, (b + 1) * blockLen);
    const len = s1 - s0;
    if (len <= 0) continue;
    for (let i = 0; i < len; i++) tmp[i] = Math.abs(h[s0 + i]);
    const sub = tmp.subarray(0, len);
    sub.sort();
    blockSigma[b] = 1.4826 * sub[len >> 1];
  }

  const absFloor = sigRms * 1e-4; // -80 dB floor relative to signal RMS
  const mergeGap = Math.round(0.005 * rate);
  const events = [];
  for (let n = 5; n < N; n++) {
    const v = Math.abs(h[n]);
    if (v < absFloor) continue;
    const b = Math.min(nBlocks - 1, Math.floor(n / blockLen));
    const sL = b > 0 ? blockSigma[b - 1] : blockSigma[b];
    const sC = blockSigma[b];
    const sR = b + 1 < nBlocks ? blockSigma[b + 1] : blockSigma[b];
    const sigma = Math.max(sL, sC, sR, absFloor / threshold);
    const ratio = v / sigma;
    if (ratio >= threshold) {
      const db = 20 * Math.log10(v / sigRms);
      if (events.length && n - events[events.length - 1].sample <= mergeGap) {
        if (v > events[events.length - 1].peak) {
          events[events.length - 1] = { time: n / rate, sample: n, peak: v, db, ratio };
        }
      } else {
        events.push({ time: n / rate, sample: n, peak: v, db, ratio });
      }
    }
  }
  return events;
}

function measure(got, truth, { rate = 48000 } = {}) {
  const foa = isFoa(got) && isFoa(truth);
  const gW = isFoa(got) ? got.W : got;
  const tW = isFoa(truth) ? truth.W : truth;
  const N = Math.min(gW.length, tW.length);

  // --- 1 & 2. swim (1/3-octave) and level (whole-band) on 50 ms Hann windows every 25 ms ---
  const winLen = Math.round(0.050 * rate);
  const hopLen = Math.round(0.025 * rate);
  let fftSize = 1;
  while (fftSize < winLen) fftSize <<= 1;
  if (fftSize < 4096) fftSize = 4096;

  const hann = new Float64Array(winLen);
  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (winLen - 1)));
  }
  const bands = thirdOctaveBands(rate, fftSize);
  const nBands = bands.length;
  const nWin = N >= winLen ? Math.floor((N - winLen) / hopLen) + 1 : 0;

  const gBandDb = Array.from({ length: nBands }, () => new Float64Array(nWin));
  const tBandDb = Array.from({ length: nBands }, () => new Float64Array(nWin));
  const gLvlDb = new Float64Array(nWin);
  const tLvlDb = new Float64Array(nWin);

  const reG = new Float64Array(fftSize), imG = new Float64Array(fftSize);
  const reT = new Float64Array(fftSize), imT = new Float64Array(fftSize);

  let maxBandTruthDb = -Infinity;
  let maxLvlTruthDb = -Infinity;

  for (let m = 0; m < nWin; m++) {
    const off = m * hopLen;
    reG.fill(0); imG.fill(0);
    reT.fill(0); imT.fill(0);
    let pG = 0, pT = 0;
    for (let i = 0; i < winLen; i++) {
      const w = hann[i];
      const vg = gW[off + i] * w;
      const vt = tW[off + i] * w;
      reG[i] = vg;
      reT[i] = vt;
      pG += vg * vg;
      pT += vt * vt;
    }
    const lg = 10 * Math.log10(Math.max(pG, 1e-30));
    const lt = 10 * Math.log10(Math.max(pT, 1e-30));
    gLvlDb[m] = lg;
    tLvlDb[m] = lt;
    if (lt > maxLvlTruthDb) maxLvlTruthDb = lt;

    fft(reG, imG);
    fft(reT, imT);
    for (let b = 0; b < nBands; b++) {
      const { b0, b1 } = bands[b];
      let bg = 0, bt = 0;
      for (let k = b0; k <= b1; k++) {
        bg += reG[k] * reG[k] + imG[k] * imG[k];
        bt += reT[k] * reT[k] + imT[k] * imT[k];
      }
      const dg = 10 * Math.log10(Math.max(bg, 1e-30));
      const dt = 10 * Math.log10(Math.max(bt, 1e-30));
      gBandDb[b][m] = dg;
      tBandDb[b][m] = dt;
      if (dt > maxBandTruthDb) maxBandTruthDb = dt;
    }
  }

  const rateScale = 0.100 / (hopLen / rate); // convert per-hop change to dB per 100 ms
  const bandFloor = maxBandTruthDb - 40;
  const swimBands = [];
  const allBandDiffs = [];
  const allBandRates = [];
  let activeBands = 0;

  for (let b = 0; b < nBands; b++) {
    const diffs = [];
    const rates = [];
    let prevValid = false;
    let prevSigned = 0;
    for (let m = 0; m < nWin; m++) {
      if (tBandDb[b][m] >= bandFloor) {
        const d = gBandDb[b][m] - tBandDb[b][m];
        const ad = Math.abs(d);
        diffs.push(ad);
        allBandDiffs.push(ad);
        if (prevValid) {
          const r = Math.abs(d - prevSigned) * rateScale;
          rates.push(r);
          allBandRates.push(r);
        }
        prevSigned = d;
        prevValid = true;
      } else {
        prevValid = false;
      }
    }
    if (diffs.length > 0) activeBands++;
    diffs.sort((a, c) => a - c);
    rates.sort((a, c) => a - c);
    swimBands.push({
      freq: bands[b].freq,
      fLow: bands[b].fLow,
      fHigh: bands[b].fHigh,
      median: percentile(diffs, 0.5),
      p95: percentile(diffs, 0.95),
      rateMedian: percentile(rates, 0.5),
      rateP95: percentile(rates, 0.95),
      count: diffs.length,
    });
  }
  allBandDiffs.sort((a, c) => a - c);
  allBandRates.sort((a, c) => a - c);

  // Whole-band level
  const lvlFloor = maxLvlTruthDb - 40;
  const lvlDiffs = [];
  const lvlRates = [];
  let prevLvlValid = false, prevLvlSigned = 0;
  for (let m = 0; m < nWin; m++) {
    if (tLvlDb[m] >= lvlFloor) {
      const d = gLvlDb[m] - tLvlDb[m];
      lvlDiffs.push(Math.abs(d));
      if (prevLvlValid) lvlRates.push(Math.abs(d - prevLvlSigned) * rateScale);
      prevLvlSigned = d;
      prevLvlValid = true;
    } else {
      prevLvlValid = false;
    }
  }
  lvlDiffs.sort((a, c) => a - c);
  lvlRates.sort((a, c) => a - c);

  // --- 3. clicks: sudden broadband jumps in got that truth does not have ---
  const gotClicks = detectRawClicks(gW.subarray(0, N), rate);
  const truthClicks = detectRawClicks(tW.subarray(0, N), rate);
  const matchGap = Math.round(0.005 * rate);
  const moments = [];
  for (const gc of gotClicks) {
    let inTruth = false;
    for (const tc of truthClicks) {
      if (Math.abs(gc.sample - tc.sample) <= matchGap) { inTruth = true; break; }
    }
    if (!inTruth) moments.push({ time: gc.time, sample: gc.sample, db: gc.db, ratio: gc.ratio });
  }

  // --- 4. direction: angle between intensity vectors (W * [X, Y, Z]) on 100 ms windows ---
  let direction = null;
  if (foa) {
    const dWin = Math.round(0.100 * rate);
    const dHop = Math.round(0.050 * rate);
    const nD = N >= dWin ? Math.floor((N - dWin) / dHop) + 1 : 0;
    const tEnergies = new Float64Array(nD);
    const igx = new Float64Array(nD), igy = new Float64Array(nD), igz = new Float64Array(nD);
    const itx = new Float64Array(nD), ity = new Float64Array(nD), itz = new Float64Array(nD);
    let maxE = 0;

    for (let m = 0; m < nD; m++) {
      const off = m * dHop;
      let eT = 0;
      let gx = 0, gy = 0, gz = 0, tx = 0, ty = 0, tz = 0;
      for (let i = 0; i < dWin; i++) {
        const idx = off + i;
        const gw = got.W[idx], tw = truth.W[idx];
        eT += tw * tw;
        gx += gw * got.X[idx]; gy += gw * got.Y[idx]; gz += gw * got.Z[idx];
        tx += tw * truth.X[idx]; ty += tw * truth.Y[idx]; tz += tw * truth.Z[idx];
      }
      tEnergies[m] = eT;
      if (eT > maxE) maxE = eT;
      igx[m] = gx; igy[m] = gy; igz[m] = gz;
      itx[m] = tx; ity[m] = ty; itz[m] = tz;
    }

    const eFloor = maxE * 1e-4; // -40 dB under loudest
    const angles = [];
    for (let m = 0; m < nD; m++) {
      if (tEnergies[m] < eFloor) continue;
      const mg = Math.hypot(igx[m], igy[m], igz[m]);
      const mt = Math.hypot(itx[m], ity[m], itz[m]);
      if (mg < 1e-20 || mt < 1e-20) continue;
      const cos = Math.max(-1, Math.min(1, (igx[m] * itx[m] + igy[m] * ity[m] + igz[m] * itz[m]) / (mg * mt)));
      angles.push(Math.acos(cos) * (180 / Math.PI));
    }
    angles.sort((a, c) => a - c);
    direction = {
      median: percentile(angles, 0.5),
      p95: percentile(angles, 0.95),
      count: angles.length,
    };
  }

  return {
    rate,
    swim: {
      bands: swimBands,
      median: percentile(allBandDiffs, 0.5),
      p95: percentile(allBandDiffs, 0.95),
      rateMedian: percentile(allBandRates, 0.5),
      rateP95: percentile(allBandRates, 0.95),
      activeBands,
    },
    level: {
      median: percentile(lvlDiffs, 0.5),
      p95: percentile(lvlDiffs, 0.95),
      rateMedian: percentile(lvlRates, 0.5),
      rateP95: percentile(lvlRates, 0.95),
      count: lvlDiffs.length,
    },
    clicks: {
      count: moments.length,
      moments,
    },
    direction,
  };
}

module.exports = { measure, detectRawClicks };

// Self-verification when executed directly (require('./measure.cjs') produces no output)
if (require.main === module) {
  const exact = require('./exact.cjs');
  const rate = exact.RATE;
  let allPass = true;

  function check(name, expected, found, pass) {
    if (!pass) allPass = false;
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}`);
    console.log(`       expected: ${expected}`);
    console.log(`       found:    ${found}`);
  }

  // 1. Sine with steps at -40, -50, -60 dB (at 0.5, 1.0, 1.5 s)
  const N = rate * 2;
  const truthSine = new Float32Array(N);
  const gotSine = new Float32Array(N);
  const stepTimes = [0.5, 1.0, 1.5];
  const stepDbs = [-40, -50, -60];
  for (let n = 0; n < N; n++) {
    const v = Math.sin(2 * Math.PI * 1000 * n / rate);
    truthSine[n] = v;
    let g = v;
    for (let k = 0; k < stepTimes.length; k++) {
      if (n >= Math.round(stepTimes[k] * rate)) g += Math.pow(10, stepDbs[k] / 20);
    }
    gotSine[n] = g;
  }
  const mStep = measure(gotSine, truthSine, { rate });
  const timesOk = mStep.clicks.count === 3 &&
    stepTimes.every((t, i) => Math.abs(mStep.clicks.moments[i].time - t) < 0.001);
  check(
    'Click detection on 1000 Hz sine with -40, -50, -60 dB steps',
    '3 clicks at [0.500, 1.000, 1.500] s',
    `${mStep.clicks.count} clicks at [${mStep.clicks.moments.map(c => `${c.time.toFixed(4)}s (ratio=${c.ratio.toFixed(1)})`).join(', ')}]`,
    timesOk
  );

  // 2. Clicks present in BOTH got and truth are not flagged
  const mBoth = measure(gotSine, gotSine, { rate });
  check(
    'Shared jumps in both got and truth are ignored',
    '0 clicks',
    `${mBoth.clicks.count} clicks`,
    mBoth.clicks.count === 0
  );

  // 3. Zero clicks in walk() itself (both 440 Hz tone and pink noise in reverberant room)
  const room = {
    x: [0, 10], y: [0, 3.8], z: [0, 8],
    walls: { x0: [0.85,0.85,0.85], x1: [0.85,0.85,0.85], y0: [0.8,0.8,0.8], y1: [0.7,0.7,0.7], z0: [0.85,0.85,0.85], z1: [0.85,0.85,0.85] },
  };
  const src = { x: 2.5, y: 1.5, z: 2.0 };
  const path = t => ({ x: 3.0 + 1.4 * t, y: 1.6, z: 5.0 });
  const Nw = rate * 2;
  const fade = Math.round(0.02 * rate);

  // 3a: 440 Hz tone with smooth 20 ms fade-in so input itself has no onset click
  const sigTone = new Float32Array(Nw);
  for (let n = 0; n < Nw; n++) {
    const env = n < fade ? 0.5 * (1 - Math.cos(Math.PI * n / fade)) : 1;
    sigTone[n] = env * Math.sin(2 * Math.PI * 440 * n / rate);
  }
  const wTone = exact.walk(room, src, sigTone, path, { tmax: 0.2 });
  const rawToneClicks = detectRawClicks(wTone.W, rate);
  check(
    'No clicks in walk() itself on 440 Hz tone (standalone detector)',
    '0 clicks',
    `${rawToneClicks.length} clicks`,
    rawToneClicks.length === 0
  );

  // 3b: Pink noise with smooth 20 ms fade-in
  let seed = 2025;
  const rand = () => { seed = (1664525 * seed + 1013904223) >>> 0; return (seed / 4294967296) * 2 - 1; };
  const sigPink = new Float32Array(Nw);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let n = 0; n < Nw; n++) {
    const w = rand();
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    const env = n < fade ? 0.5 * (1 - Math.cos(Math.PI * n / fade)) : 1;
    sigPink[n] = env * (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.1;
    b6 = w * 0.115926;
  }
  const wPink = exact.walk(room, src, sigPink, path, { tmax: 0.2 });
  const rawPinkClicks = detectRawClicks(wPink.W, rate);
  check(
    'No clicks in walk() itself on pink noise (standalone detector)',
    '0 clicks',
    `${rawPinkClicks.length} clicks`,
    rawPinkClicks.length === 0
  );

  // 4. Sanity-check steady gain offset (+3 dB) vs swimming gain (+-3 dB at 1 Hz) & known 30 deg rotation
  const gSteady = new Float32Array(Nw);
  const gSwim = new Float32Array(Nw);
  const gain3 = Math.pow(10, 3 / 20);
  for (let n = 0; n < Nw; n++) {
    gSteady[n] = sigPink[n] * gain3;
    const dbMod = 3 * Math.sin(2 * Math.PI * 1.0 * n / rate);
    gSwim[n] = sigPink[n] * Math.pow(10, dbMod / 20);
  }
  const mSteady = measure(gSteady, sigPink, { rate });
  const mSwim = measure(gSwim, sigPink, { rate });
  check(
    'Steady +3 dB offset has ~3 dB level diff and ~0 dB/100ms swim rate',
    'level.median ~ 3.00 dB, level.rateMedian ~ 0.00 dB/100ms',
    `level.median=${mSteady.level.median.toFixed(3)} dB, rateMedian=${mSteady.level.rateMedian.toFixed(4)} dB/100ms, swim.median=${mSteady.swim.median.toFixed(3)} dB`,
    Math.abs(mSteady.level.median - 3) < 0.05 && mSteady.level.rateMedian < 0.01
  );
  check(
    'Modulated +-3 dB (1 Hz) has large swim rate vs steady offset',
    'level.rateMedian > 1.0 dB/100ms',
    `level.median=${mSwim.level.median.toFixed(3)} dB, rateMedian=${mSwim.level.rateMedian.toFixed(3)} dB/100ms, rateP95=${mSwim.level.rateP95.toFixed(3)} dB/100ms`,
    mSwim.level.rateMedian > 1.0
  );

  // 5. Known 30-degree intensity vector rotation
  const ang = 30 * Math.PI / 180;
  const rotW = {
    W: wPink.W,
    X: new Float32Array(Nw),
    Y: wPink.Y,
    Z: new Float32Array(Nw),
  };
  for (let n = 0; n < Nw; n++) {
    rotW.X[n] = wPink.X[n] * Math.cos(ang) - wPink.Z[n] * Math.sin(ang);
    rotW.Z[n] = wPink.X[n] * Math.sin(ang) + wPink.Z[n] * Math.cos(ang);
  }
  const mDir = measure(rotW, wPink, { rate });
  check(
    'Direction angle detects known 30 deg horizontal rotation (projected onto 3D intensity)',
    'median ~ 29-30 deg (slightly < 30 if Y component nonzero)',
    `median=${mDir.direction.median.toFixed(2)} deg, p95=${mDir.direction.p95.toFixed(2)} deg (n=${mDir.direction.count})`,
    mDir.direction.median > 25 && mDir.direction.median <= 30.1
  );

  console.log(`\nmeasure.cjs self-check: ${allPass ? 'ALL PASSED' : 'SOME FAILED'}`);
  if (!allPass) process.exitCode = 1;
}
