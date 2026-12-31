"""How a room's ring changes as you turn on the spot.   python realism/by-turn.py [ENGINE_ROOT] [--out DIR]
What it is held against is worked out, not recorded: sound from everywhere at once, as a room's ring is after its first moments, heard by the two ears of a measured head before and after it turns.
For each octave: how alike the colour of the ring is at one ear, 30 to 250 ms after the sound itself, by how far you have turned (1 the same, 0 nothing in common)."""
import importlib, os, sys
import numpy as np, soundfile as sf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from score import click
colour = importlib.import_module('by-step').colour
TURN = [10, 20, 30, 45, 60, 90, 135, 180]
TRUE = {250: [.99, .97, .93, .85, .76, .57, .37, .31], 500: [.97, .89, .78, .57, .37, .10, .02, .03], 1000: [.94, .77, .55, .26, .09, .02, .01, .01], 2000: [.80, .41, .14, .08, .07, .02, 0, 0], 4000: [.53, .19, .19, .09, .03, .01, 0, 0]}
if __name__ == '__main__':
    a = sys.argv[1:]; out = a[a.index('--out') + 1] if '--out' in a else '/tmp/by-turn'; a = a[:a.index('--out')] if '--out' in a else a
    room = dict(x=[0, 7], z=[0, 6.4], high=2.7, wall='wood', floor='wood', full=0); at = [(3.5, 3.2), (2.6, 2.4), (4.4, 3.9), (3, 4.2), (4.8, 2)]
    P = {f'{q} {t}': dict(world=dict(rooms=dict(a=room), doors=[]), **{'from': dict(x=5.5, z=4.7, y=1.35, round=True)}, ear=dict(x=x, z=z, h=np.radians(t)), push=0, part='wet', secs=.6) for q, (x, z) in enumerate(at) for t in [0] + TURN}
    click(P, os.path.abspath(a[0]) if a else os.path.dirname(H), out + '.json', out)
    Y = {k: sf.read(f'{out}/{k}.wav')[0] for k in P}; miss = []; print('turned by   ' + ''.join(f'{t:>6}°' for t in TURN))
    for b, r in TRUE.items():
        c = np.array([np.mean([np.corrcoef(colour(Y[f'{q} 0'][:, e], 1003, b), colour(Y[f'{q} {t}'][:, e], 1003, b))[0, 1] for q in range(len(at)) for e in (0, 1)]) for t in TURN]); miss.append(np.abs(c - r).mean())
        print(f'{b:>5} Hz true' + ''.join(f'{v:7.2f}' for v in r) + '\n         ours' + ''.join(f'{v:7.2f}' for v in c))
    print(f'off by {np.mean(miss):.2f} on average')
