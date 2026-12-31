"""One real room with its ceiling and walls turned from soft to hard, one at a time.   python realism/panels.py [ENGINE_ROOT] [--out DIR] [-v]
dEchorate (Di Carlo and others 2021): 5.7 by 6 by 2.36 metres, ten ways of setting its panels, an all-round loudspeaker, places known to a centimetre or two. The engine makes its own ring, nothing traced.
How soft the panels and the floor are isn't published. That was worked out with the tracer from three of the ten (all soft, all hard, and ceiling and two walls hard), so the other seven are the test. A room's code: floor, ceiling, then the walls at least x, least z, most x, most z; 1 is hard."""
import json, os, sys
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from measure import band
from score import click
D = json.load(open(H + '/panels.json')); B = D['bands']; SR = 48000; FITTED = ('000000', '011100', '011111')
ONE = [(band(np.eye(1, 4096, 2048).T, b, SR) ** 2).sum() for b in B]
def world(c):
    m = [dict(soak=[D[k][i] for i in (0, 2, 4)], rough=.08, stop=[50] * 3) for k in ('soft', 'hard', 'floor')]; w = lambda i: m[int(c[i])]
    return dict(rooms=dict(a=dict(x=[0, D['size'][0]], z=[0, D['size'][2]], high=D['size'][1], wall=m[0], roof=w(1), floor=m[2], full=0, ends=dict(left=w(2), front=w(3), right=w(4), back=w(5)))), doors=[])
def one(y, k):
    """how long it takes to fade, 5 to 25 dB down, and how loud all that comes later than 2.5 ms is, against the sound at a metre"""
    e = (band(y, B[k], SR) ** 2).sum(1)[1123:] / 2; c = np.cumsum(e[::-1])[::-1]; L = 10 * np.log10(c / c[0] + 1e-9); a, z = np.argmax(L < -5), np.argmax(L < -25)
    return -60 / np.polyfit(np.arange(a, z) / SR, L[a:z], 1)[0], 10 * np.log10(c[0] / ONE[k])
if __name__ == '__main__':
    a = [v for v in sys.argv[1:] if v != '-v']; out = a[a.index('--out') + 1] if '--out' in a else '/tmp/panels'; a = a[:a.index('--out')] if '--out' in a else a
    s = D['source']; P = {f'{c} {i}': dict(world=world(c), **{'from': dict(x=s[0], z=s[1], y=s[2], round=True)}, ear=dict(x=m[0], z=m[1], h=0), push=0, part='wet', secs=.8) for c in D['rooms'] for i, m in enumerate(D['ears'])}
    click(P, os.path.abspath(a[0]) if a else os.path.dirname(H), out + '.json', out); all_ = []
    for c, r in D['rooms'].items():
        v = np.array([[one(sf.read(f'{out}/{c} {i}.wav')[0], k) for k in range(len(B))] for i in range(len(D['ears']))]); T, G = np.median(v[..., 0], 0), v[..., 1].mean(0)
        miss = lambda T, G: [np.abs(np.log(np.divide(T, r['fade'])))[1:].mean(), np.abs(np.subtract(G, r['level']))[1:].mean()]; all_.append([c not in FITTED, *miss(T, G), *miss(r['traced']['fade'], r['traced']['level'])])
        if '-v' in sys.argv: print(c, 'fade, real', *r['fade'], ' ours', *T.round(2), ' | level, real', *r['level'], ' ours', *G.round(1))
    q = np.array(all_); q = q[q[:, 0] == 1].mean(0)
    print(f'seven ways never fitted, 500 Hz to 4 kHz: fades {100 * q[1]:.0f}% off and levels {q[2]:.2f} dB; the tracer {100 * q[3]:.0f}% and {q[4]:.2f} dB')
