# Credits and licences

Pitch Black: A Dusklight Story was created by Purple Jam: Harry Cooper, Connor Harrison and Jordan Barry.

No open licence has been chosen for the game's own code, story, voices and sounds, so they remain all rights reserved. The parts below keep their own licences.

| What | From | Licence |
|---|---|---|
| Ear measurements in `hrtf/` and `pb3d/heads/` | SADIE II database, University of York AudioLab, subjects D1 (Neumann KU100), D2 (KEMAR) and, in `pb3d/heads/`, eight people (H3, H5, H7, H10, H12, H13, H15 and H20), [10.5281/zenodo.12092466](https://doi.org/10.5281/zenodo.12092466). Converted; the changes are listed in each `NOTICE.txt`. | Apache 2.0 |
| Voices | Synthetic cast created with Qwen3-TTS by Alibaba’s Qwen team. Revised performances use only this game’s original synthetic voices as references. See rights/retakes.json. | Model: Apache 2.0 |
| Some sound effects | [game-sound-effects](https://github.com/ChrisWu132/game-sfx) 0.2.6 | CC0 1.0 |
| Footsteps, sole scuffs, impacts, quad bike, Megapedes, station memory, hydraulics, clocks, switches, paperwork, Slater’s cabinet, patrol and pressure galleries | [Freesound and OpenGameArt contributors, recording links and checksums](rights/field-recordings.json). Edited in `pass9/foley.py`, `pass9/ride.py`, `pass9/creatures.py`, `pass9/memory.py`, `pass9/hydraulics.py`, `pass9/hardware.py`, `pass9/cabinet.py` and `pass9/patrol.py`. | CC0 1.0 |
| Train wheels, platforms, air horn and medicine tin | [Félix Blume’s freight train](https://commons.wikimedia.org/wiki/File:Train_passing_by_in_the_Wirikuta_Desert_(Mexico,_SLP).wav), [HarveyHenkelmann’s locomotive horn](https://commons.wikimedia.org/wiki/File:Leslie_A200-156.ogg), [Nox_Sound’s floorboards](https://freesound.org/people/Nox_Sound/sounds/822745/) and [other field recordings](rights/field-recordings.json). Edited in `pass9/rail.py`. | CC0 1.0 |
| Radio, patch cable and waiting room | [Radio static during a thunderstorm, Couch-scratching-cats](https://commons.wikimedia.org/wiki/File:Radiostatictstorm.wav) and [other recordings](rights/field-recordings.json). Edited in `pass9/receiver.py`. | CC0 1.0 |
| Individual bell strikes, catch, high beams, pebbles, factory, pipes, valve grips and counterweight | [The church bell in Dardine, Cirolini P](https://commons.wikimedia.org/wiki/File:Campane_Dardine_-_Angelus_Mezzogiorno.wav) and [other recordings](rights/field-recordings.json). Edited in `pass9/bells.py` and `pass9/works.py`. | CC0 1.0 |
| Crypt wind, footsteps, breathing, bottle, scratched stone and the cistern door | [Howling wind by Tvabutzku1234](https://commons.wikimedia.org/wiki/File:Howling_wind.ogg), [bare feet on wet tile by SpliceSound](https://freesound.org/people/SpliceSound/sounds/338106/), [walking in water by craigsmith](https://freesound.org/people/craigsmith/sounds/480617/) and [other recordings](rights/field-recordings.json). Edited in `pass9/cistern.py` and `pass9/watersteps.py`. | CC0 1.0 |
| Fuller footsteps, patrol boots and wet soles | [Quiet footsteps by dynamique](https://freesound.org/people/dynamique/sounds/613723/), [wet metal footsteps by Kodack](https://freesound.org/people/Kodack/sounds/253735/) and [other recordings](rights/field-recordings.json). Edited in `pass10/steps.py`. | CC0 1.0 |
| Market, cart, coins, patrons at Slater’s, Chapel water and cylinder, Ward alarm and papers, lip whistle, safe mechanism, gantry wind, flag, rope, sparring staff, chain, gauntlet, training pad and electric arc | Original sound effects created with Sound for this project. [Production notes and hashes](rights/original-effects.json). Edited in `pass9/district.py`, `pass9/gantry.py`, `pass9/duel.py` and related scripts alongside [CC0 field recordings](rights/field-recordings.json). | Original effects and CC0 recordings |
| All other sounds and music | Made for this game | Ours |
| Fonts | Atkinson Hyperlegible, Big Shoulders Display | SIL OFL 1.1 |
| `vendor/` sound decoder | libflac.js (MIT), libFLAC and libogg (BSD), Emscripten runtime (its own licence file) | See `vendor/` |

`rights/asset-register.json` lists every sound. Licence texts are beside the files they cover and in `rights/`.
