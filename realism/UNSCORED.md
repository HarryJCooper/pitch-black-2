# A talker turned away, and a door between two rooms

`python realism/unscored.py RECORDINGS` compares the engine with recordings score.py has no place for. The files, sizes, checksums and licences are in unscored-files.json. Engine 2.12:

```
A TALKER TURNED AWAY, dB at (250, 500, 1000, 2000, 4000) - mean of five places
  facing you, voice over room    real   -4.5   -1.7    0.7    5.0    4.9   ours   -1.9   -3.9   -5.4   -2.2   -2.2   typical miss    2.6    2.2    6.1    7.2    7.1
  turned away minus facing       real   -1.2   -2.6   -4.1   -6.2   -6.6   ours   -1.5   -1.0   -1.0   -1.7   -2.0   typical miss    0.6    1.7    3.1    4.5    4.5
  if the long reverberation were lower by what a mouth does not send round the room,    1.6    1.5    1.4    3.3    5.2 dB:
  facing you, voice over room                                               ours   -0.8   -2.8   -4.3    0.5    2.4   typical miss    3.6    1.4    5.0    4.4    2.5
  turned away minus facing                                                  ours   -1.8   -1.2   -1.2   -2.7   -4.6   typical miss    0.8    1.4    2.9    3.5    2.0
  long reverberation alone, turned minus facing                              ours   -0.1   -0.1   -0.1   -0.1    0.0
A DOOR BETWEEN TWO ROOMS, dB at (250, 500, 1000, 2000, 4000) - sound from next door against the same sound in your own room
  4 degrees open, near the door  real   -5.8   -6.6   -8.9  -11.2  -13.9   ours   -7.6   -8.0   -9.1  -12.6  -21.7   off by   -1.8   -1.4   -0.1   -1.4   -7.8
  4 degrees open, far from it    real   -8.3   -8.4   -9.7  -12.2  -15.1   ours  -11.0  -12.7  -14.1  -20.8  -30.9   off by   -2.7   -4.2   -4.4   -8.5  -15.8
  30 degrees open, near the door real   -1.6   -3.1   -2.8   -3.0   -4.6   ours   -6.5   -6.4   -6.7   -6.9   -7.9   off by   -4.8   -3.4   -3.9   -3.9   -3.3
  30 degrees open, far from it   real   -5.7   -4.4   -3.0   -4.8   -6.0   ours  -10.3  -11.6  -11.3  -12.7  -17.2   off by   -4.6   -7.2   -8.2   -7.9  -11.2
```

## What it shows

1. **The long reverberation ignores which way a talker faces.** Turning round changes it by 0.1 dB or less. A real source facing you sends less round the room than it sends to you, so the voice should stand out from its room more in the treble. Lowering the reverberation by what the engine's own mouth pattern says (its directivity index, nothing fitted) brings the typical miss at 4 kHz from 7.1 to 2.5 dB facing and from 4.5 to 2.0 dB when it turns. It does not explain everything at 1 kHz, and at 250 Hz it is about 1 dB worse facing. A loudspeaker sends its treble forward more than a mouth does, so some difference should be left over.
2. **It would only apply to sources with `facing`.** score.py's rooms have none, so its figure would not move.
3. **Sound through a door left ajar is too quiet.** 3 to 5 dB at 30 degrees near the door, and more in the far part of the room. At 4 degrees it is within 2 dB near the door up to 2 kHz, and 8 dB too quiet at 4 kHz.

## What it can't show

- The source is a loudspeaker, not a person, and its pattern behind is not published.
- The two rooms' walls are scaled off the authors' plan to fit the published volumes, so they may be a tenth out. Four loudspeaker and microphone pairs, one real door.
- The door was never recorded shut. No usable recording of a shut door, or of a corridor with a turn, was found.
- The reverberation figures come from adjusting finished recordings of the engine. No sound has been changed.

Recordings: Schneiderwind, Neidhardt, Fichna and Klein, DAGA 2019 (zenodo 2593714, CC BY 4.0). BRAS, scene CR1, TU Berlin and RWTH Aachen (doi 10.14279/depositonce-6726.3, CC BY-SA 4.0).
