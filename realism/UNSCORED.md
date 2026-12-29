# A talker turned away, and a door between two rooms

> **Measured here from the recordings themselves:** every level in the tables below. **Not checked at the source:** the volumes of the two rooms with a door between them (104 and 122 m3), which set their walls' positions, and the turned talker's loudspeaker model and 2.5 m distance. Treat the door results as right to a few dB at best, and don't fit to them.

`python realism/unscored.py RECORDINGS` compares the engine with recordings score.py has no place for. The files, sizes, checksums and licences are in unscored-files.json. Engine 2.12:

```
A TALKER TURNED AWAY, room driven by a mouth, dB at (250, 500, 1000, 2000, 4000) - mean of five places
  facing you, voice over room    real   -4.5   -1.7    0.7    5.0    4.9   ours   -1.9   -3.9   -5.4   -2.2   -2.2   typical miss    2.6    2.2    6.1    7.2    7.1
  turned away minus facing       real   -1.2   -2.6   -4.1   -6.2   -6.6   ours   -1.5   -1.0   -1.0   -1.7   -2.0   typical miss    0.6    1.7    3.1    4.5    4.5
  long reverberation alone, turned minus facing                              ours   -0.1   -0.1   -0.1   -0.1    0.0
A TALKER TURNED AWAY, room driven by a studio loudspeaker, as recorded, dB at (250, 500, 1000, 2000, 4000) - mean of five places
  facing you, voice over room    real   -4.5   -1.7    0.7    5.0    4.9   ours   -0.9   -1.8   -2.3    0.3    0.5   typical miss    3.6    1.5    3.0    4.7    4.5
  turned away minus facing       real   -1.2   -2.6   -4.1   -6.2   -6.6   ours   -1.8   -1.5   -1.7   -2.6   -3.3   typical miss    0.7    1.1    2.4    3.6    3.2
  long reverberation alone, turned minus facing                              ours   -0.1   -0.1   -0.1   -0.1    0.0
A DOOR BETWEEN TWO ROOMS, dB at (250, 500, 1000, 2000, 4000) - sound from next door against the same sound in your own room
  4 degrees open, near the door  real   -5.8   -6.6   -8.9  -11.2  -13.9   ours   -7.5   -7.9   -9.0  -12.5  -21.6   off by   -1.7   -1.3   -0.1   -1.3   -7.7
  4 degrees open, far from it    real   -8.3   -8.4   -9.7  -12.2  -15.1   ours  -10.9  -12.6  -14.2  -20.8  -30.8   off by   -2.7   -4.1   -4.5   -8.6  -15.7
  30 degrees open, near the door real   -1.6   -3.1   -2.8   -3.0   -4.6   ours   -6.3   -6.4   -6.7   -6.7   -7.6   off by   -4.7   -3.3   -3.9   -3.6   -3.0
  30 degrees open, far from it   real   -5.7   -4.4   -3.0   -4.8   -6.0   ours  -10.2  -11.5  -11.2  -12.6  -17.1   off by   -4.6   -7.2   -8.2   -7.8  -11.1
```

## What it shows

1. **A facing talker's room is too loud in the middle and treble.** The engine already sends a room less treble than it sends you (`OUT`, or a room's own `out`). With a mouth's figures it stands 5 to 7 dB too loud against a loudspeaker's voice from 1 kHz up. Given a studio loudspeaker's figures (`GENELEC` in levels.py) that falls to about 3 dB at 1 kHz and 4.5 dB at 2 and 4 kHz. So part of it was the loudspeaker, and the rest is still there. levels.py finds the same direction in fifteen other rooms.
2. **Turning away therefore costs too little.** 1.7 dB at 1 kHz against 4.1 measured, 3.3 dB at 4 kHz against 6.6. The long reverberation staying the same when a talker turns is right: they send out the same total. An earlier version of this page called that a fault and suggested lowering it by the mouth's whole directivity, which would have counted `OUT` twice.
3. **Sound through a door left ajar is too quiet.** 3 to 5 dB at 30 degrees near the door, and more in the far part of the room. At 4 degrees it is within 2 dB near the door up to 2 kHz, and 8 dB too quiet at 4 kHz.

## What it can't show

- The source is a loudspeaker, not a person, and its pattern behind is not published. `GENELEC` was made for a smaller model than the one recorded here, a 1030A.
- The two rooms' walls are scaled off the authors' plan to fit the published volumes, so they may be a tenth out. Four loudspeaker and microphone pairs, one real door.
- The door was never recorded shut. No usable recording of a shut door, or of a corridor with a turn, was found.

Recordings: Schneiderwind, Neidhardt, Fichna and Klein, DAGA 2019 (zenodo 2593714, CC BY 4.0). BRAS, scene CR1, TU Berlin and RWTH Aachen (doi 10.14279/depositonce-6726.3, CC BY-SA 4.0).

## Engine 2.13

A door ajar now lets by what its gap does. The average miss over both angles and both places falls from 5.3 dB to 2.3. It is not an independent check: at middle and treble the amount is the width of the gap, but how much less the bass is held back (.27 against .45 and .5) was chosen after seeing these recordings. It is now slightly too loud, mostly far from the door, where the real rooms lose up to 4 dB and ours almost nothing.

The turned talker is about .4 dB further off than 2.12 at 1 to 4 kHz with the loudspeaker's own figures, because rooms with a copied decay are louder. An all-round loudspeaker in another room (Arni, 110 clips) says they should be.

## EDGE, model streets and houses (29 December 2026)

Zenodo 21264202, CC BY-SA 4.0, for checking only. Hard board in an echo-free chamber at a twelfth, a fifth or a third of full size.

- In plain sight (UE23) what comes straight across the open floor reads within .8 dB of what it should at 250 Hz full size. At 1 kHz full size the Bruel & Kjaer microphones read 6 dB high and the G.R.A.S. ones 2 to 3, so take that off.
- Round a street corner (UE22, and UE21 the same): ours within 1 to 1.5 dB. See streetcorner.py.
- Round a house (UE16): ours lets 2 to 6 dB less through at 250 Hz and 1 to 6 at 1 kHz. Everything there lies on the ground, where what comes over the roof is doubled a second time; ears in a game are not on the ground.
- Over a long truck (UE10) and a row of houses (UE08): ours lets 3 to 5 dB more through on average at 250 Hz and 1 kHz, 2.6 to 4.7 either side of that. In plain sight the same sessions (UE11, UE09) read about 3.5 dB low at 1 kHz, so most of that is the recordings' own scale. The 250 Hz figures there hang on a dip from the floor under the loudspeaker and are not to be trusted.
- The order of the microphones in UE10 and UE08 does not match the positions given in the files. By when the sound arrives, UE10 has the third and fourth swapped, and UE08 is first, third, fourth, second.
- How a wide street rings (UE23 to UE26 are one street, 24 m wide, 23 m high, 48 m long, with smooth or rough fronts; the air's share taken out, -5 to -20 dB). Both fronts rough: 1.8, 1.4, 1.35 and 1.1 s at 250 Hz to 2 kHz, about the same on both sides of it. Ours with rough walls: 1.65, 1.6, 1.5, 1.3. So up to 15% long in the middle, no more. One front rough: 1.7 to 2.2, 1.5, 1.3. Both smooth like glass: 3 to 18 s, all flutter, which ours leaves out on purpose.
- How loud that ring is, 18 to 32 m along: -19, -18 and -18 dB at 250 Hz, 500 Hz and 1 kHz, next to the sound itself in open air at 1 m. Speaker and microphones lay on hard ground, which adds 3 to 6 dB that ears at head height don't get: -21 to -25. Ours: -23. It fades about 3 dB between 18 and 31 m, ours 2.3.
- UE12 and UE13, sounds behind the houses, are drowned in noise too soon to time.
