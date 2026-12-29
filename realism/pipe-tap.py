#!/usr/bin/env python3
"""A tap on a steel pipe worked out from its size, and a check against real pipes.

  python3 realism/pipe-tap.py                 compare with the measurements in PIPES.md
  python3 realism/pipe-tap.py OUT.wav [--length 2.5] [--od .0483] [--id .0418]
      [--water] [--hung] [--hit knuckle|wood|steel] [--strike .37] [--loss .002]

Sizes in metres. Without --hung the pipe is held by brackets at both ends of the length.
"""
import argparse, math, struct, wave

E, RHO, SHEAR = 200e9, 7850., 2.58/.53      # steel; E/(k G) for a thin round tube
CONTACT = {'knuckle': 1e-3, 'wood': 2.5e-4, 'steel': 8e-5}   # seconds; see PIPES.md

def notes(length, od, id_, water=False, hung=False, count=16):
    a, b = od/2, id_/2
    area, inertia = math.pi*(a*a-b*b), math.pi*(a**4-b**4)/4
    mass = RHO*area + (1000*math.pi*b*b if water else 0)
    r2 = inertia/area
    out = []
    for n in range(1, count+1):
        # hung: free at both ends. Bracketed: held in place but able to turn.
        k = ((n+.5)*math.pi if hung else n*math.pi)/length
        if hung and n == 1: k = 4.730/length
        f = k*k*math.sqrt(E*inertia/mass)/(2*math.pi)
        out.append(f/math.sqrt(1+k*k*r2*(1+SHEAR)))     # thick, short waves run slower
    return out

def ring(f, hung=False, loss=.002):
    """Seconds for a note to fall 60 dB."""
    rate = 1/(6.7*(1556/f)**1.8) + 1/60            # hung galvanised pipe, measured
    return 1/(rate + (0 if hung else f*loss/2.2))  # brackets take the rest

def push(f, contact):
    """How strongly a half-sine push of this length drives a note."""
    q = f*contact
    return math.pi/4 if abs(q-.5) < 1e-3 else abs(math.cos(math.pi*q)/(1-4*q*q))

def tap(length=2.5, od=.0483, id_=.0418, water=False, hung=False, hit='wood', strike=.37, loss=.002):
    out = []
    for n, f in enumerate(notes(length, od, id_, water, hung), 1):
        if f > 18000: break
        ka = 2*math.pi*f/343*od/2
        thin = ka/math.sqrt(1+ka*ka)               # a thin pipe hardly moves the air at low notes
        if hung: where = abs(math.cos((n+.5)*math.pi*(strike-.5) + (0 if n % 2 else math.pi/2)))
        else: where = abs(math.sin(n*math.pi*strike))
        out.append((f, max(where, .03)*push(f, CONTACT[hit])*thin, ring(f, hung, loss)))
    top = max(a for _, a, _ in out)
    return [(f, a/top, t) for f, a, t in out]

def render(partials, path, seconds=3., sr=48000):
    y = [0.]*int(seconds*sr)
    for f, a, t in partials:
        w, d = 2*math.pi*f/sr, 6.908/(t*sr)
        for i in range(min(len(y), int(1.5*t*sr))): y[i] += a*math.exp(-d*i)*math.sin(w*i)
    top = max(map(abs, y)); fade = int(.05*sr)
    with wave.open(path, 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
        o.writeframes(b''.join(struct.pack('<h', int(29000*v/top*min(1, (len(y)-i)/fade))) for i, v in enumerate(y)))

def check():
    def row(name, got, real):
        print(f'{name}\n   ours {" ".join(f"{g:8.2f}" for g in got)}\n   real {" ".join(f"{r:8.2f}" for r in real)}\n   off  {" ".join(f"{100*(g/r-1):+7.0f}%" for g, r in zip(got, real))}')
    lo, hi = .1, 1.
    for _ in range(40):                            # length isn't given, so set it from the first note
        L = (lo+hi)/2
        if notes(L, .0213, .0158, hung=True)[0] > 1556: lo = L
        else: hi = L
    f = notes(L, .0213, .0158, hung=True)[:4]
    row(f'hung chime, notes in Hz (half-inch pipe assumed, length set to {L:.3f} m by the first note)', f, [1556, 4092, 7550, 11600])
    row('hung chime, ring time in s (the rule was fitted to these)', [ring(x, True) for x in f], [6.73, 1.21, .31, .22])
    f = notes(.61, .0603, .0525, hung=True)
    row('2 inch pipe, second note against the first', [f[1]/f[0]], [2.50])
    for size, od, id_, real in (('3 inch', .0889, .0779, [.851, .839]), ('8 inch', .2191, .2027, [.776, .728])):
        a, b = notes(10.06, od, id_, True), notes(10.06, od, id_)
        row(f'{size} pipe, notes full of water / empty', [x/y for x, y in zip(a, b)][:2], real)

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('out', nargs='?')
    for k, v in (('length', 2.5), ('od', .0483), ('id', .0418), ('strike', .37), ('loss', .002)): p.add_argument('--'+k, type=float, default=v)
    p.add_argument('--water', action='store_true'); p.add_argument('--hung', action='store_true'); p.add_argument('--hit', choices=CONTACT, default='wood')
    a = p.parse_args()
    if not a.out: check()
    else:
        s = tap(a.length, a.od, a.id, a.water, a.hung, a.hit, a.strike, a.loss); render(s, a.out)
        for f, g, t in s: print(f'{f:7.0f} Hz  {20*math.log10(g+1e-9):6.1f} dB  {t:5.2f} s')
