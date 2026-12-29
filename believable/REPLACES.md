# What each new sound replaces

Drop-in: same names, mono, 48 kHz, close and dry (outdoors, no room on them), so the engine's rooms can do the rest. Sources are in `credits.json`; all are CC0.

## Bells (Harry, 29 Dec 2026: "Bells much better now")

| New | Replaces | Where |
|---|---|---|
| `sounds/bell0.flac`, `bell1.flac`, `bell2.flac` | `bell0`, `bell1`, `bell2` | Follow the Listener, Hush, episode 2 |
| any one of them, faded early if it must be short | `memorial_bell` (episode 2, 1.7 s, fails the check) and `bell` (Audio Pong 2) | only if a big church bell is what is meant there |
| `sounds/bell_run.flac` | nothing yet: the second option Harry heard, seven strikes in one take | kept in case it is wanted |

Changing the files alone will not fix it. The ringing has to change too, or the new bells get cut off like the old ones:

- Leave 2.1 to 2.4 seconds between strikes, a little uneven, not exactly 0.93. That spacing is what Harry heard and liked.
- Vary the loudness of each strike by 1 to 2 dB. Play at the normal rate: do not change the pitch, because each bell is its own real bell.
- Never stop a bell that is ringing (`s.stop(.35)` in `levels.js`). Let each die by itself, about 11 seconds. If a peal must end on a cue, stop striking and make the sound of the catch, but leave the ring.
- Cover should follow the ring: full for about 2 seconds after a strike, then falling as the bell dies, gone about 5 seconds after the last one. Fewer strikes, further apart, cover the same time as before. Set the number of strikes from the time wanted: two or three where there were five.
- `bell2` is about 2 dB quieter than the other two: turn it up if it matters.
