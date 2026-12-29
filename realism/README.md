# Is it real yet?

One engine (`pb3d/world.js`) is shared by every game. This folder says how close it is to real rooms, so each version can be shown to be better than the last before a game takes it.

    python realism/score.py                  # the engine in this repo
    python realism/score.py ../other-copy    # any other version, by folder
    node realism/ir.cjs PLACES.json OUTDIR   # one click through any place, as a wav

Needs numpy, scipy, soundfile, and Playwright with Chrome. It takes about two minutes.

- `streetcorner.py` puts a street corner beside one measured as a model in Aachen.
- `measure.py` takes a click's answer apart, octave by octave: how long it lasts, how loud the room is against the sound itself, how far the two ears agree, how thick the echoes are, and how much arrives early.
- `measured.json` holds those numbers for 37 real rooms. The recordings are not in the repo. They are all CC BY 4.0: St. Nicholas Chapel in Aachen Cathedral (Zerwas and Kayku, zenodo.org/records/23312556), Santi Marcellino e Pietro in Cremona (zenodo.org/records/14901751), three concert rooms in Detmold on a dummy head (Amengual Gari et al., zenodo.org/records/4116247), and 25 rooms of one building at Aalto University (zenodo.org/records/18622201). They are for checking only and do not ship.
- `rooms.json` models twelve of those recordings at push 0, which means as in life.
- `game-rooms.json` is twelve rooms as the games use them, at push 1, some with the coloured ceilings Hush uses. Their treble is held against what real rooms of the same length do.
- `moving.json` is an empty tank, and a walk past a steady note. They catch echoes that repeat evenly or jump about.
- `levels.py` compares how loud a room is next to the voice in it, in 15 real rooms of published size.
- `street.py` traces eight made-up streets ray by ray and holds ours against them. `walls.py` checks how the bass swells near a wall. `ears.py` asks a model listener which heads tell front from back.
- `score.py` counts every difference in steps a listener could just notice. 1 is the edge of hearing, 0 is perfect.

What the score can't say:
- It is not an ear. Harry's comes first.
- Only the chapel is a true prediction: size, distances and wall absorption were published, and nothing is copied from the recording. For the other rooms the decay is copied and the rest is predicted. Where the size had to be guessed, loudness is left out.
- Engines before 2.1 can't copy a decay (`lasts`), which costs them on the decay column. The chapel and treble columns are fair to all.
- Occlusion and doorways are not scored yet, and moving about only by one walk. See NEXT.md.

## Processor cost

The 88 second walk (small room, passage, church, yard; two talkers, steps, fire, wind) takes as long to render as with the old engine: 33 seconds on one server core, so a bit over a third of a core live. Each room is worked out when a place loads: about 20 to 60 ms on the same core. Not measured on an iPhone.

Three more checks: `python realism/blocks.py` holds pillars, deep walls and furniture past a doorway against a wave simulation, `python realism/corners.py` holds corners, pillars and doorways against exact answers from wave theory, and `python realism/doors.py -v` against seven measured walks from one real room into the next.

`STATE-OF-THE-ART.md` sets the engine beside the best published ones and says where it falls short.
