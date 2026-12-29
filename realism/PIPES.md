# How a struck pipe sounds

`pipe-tap.py` works a tap out from the pipe's size. Run it with no arguments to compare it with the real pipes below.

## Why today's taps don't sound like pipes

The strongest notes in our taps are crowded together below about 720 Hz (`chapel_tap0`: 98, 159, 216, 363, 393, 473 Hz; `pass_tap0`: 162, 259, 285, 359, 402, 431 Hz). That is closer to a box or a door. A pipe has a few clear notes, spaced wider and wider apart, reaching several kHz.

## What real pipes do

| what | number | source |
|---|---|---|
| Notes of a slender hung tube, against the lowest | 1 : 2.76 : 5.40 : 8.9 | worked out here by a beam model |
| The same, averaged over 233 real tubular bells | 1 : 2.71 : 5.19 : 8.32 : 12.0 : 16.1 | hibberts.co.uk/tubular-bells, table of cents, converted here |
| The lowest two notes | very quiet in tubular bells | same page |
| A hung galvanised pipe hit with a steel nail | 1556, 4092, 7550, 11600 Hz | measured here, freesound 406914 |
| How long those notes take to fall 60 dB | 6.7, 1.2, .31, .22 s | measured here, median of 6 hits |
| A 2 inch galvanised pipe, second note against the first | 2.50 | measured here, freesound 25737 |
| Two handrails, energy lost per cycle (loss factor) | about .001 and .003 | measured here, freesound 734237 and 673461 |
| 3 inch pipe filled with water, fixed ends | first two notes drop to .85 and .84 | NUREG/CR-3722, table 5 |
| 8 inch pipe filled with water, pinned ends | first two notes drop to .78 and .73 | same table |
| Wooden mallet on a wooden bar, time in contact | .16 ms | Doutaut and Chaigne 1994, p. 4 |

Listeners go mostly by how fast a sound dies when they judge what it is made of, but ringing alone does not make a sound metallic: the notes matter too (hal-00465085, p. 8).

## The rules in the tool

- **Notes** come from length, outer and inner diameter, slowed for thick pipes and short waves. Water adds its weight, so every note drops by the square root of (steel / (steel + water)).
- **Ring time, hung:** 6.7 s x (1556 / f)^1.8. Fitted to the one chime above, so other pipes may differ.
- **Ring time, on brackets:** a loss factor of .002 is added, between the two handrails. Loose brackets or lagging need more.
- **What hits it:** the softer the object, the longer it stays in contact and the duller the tap. Knuckle 1 ms, wood .25 ms and steel .08 ms are my estimates and need checking by ear.

## Limits

- The recordings are public ones with no sizes given beyond "2 inch, about 2 ft", so the pitch for a given length rests on theory. That 2 ft pipe rang at 1220 Hz where 2 ft exactly would give about 900; the pipe would have to be about 53 cm.
- Room echo is in the recordings, so the real ring times may be a little shorter than measured.
- The tool leaves out the pipe wall flexing out of round, and the air inside an open pipe.
