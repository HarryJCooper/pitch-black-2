"""A thud on a real wooden floor against one on concrete, heard below.   python -I realism/floors.py TUAS2023FloorSoundInsulationDataR1.xlsx
38 floors measured in a laboratory in Turku (Hongisto and others 2023, Mendeley y83p8mpryd, CC BY 4.0; the workbook isn't kept here). Every other floor of each kind, in the order of the workbook, is kept back: DON'T TUNE ON THEM.
The rubber ball is the nearest to a shoe or a bare foot. The tapping machine is five steel hammers. Every floor has a covering, so none says how steel sounds on bare stone."""
import sys, statistics as S, openpyxl
R = [list(r) for r in openpyxl.load_workbook(sys.argv[1], data_only=True)['SoundInsulation'].iter_rows(values_only=True)]
top = next(i for i, r in enumerate(R) if 'R2a' in [str(v) for v in r]); at = {str(v).strip(): i for i, v in enumerate(R[top]) if v}
def num(v):
    try: return float(str(v).replace(',', '.'))
    except ValueError: return None
rows = {num(r[1]): r for r in R[top + 3:] if num(r[1])}
get = lambda f, k: [sum(num(rows[b][at[f] + k]) for b in t) / 3 for t in ((200, 250, 315), (800, 1000, 1250), (3150, 4000, 5000))]
mean = lambda F, k: [S.mean(x) for x in zip(*[get(f, k) for f in F])]
STEP = {'boards': (-3, 10, 28), 'stone': (0, 18, 32)}; BESIDE = 9  # FLOORS in pb3d/world.js, and how much quieter a step on stone is for whoever stands beside it (Aletta and others 2016)
print('how much fainter below concrete than below joists, dB at 250 Hz, 1 and 4 kHz')
for l, w, c in (('tuning', ['R2a', 'R5a', 'R7a'], ['H3', 'H5', 'H8', 'H22']), ('kept back', ['R3a', 'R6a', 'R10a'], ['H2', 'H4', 'H7', 'H21'])):
    for k, m in ((0, 'rubber ball'), (-1, 'tapping machine')): print(f'{l:10}{m:16}', *(f'{a - b:6.1f}' for a, b in zip(mean(w, k), mean(c, k))))
print(f'{"the engine, a shoe":26}', *(f'{b - a + BESIDE:6.1f}' for a, b in zip(*STEP.values())))
