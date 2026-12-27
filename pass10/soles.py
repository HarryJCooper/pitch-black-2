"""Water leaving a shoe: the wet tail of the game's own puddle steps, without their impact.

From the root, run python3 pass10/soles.py. pass10/steps.py makes a second version
from longer recordings; whichever was run last is used.
"""
import numpy as np
from field import Field, R, canvas, fade

f = Field(__file__)
level = [.35, -.62, .12, -.29, .23, -.41]
for kind, low, high, length, db, words in [
        ('film', 970, 9170, .199, -36.4, 'Thin film of water leaving a sole on dry ground.'),
        ('grate', 714, 11200, .227, -36.7, 'Wet sole releasing against an iron walkway.')]:
    for i in range(6):
        take = f'st_wet{(i + (4 if kind == "grate" else 0)) % 10}'
        x, _ = f.source(take)
        # Start where the splash is at its loudest above 1 kHz, just past the heel.
        start = np.argmax(np.convolve(np.abs(np.diff(x)), np.ones(480), 'same')[int(.06 * R):int(.2 * R)]) / R + .06
        y = f.clip(take, start, length, [1.02, .97, 1.05, .95, 1., 1.03][i], low, high, -25, .012, .1)
        # Keep the hiss even: anything sharp in here would read as a second footstep.
        y = np.tanh(y / .06) * .06
        f.emit(f'sole_{kind}{i}', canvas(length + .03, (0, fade(y, .012, .09))), words, db + level[i])
f.finish()
