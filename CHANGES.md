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
