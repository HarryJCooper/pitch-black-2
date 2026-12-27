# Version 1.6.1 (27 December 2026)

- **Fuller footsteps.** Your steps on stone, wood, carpet, grit and metal, and the guards' boots, are re-cut from CC0 recordings so the heel is heard before the sole. The wet-shoe sounds are re-cut too. `pass10/steps.py` makes them; the recordings and their Freesound pages are in `rights/field-recordings.json`.
- **Mother's line at the final choice.** Her original recording, "All you've got in this world are choices", is back. If you learned the knock, "Or knock twice" follows it.

## Checked
- All 20 chapters played automatically on two routes, one with our own 3D sound. No errors, falls or missing sounds.
- `tests/knock.cjs` (both endings, with and without the knock), `tests/nave.cjs`, `tests/ward.cjs` and `tests/shoes.cjs` pass.
- In the 1 to 4 kHz band, where words sit, the typical step is within 4 dB of the old one on every hard floor. Carpet is about 3 dB louder there but still far below speech. Patrol boots are about 3 dB quieter.

## Not done
- Nobody has listened to this version. Levels and timing were measured.
- Bluetooth switching has not been tested on a real iPhone.

# Version 1.6.0 (27 December 2026)

Finishes four ideas that were started after 1.5.1.

- **A knock Charlie recognises.** The practice room in the Listening Chapel, which is optional, asks you to knock twice. The game saves only the gap between your knocks (185 to 840 ms). At the final door you can press Space, or "Knock twice", and Charlie answers in your rhythm. It never makes the choice for you. If he has answered, a few lines change on both endings, he knocks your rhythm again at the counterweight, and he draws a guard away in the bell yard. Without the lesson, the choice is the same as before.
- **Voices that move with the guards.** In the Lantern House each call stays with the guard who made it as he walks. Six new warden lines take turns with the old ones.
- **Wet shoes.** Each foot carries water onto a dry floor and dries on its own. Carpet and grit dry it at once.
- **Footsteps.** Steps follow the distance you actually cover, so sliding along a wall shortens them and a dead end is silent. "Your footsteps" now goes down to 0, with a note about what you lose.
- **The ward.** Mother's bag and her hand on your knee can be heard, and after she questions what you heard you can check the last recording again.
- **Tunnels.** If you have already thrown a bolt, Finn answers that instead of explaining how to throw one.

The 15 new lines use the game's own synthetic cast. `pass10/` has everything that made them: `voices.py`, `listen.py` and `choose.py` for speech, `admitting.py` and `soles.py` for sounds, then `pack.py`.

## Checked
- All 20 chapters played automatically on two routes, one with our own 3D sound. No errors, falls or missing sounds.
- `tests/knock.cjs` (both endings; fast, slow, old-save and no-knock journeys), `tests/chapel.cjs`, `tests/nave.cjs`, `tests/ward.cjs` and `tests/shoes.cjs` all pass. Start `node pass8/serve.cjs 8765` first.
- A transcriber heard every word of the 15 new lines correctly.
- On the test iPhone, 1.6.0 (24): all 1,963 sounds load, and the 3D sound stress and chapter loading tests pass.

## Not done
- Nobody has listened to this version. Levels and timing were measured.
- Bluetooth switching has not been tested on a real iPhone.

# Version 1.5.1 (27 December 2026)

Built on 1.4.1, with every earlier sound and script line kept by name. 1,934 sounds, up from 1,320.

- **Footsteps:** 138 recorded variations, by floor, weight and movement.
- **Voices:** about 170 lines performed again by the same synthetic cast, with plainer dialogue.
- **World:** new optional scenes, and choices that are remembered in later chapters.
- **Headphones:** connecting or disconnecting no longer pauses the game. Sound may move to the speaker.
- **Sound recovery:** Pause has "Sound cut out? Reconnect & check sound", which keeps your place in the sentence.
- **Move saved progress:** save your journey to a file and load it somewhere else.
- **Settings:** listen for extra details automatically, tap to hold, keep the screen awake.
- **Volume match:** the two studio heads are louder than in 1.4.1, closer to standard 3D sound.
- **The app:** `overnight/build-install.sh` now copies every script the page loads. `overnight/verify-install.sh` is back in the repository.

Some environmental effects were generated with a sound tool. They are marked "Original environmental effect" in `rights/asset-register.json`.

## Checked
- All 20 chapters played automatically on two routes: standard 3D sound with one set of choices, and our own 3D sound with the other choices. No errors, no missing sounds.
- All 1,934 sounds load in Apple's web engine in the iPhone simulator, and the 3D sound speed and chapter loading tests ran there.
- Rights check: every sound has an entry in the register.
- Version 1.5.1 (23) is signed and installed on the test iPhone. The sound check on the phone itself still needs the phone unlocked: `PB_DEVICE=... ./overnight/verify-install.sh 1.5.1 23`.
- `tests/epic-c-driver.js`, the automatic player, now knows the new final scenes.

## Not checked
Nobody has listened to it all the way through. Bluetooth switching has not been tested on a real iPhone.
