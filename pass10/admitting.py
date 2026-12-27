"""Small close sounds in the examination room.

From the root, run python3 pass10/admitting.py. It is cut from sounds that are
already in the game, so it needs no other files.
"""
from pathlib import Path

import numpy as np

from field import Field, canvas, fade

f = Field(__file__)
c = f.clip


def emit(key, length, events, words, db):
    # Keep the small scrape before the movement and the air afterwards.
    x = canvas(length, *events)
    f.emit(key, fade(np.tanh(1.65*x), .004, .067), words, db)


# The bag has a brass catch. A soft strap falls across the catch when
# the bag goes down. The bench moves a little as the weight comes off.
emit('ward_bag', 1.041, [
    (0., c('pass_pull0', .0, .6, .91, 125, 6740, -26.5, .022, .159)),
    (.071, c('last_release', .62, .502, 1.118, 137, 3470, -31, .012, .159)),
    (.341, c('st_soft4', .0, .333, .769, 58, 2159, -25.2, .004, .12)),
    (.413, c('queue_brass0', .0, .51, .895, 395, 9400, -31, .006, .153))
], 'A bag sliding off a seat to the padded floor, strap against a catch.', -26.2)

# One short movement of cloth at the knee. No buckle, floor or seat.
emit('ward_knee', .667, [
    (0., c('last_reach', .0, .386, .98, 152, 6120, -26, .016, .138)),
    (.302, c('last_release', .0, .324, .933, 221, 5910, -32, .025, .11))
], 'A fold of cloth tightening, then coming loose.', -28.1)

f.finish(extra=82)
