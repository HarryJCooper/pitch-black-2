# Believable sounds

Harry, 29 Dec 2026: the samples "need to sound really believable and real", and we need a way to verify it.

- `sounds/`: replacements, all cut from real recordings. `REPLACES.md` says what each replaces and how to play it. `credits.json` has every source; all are CC0.
- `tools/`: how they were checked and made. They expect a working folder with the recordings in it, which is too big to keep here.

## The check

`judge.py` turns a sound into numbers with LAION CLAP (Apache 2.0, a tool only, nothing of it ships) and asks two things: is it as close to real recordings of the same thing as they are to each other (`like`, out of 100), and does it look made rather than recorded (`made`, 0 to 1). A sound fails at `made` over 0.7, or `like` under 3 when it is also heard as something else.

Tested on sounds whose origin is known, each kind left out of training while it was judged:

| | Called made |
|---|---|
| Real recordings, cut and packed like ours | 5% |
| Sounds we made in code | 100% |
| Sounds from AI sound makers | 21% |

So it catches sounds made in code, and misses most good AI ones: know where a sound came from. It is no use for radio (it fails 10 of 24 real ones) and weak on steady tones. It passed the old bells, which were wrong because they were cut off and all one recording, so also check that a sound behaves like the real thing: a big bell rings for 10 seconds or more. The last word is somebody listening.

## Sources

- `bigindex.py` and `bigget.py`: search and fetch from an open copy of 505,618 Freesound recordings (Hugging Face, benjamin-paine/freesound-laion-640k). Each has its own licence; the tool takes only CC0.
- FSD50K for the reference recordings, CC0 and CC BY only.
- Do not use the echo-free set at Zenodo 6974033: its page says CC BY, its own licence file says non-commercial.
