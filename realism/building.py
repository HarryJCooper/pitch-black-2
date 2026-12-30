"""Walking through a real building while a sound plays in one room of it.   python realism/building.py [ENGINE_ROOT] [--out DIR] [-v]
Two walks at Otakaari 5, Espoo (Gotz and others 2024), with a loudspeaker in each of four rooms, one at a time: 48 places in the offices, and 75 along the hallways to a lecture hall. The rooms were measured off the published floor plan and photographs, and each rings for as long as it does in life.
Compares how much louder or quieter each place in another room is than the other places are, and then only the rise and fall inside each room.
Nothing in the engine was tuned to either. The offices were looked at while the way sound runs from room to room was worked out, so they are no longer an unseen test. The hallways are one: DON'T TUNE ON THEM. Their layout is rougher: the first hall and the stairs aren't on the plan, and the loudspeakers were placed from photographs."""
import json, os, sys
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from measure import band
from score import click, pool
B = (250, 500, 1000, 2000, 4000)
def heard(f):
    x, sr = sf.read(f); return [10 * np.log10((band(x, b, sr) ** 2).sum() + 1e-20) for b in B]
def main():
    a = sys.argv[1:]; v = '-v' in a; a = [i for i in a if i != '-v']; out = '/tmp/realism'
    if '--out' in a: i = a.index('--out'); out = a[i + 1]; del a[i:i + 2]
    root = os.path.abspath(a[0]) if a else os.path.dirname(H); os.makedirs(out, exist_ok=True); t = pool()
    for name, D in json.load(open(H + '/building.json'))['walks'].items():
        K = [(s, i) for s in range(4) for i in range(len(D['ears'])) if D['away'][s][i]]; w = f'{out}/{name}'
        P = {f'{s} {i}': dict(world=D['world'], **{'from': dict(x=D['sources'][s][0], z=D['sources'][s][1], y=1.5)}, ear=dict(x=D['ears'][i][0], z=D['ears'][i][1], h=0), push=0, secs=2) for s, i in K}
        click(P, root, w + '.json', w); e = np.array(list(t.map(heard, [f'{w}/{s} {i}.wav' for s, i in K]))) - np.array([D['levels'][s][i] for s, i in K], float); S = np.array([s for s, _ in K]); R = np.array([D['rooms'][i] for _, i in K])
        for s in range(4): e[S == s] -= np.nanmedian(e[S == s], axis=0)
        if v:
            for s in range(4): print('loudspeaker', s + 1, ' '.join(f'{r} {np.nanmean(e[(S == s) & (R == r)]):+.1f}' for r in dict.fromkeys(R[S == s])))
        q = e.copy()
        for s in range(4):
            for r in set(R[S == s]): q[(S == s) & (R == r)] -= np.nanmean(q[(S == s) & (R == r)], axis=0)
        print(f'{name}, {len(K)} places in other rooms: typical miss, dB, at', ' '.join(f'{b} Hz {m:.1f}' for b, m in zip(B, np.nanmean(abs(e), axis=0))), f'  overall {np.nanmean(abs(e)):.2f}  within each room {np.nanmean(abs(q)):.2f}')
if __name__ == '__main__': main()
