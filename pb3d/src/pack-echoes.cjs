/* Packs traced rooms to about two fifths of the size, with nothing lost, for `depack` in world.js.
   node pb3d/src/pack-echoes.cjs pb3d/echoes-ep2      packs in place: a .json, and its .bin or its folder of files
   For each block of 2048 it works out the best forecast of each sample from those before it, tries six ways of telling the two ears apart, and writes only the misses */
'use strict';
const fs = require('fs'), path = require('path');

/* Rice coding: how big the last few leftovers were says how many low bits to write plainly. Bits go in from the top of each byte */
class Bits {
  constructor() { this.out = []; this.cur = 0; this.n = 0; }
  bits(v, b) { for (let i = b - 1; i >= 0; i--) { this.cur = this.cur << 1 | (Math.floor(v / 2 ** i) & 1); if (++this.n === 8) { this.out.push(this.cur); this.cur = this.n = 0; } } }
  encUni(v, n) { this.bits(v, Math.log2(n)); }
  encBits(v, b) { this.bits(v, b); }
  encSigned(v, b) { this.bits(v < 0 ? v + 2 ** b : v, b); }
  encChannel(res, len, ema) {
    for (let i = 0; i < len; i++) {
      const v = res[i], a = v < 0 ? -v : v, k = ema < KS[0] ? 0 : Math.max(0, 31 - Math.clz32(Math.floor(ema * KM / 32))), u = v < 0 ? -2 * v - 1 : 2 * v, q = Math.floor(u / 2 ** k);
      if (q < 24) { this.bits(1, q + 1); this.bits(u % 2 ** k, k); } else { this.bits(0, 24); this.bits(u, 18); }
      const cap = (ema >> 1) + 128;
      ema += (a > cap ? cap : a) - (ema >> 5);
    }
    return ema;
  }
  finish() { while (this.n) this.bits(0, 1); return Buffer.from(this.out); }
}
/* the same two numbers are in depack */
const KS = [24], KM = 1.75;

// Fast entropy estimator for model selection (matches Gaussian+subblock spread)
function estimateChannelBits(res, len) {
  let bits = 0;
  for (let s = 0; s < len; s += 64) {
    const e = Math.min(len, s + 64);
    const cnt = e - s;
    let sq = 0;
    for (let i = s; i < e; i++) sq += res[i] * res[i];
    const v = sq / cnt;
    if (v > 0.08) bits += cnt * 0.5 * Math.log2(2 * Math.PI * Math.E * (v + 0.04));
    else if (v > 0) bits += cnt * (0.2 + 4 * v);
  }
  return bits;
}

function solveAllOrdersCholesky(A, b, dim, orders) {
  const L = new Float64Array(dim * dim);
  let validDim = dim;
  for (let i = 0; i < dim; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i * dim + j];
      for (let k = 0; k < j; k++) s -= L[i * dim + k] * L[j * dim + k];
      if (i === j) {
        if (!(s > 1e-12)) { validDim = i; break; }
        L[i * dim + j] = Math.sqrt(s);
      } else {
        L[i * dim + j] = s / L[j * dim + j];
      }
    }
    if (validDim < dim) break;
  }
  const y = new Float64Array(validDim);
  for (let i = 0; i < validDim; i++) {
    let s = b[i];
    for (let k = 0; k < i; k++) s -= L[i * dim + k] * y[k];
    y[i] = s / L[i * dim + i];
  }
  const out = new Map();
  for (const p of orders) {
    if (p === 0) { out.set(0, new Float64Array(0)); continue; }
    const pp = Math.min(p, validDim);
    const x = new Float64Array(p);
    for (let i = pp - 1; i >= 0; i--) {
      let s = y[i];
      for (let k = i + 1; k < pp; k++) s -= L[k * dim + i] * x[k];
      x[i] = s / L[i * dim + i];
    }
    out.set(p, x);
  }
  return out;
}

function quantizeLPC(coef, prec) {
  const order = coef.length;
  if (order === 0) return { order: 0, qshift: 0, prec, qcoef: new Int32Array(0) };
  let maxAbs = 0;
  for (let j = 0; j < order; j++) {
    const a = Math.abs(coef[j]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 1e-9) return { order: 0, qshift: 0, prec, qcoef: new Int32Array(0) };
  const maxQ = (1 << (prec - 1)) - 1;
  const qshift = Math.min(15, Math.max(0, Math.floor(Math.log2(maxQ / maxAbs))));
  const scale = 1 << qshift;
  const qcoef = new Int32Array(order);
  for (let j = 0; j < order; j++) {
    let q = Math.round(coef[j] * scale);
    if (q > maxQ) q = maxQ;
    if (q < -maxQ - 1) q = -maxQ - 1;
    qcoef[j] = q;
  }
  return { order, qshift, prec, qcoef };
}

function computeGram(sig, len, histLen, maxP) {
  const A = new Float64Array(maxP * maxP);
  const b = new Float64Array(maxP);
  for (let i = 0; i < len; i++) {
    const base = histLen + i;
    const xi = sig[base];
    const lim = maxP < base ? maxP : base;
    for (let j = 0; j < lim; j++) {
      const xj = sig[base - 1 - j];
      b[j] += xi * xj;
      for (let k = j; k < lim; k++) A[j * maxP + k] += xj * sig[base - 1 - k];
    }
  }
  for (let j = 0; j < maxP; j++) {
    A[j * maxP + j] += 1e-3;
    for (let k = 0; k < j; k++) A[j * maxP + k] = A[k * maxP + j];
  }
  return { A, b };
}

function computeResiduals(sig, len, histLen, f, dst) {
  const { order, qshift, qcoef } = f;
  const scale = 1 << qshift;
  const half = qshift > 0 ? (1 << (qshift - 1)) : 0;
  for (let i = 0; i < len; i++) {
    const base = histLen + i;
    const lim = order < base ? order : base;
    let pred = 0;
    for (let j = 0; j < lim; j++) pred += qcoef[j] * sig[base - 1 - j];
    dst[i] = sig[base] - (qshift ? Math.floor((pred + half) / scale) : pred);
  }
}

function filterBits(f) {
  return 5 + (f.order > 0 ? (8 + f.order * f.prec) : 0);
}

function writeFilter(rc, f) {
  rc.encBits(f.order, 5);
  if (f.order > 0) {
    rc.encBits(f.qshift, 4);
    rc.encBits(f.prec - 1, 4);
    for (let j = 0; j < f.order; j++) rc.encSigned(f.qcoef[j], f.prec);
  }
}

const ORDERS = [0, 2, 4, 8, 12, 16, 20, 24];

function bestSingleFilter(sig, len, histLen, gram, maxP, prec) {
  const models = solveAllOrdersCholesky(gram.A, gram.b, maxP, ORDERS);
  const tmp = new Int32Array(len);
  let best = null;
  for (const ord of ORDERS) {
    const f = quantizeLPC(models.get(ord), prec);
    computeResiduals(sig, len, histLen, f, tmp);
    const total = filterBits(f) + estimateChannelBits(tmp, len);
    if (!best || total < best.total) best = { total, f, res: tmp.slice() };
  }
  return best;
}

function bestSharedFilter(sig0, sig1, len, histLen, g0, g1, maxP, prec) {
  const A = new Float64Array(maxP * maxP);
  const b = new Float64Array(maxP);
  for (let i = 0; i < A.length; i++) A[i] = g0.A[i] + g1.A[i];
  for (let i = 0; i < maxP; i++) b[i] = g0.b[i] + g1.b[i];
  const models = solveAllOrdersCholesky(A, b, maxP, ORDERS);
  const tmp0 = new Int32Array(len), tmp1 = new Int32Array(len);
  let best = null;
  for (const ord of ORDERS) {
    const f = quantizeLPC(models.get(ord), prec);
    computeResiduals(sig0, len, histLen, f, tmp0);
    computeResiduals(sig1, len, histLen, f, tmp1);
    const total = filterBits(f) + estimateChannelBits(tmp0, len) + estimateChannelBits(tmp1, len);
    if (!best || total < best.total) best = { total, f, res0: tmp0.slice(), res1: tmp1.slice() };
  }
  return best;
}

function encodePart(pcm, frames, opts = {}) {
  const blockSizePow = opts.blockSizePow || 11; // 2048
  const blockSize = 1 << blockSizePow;
  const maxP = opts.maxOrder || 24;
  const prec = opts.prec || 13;
  const maxH = 32;

  const rc = new Bits();
  const chL = new Int32Array(blockSize + maxH);
  const chR = new Int32Array(blockSize + maxH);
  const chS = new Int32Array(blockSize + maxH);
  const chM = new Int32Array(blockSize + maxH);

  let ema0 = 64, ema1 = 64;
  let framePos = 0;

  while (framePos < frames) {
    const len = Math.min(blockSize, frames - framePos);
    const histLen = Math.min(maxH, framePos);
    const total = histLen + len;
    for (let i = 0; i < total; i++) {
      const f = framePos - histLen + i;
      const L = pcm[2 * f], R = pcm[2 * f + 1];
      chL[i] = L; chR[i] = R; chS[i] = L - R; chM[i] = (L + R) >> 1;
    }

    const gL = computeGram(chL, len, histLen, maxP);
    const gR = computeGram(chR, len, histLen, maxP);
    const gS = computeGram(chS, len, histLen, maxP);
    const gM = computeGram(chM, len, histLen, maxP);

    const pL = bestSingleFilter(chL, len, histLen, gL, maxP, prec);
    const pR = bestSingleFilter(chR, len, histLen, gR, maxP, prec);
    const pS = bestSingleFilter(chS, len, histLen, gS, maxP, prec);
    const pM = bestSingleFilter(chM, len, histLen, gM, maxP, prec);
    const shLR = bestSharedFilter(chL, chR, len, histLen, gL, gR, maxP, prec);
    const shMS = bestSharedFilter(chM, chS, len, histLen, gM, gS, maxP, prec);

    const cands = [
      { mode: 0, shared: 1, bits: shLR.total, f0: shLR.f, f1: null, r0: shLR.res0, r1: shLR.res1 },
      { mode: 0, shared: 0, bits: pL.total + pR.total, f0: pL.f, f1: pR.f, r0: pL.res, r1: pR.res },
      { mode: 1, shared: 0, bits: pL.total + pS.total, f0: pL.f, f1: pS.f, r0: pL.res, r1: pS.res },
      { mode: 2, shared: 0, bits: pS.total + pR.total, f0: pS.f, f1: pR.f, r0: pS.res, r1: pR.res },
      { mode: 3, shared: 0, bits: pM.total + pS.total, f0: pM.f, f1: pS.f, r0: pM.res, r1: pS.res },
      { mode: 3, shared: 1, bits: shMS.total, f0: shMS.f, f1: null, r0: shMS.res0, r1: shMS.res1 }
    ];
    let best = cands[0];
    for (let c = 1; c < cands.length; c++) if (cands[c].bits < best.bits) best = cands[c];

    rc.encUni(best.mode, 4);
    rc.encUni(best.shared, 2);
    writeFilter(rc, best.f0);
    if (!best.shared) writeFilter(rc, best.f1);

    // Reset EMA at start of part or when scale jumped > 2.5x
    const probe = Math.min(len, 64);
    let m0 = 0, m1 = 0;
    for (let i = 0; i < probe; i++) {
      m0 += Math.abs(best.r0[i]);
      m1 += Math.abs(best.r1[i]);
    }
    const target0 = Math.max(1, Math.round(32 * m0 / probe));
    const target1 = Math.max(1, Math.round(32 * m1 / probe));
    const doReset = framePos === 0 || target0 > ema0 * 3 || ema0 > target0 * 3 || target1 > ema1 * 3 || ema1 > target1 * 3;
    if (doReset) {
      const e0 = Math.max(0, Math.min(20, Math.round(Math.log2(target0))));
      const e1 = Math.max(0, Math.min(20, Math.round(Math.log2(target1))));
      rc.encUni(1, 2);
      rc.encBits(e0, 5);
      rc.encBits(e1, 5);
      ema0 = 1 << e0;
      ema1 = 1 << e1;
    } else {
      rc.encUni(0, 2);
    }

    ema0 = rc.encChannel(best.r0, len, ema0);
    ema1 = rc.encChannel(best.r1, len, ema1);
    framePos += len;
  }

  const header = Buffer.from([0x45, 0x43, 4, blockSizePow]);
  return Buffer.concat([header, rc.finish()]);
}

/* the engine's own unpacker, so what is checked is what is played */
function engine() {
  const vm = require('vm'), c = { document: {}, location: { href: 'file:///' }, URL, WeakMap, console, Math, performance };
  c.globalThis = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(__dirname, '../world.js'), 'utf8'), c);
  return c.PBWorld.depack;
}
/* one room, or several in one file: every part packed, unpacked again and compared, sample for sample */
function pack(bin, rooms, depack) {
  const out = []; let at = 0;
  for (const o of Object.values(rooms)) for (const p of [...o.parts, ...(o.dirs || [])]) {
    const x = new Int16Array(bin.buffer.slice(bin.byteOffset + p[0], bin.byteOffset + p[0] + p[1] * 4)), b = encodePart(x, p[1]), y = depack(new Uint8Array(b), 0, p[1]);
    if (y.length !== x.length || x.some((v, i) => v !== y[i])) throw new Error('did not come back the same');
    p[0] = at; at += b.length; out.push(b);
  }
  return Buffer.concat(out);
}

if (require.main === module) {
const base = process.argv[2], index = JSON.parse(fs.readFileSync(base + '.json', 'utf8')), depack = engine();
if (index.packed) { console.log('already packed'); return; }
let was = 0, now = 0; const done = [];
for (const [f, rooms] of index.each ? Object.values(index.rooms).map(o => [path.join(base, o.file), { o }]) : [[base + '.bin', index.rooms]]) {
  const bin = fs.readFileSync(f), b = pack(bin, rooms, depack); was += bin.length; now += b.length; done.push([f, b]);
}
/* nothing is written until everything has been checked */
for (const [f, b] of done) fs.writeFileSync(f, b);
index.packed = true; fs.writeFileSync(base + '.json', JSON.stringify(index));
console.log(`${done.length} files, ${(was / 1e6).toFixed(1)} MB down to ${(now / 1e6).toFixed(1)} MB, every sample checked`);
}
module.exports = { encodePart, engine };
