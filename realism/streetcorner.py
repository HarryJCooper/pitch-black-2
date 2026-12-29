"""How much a street corner hides a sound, against real measurements.   python realism/streetcorner.py [WORLD.JS]
From the EDGE database (Palenda and Vorlaender, RWTH Aachen, 10.5281/zenodo.21264202, CC BY-SA 4.0; so are the figures below, worked out from it): scene UE22, a street corner in hard board at a twelfth of its size.
Full size: streets 24 m wide, walls 11.5 m high, everything on the ground. Decibels lost against open ground over an octave round 250 Hz and 1 kHz, up to the first echo off the far walls.
The loudspeaker's own beam and the air are taken out. In plain sight, scene UE23, the same sums read within .8 dB at 250 Hz. At 1 kHz they read 2 to 6 dB high there, which was taken off microphone by microphone.
Never tuned on."""
import json, os, subprocess, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from blocks import JS
EARS = [[21.6, 36], [18, 32.4], [14.4, 28.8], [22.8, 48]]
REAL = {(36, 12): [[13.3, 18.9], [8.1, 13.8], [-.4, 3.2], [16.0, 25.0]], (36, 18): [[14.6, 22.5], [11.0, 19.0], [4.1, 7.3], [17.3, 24.6]]}
world = sys.argv[1] if len(sys.argv) > 1 else os.path.join(H, '../pb3d/world.js')
m = {'rooms': {'a': {'x': [0, 60], 'z': [0, 60], 'high': 30, 'dead': True}}, 'props': [{'x': [24, 60], 'z': [24, 60], 'high': 30, 'mat': 'stone'}]}
o = json.loads(subprocess.run(['node', '-e', JS, world], input=json.dumps(dict(maps=[m], asks=[[0, [*s, 1.5], [[*e, 1.6] for e in EARS]] for s in REAL])), capture_output=True, text=True, check=True).stdout)
d = np.array(o) - np.array(list(REAL.values()))
for s, a, b in zip(REAL, REAL.values(), o):
    for e, r, u in zip(EARS, a, b): print(f'sound {s}, ear {e}: real {r[0]:5.1f} {r[1]:5.1f}   ours {u[0]:5.1f} {u[1]:5.1f}')
for i, f in enumerate(('250 Hz', '1 kHz')): print(f, 'typical miss %.1f dB, on average %+.1f' % (np.sqrt((d[..., i] ** 2).mean()), d[..., i].mean()))
