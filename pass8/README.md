# Pass 8 (26 to 27 December 2026)

Started from the unfinished seventh pass. Everything here is in 1.4.1 (22). Nothing is committed.

## What changed in the game
- **Footsteps.** Every step you take goes through `footstep()` in `game.js`: six floors, five takes each, plus turning scuffs. The floor comes from the zone (`floorOf`). `STEP_LEVEL` sets them all, `SURFACE_LIFT` the floors that share a band with water and crowds. Wet floors also get a hard heel. `strides()` walks a few steps for the story, on your own or with someone beside you.
- **The ride.** `motorbike()` mixes three engine recordings by revs and gear. Tyres, air, bumps and roadside posts follow the same speed, and the road keeps moving during speech. Leaning slides the roadside the other way, and you come back upright after each attack. The engine eases off into a lean, drives out of it, and works harder over rises in the road. The engine stays below about 400 Hz and the Megapedes above 1 kHz.
- **Speech levels.** `levels.py` writes `PB.voiceTrim`: lines were peak-levelled and differed by 9 dB (5 to 95%), now 3 dB. A script line never drops below 0.46 of its level through distance (`engine.js`, `far`).
- **Choices.** `chosen()` plays a quiet pulse and repeats the question after 13 seconds, then about every 24.
- **Cut voices.** `PB.onVoiceStop` releases the "someone is speaking" hold. Before, pressing Interact during a prompt could leave about four seconds of silence.
- **Unplaced voices** stand beside you (`BESIDE`) instead of inside your head.
- **Fights.** The "open" rattle stops before the opening closes, and leftover hit sounds fade as an attack is announced, so the warning is not buried.
- **Being hunted (chapter 17).** Your heartbeat starts within about four metres of the guard and quickens as he nears. Before, walking quietly into him gave 0.1 to 0.3 seconds of warning; now it is over a second.
- **Stage 8 drafts** for the Register, Works, Chapel and the late chapters are merged. Six of the twelve new voice takes are used; the other six were not better on the checks.
- **Our own 3D sound** (`pb3d/`) is a choice under Headphone sound. Standard stays the default.

## Tools
| Script | Use |
|---|---|
| `make_sounds.py`, `pack.py`, `levels.py` | Build the sounds, pack them (pack 51), then even out speech. Run `levels.py` after changing any voice. |
| `replay.sh <name>` | Plays all 20 chapters, about 5 minutes. Look for `BAD 0`. Options through `EXTRA`, e.g. `EXTRA="PROFILE=pb3d CHOICE=R EPIC_RIGHT=1"`. |
| `record.sh <name> [chapters]` | Records chapters at real speed with a log of every sound. |
| `cues.py <folder>` | Lists sounds you must react to that are hard to hear as they start. |
| `masked.py <folder> <chapters>` | Counts steps lost in every band, and what covered them. About 1% on 27 December. |
| `hear.py`, `steps.py`, `talk.py` | Measure those recordings: levels, footsteps against background, unbroken talk. |

Both shell scripts stop with `WRONG SERVER` unless the page comes from the copy under test. One replay had silently tested an old copy.

`apply.py`, `ride.js.txt` and `steps.js.txt` were used once and cannot be run again.

## Checked on 1.4.1
- All 20 chapters on both routes and in both sound modes; the handover's older scene tests, except the two `*-b-sim` tests (missing data file), `pass7-c-static` (same) and `night-voice-decode` (old sound count).
- 60-second heavy sound test plus market, ward and market again, in the iPhone simulator, standard and our own 3D sound: passed.
- One full real-speed recording, 62 minutes: `output/Pitch Black 2 - full listen 1.4.1.m4a`. About -18 LUFS throughout, peak -3.2 dB.

## Not checked
- Nobody has listened to this. Everything was measured from recordings.
- The phone was locked all night, so the on-phone sound check and any test of our own 3D sound on the phone are still to do: `./overnight/verify-install.sh 1.4.1 22` with the phone unlocked.

## Waiting for the next build
- Newer "Our own 3D sound" with a choice of measured ears: project library file `binaural-renderer/pb3d-for-episode-2.zip`, installed with `node pb3d-for-episode-2/install.mjs <episode 2 folder>`. It replaces `pb3d/`; reported to keep the loudness matching (check `quad|wind` x0.8 and `st_` x1.2 in `pb3d-ep2.js`). Not in 1.4.1.
- After installing: rerun both replays, the long simulator sound test with `pb3d`, and the phone sound check. If Harry's ear test gives a result, make it the default ears.
