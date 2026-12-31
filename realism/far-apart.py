"""Is a room's ring a different one from one part of the room to another?   python realism/far-apart.py ROOMS.json OUT [OUT ...]
ROOMS.json: the real rooms, as real/reverb.py of the sound tools has them (tuning/pairs.json), with the recordings beside it. OUT: what that script made with an engine, one folder each.
How alike the colour of the ring is, 30 to 250 ms after the sound itself, at two places of one room more than 80 cm apart: 1 the same, 0 nothing in common."""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
ROOMS, SR, F = sys.argv[1], 48000, (125, 250, 500, 1000, 4000)
J = json.load(open(ROOMS)); B = os.path.dirname(os.path.abspath(ROOMS))
def ring(f):
    x, s = sf.read(f); x = x if x.ndim == 1 else x[:, 0]; x = resample_poly(x, SR, s) if s != SR else x
    p = x[:SR // 2] ** 2; i = int(np.argmax(p > .1 * p.max())) + int(.03 * SR); n = int(.22 * SR); y = x[i:i + n].copy(); y = np.pad(y, (0, n - len(y))); y[:240] *= np.hanning(480)[:240]
    return np.abs(np.fft.rfft(y, 1 << 14)) ** 2
f = np.arange((1 << 13) + 1) * SR / (1 << 14); far = lambda a, b: max(np.hypot(*np.subtract(a[k][:2], b[k][:2])) for k in ('ear', 'src')) > .8
def alike(name):
    o = []
    for n, r in J.items():
        S = r['spots']; X = [ring(name(n, i, s)) for i, s in enumerate(S)]
        o.append([np.mean([np.corrcoef(X[i][k], X[j][k])[0, 1] for i in range(len(S)) for j in range(i) if far(S[i], S[j])]) for b in F for k in [(f > b / 2**.5) & (f < b * 2**.5)]])
    return np.nanmean(o, 0)
print(' ' * 14 + ''.join(f'{b:>6} Hz' for b in F)); print('real'.ljust(14) + ''.join(f'{v:9.2f}' for v in alike(lambda n, i, s: f"{B}/{s['file']}")))
for d in sys.argv[2:]: print(os.path.basename(d.rstrip('/'))[:13].ljust(14) + ''.join(f'{v:9.2f}' for v in alike(lambda n, i, s: f'{d}/w/{n}~{i}.wav')))
