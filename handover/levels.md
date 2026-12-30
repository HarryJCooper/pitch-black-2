# How loud each place is, next to real ones

Nothing is turned down while somebody speaks, so how loud a place is decides who can be heard in it. This is each place's
steady background in dB(A) on Standard (engine 2.48), if the usual voice in the game is taken as 58, somebody talking a step
or two away. It is worked out from what is playing and how loud each recording is, and set against a recording of the game in
two places that stand nearly still, the registry corridors (28) and the pump floor (67). It agrees with the pump galleries to within 3. Your own steps, guards, bells and
their echoes come on top, and so do sounds with a place of their own.

| Chapter | Usually | Quietest to loudest room |
|---|---|---|
| The lesson | 31 | 27 to 31 |
| District Five | 41 | 40 to 44 |
| Slater's arcade | 50 | 49 to 50 |
| The Lantern House | 23 | 22 to 29 |
| The crypt | 32 | 31 to 32 |
| The tune lock | 28 | 28 to 28 |
| The vault | 30 | 30 to 33 |
| Lara's lesson | 35 | 35 to 35 |
| The captain | 43 | 43 to 43 |
| Little brother | 50 | 50 to 54 |
| The Floodline | 48 | 41 to 67 |
| The last train | 43 | 33 to 43 |
| The listening post | 47 | 45 to 47 |
| Register of the Lost | 26 | 26 to 29 |
| The Drowned Works | 50 | 50 to 67 |
| Pressure Tunnels | 50 | 50 to 50 |
| Broken Signal Tower | 45 | 45 to 46 |
| The Examination Ward | 36 | 16 to 40 |
| After the fall | 30 | 30 to 30 |
| Across the water | 41 | 41 to 41 |
| The tank | 30 | 30 to 30 |

The ride and The Listening Chapel were not measured.

Measured in life:

- Empty English churches: about 22 to 32 dB(A) (P. Mapp, An acoustic and audio survey of some English churches, Institute of Acoustics).
- Homes in Camden, London, outside the window at night: 36 to 43 (plant noise reports sent to the council).
- Outdoors at night beside a small pumping station: 38 to 39 (noise study for the Lindero pump station, Calleguas, California).
- Pumps and their motors, 3 metres off: 74 to 77 (the same study). Inside a sewage works pump room: 92 (Coney Island, Eckel).
- Video arcades: 69 at the quietest, 93 on average in the loudest (University of Maine students, 2008, four arcades, informal).
- People talking, where they stand to talk: 55 to 66 (Pearsons, Bennett and Fidell, Speech levels in various noise environments, 1977).

Nothing measured was found for an empty school, a vault, a crypt, a tunnel, a cistern or a ruined pump hall. They go by the
churches, which are the nearest real thing found. Streets and the station at night go by Camden and the pumping station.

## Where it still differs from life, and why

- **Pumps** are 7 to 10 dB quieter than real ones at 3 metres, and 25 quieter than inside a real pump room. Real ones would put
  the game past a safe level in headphones for anybody who has the voices at a usual level.
- **The arcade** is about 20 dB quieter than a video arcade. Its games are mechanical, and nobody could follow the talk there.
- **The alarm in the last chapter** is far quieter than a real one, for the same reason.

## What it cost

With quiet backgrounds a chapter is harder to know from a few seconds of it: 54% on Standard against 67% before, by the sound
check's own test, where guessing gets 5%. Rooms, tested the same way, went from 75% to 68%, though fewer pairs of rooms sound
alike (12, was 22). The vault, the crypt and Little brother are the weakest.

## What keeps it safe

`python3 tests/loudest.py RECORDING` fails if any 10 seconds pass 75 dB(A), the level the WHO and ITU allow children for 40 hours
a week, or any fifth of a second passes 80. That is with the voices at 58. Somebody who turns the game up turns everything up.
The limit for a fifth of a second is ours: no published one was found for games.
