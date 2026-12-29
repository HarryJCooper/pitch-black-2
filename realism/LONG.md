# Along a tunnel and a corridor

`python realism/check-long.py ENGINE_ROOT` compares the engine with measurements at known distances in two real places (long.json): a 2 km concrete road tunnel, 15 to 350 m from the source, and a 36 m corridor, 16 to 28 m. The values are read off published graphs. No sound recording with a usable licence has been found.

Typical miss over 125 Hz to 4 kHz:

| | tunnel, early decay | tunnel, level from 10 m | corridor, reverberation |
|---|---|---|---|
| engine 2.12 | 0.44 s | 9.4 dB | 0.04 s |
| with sound carried along the walls (`#carry`, this branch) | 0.31 s | 5.2 dB | 0.04 s |
| with the first tunnel work (antigravity/tunnels-outdoors) | 1.51 s | 24.8 dB | 0.36 s |

- **Carried along the walls.** In a room at least 7 times as long as it is wide and high, the reverberation at each distance comes from the sound's mirror images in the four long walls, whenever that is more than the usual rule gives. Nothing is fitted to the tunnel. Its level at 250 and 350 m is still 6 to 9 dB too quiet up to 1 kHz, because one figure serves every pitch and the walls' losses are worked out from the decay.
- **What it changes.** Nothing in score.py's twelve indoor rooms, nor in corridors of 20 and 30 m. A bare 60 m corridor gains about 1 dB close to, and a 400 m road tunnel 2 to 5 dB. The corridor above comes out the same either way.
- **The first tunnel work should not be used.** It assumed sound spreads by scattering. In these places the walls are smooth and sound runs along them.
- One tunnel and one corridor, both smooth. A rough cave or mine could behave differently.
