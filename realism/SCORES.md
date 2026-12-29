# Scores, newest first. 0 is real, 1 is the edge of hearing

From 2.2 on the score has two more columns and four more rooms: thin (bass that dies before the middle) and air (treble that outlasts what air allows). Both are near 0 when all is well, which lowers the average for every version, so every version here was scored again the same way. Scores move by about .02 between runs of the same engine whenever a setting changes a room's noise.

From 2.3 on there are two more columns, both found after Harry heard a strange short flutter in Hush. repeat: an echo that comes back at an even spacing, which no real corridor or stairway here does. walk: a steady note heard while walking, and how much of it the moving echoes spoil. 2.2 was scored again with them; 2.1 and older were not.

2.3.1 only changes the tank (`tank`): what is left of its repeat is half as strong, with the same decay. The other rooms are untouched, so it was not scored again.

| version | date | score | decay | direct | ears | thickness | clarity | treble | thin | air | repeat | walk | what changed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2.13.1 | 29 Dec 2026 | | | | | | | | | | | | an urgent fault, not a new sound. On maps cut into overlapping rectangles, corners off to one side took about 35 dB each from things in plain sight, since 2.7 and far worse since 2.11. The usual loss in open sight is now 0.2 dB, on 6400 pairs of points on 40 such maps. Rooms that only touch, and all the rooms scored here, are the same as in 2.13 |
| 2.13 | 29 Dec 2026 | 0.68 | 0.72 | 1.67 | 0.53 | 0.65 | 0.88 | 1.17 | 0.14 | 0.15 | 0.00 | 0.92 | these ten columns only, 2.12 is 0.68 beside it. With corners .90, doorways 1.71, outdoors 1.68 and jumps .85 as well it is 0.85, and 2.12 is 1.26, nearly all of it outdoors. Told apart from real rooms 89 times in 100 on places never looked at and 82 on the others (2.12: 91 and 84), which is no measurable change. Courtyards, streets and woods. Sound carries along long tunnels (check-long.py: 5.2 dB off a real one, from 9.4). Rooms with a copied decay are as loud as the textbook says: against 110 clips of Aalto's Arni room, -0.6, -1.3, -2.5, -0.2 and +1.5 dB at 500 Hz to 8 kHz, where 2.12 was -1.0, -1.8, -2.9, -0.9 and +1.0. doors.py 2.47 out of sight and 2.66 in sight. A door ajar lets by what its gap does at push 0 |
| 2.12 | 29 Dec 2026 | 0.67 | 0.74 | 1.75 | 0.39 | 0.68 | 0.77 | 1.17 | 0.14 | 0.15 | 0.00 | 0.91 | on the corrected rooms below, where 2.11 is 0.68, 2.9 0.65 and 2.8 0.80. Doors that swing, with a leaf in the way. Rooms two doors off ring less than the one next door. No jump on a threshold: nothing over 10 dB in 12 minutes of walking, from .16 a minute. doors.py 3.16 out of sight, 2.71 in sight (from 3.32 and 2.26). levels.py: clarity of 15 real rooms missed by 0.7 dB, from 1.2 |
| 2.11 | 29 Dec 2026 | 0.66 | 0.72 | 1.50 | 0.37 | 0.72 | 0.90 | 1.16 | 0.14 | 0.15 | 0.00 | 0.91 | loudness no longer jumps as you walk (tests/jumps.cjs): jumps over 8 dB fall from 1.14 to 0.10 in every 1000 steps of 4 cm, over 4 dB from 2.29 to 0.57. doors.py 3.32 dB out of sight, 2.26 in sight |
| 2.10 | 29 Dec 2026 | 0.66 | 0.72 | 1.50 | 0.37 | 0.72 | 0.90 | 1.17 | 0.14 | 0.15 | 0.00 | 0.91 | told apart from real rooms 80 times in 100 on the tuning places, from 89. Echoes start sooner, come in clumps, a few stand out, walls are not the same all over. Stretched rooms keep the treble of the real room they stand for, on purpose, which costs a little in treble here |
| 2.9 | 28 Dec 2026 | 0.67 | 0.72 | 1.33 | 0.36 | 0.64 | 1.54 | 1.00 | 0.06 | 0.22 | 0.00 | 0.81 | on a longer ruler, see below, where 2.8 is 0.82. Treble lasts as long as it does in 55 real places; a tank starts as dull as a real mausoleum |
| 2.8 | 28 Dec 2026 | 0.79 | 0.72 | 1.33 | 0.36 | 0.64 | 1.54 | 2.45 | 0.06 | 0.03 | 0.00 | 0.81 | doors.py: 3.2 dB out of sight (2.5: 4.2), 2.6 dB in sight (2.5: 2.6, 2.7: 3.3). 2.7 took the bass lost in an open doorway off everything, so people in plain sight through one were too quiet. Moving sounds are heard where they are, not half a metre behind at 15 metres a second |
| 2.7 | 28 Dec 2026 | 0.79 | 0.72 | 1.33 | 0.36 | 0.64 | 1.54 | 2.45 | 0.06 | 0.03 | 0.00 | 0.81 | sound bends round corners, pillars, shelves and doorways as wave theory says. corners.py: typical miss 0.9 dB, was 4.2. doors.py, seven measured walks from room to room: 3.3 dB, was 4.2, and no longer always too loud. Plaster walls stop as much as real ones. Replaces 2.6, which could crash where no way round was found |
| 2.5 | 28 Dec 2026 | 0.79 | 0.72 | 1.33 | 0.36 | 0.64 | 1.55 | 2.45 | 0.06 | 0.03 | 0.00 | 0.81 | a voice sends each wall what a real talker sends that way. Turned away it loses 15 dB of treble before pushing while the room still answers brightly. Nothing changes without `facing`, and no scored recording has a turned source yet, so the score is the same by construction |
| 2.4 | 28 Dec 2026 | 0.79 | 0.72 | 1.33 | 0.36 | 0.64 | 1.55 | 2.45 | 0.06 | 0.03 | 0.00 | 0.81 | first echoes wall by wall: each side, ceiling and floor gives back its own bass, middle and treble, less what it scatters; none from an open doorway or from behind a pillar; a broad pillar or counter sends back its own. The rooms scored are plain boxes, so most of this does not show in the score |
| 2.3 | 28 Dec 2026 | 0.81 | 0.72 | 1.34 | 0.36 | 0.66 | 1.39 | 2.44 | 0.05 | 0.04 | 0.00 | 1.05 | no repeat between hard walls unless a place asks; first echoes glide as you walk instead of stepping; none from a wall that is between you and the sound; the tank no longer repeats itself |
| 2.2 | 28 Dec 2026 | 1.35 | 0.72 | 1.35 | 0.36 | 0.65 | 1.47 | 2.36 | 0.05 | 0.04 | 0.03 | 6.46 | as below |

The first table, before those columns:

| version | date | score | decay | direct | ears | thickness | clarity | treble | thin | air | what changed |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2.2 | 28 Dec 2026 | 0.88 | 0.72 | 1.35 | 0.36 | 0.65 | 1.47 | 2.39 | 0.03 | 0.04 | bass never dies much before the middle, whatever the ceiling; dark rooms no duller than a little below real ones; whistling pipes lose treble to the air |
| 2.1 | 28 Dec 2026 | 1.02 | 0.65 | 1.46 | 0.36 | 0.70 | 1.52 | 2.68 | 0.74 | 0.05 | level and gap by distance, corners in three bands, openings by size, less treble sent into rooms, flutter dulls as it goes |
| 2.0 | 28 Dec 2026 | 1.68 | 3.26 | 2.89 | 0.46 | 0.67 | 1.92 | 3.11 | 0.83 | 0.28 | decay in nine octaves with air absorption, starts shaped by the room, ears that differ in the treble, thicker tank |
| 1.x | 28 Dec 2026 | 2.85 | 3.65 | 3.60 | 2.81 | 1.03 | 2.90 | 6.06 | 0.29 | 2.46 | three bands of filtered noise |

corners.py and doors.py are separate from the score above, because the rooms it was built on have no corners or doorways in them.

The walks in sight were set aside until 2.8. They showed up the fault in 2.7, which was then fixed by its cause, not by turning a number until they fitted. Still, they have been looked at once, so new recordings should take over as the unseen test.

From 2.9 the treble column is judged against 55 places instead of 37 (places.json holds the 18 new ones). The first 37 had hardly anything that rings over 3 seconds, so the old curve was a guess there. On the new ruler 2.8 scores 0.82 with 2.70 for treble; on the old one 2.9 scores 0.79, the same as 2.8. The engine's own curve was fitted to the same 55, so treble is not an unseen test. The sound tools thread keeps places back for that.

2.10 was told apart from real rooms 83 times in 100 on the places it was tuned on (88 for 2.9), and 87 on places never looked at (88 for 2.9). So most of what 2.10 gained is on the places it was tuned on.

From 2.12 the rooms are different, so scores before and after don't compare. Antigravity found the published sizes of both corridors, the toilet and the meeting room (SIZES.md, sizes.json), which had been guessed. Those four now count towards loudness and clarity as well. The renders also wait for the engine's settings to land before the click, because until then the same version could score .05 apart from one run to the next. Two runs now agree within .01.

On this steadier ruler 2.10 and 2.11 are a little behind 2.9 (0.68 against 0.65), though they are harder to tell from real rooms. The loss is in thickness and direct level.

A room with `lasts` (a decay copied from life) is now as loud as that decay and its size say it must be, instead of what its walls were guessed to be. That made the doorway walks in sight score worse, 2.26 to 2.71, and nobody knows why yet. No game uses `lasts`.

From 2.13 score.py counts four more things: corners against exact answers, doorways against real walks, outdoor places, and jumps in loudness as you walk. `--quick` leaves them out and gives the old ten. Rooms are scored without their own random character (`uneven: 0`), since a random draw can't match one particular room and only adds luck. doors.py no longer sets its zero by microphones within a metre of the loudspeaker.

The ears column got worse on purpose. It rests on six clips from one hall, where the late echo at 250 Hz is .6 to .74 alike at the two ears. Eighteen places in three Cologne rooms say .29 to .44. 2.12 was .47 to .71 there. 2.13 sits between the two sets, at .39 to .65.
