"""How a room's ring changes from one place to the next, a hand's width at a time.   python realism/by-step.py [ENGINE_ROOT] [--out DIR]
MeshRIR (Koyama and others 2021): one loudspeaker in a carpeted room of 7 by 6.4 by 2.7 metres, and microphones every 5 cm along two lines of a metre. by-step.json holds what is measured from them, no sound.
For each octave: how alike the colour of the ring is at two places, 30 to 250 ms after the sound itself, by how far apart they are (1 the same, 0 nothing in common), and how much a steady note goes up and down along the way."""
import json, os, sys
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from score import click
D = json.load(open(H + '/by-step.json')); SR = 48000; STEPS = [d // 5 for d in D['apart']]
def colour(y, at, b):
    x = y[at + int(.03 * SR):at + int(.25 * SR)].copy(); x[:240] *= np.hanning(480)[:240]
    F = np.fft.rfft(x, 1 << 14); f = np.arange(len(F)) * SR / (1 << 14); return np.abs(F[(f > b / 2**.5) & (f < b * 2**.5)]) ** 2
def alike(lines, b):
    s, n, m = np.zeros(21), np.zeros(21), []
    for l in lines:
        P = np.array([colour(y, k, b) for y, k in l]); m.append(np.std(10 * np.log10(P), 0).mean())
        for u in range(len(P)):
            for v in range(u, len(P)): s[v - u] += np.corrcoef(P[u], P[v])[0, 1]; n[v - u] += 1
    return (s / n)[STEPS], np.mean(m)
if __name__ == '__main__':
    a = sys.argv[1:]; out = a[a.index('--out') + 1] if '--out' in a else '/tmp/by-step'; a = a[:a.index('--out')] if '--out' in a else a
    X, Y, Z = D['size']; room = dict(x=[0, X], z=[0, Z], high=Y, wall='wood', floor='wood', full=0, lasts=D['fade'])
    P = {f'{q} {k}': dict(world=dict(rooms=dict(a=room), doors=[]), **{'from': dict(x=X / 2 + 2, z=Z / 2 + 1.5, y=1.35, round=True)}, ear=dict(x=X / 2 + (k - 10) * .05 * (q == 0), z=Z / 2 + (k - 10) * .05 * (q == 1), h=0), push=0, part='wet', secs=.6) for q in (0, 1) for k in range(21)}
    click(P, os.path.abspath(a[0]) if a else os.path.dirname(H), out + '.json', out)
    lines = [[(sf.read(f'{out}/{q} {k}.wav')[0][:, 0], 1003) for k in range(21)] for q in (0, 1)]; miss = []
    print('            ' + ''.join(f'{d:>4} cm' for d in D['apart']) + '   a steady note moves by')
    for b in D['bands']:
        c, m = alike(lines, b); r = D['alike'][str(b)]; miss.append(np.abs(c - r).mean())
        print(f'{b:>5} Hz real' + ''.join(f'{v:7.2f}' for v in r) + f"   {D['moves'][str(b)]:.1f} dB\n         ours" + ''.join(f'{v:7.2f}' for v in c) + f'   {m:.1f} dB')
    print(f'off by {np.mean(miss):.2f} on average')
