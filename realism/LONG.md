# Along a tunnel and a corridor

> **Checked at the source.** Hong Kong decay and corridor: read against the thesis's figures 2.9 and 2.13. Hong Kong levels: Li and Iu's figures 7 and 8. Sydney: tables 7 and 8, every number. The graphs are read by eye, to about 0.1 s in the tunnel, 0.02 s in the corridor and 0.5 dB.

`python realism/check-long.py ENGINE_ROOT` compares the engine with measurements at known distances in three real places (long.json): a 2 km concrete road tunnel in Hong Kong, 15 to 350 m from the source, the Sydney Harbour Tunnel, 15.6 to 118 m, and a 36 m corridor, 16 to 28 m. The Sydney values are printed in tables; the others are read off published graphs. No sound recording with a usable licence has been found.

Typical miss over 125 Hz to 4 kHz:

| | Hong Kong, early decay | Hong Kong, level from 10 m | Sydney, level from 15.6 m | corridor, reverberation |
|---|---|---|---|---|
| engine 2.12 | 0.44 s | 9.4 dB | 1.1 dB | 0.04 s |
| with sound carried along the walls (`#carry`, this branch) | 0.31 s | 5.2 dB | 0.9 dB | 0.04 s |
| with the first tunnel work (antigravity/tunnels-outdoors) | 1.51 s | 24.8 dB | not run | 0.36 s |

- **Carried along the walls.** In a room at least 7 times as long as it is wide and high, the reverberation at each distance comes from the sound's mirror images in the four long walls, whenever that is more than the usual rule gives. Nothing is fitted to these places. In Hong Kong the level at 250 and 350 m is still 6 to 9 dB too quiet up to 1 kHz, because one figure serves every pitch and the walls' losses are worked out from the decay.
- **Sydney was added afterwards, as a check on a tunnel the code had not been compared with.** The gain there is small: better at 500 Hz, 2 and 4 kHz, worse at 250 Hz and 1 kHz, the same at 125 Hz. So the case for this change rests mostly on Hong Kong, beyond 120 m. The loudspeaker's model and height are not published.
- **What it changes.** Nothing in score.py's twelve indoor rooms, nor in corridors of 20 and 30 m. A bare 60 m corridor gains about 1 dB close to, and a 400 m road tunnel 2 to 5 dB. The corridor above comes out the same either way.
- **The first tunnel work should not be used.** It assumed sound spreads by scattering. In these places the walls are smooth and sound runs along them.
- Two tunnels and one corridor, all smooth. A rough cave or mine could behave differently.
