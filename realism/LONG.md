# Along a tunnel and a corridor

> **Checked at the source.** Hong Kong decay and corridor: read against the thesis's figures 2.9 and 2.13. Hong Kong levels: Li and Iu's figures 7 and 8. Sydney: tables 7 and 8, every number. The graphs are read by eye, to about 0.1 s in the tunnel, 0.02 s in the corridor and 0.5 dB.

`python realism/check-long.py ENGINE_ROOT` compares the engine with measurements at known distances in three real places (long.json): a 2 km concrete road tunnel in Hong Kong, 15 to 350 m from the source, the Sydney Harbour Tunnel, 15.6 to 118 m, and a 36 m corridor, 16 to 28 m. The Sydney values are printed in tables; the others are read off published graphs. No sound recording with a usable licence has been found.

Typical miss over 125 Hz to 4 kHz:

| | Hong Kong, early decay | Hong Kong, level from 10 m | Sydney, level from 15.6 m | corridor, reverberation |
|---|---|---|---|---|
| engine 2.12 | 0.44 s | 9.4 dB | 1.1 dB | 0.04 s |
| with sound carried along the walls (`#carry`, this branch) | 0.31 s | 5.2 dB | 0.9 dB | 0.04 s |
| engine 2.24, each pitch by itself, and a wave filling the tunnel (`#carry`) | 0.29 s | 4.3 dB | 0.6 dB | 0.05 s |
| with the first tunnel work (antigravity/tunnels-outdoors) | 1.51 s | 24.8 dB | not run | 0.36 s |

- **Carried along the walls.** In a room at least 7 times as long as it is wide and high, the reverberation at each distance comes from the sound's mirror images in the four long walls, whenever that is more than the usual rule gives. Nothing is fitted to these places. In Hong Kong the level at 250 and 350 m is still 6 to 9 dB too quiet up to 1 kHz, because one figure serves every pitch and the walls' losses are worked out from the decay.
- **Sydney was added afterwards, as a check on a tunnel the code had not been compared with.** The gain there is small: better at 500 Hz, 2 and 4 kHz, worse at 250 Hz and 1 kHz, the same at 125 Hz. So the case for this change rests mostly on Hong Kong, beyond 120 m. The loudspeaker's model and height are not published.
- **What it changes.** Nothing in score.py's twelve indoor rooms, nor in corridors of 20 and 30 m. A bare 60 m corridor gains about 1 dB close to, and a 400 m road tunnel 2 to 5 dB. The corridor above comes out the same either way.
- **The first tunnel work should not be used.** It assumed sound spreads by scattering. In these places the walls are smooth and sound runs along them.
- Two tunnels and one corridor, all smooth. A rough cave or mine could behave differently.

## Bass in a small tunnel

`python realism/check-bass.py ENGINE_ROOT` sets the engine against a fourth place: a smooth concrete tunnel in Kyushu, 2.3 m across, measured from 25 to 200 m by Imaizumi and colleagues (1997). The figures were read off their graphs 2, 4 and 5, to about 0.7 dB and 0.1 s, and checked against what their text says.

- **Ours fades by the same amount at every pitch. The real one does not.** From 25 to 150 m it loses 4.5 dB at 125 Hz, 16 at 500 Hz and 35 at 2 kHz. Engine 2.20 loses 12 at all of them. 2.24 loses 11 at 125 Hz, against 12: the engine keeps only three pitches, and its lowest is 250 Hz, so it can't follow a decay that changes below that.
- **Up to 500 Hz it falls about as its own decay says**: 60 dB in the distance sound covers in that pitch's decay time, within 0.6 to 1.7 dB.
- **Above that it falls much faster, probably because the tunnel bends** (a radius of about 200 m), so there is no straight line past about 40 m. Do not tune a straight tunnel to its treble.
- `tunnel-rules.py` tries simple rules on this, Hong Kong and Sydney. One decay per pitch, and the louder of the mirror images and a wave filling the tunnel, does no worse than mirror images alone in all three, but gains only 0.3 to 0.6 dB. **Hong Kong stays about 6 dB too quiet up to 500 Hz, and we do not know why.**

A rough cross-check, not in long.json: Yanagawa, Ukai and Nakamura (Trans. Architectural Institute of Japan 102, 1964, table 2, p 49) recorded a car driving through road tunnels. Their losses at 50 and 100 m are from the car's loudest moment, whose distance they do not give, so only the step from 50 to 100 m is fair to use. At 125 Hz to 4 kHz it is 1, 3, 1, 1, 5 and 5 dB in Sasago, and 1, 1, 0, 1 and 1 dB from 250 Hz in Shiodome, both bare and ringing for 10 s or more. Own decay at 10 s gives 0.9. They round to 1 dB.
