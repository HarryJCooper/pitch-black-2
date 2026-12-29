# What gives our rooms away

soundcheck/real/tell.py (branch sound-report) tells our rooms from real ones. This is why, worked out on its tuning places only: 226 recordings, 70 places, engine 2.13.1. 50 is a guess, and about 1 either way is noise between repeats of the same renders; the sound tools thread puts it nearer 4 between engines.

> **Less even walls, ranked first below, did not hold up.** The engine thread tried `uneven` 1.4 as the default. On the tuning places the whole score was 83 against 82, and on the places kept back it was 92 against 90, so it was dropped (SCORES.md, 2.17). The gain below was in the early marks on tuning places only. Read the ranking as what separates ours from real rooms there, not as a list of fixes.

## What it goes by

| Marks used | told apart |
|---|---|
| all of them | 83 |
| shares of early energy, 3 to 60 ms | 77 |
| the same at 4 kHz only, four numbers | 74 |
| how the start of the fade compares with the rest | 67 |
| repeats | 66 |
| how rough the fade is | 64 |
| thickness, spikes, skew | 44 to 49 |

The averages are right: early shares are within 0.6 dB of the real ones from 500 Hz to 4 kHz. The pattern is not. At 4 kHz:

| | real | 2.13.1 | uneven 1.8 |
|---|---|---|---|
| all four stretches middling | 44% | 87% | 68% |
| loudest stretch is in the first 15 ms | 48% | 24% | 37% |
| 15-30 and 30-60 ms go together (correlation) | .31 | .05 | .29 |
| 3-8 and 8-15 ms go together | .44 | .76 | .71 |

"Middling" is the box a small decision tree drew round our rooms, so the 87% is flattered by having been chosen on them.

## Ranked causes

Each was tried in a private copy of the engine, all 226 rooms rendered again. Early means the 3 to 60 ms marks.

1. **First wall echoes too alike. Best supported on the tuning places, since dropped.** `r.uneven` 1.8 instead of 1: early 77 to 71, 4 kHz 74 to 68, all marks 84, no real change. The same gain came in all three versions that had it. In life each surface has its own soak, furniture and edges, so each bounce has its own strength and colour.
   Five strengths on engine 2.15:

   | `uneven` | all marks | early | 4 kHz | all four middling (real 44%) |
   |---|---|---|---|---|
   | 1 | 83 | 77 | 75 | 87% |
   | 1.4 | 83 | 74 | 71 | 79% |
   | 1.8 | 84 | 71 | 68 | 66% |
   | 2.4 | 85 | 73 | 68 | 53% |
   | 3.2 | 86 | 79 | 70 | 36% |

   1.8 is best for the early marks. Beyond it the whole score gets worse.
2. **Standout bounces too weak at the start.** `PROUD` 1.4: early 72, 4 kHz 67, all marks 85. `PROUD` 2.4 fading in 20 ms rather than 120: 72, 72, 85. Together with uneven walls it adds nothing, and the thickness and spike marks get worse, so the first is the better change.
3. **The fade starts too evenly. Not tried.** With the direct sound left out, the early fade against the late one at 4 kHz varies by 8% between rooms and 11% between seats, against our 4 and 6. At 2 kHz it is 8 and 12 against 5 and 8. Rooms with a soft ceiling or carpet and hard walls fade at two speeds (the papers are in the agent's report, not checked by me).

No single change lowers the whole score, because several marks each give ours away without the others. Judge a change by its own group of marks as well.

## Not the cause

- The cap on mirror-image energy (`Math.min(3,l[i])`): 12 instead of 3 changes nothing.
- The even wash (`rough=.75`): .35 makes it worse, 86.
- Walls scattering twice as much at 4 kHz (`r*[.5,1,2][i]`): no change at 1 or at .4.
- The direct sound, and the distances tell.py has to guess: estimating them from the recordings leaves it at 83.
- Loudspeakers that beam. Aiming every source at the listener makes it worse, 90. That used a mouth's pattern, not a loudspeaker's, so it is a rough test. In one lecture hall, turning a studio monitor changed the first 5 ms by up to 8 dB (Nicht, Beyer and Altinsoy, DAGA 2016), so some of the variety in the recordings must come from this.
- Too little variety as such. Giving each of our marks the real range of values, learned from other places, does not help: 80 before, 85 after.

## How low can it go?

The same kind of test tells one real set of recordings from the other real ones: OpenAIR 69, Aalto 82, Commons 84 (4 places), Ilmenau rooms 91. Labs and equipment differ too, so 50 is probably out of reach, and somewhere in the 70s may be as good as real.
