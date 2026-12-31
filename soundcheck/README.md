# Sound report

Tells you what a build sounds like, and what to change. It listens to the finished stereo sound, so it works on any version of any of the games. Speech is left out wherever the question is about the place.

```sh
pip install -r soundcheck/requirements.txt          # needs ffmpeg and node too
python3 soundcheck/check.py RECORDING_OR_FOLDER     # prints the fixes, worst first; writes report.html, report.json, fixes.txt
```

| Build | Record it | Then |
|---|---|---|
| Episode 2 | `soundcheck/record-main.sh OUT` (12 minutes; `OUT 5 14` for only those chapters) | `check.py OUT` |
| Episode 2, every room on its own | `node soundcheck/probe-main.cjs . OUT/probe` (2 minutes) | `probe.py OUT/probe` |
| How bright each echo is, against real rooms | `node soundcheck/bright-probe.cjs ep2\|pong\|hush REPO OUT` (full paths; needs `PLAYWRIGHT_MODULE`) | `bright.py ROOMS OUT` (`--test ROOMS` proves it; ROOMS = a folder of real room recordings) |
| Audio Pong 2's arena echoes on their own, no browser | `node soundcheck/pong-rooms.cjs PONG_REPO OUT` (5 seconds) | `bright.py ROOMS OUT`, `flutter.py OUT` |
| Does an echo flutter, brrrr, at one fixed spacing? | the same clicks, or any recording. `check.py` does it for every build | `flutter.py OUT`, `flutter.py --play RECORDING` (`--test` proves it) |
| Can you tell a guard from yourself, and is there more to follow than footsteps? | `node soundcheck/cues-hush.cjs REPO CUES.jsonl` (Hush, no sound, about a minute), or `cues-ep2.py RECDIR > CUES.jsonl` | `guards.py CUES.jsonl` (`--near 32` for episode 2), `stepslike.py REPO hush` |
| Does each sound sound like what it's meant to be? | nothing | `named.py REPO hush` or `ep2`; `--known` measures the listener itself on labelled real recordings: right in its first three 94% of the time |
| Does the echo sit all round you, or inside your head? | nothing | `round.py`: `real`, `rooms`, `clicks` or `play`, each also with `--late`; `test` checks it on made-up rings. Real rooms read .20 at 1 kHz, .17 late |
| Does a place in the game ring for as long as its room should? | nothing | a click through the game's own code: `rings.cjs listener REPO OUT` or `bright-probe.cjs ep2|pong REPO OUT '* '`, then `rings.py OUT`; `test`. Run it on every build: in episode 2 1.18 every ring stopped after .38 s and no test of the engine could hear it |
| Can you hear that somebody is behind a wall, round a corner or through a doorway? | `SPOTS=spots.json node soundcheck/behind.cjs PB3D_FOLDER OUT - ECHOES MAPS.json` (same spots for each engine; `0` in place of `-` for true walls) | `behind.py OUT [OUT2]` |
| Which stretches of speech in episode 2 are hard to hear, and what plays over them? | `python3 soundcheck/buried.py RECORDING_FOLDER REPO` |
| Does a short sound that starts at once ring as fully as the same one asked for ahead? | `node soundcheck/once.cjs PB3D_FOLDER ECHOES MAPS.json [push]` (real time, rooms nobody has heard yet; `LATER=2` adds a faint background, as games have) | it says so itself |
| Does the ring of a room come on through a doorway in the game itself, as it does in the engine alone? | `node soundcheck/next-door.cjs ep2 REPO OUT` | `python3 soundcheck/next-door.py OUT`; it says so if no room passes any ring on |
| Is the first instant of a sound whole when it starts at once? | `node soundcheck/onset.cjs PB3D_FOLDER` (real time, several leads) | it says so itself |
| Does a sound begin clean when others were cut off just before it? For engines that use the parts of a sound again | `node soundcheck/reuse.cjs PB3D_FOLDER` (real time; compare with an older engine) | it says so itself |
| Does anything wobble, buzz or tick while you walk, turn, swing a door or somebody walks by? In real time, which drawing offline leaves out | `node soundcheck/passing.cjs PB3D_FOLDER OUT` (`NOTES=62,127,251,499` for low hums) | `python3 soundcheck/passing.py OUT [OUT2]`, against an older engine |
| Does a room hold still while you turn your head, and does turning make a noise? | `node soundcheck/turn.cjs PB3D_FOLDER OUT MAPS.json ECHOES` | `python3 soundcheck/turn.py OUT` |
| All of a game in one go, played and measured | nothing | `whole/episode2.sh GAME OUT standard\|own` (25 minutes), `whole/listener.sh COPY_OF_GAME OUT` (8 minutes); `whole/` also has Audio Pong 2's lanes and a doorway walk |
| Does live sound crackle, stepping at the edges of the audio blocks? | any real-time recording; `node soundcheck/whole/listener-live.cjs GAME OUT.f32 LEVEL SECONDS` for Follow the Listener | `python3 soundcheck/blocks.py FILES` |
| Is there boom or drone in the bass, chapter by chapter? | an episode 2 recording folder with `N.pcm` files | `python3 soundcheck/low.py FOLDER [OLDER_FOLDER]` |
| Does a click in a small hard room repeat itself or sound hollow, in one ear or both added up? | `node soundcheck/hollow.cjs PB3D_FOLDER OUT`, once for each of two engines | `python3 soundcheck/hollow.py OLD NEW` |
| Is each room as loud as a real one of its size and length? | `node soundcheck/rings.cjs listener REPO OUT` | `real/sum.py OUT` (closed rooms; a voice or clap facing you should come out 2 to 3 dB under) |
| Is a click and the room's answer ever heard as two sounds? Anything too loud, any flutter, any pumping? | `node soundcheck/clicks.cjs PB3D_FOLDER OUT MAPS.json` | `clicks.py OUT`; `clicks.py --test` for made-up echoes. The version Harry called a bad delay fails, the one Harry chose passes |
| Does a voice you follow (`guide: true`) come from the way you'd walk, without swinging? | nothing | `node soundcheck/guide.cjs WORLD_JS MAPS.json` |
| Does anything jump as you walk past corners and doorways? | nothing | `node soundcheck/steps.cjs WORLD_JS MAPS.json`. It counts what the engine saves from one frame to the next against working it out afresh |
| Stealth version | `sh stealth/tests/all.sh OUT 1` (4 minutes) | `check.py OUT` |
| Stealth, every room on its own | `TOUR=1 node stealth/tests/record.js OUT/t5.wav 5`, for each place | `rooms.py OUT` |
| Any recording with chapters | | `check.py FILE.m4a` |
| Spoken lines, before they go in | | `voices.py .` or `voices.py stealth` |

`check.py A=Before B=After` puts two builds on one page. `PLAYWRIGHT_MODULE` says where Playwright is if it is not installed here.

## What it asks

| Question | How | Flagged when |
|---|---|---|
| Where am I? | Guesses the place from 4 seconds without speech, having learned from other parts of the recording | right less than half the time |
| Are two places alike? | Echo length, background and brightness, in steps an ear can just tell | under 2 steps |
| How big is it? | How long the place rings after a step or a knock | nothing can be heard ringing, or nearly half the places come out the same |
| Left and right | Loudness at each ear above 1.5 kHz | voices 3 dB off the middle in a place, 1.5 dB over the game; own feet over 5 dB |
| Can you hear the words? | Share of speech that stands clear of what is under it, band by band | under 0.42 of 1 |
| Can you hear what matters? | How far each logged cue rises above the moment before it | under 6 dB, a third of the time or more |
| Pace | Talk, action and background, second by second | 30 seconds of talk with no gap to act, over 70% talk in a minute, never 12 seconds free |
| Voices | Quality from 1 to 5, words a transcriber catches, likeness between characters | under 2.8, 40% of words lost, 0.93 of being the same person |

`python3 soundcheck/loops.py OUT` lists which steady background sounds each episode 2 place has to itself, and which it shares. A place with none of its own is hard to know by ear.

## Can it be trusted?

`python3 soundcheck/selftest.py` builds rooms, voices and mixes with known answers and checks that it finds them. Name parts to run only those: `selftest.py . spaces`, `mix`, `talk`, `aim`, `voice`; side by side they take about a minute. The stealth rooms are a second check: measured echo follows the game's own settings.

What it can't do:
- Say whether something is beautiful or frightening. Ask people.
- Tell rooms that ring for less than about 0.7 seconds apart by their echo. A footstep covers it, for listeners too.
- Judge acting. The voice score is about how clean and natural a recording is.
- Likeness between voices is a hint. Generated voices drift from line to line, so listen before recasting.
- Measure echo well where machines or crowds never stop. It says "cannot tell".

## Ready-made parts and their licences

Nothing here ships with the games. All of it may be used commercially, code and weights both.

| Part | For | Licence |
|---|---|---|
| Silero VAD | finding speech | MIT |
| Distill-MOS (Microsoft) | how natural a line sounds | MIT |
| Whisper base.en through faster-whisper | whether words come through | MIT |
| WeSpeaker ECAPA, trained on VoxCeleb | telling voices apart | Apache 2.0 code, CC BY 4.0 weights |

The rest is ours. The one ready-made echo meter we tried, blind-rt60 (MIT), called a room with no echo at all 1.9 seconds and a 5-second hall 2.7 to 3.4, because it takes the scrape of a footstep for echo. Ours said under 0.7 and 4.2 to 4.8. A short search found nothing ready made for telling a game's places apart or for pacing.
