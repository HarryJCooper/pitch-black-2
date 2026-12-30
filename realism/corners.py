"""Our corners, pillars and doorways against the exact answers from wave theory. python realism/corners.py
Corner: a hard right-angled corner. Pillar: a hard round post. Both as series of Bessel functions, for a source as tall as the scene. Doorway: Fresnel's sum for a slit."""
import json, os, subprocess, sys
import numpy as np
from scipy.special import fresnel, hankel1, jv, jvp, h1vp
here = os.path.dirname(os.path.abspath(__file__))
F, C = (250, 1000, 4000), 343
octave = lambda f: f * 2 ** np.linspace(-.5, .5, 15)
free = lambda k, d: abs(hankel1(0, k * d))

def corner(a, b):  # open air is everywhere except x<0,z<0. Angles from the face along -z
    ang = lambda p: (np.arctan2(p[1], p[0]) + np.pi / 2) % (2 * np.pi)
    ra, rb, ta, tb = np.hypot(*a), np.hypot(*b), ang(a), ang(b); W = 1.5 * np.pi; out = []
    for f in F:
        e = []
        for k in 2 * np.pi * octave(f) / C:
            lo, hi = min(ra, rb), max(ra, rb); n = np.arange(int(k * lo * 1.5 * 1.3) + 30); v = n * np.pi / W
            j = jv(v, k * lo); ok = abs(j) > 1e-200; t = j[ok] * hankel1(v[ok], k * hi) * np.cos(v[ok] * ta) * np.cos(v[ok] * tb) * np.where(n[ok] == 0, 1, 2)
            e.append((abs(2 * np.pi / W * t.sum()) / free(k, np.hypot(a[0] - b[0], a[1] - b[1]))) ** 2)
        out.append(-10 * np.log10(np.mean(e)))
    return out

def pillar(a, b, r):
    ra, rb = np.hypot(*a), np.hypot(*b); t = np.arctan2(a[1], a[0]) - np.arctan2(b[1], b[0]); d = np.hypot(a[0] - b[0], a[1] - b[1]); out = []
    for f in F:
        e = []
        for k in 2 * np.pi * octave(f) / C:
            n = np.arange(int(k * r) + 25); s = jvp(n, k * r) / h1vp(n, k * r) * hankel1(n, k * ra) * hankel1(n, k * rb) * np.cos(n * t) * np.where(n == 0, 1, 2)
            e.append((abs(hankel1(0, k * d) - np.nansum(s)) / free(k, d)) ** 2)
        out.append(-10 * np.log10(np.mean(e)))
    return out

def doorway(a, b, w):
    d = np.hypot(a[0] - b[0], a[1] - b[1]); x = a[0] + (b[0] - a[0]) * a[1] / (a[1] - b[1]); out = []
    E = lambda v: (lambda s, c: c - 1j * s)(*fresnel(v))
    for f in F:
        v = [np.sign(p - x) * 2 * np.sqrt(np.maximum(0, np.hypot(a[0] - p, a[1]) + np.hypot(b[0] - p, b[1]) - d) * octave(f) / C) for p in (-w / 2, w / 2)]
        out.append(-10 * np.log10(np.mean(abs(E(v[1]) - E(v[0])) ** 2) / 2))
    return out

big, no = [-200, 200], {'high': 400, 'open': True}
scenes = []
for b in [(-.5, 3), (-1.5, 3), (-3, 3), (-5, 3), (-6, 1.5)]:  # from the lit side to deep in shadow
    a = (2, -4); scenes.append(('corner', a, b, corner(a, b), {'rooms': {'a': {'x': [0, 200], 'z': big, **no}, 'b': {'x': big, 'z': [0, 200], **no}}}))
close = [(-.1, 1), (.03, 1), (.1, 1), (.3, 1), (.9, 1), (.3, 3)]
for off in (.1, 1):  # somebody close along the wall, and how far round the corner you are, in radians past the line of sight
    for g, r in close:
        a = (off, -5); d = np.array([-off, 5]) / np.hypot(off, 5); c_, s_ = np.cos(g), np.sin(g); b = (float(c_ * d[0] - s_ * d[1]) * r, float(s_ * d[0] + c_ * d[1]) * r)
        scenes.append(('by a wall', a, b, corner(a, b), {'rooms': {'a': {'x': [0, 200], 'z': big, **no}, 'b': {'x': big, 'z': [0, 200], **no}}}))
for x in (0, .5, 1, 2):
    a, b = (0, -3), (x, 2.5); scenes.append(('pillar', a, b, pillar(a, b, .6), {'rooms': {'a': {'x': big, 'z': big, **no}}, 'props': [{'x': 0, 'z': 0, 'w': 1.06, 'high': 400}]}))
for x in (0, 1, 2, 4):
    a, b = (.3, -4), (x, 2.5); scenes.append(('doorway', a, b, doorway(a, b, 1), {'rooms': {'a': {'x': big, 'z': [-200, 0], **no}, 'b': {'x': big, 'z': [0, 200], **no}}, 'doors': [{'id': 'd', 'a': 'a', 'b': 'b', 'x': 0, 'z': 0, 'w': 1, 'high': 400}]}))
js = '''const fs=require('fs'),vm=require('vm');vm.runInThisContext(fs.readFileSync(process.argv[1],'utf8').split('const PBWorld=')[0]);
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0)).map(([a,b,w])=>{const s=new PBSpace.Space(w,0),r=s.route(s.from({x:a[0],z:a[1],y:200}),{x:b[0],z:b[1],y:200});const air=[0,.012,.078];return r&&r.loss.map((l,i)=>l-air[i]*r.len+20*Math.log10(r.len/Math.hypot(a[0]-b[0],a[1]-b[1]))*0)})))'''
world = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '../pb3d/world.js')
ours = json.loads(subprocess.run(['node', '-e', js, world], input=json.dumps([[a, b, w] for _, a, b, _, w in scenes]), capture_output=True, text=True, check=True).stdout)
off = []
for (kind, a, b, exact, _), o in zip(scenes, ours):
    if o is None: print(kind, b, 'no way through'); continue
    off += [x - max(0, y) for x, y in zip(o, exact)]
    print(f'{kind:9} {str(tuple(round(v, 2) for v in b)):13} exact', ' '.join(f'{v:5.1f}' for v in exact), '  ours', ' '.join(f'{v:5.1f}' for v in o))
print('typical miss, dB', round(float(np.mean(np.abs(off))), 2), ' on average', round(float(np.mean(off)), 1))
