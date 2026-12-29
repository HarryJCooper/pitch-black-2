"""Walking away from a sound through a real doorway.   python realism/doors.py [ENGINE_ROOT] [--out DIR] [-v]
Measured walks of five metres from one room to the next (McKenzie, Schlecht and Pulkki 2021): seven with the talker out of sight once you are through, and seven with the talker in sight all the way, which are set aside as a test.
Compares how much quieter each stretch is than it was in the talker's own room, at push 0."""
import json, os, sys
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from measure import band
from score import click, pool
F, SPANS = (250, 1000, 4000), ('first 5 ms', 'first 50 ms', 'in all')
def energy(x, sr):
    p = (x ** 2).sum(1); on = int(np.argmax(p > .0144 * p.max())); o = []
    for f in F:
        y = (band(x, f, sr) ** 2).sum(1); o.append([10 * np.log10(v.sum() + 1e-12) for v in (y[max(0, on - 96):on + 240], y[max(0, on - 96):on + 2400], y)])
    return o
def heard(f): return energy(*sf.read(f))
def main():
    a = sys.argv[1:]; v = '-v' in a; a = [i for i in a if i != '-v']; out = '/tmp/realism'
    if '--out' in a: i = a.index('--out'); out = a[i + 1]; del a[i:i + 2]
    root = os.path.abspath(a[0]) if a else os.path.dirname(H); os.makedirs(out, exist_ok=True); D = json.load(open(H + '/doors.json')); P = {}
    for k, w in D['walks'].items():
        for i, z in enumerate(w['z']): P[f'{k} {i}'] = dict(world=D['places'][w['place']], **{'from': dict(x=w['src'][0], z=w['src'][1], y=1.5)}, ear=dict(x=0, z=z, h=0), push=0, secs=1.5)
    click(P, root, out + '/doors.json', out + '/doors')
    all_ = [[], []]; t = pool()
    for k, w in D['walks'].items():
        m = np.array(w['levels']); s = np.array(list(t.map(heard, [f'{out}/doors/{k} {i}.wav' for i in range(len(w['z']))]))); z = np.array(w['z']); one = ' one' in k; home = z < -.4 if one else z > .4; away = z > .4 if one else z < -.4
        home = home & (np.hypot(w['src'][0], z - w['src'][1]) > 1)  # right up against a loudspeaker the two can't be compared, and everything else is measured from here
        m = m - m[home].mean(0); s = s - s[home].mean(0); d = (s - m)[away]; all_[k.endswith('sight')].append(d)
        print(f'{k:26}', '   '.join(f'{SPANS[j]}: ' + ' '.join(f'{d[:, i, j].mean():+5.1f}' for i in range(3)) for j in range(3)))
        if v:
            for i in range(len(z)): print(f'   {z[i]:5.2f} m  real', '  '.join('/'.join(f'{x:5.1f}' for x in m[i, :, j]) for j in range(3)), '  ours', '  '.join('/'.join(f'{x:5.1f}' for x in s[i, :, j]) for j in range(3)))
    for n, g in zip(('out of sight, used for tuning', 'in sight, set aside and not to be tuned on'), all_):
        d = np.concatenate(g); print(n + ': typical miss, dB, at 250 Hz, 1 kHz, 4 kHz:', '   '.join(f'{SPANS[j]} ' + ' '.join(f'{np.abs(d[:, i, j]).mean():.1f}' for i in range(3)) for j in range(3)), '  overall', round(float(np.abs(d[:, :, 1:]).mean()), 2))
if __name__ == '__main__': main()
