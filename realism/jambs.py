"""Our doorways in walls of real depth against the wave equation solved in full.   python realism/jambs.py [WORLD.JS] [-v]
A hard wall with an opening straight through it, seen from above. In the opening the sound is a sum of the shapes that fit across it (cosines), outside it is what the two mouths of the opening send out, and the two are matched at both mouths.
80 openings drawn at random, .75 to 1.4 m wide in walls 16 to 32 cm deep, with a sound and a listener 1 to 5 m off and up to 72 degrees to either side. Octaves round 250 Hz, 1 kHz and 4 kHz."""
import json, os, subprocess, sys
import numpy as np
from scipy.special import hankel1
here = os.path.dirname(os.path.abspath(__file__)); F, C = (250, 1000, 4000), 343
def through(a, b, w, f, deep):  # how strong it arrives, next to no wall at all. a and b: (along the wall from the middle of the opening, distance from the wall's near face)
    k = 2 * np.pi * f / C; n = max(24, int(w * f / C * 14)); h = w / n; x = -w / 2 + (np.arange(n) + .5) * h
    m = np.abs(x[:, None] - x[None, :]); np.fill_diagonal(m, 1); G = .5j * hankel1(0, k * m) * h; np.fill_diagonal(G, .5j * h * (1 + 2j / np.pi * (np.log(k * h / 4) + .5772 - 1)))
    j = np.arange(n); shape = np.cos(np.pi * j * (x[:, None] + w / 2) / w) * np.sqrt(np.where(j == 0, 1, 2) / n); kz = np.sqrt(k * k - (j * np.pi / w) ** 2 + 0j); kz = np.where(kz.imag < 0, -kz, kz)
    e, D = np.exp(1j * kz * deep), 1j * kz; near, far = shape - G @ (shape * D), shape * e + G @ (shape * D * e)
    s = np.linalg.solve(np.block([[near, far], [far, near]]), np.concatenate([.5j * hankel1(0, k * np.hypot(x - a[0], a[1])), np.zeros(n)]))
    out = -(.5j * hankel1(0, k * np.hypot(x - b[0], b[1])) * (shape @ (D * (s[:n] * e - s[n:])))).sum() * h
    return abs(out) / abs(.25j * hankel1(0, k * np.hypot(a[0] - b[0], a[1] + b[1] + deep)))
js = '''const fs=require('fs'),vm=require('vm');vm.runInThisContext(fs.readFileSync(process.argv[1],'utf8').split('const PBWorld=')[0]);
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0)).map(([w,a,b])=>{const s=new PBSpace.Space(w,0),r=s.route(s.from({x:a[0],z:a[1],y:200}),{x:b[0],z:b[1],y:200}),air=[.0003,.0011,.006];return r&&r.loss.map((l,i)=>l-air[i]*r.len)})))'''
def main():
    v = '-v' in sys.argv; world = ([x for x in sys.argv[1:] if x != '-v'] or [os.path.join(here, '../pb3d/world.js')])[0]; rng = np.random.default_rng(3); jobs = []; exact = []; names = []
    while len(jobs) < 80:
        w, deep = rng.uniform(.75, 1.4), rng.choice([.16, .2, .32]); ta, tb = np.radians(rng.uniform(-72, 72, 2)); ra, rb = rng.uniform(1, 5, 2); a, b = (ra * np.sin(ta), ra * np.cos(ta)), (rb * np.sin(tb), rb * np.cos(tb))
        if abs(a[0] + (b[0] - a[0]) * (a[1] + deep / 2) / (a[1] + b[1] + deep)) < w / 2: continue  # in sight
        g, big, no = deep - .16, [-200, 200], {'high': 400, 'open': True}  # the engine counts the wall .08 m into each room
        jobs.append([{'rooms': {'a': {'x': big, 'z': [-200, 0], **no}, 'b': {'x': big, 'z': [g, 200], **no}}, 'doors': [{'id': 'd', 'a': 'a', 'b': 'b', 'x': 0, 'z': g / 2, 'w': w, 'high': 400, 'kind': 'gap'}]}, [a[0], -a[1] - .08], [b[0], b[1] + g + .08]])
        exact.append([-10 * np.log10(np.mean([through(a, b, w, f, deep) ** 2 for f in c * 2 ** np.linspace(-.5, .5, 9)])) for c in F]); names.append(f'{w:.2f} m wide, {deep:.2f} deep, from {np.degrees(ta):4.0f} to {np.degrees(tb):4.0f}')
    ours = json.loads(subprocess.run(['node', '-e', js, world], input=json.dumps(jobs), capture_output=True, text=True, check=True).stdout); d = np.array(ours) - exact
    if v:
        for n, e, o in zip(names, exact, ours): print(n, '  exact', ' '.join(f'{x:5.1f}' for x in e), '  ours', ' '.join(f'{x:5.1f}' for x in o))
    print('out of sight through a doorway, dB at 250 Hz, 1 kHz, 4 kHz: typical miss', *np.abs(d).mean(0).round(1), '  on average', *d.mean(0).round(1), '  worst', *np.abs(d).max(0).round(1))
if __name__ == '__main__': main()
