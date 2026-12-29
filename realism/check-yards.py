"""How long open yards ring: the engine against nine measured ones, and against rays.   python realism/check-yards.py [WORLD_JS]
Measured: yards.json. Each yard is a square of the same area and height, the gaps between its buildings counted as wall that sends nothing back.
Walls are taken to lose 4% and the ground 5%, an assumption: the paper does not give them. Needs no browser, takes a few seconds."""
import json, os, subprocess, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); WALL, GROUND = .04, .05
def rays(X, Z, H, aw, af, s, n=40000, T=9, dt=.01, c=343.):
    """Energy left in an open-topped box over time. Rays lose the wall's share at each hit, scatter with chance s, and are gone at the sky. Nothing here comes from the engine."""
    g = np.random.default_rng(1); L = np.array([X, Z, H]); p = np.tile([X / 2, Z * .3, 1.5], (n, 1)); u = g.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; e = np.ones(n); t = np.zeros(n); N = int(T / dt); E = np.zeros(N + 1)
    while len(e):
        d = np.where(u > 0, (L - p) / u, -p / u); k = d.argmin(1); r = np.arange(len(e)); m = d[r, k]
        np.add.at(E, np.minimum(np.ceil(t / dt).astype(int), N), e); np.add.at(E, np.minimum(np.ceil((t + m / c) / dt).astype(int), N), -e)
        p = p + u * m[:, None]; t = t + m / c; up = u[r, k] > 0; e = e * np.where(k == 2, 1 - af, 1 - aw); live = ~((k == 2) & up) & (e > 1e-7) & (t < T); p, u, e, t, k, up = (v[live] for v in (p, u, e, t, k, up))
        r = np.arange(len(e)); p[r, k] = np.where(up, L[k] * (1 - 1e-9), 1e-9); u[r, k] *= -1; q = g.random(len(e)) < s
        w = g.normal(size=(q.sum(), 3)); w /= np.linalg.norm(w, axis=1)[:, None]; w[np.arange(len(w)), k[q]] += np.where(up[q], -1, 1); u[q] = w / np.linalg.norm(w, axis=1)[:, None]
    E = np.cumsum(E)[:N]; S = np.cumsum(E[::-1])[::-1]; D = 10 * np.log10(np.maximum(S / S[0], 1e-30)); i = np.where((D <= -5) & (D >= -35))[0]; return -60 / np.polyfit(i * dt, D[i], 1)[0]
def engine(js, yards):
    code = "globalThis.document={};globalThis.location={href:'file:'};require('vm').runInThisContext(require('fs').readFileSync(process.argv[1],'utf8'));const m=a=>({soak:[a,a,a],stop:[12,25,42]});console.log(JSON.stringify(JSON.parse(process.argv[2]).map(([L,H,w,f])=>new PBSpace.Space({rooms:{y:{x:[0,L],z:[0,L],high:H,open:'courtyard',wall:m(w),floor:m(f),full:0}}},0).rooms[0].tone[3])))"
    return json.loads(subprocess.run(['node', '-e', code, js, json.dumps(yards)], check=True, capture_output=True, text=True).stdout)
if __name__ == '__main__':
    js = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(H), 'pb3d/world.js'); Z = json.load(open(H + '/yards.json'))['zones']
    box = [(A ** .5, h, WALL * (1 - o) + o, GROUND) for o, A, h, _, _ in Z.values()]; ours = engine(js, box); R = []
    print('yard   measured, s   engine   rays, scatter .2   .4   .7')
    for (k, (o, A, h, lo, hi)), (L, _, w, f), v in zip(Z.items(), box, ours):
        r = [rays(L, L, h, w, f, s) for s in (.2, .4, .7)]; R.append([x / ((lo + hi) / 2) for x in (v, *r)]); print(f'{k}   {lo:.2f}-{hi:.2f}   {v:6.2f}   {r[0]:14.2f} {r[1]:6.2f} {r[2]:4.2f}')
    R = np.array(R); print('against measured, typical:', '  '.join(f'{n} x{v:.2f}' for n, v in zip(('engine', 'rays .2', 'rays .4', 'rays .7'), np.median(R, 0))), f'  engine from x{R[:, 0].min():.2f} to x{R[:, 0].max():.2f}')
