# Along a tunnel and a corridor

`python realism/check-long.py ENGINE_ROOT` compares the engine with measurements at known distances in two real places (long.json): a 2 km concrete road tunnel, 15 to 350 m from the source, and a 36 m corridor, 16 to 28 m. The values are read off published graphs. No sound recording with a usable licence has been found.

Typical miss over 125 Hz to 4 kHz:

| | tunnel, early decay | tunnel, level from 10 m | corridor, reverberation |
|---|---|---|---|
| engine 2.12 | 0.44 s | 9.4 dB | 0.04 s |
| with the tunnel work (antigravity/tunnels-outdoors) | 1.51 s | 24.8 dB | 0.36 s |

- **The tunnel work should not be used.** It assumes sound spreads by scattering. In these places the walls are smooth and sound runs along them, so it carries much further than that.
- **2.12 gets the corridor right.** In the tunnel it is 5 to 14 dB too quiet at 250 and 350 m.
- The authors' own sum of mirror images, level only, follows the tunnel to within about 6 dB, which makes it the next thing to try.
- One tunnel and one corridor, both smooth. A rough cave or mine could behave differently.
