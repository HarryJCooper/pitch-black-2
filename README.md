# Pitch Black 2

An audio-first adventure of about an hour: 21 chapters, played by ear with headphones. The game is plain JavaScript; the iPhone app is a thin wrapper around it. The newest version is 1.13.0. Tags mark each version.

## Play it
```sh
node pass8/serve.cjs 8771
```
Open http://127.0.0.1:8771/. Do not open `index.html` directly: sounds load over HTTP.

## Where things are
| Path | What |
|---|---|
| `game.js`, `epic-part-a.js` to `epic-part-e.js` | The story and every chapter |
| `engine.js`, `hrtf*`, `pb3d/` | Sound engine and the three kinds of 3D sound |
| `streamer.js`, `light.js`, `stage.js` | Streamer mode: the sound as light, for people watching |
| `data.js`, `audio/` | The script, and the sounds packed as FLAC |
| `rights/` | Where every sound came from, and the release check |
| `ios/` | The iPhone project |
| `pass8/`, `tests/`, `overnight/` | Tools, playthrough tests, build script and research |
| `CHANGES.md` | What changed in each version, and what was checked |
| `pass10/` | The scripts behind the newest voices and sounds |
| `CREDITS.md` | Credits and licences |

## The notes
| Read | For |
|---|---|
| [CHANGES.md](CHANGES.md) | Newest version |
| [pass8/README.md](pass8/README.md) | Version 1.4.1 in detail, and the tools |
| [PITCH_BLACK_EPISODE_2_HANDOVER.md](PITCH_BLACK_EPISODE_2_HANDOVER.md) | Creative brief, state on 26 December, evidence, outstanding work |
| [overnight/research/](overnight/research/) | Research on 3D sound, hearing, speech, exploration, story and pacing |
| [overnight/DRAMATIC-SPINE.md](overnight/DRAMATIC-SPINE.md) | The story, chapter by chapter |
| [overnight/STATUS.md](overnight/STATUS.md) | Working log of the overnight passes |
| [overnight/scene-receipts/](overnight/scene-receipts/), [handover/](handover/) | Test evidence, and drafts not yet used |
| [director-authoring/](director-authoring/) | Notes on every chapter from the earlier Director's Cut |
| [rights/COMMERCIAL_RELEASE_GATE.md](rights/COMMERCIAL_RELEASE_GATE.md) | Where the sounds come from, and checks before a release |

These are working notes. Older ones describe older versions, and some paths point at the original Mac. Device numbers, private links and private messages have been taken out.

## Change it
```sh
npm install              # once, for the tests; they also need Google Chrome
pass8/replay.sh check    # plays all 21 chapters, about 5 minutes; look for "BAD 0"
python3 rights/check_release.py
```
Every new sound needs an entry in `rights/asset-register.json`. Keep the saved-progress names and the app's `pitchblack://localhost/` address, or players lose their place.

## Put it on an iPhone
Needs a Mac with Xcode and an Apple developer team.
```sh
PB_TEAM=<your team ID> PB_DEVICE=<your iPhone's identifier> overnight/build-install.sh 1.6.2 26 install
```
Use a new build number every time. `build` instead of `install` stops after signing. `xcrun devicectl list devices` shows the identifier.

## Not included
The voice-making models, the separate voice recordings (the finished ones are in `audio/`), the `pass9/` scripts that `CREDITS.md` mentions, the 62-minute listening recording, which is over GitHub's size limit, and the older change history. Some older authoring scripts expect files from the original Mac.

---
# Earlier history

# Pitch Black: Episode Two — Director’s Cut
Private directorial review of every chapter with 25 new genuinely optional discoveries (including tangible mechanical benefits and hidden conversations), clear objectives with deliberate Interact at hub exits, an audio-replayable journal of found entries, semantic phrase spacing and score ducking independent of player music. All prior 20 chapters, choices, hidden tapes, improved free-moving combat, and both playable outcomes remain. 93 new directed performances; all 935 registered audio assets verified. No external music or sound additions. Separate pbdirector save namespace forks old dramatic-opening saves once when present on the same origin, without writes back. The new standalone private Site has a separate origin and begins a fresh journey; earlier private Site saves are untouched. See director-authoring/CHAPTERS.md and per-scene receipts for specific before/after changes and the actual QA scope.

# Dramatic Opening Edition (private)
Re-directed scenes 0 and 1 only, following the commercial candidate. Ten new original synthetic performances using the same bespoke Qwen casting; all gameplay sound/score and prior 832 assets preserved unchanged. The sequel's story, improved combat, nine expanded chapters, two endings and remaining game data are retained. New local save namespace forks commercial saves without rewriting them. For the updated audio asset register, see rights/asset-register.json.

# Pitch Black Episode Two — Commercial Candidate

Private technical release candidate (Purple Jam Ltd intended publisher). Run locally with `python3 -m http.server 53937 --bind 127.0.0.1` then open http://127.0.0.1:53937/. Current private phone playtest: (private link removed)

**Only this candidate has the new per-asset technical documentation. Earlier Paced/Epic recordings are separate prototypes and were not commercially cleared by this work.** Consult [Commercial release gate](rights/COMMERCIAL_RELEASE_GATE.md) and [asset register](rights/asset-register.json); publisher ownership confirmed by Harry but this is not a formal legal opinion. Check contractual contributor and platform rights before public release.

- All 832 indexed sounds hash-verified: 668 original designed Qwen voice takes, 68 previously authored procedural SFX, 35 positively identified CC0 inherited sounds, 61 newly created/replaced sounds. Includes newly authored score and tonal cues, no unresolved original samples.
- 22 self-contained native FLAC byte-slice packs; native Chromium/WebKit verified for all 832. Firefox's native decoder stalled, so optional permissive libflacjs 5.6.0 fallback with MIT and BSD notices; all 832 fallback decoded in Firefox and Chromium and 15 representative clips verified sample-for-sample against reference PCM. No LGPL decoder or stale original MP3 packs included.
- SADIE II KU100/KEMAR Apache2 profiles, code and licence notices included; select either or browser-native. Fonts local OFL.
- Fully interactive D1 alternate route passed all 20 chapters with dialogue skips, 26m37s, two successful recoveries, zero console errors/warnings. Natural D1 route passed all 20 chapters, 53m45s, one successful recovery, all three tapes and the hand ending, zero browser errors/warnings. Hosted v6 source `65533e11840da63829e9c19411cb167b9e8abb41`, exact hosted hashes 33 files, private mobile-emulated touch play test and both measured profiles verified. Physical iPhone and human headphone preference remain unverified.

---
The following prior history refers to the preceding prototype, NOT the shipped commercial candidate.

# Pitch Black: A Dusklight Story — Episode Two
## Paced Edition — The Light Will Know (private local build)

### Play
Keep the HTML, JavaScript files, decoder fallback and `audio/` directory together. The game fetches its audio packs over HTTP; do not launch by double-clicking index.html.

From this directory:
```sh
python3 -m http.server 53935 --bind 127.0.0.1
```
The previous Combat & Voice edition remains available at (private link removed) (owner-only; sign in with the same ChatGPT account). Epic Edition private phone playtest: (private link removed) (owner-only).

Open http://127.0.0.1:53935/ in Chrome or Firefox on the Mac for local testing. While the existing local preview server is running, the address is ready to use. Use headphones and choose a comfortable volume. On the title screen, “Check headphones” confirms channel orientation, and “Practise locating sounds” offers a short interactive localization exercise, including an in-game quarter-turn, feedback, and replay. There is no physical head tracking. Keyboard and touch controls are described in the title menu and spoken instructions.

### Pacing and audio variation pass
This revision responds to Harry's feedback on the 62m48s Epic listening edition: improve the flow and make repeated dialogue and sounds less identical. This is not a replacement of the cast, storyline, combat or world. All 20 chapters and all 592 existing speech lines, 716 original indexed sounds and 21 prior audio files remain intact; new clips append without rewriting original sound packs.

- **Floodline:** fewer repeated valve stages, different starting pressures, retained worker decision and consequences.
- **Last Train:** five differentiated crossings rather than eight near-identical cycles; medicine parcel and the more dangerous final crossing retained.
- **Listening Post:** two meaningful interactive signal patterns, a listening-only interception and shorter patrol sequence.
- **Register, Works and Chapel:** more compact but still distinct actual navigable spaces, fewer redundant drills, shorter hydraulic holds and different bearings.
- **Examination Ward:** keep all five evidence rooms and both exit choices; deliver later instructions while moving, reduce unnecessary repeated confirmation, prompt only on stalled progress; preserve exact evidence replay.
- **Pressure Tunnels, Broken Signal Tower and both endings:** compressed steam/stealth and relay waits, varied interactions, exactly three final catches on the hand route rather than the repetitive original nine.
- **Market:** sparser chatter and fewer overlapping repetitive vendor lines; a coin sound guides the return to the seller after the coins are collected rather than repeating the original lost-coin request.
- **Repeated audio:** 76 newly phrased and rendered alternate voice takes across 38 recurring IDs (same approved Qwen cast), plus 40 original Foley/environment alternates covering 27 logical sound IDs. A shuffled family cycles through distinct actual waveform takes without immediate repeats. Captions show the actual spoken alternative; sound ID and direction stay unchanged. Critical pitch, original warning cues and literal memory evidence stay invariant. No new music.

Focused tests verified all 65 logical variation IDs with actual decoded playback; deliberate in-game errors triggered three different valve warnings with matching captions, no repeated waveform; mobile-emulated WebKit verified seven audio pack hashes, actual valve hold/release and save isolation. Tests and authoring provenance are included. Full end-to-end pacing and listening verification are in progress; actual duration will be measured, not estimated from script length.

### Original Epic Edition expansion
Twenty playable chapters in a single story, with nine new chapters and a distinct, playable final escape. The existing eleven chapters, the improved free-moving combat, the prior voice performances, and the original supplied game sound assets are retained. New material follows the established Dusklight lore and the original sequel's mysteries. See `epic-manifests/lore.md` for the source hierarchy; no Episode One recordings or external music were copied.

| New chapter | What the player does and hears |
| --- | --- |
| The Floodline | Work successive banks of spatial pressure valves, respond to changing water flow, decide whether to assist a worker. A broad, windy industrial sound field. |
| The Last Train | Choose safe lanes and cross between moving trains using directional pass-bys, platform creaks, signal timing and a medicine parcel choice. |
| The Listening Post | Search channels, isolate radio intercepts, relay coded sequences, time a guarded arch crossing. |
| Register of the Lost | Navigate a branching archive, read and compare audio evidence, choose what to preserve, operate the exit latch. |
| The Drowned Works | Navigate changing rooms, balance hydraulic pressures and recover evidence using pump and water flow cues. |
| The Listening Chapel | Compare spatially occluded evidence, bearings and echo patterns in a resonant sanctuary. |
| The Examination Ward | Explore five connected rooms, physically orient and hold Listen at each station, reconstruct witness recordings, choose what happens to the names and fight with the v4 arena system or make a quieter escape. |
| Pressure Tunnels | Cross dangerous steam cycles and divert a patrol with a bolt, using machinery, vents and footstep signals. |
| Broken Signal Tower | Find a capsule and decode a relay, cross exposed gantries and recover a story clue before the old combat sequence. |

The existing final decision now triggers genuinely different playable escape routes and retains the original ending narration. All twenty chapter checkpoints are independent of the former version's save storage; the practice-combat button still doesn't overwrite story progress. Critical instructions and directional audio remain repeatable.

**Audio authoring:** 319 new Qwen3-TTS voice lines from the approved synthetic cast, 18 original non-musical environmental effects, five additional audio packs. The old 379 encoded audio entries and original script lines were checked against the Combat & Voice baseline (see `tests/epic-preservation.json`). Main/binaural render tests tap the actual post-limiter stereo mix and leave the operating system volume alone. New speech generation and sound provenance are included; prior credit and source assets remain intact.

**Previous Epic verification:** local iPhone-emulated WebKit reached the title, verified content hashes for all five new packs, confirmed headphone check, a real saved Floodline Continue, new speech, pressure valve hold/release and checkpoint isolation. The fully interactive alternate-route browser run visited all twenty chapters and returned to title in 32m28s with optional dialogue skipped, all three tapes, a seller/archives detour, the optional ward fight and the run ending. One recoverable crypt fall; no browser errors or warnings. Full unskipped fountain route passed all 20 chapters in 62m15s: three tapes, hand ending, no falls, no browser errors or warnings. Separate full unskipped seller/archives recording route passed in 62m47s with the optional ward fight, three tapes, hand ending, no falls, no browser errors or warnings. Both returned to title. This is automated verification, not a physical iPhone/headphone listener assessment.

**Previous Epic listen-only edition:** an independent end-to-end actual stereo gameplay recording (62m48s, 48kHz, AAC-LC stereo, 256kbps target) with spoken narrative and interactions, exported as a 20-chapter M4A for headphones. Actual decoded excerpts verify stereo separation in orientation cue, market dialogue, room transition, free-moving combat and ending tail. A transparent −2 dB headroom offset and Apple AudioToolbox AAC encoder avoid overshoots; full decoded peak −1.47 dBFS (no clipping). It is a separate deliverable rather than a sound montage or a retelling.

### Combat and voice direction retained from v4
The old side-specific tap/timing quick-time system is removed from both combat scenes. Move continuously around a real spatially positioned enemy (strafe, advance, retreat), track the footsteps and windup, hold guard through a swing, physically evade charge/grab, then follow the armour rattle, close the gap and strike during recovery. Guard and strikes consume stamina; recovery is audible. The Captain changes attack combinations and movement across three phases and a final free-moving exchange. Phase retries keep damage already dealt. A new voiced tutorial teaches each move. The title button **Practise new combat** lets a player test it separately without changing their story checkpoint.

All 260 existing script lines plus 13 new combat lines have been regenerated locally with Qwen3-TTS VoiceDesign 1.7B 4-bit (26 bespoke character descriptions). Old synthesized speech is no longer referenced or retained in the shipped packs; no imitation of real people. Original text, every non-speech encoded sample (106), existing supplied music, and looping metadata are preserved byte-for-byte. See authoring provenance and voice QA data. The synthetic performance remains subjective and should be evaluated with headphones. 

### Living-world features retained
- **District Five:** a looped street and courtyard network with new cart workshop and forgotten archive annexes. Its ambient foley, distant carts, vendor calls and two-person conversations change as the player approaches or helps someone. Three actual routes into Slater's arcade: overhear the fountain conversation, tail the courier with jangling keys (he waits if you lose him, asks for space when too close, and Interact lets you switch to the fountain route), or return a seller's dropped coins in exchange for the password. The seller's spare pebble carries forward to the Lantern House. The archive is an optional lore discovery; the earlier hidden tape remains. The player's decisions and discoveries persist into the next scene and across reload.
- **The Lantern House:** four spaces with differing bell heights and room responses, three moving patrols that react to player-generated noise, and a limited inventory of pebbles. Throw left/right during silence to move a patrol towards the landing sound; their attention grants a brief movement window. Throwing during a bell does not waste ammunition. The original walk-while-bell-rings solution remains available; there is no requirement to throw. 
- **Crypt:** original trickling underground air/water texture, individual localized drips and grit underfoot; changes with chamber and chase phase. Existing stealth, tape, four chase turns and choice retained.
- **Vault:** a distant moving air/metal bed across the stone archive and safe approach. Navigate either branch by the ticking, then solve the original dial lock.
- **Audio:** ten new original non-musical synthesized atmosphere/foley samples (no external recordings), spatially placed through the binaural HRTF engine; all narration, characters and guidance now use the new Qwen3-TTS synthetic cast. Clear directional cues stay above backgrounds; walls attenuate and filter world sources; room tails crossfade. Existing source music retained unchanged. The original synthesized SFX generator and test manifest are included for reproducibility.
- **Browser resilience:** native WebAudio decoding remains preferred. If a native decoder fails or times out, the separate local WASM MP3 decoder creates AudioBuffers, preserving genuine mono vs stereo and sample timing. Included dependency notices, upstream npm archive, and hashes are for private testing; review corresponding libmpg123 source/relinking obligations before publishing anywhere. 
- **Practice:** optional four-direction headphone exercise assesses left/right/front/back relative to an in-game orientation, with repeat/turn, spoken feedback and no gameplay gate. This is a training aid, not a clinical hearing test.

### Short human listening check (headphones, screen off if comfortable)
This is complementary to browser automation. The tester should not read any route spoilers first.
1. Confirm left/right in the title headphone check. Try the uncoached localization practice, replaying once and turning in-game if front/back is unclear; report direction confusions.
2. In District Five, identify which sound matters for the first objective, orient towards it, and walk through a doorway. Investigate one optional call or sound, then return to the route. Record whether the cue itself was identifiable, its direction, and the correct opening. Do not coach the first attempt.
3. Choose the moving courier route, deliberately pause or turn away, and recover the recurring keys. Compare the default mix with environment volume reduced only if a cue is masked.
4. At a church doorway, distinguish bells and moving patrol footsteps. Try one throw while quiet, listen for the guard moving towards the landing point, then walk. If navigation fails, record the exact cue and position rather than assuming it is a binaural failure.
5. Note device/browser, wired vs Bluetooth headphones, first wrong turn, and whether repeat or turning resolves it. A physical iPhone and genuine unaided headphone listener remain important before any public release.

### Historical v4 and Living World test evidence
The JSON receipts in tests/ are instrumented Chrome/Firefox browser tests and captured WebAudio output, not a subjective blind-listener or physical iPhone playtest. Focused checks passed: nine geometric routes, original sound decode/loop integrity, HRTF and room/occlusion output, seller reward persistence and reload, actual guard response and safe movement window, simulated localization practice, and the new Firefox headphone and vault-walk smoke.  This is a private local copy; the original Claude artifact, earlier Reviewed and Expanded ZIPs, and any live site are unchanged.

Previous Living World baseline QA (26 Dec 2026; not the new combat/voice version):
- Full Chrome automated playthrough, fountain route, no dialogue skipped: 825.07s (13m45s), all 11 scenes, three hidden tapes, hand ending, zero falls/errors/warnings, returned to title.
- Alternative Chrome automated playthrough, seller/optional archive and guard distractions, dialogue skipped: 445.44s (7m25s), all 11 scenes, three hidden tapes, run ending, three distractions used, one recoverable crypt fall, zero errors/warnings, returned to title.
- Courier route and missed-target recovery, plus deliberate mid-route switch to fountain, both reached Slater's arcade on the final courier logic without falls/errors. Seller and archive choices persisted across reload; actual throw sound, guard investigation, safe walk and suspicious patrol response verified.
- Actual mobile-emulated touch controls, cancellation, optional encounter decline, pause and resume; four-input localization practice with replay/turn and start-game cancellation.
- New original scene13 spoken pack and scene14 procedural foley are byte-identical on the private hosted site. Hosted iPhone 13-emulated WebKit 26.0 reached title, headphone check, localization practice and actual market walk mode with HRTF 48kHz audio; no errors. Anonymous site and audio requests returned HTTP 401. Firefox native decode issue recovered with the local WASM fallback; separate Firefox title/headphone/vault walk tests passed. Local desktop and mobile-emulated WebKit native decode passed without fallback.
- Captured stereo output checks verified throw left/right/turn reversal (~5dB L/R difference) and near/far crypt texture contrast (~15.8dB); room tails and occlusion passed, along with nine traversable route checks. These are measurements, not a human listening verdict.
- Full-run core source preceded the isolated later courier-switch addition and title-only practice script; those additions were tested independently against the final source and the hosted build. Physical iPhone and real unaided headphone perception remain unverified.

Original Living World deployment commit: 3f9dc7eb86f71dd71af7a0c09f44125cc5e10b7d. Combat & Voice private source commit: 212c910bfeb60704b3290175ad2f470042fdeb30. Epic private source commit: cf0d9d75d039af37e6cd204d895d20e17475071b. Epic deployment version 3 passed hosted iPhone 13-emulated WebKit: five new pack hashes, headphone check, actual Floodline touch action, save isolation, new spoken dialogue and six-control combat movement. Previous /v4/ remained accessible to the owner; anonymous /epic/ returned HTTP 401. Physical iPhone and unaided subjective headphone listening not independently verified.

### Paced Edition final verification — 26 Dec 2026
Actual full unskipped route completed all 20 chapters in 53m36.5s (previous same route 62m46.8s, 9m10.2s faster), three tapes, seller/archive, optional Ward fight, hand ending, one successfully recovered Tunnel guard interception, zero browser errors or warnings. Independent alternate completed in 26m36.7s with optional dialogue skipped, all 20 chapters, run ending and two recoverable falls, zero browser errors or warnings. Actual listening edition is 53m38.7s, two channels at 48kHz, 20 chapter markers, zero source clips and −1.94 dBFS decoded peak. Hosted private deployment version 4, commit aab8cac649311d5892c47b44801b861d88f43d06, verified iPhone-emulated WebKit actual touch valve, headphone check, new spoken dialogue, pack hashes, save isolation and improved six-control combat. Previous /epic/ and /v4/ retained, unauthenticated /paced/ denied. Private URL (private link removed) Physical iPhone and unaided subjective headphone audition not verified.

### Spatial Lab experimental renderer
Alternative to native Web Audio HRTF: measured University of York SADIE II D1 KU100 and D2 KEMAR, 936 measured directions per profile (5° azimuth × 15° elevation), 48kHz and 44.1kHz FIR packs, checksum validation, native stereo convolution with 35ms linear crossfades, original distance, occlusion, zoom, room and combat signals retained. Common horizontal impulse-energy gain matching rather than louder-is-better. Spatial Lab has independent prefixed storage and forks the Paced checkpoint once. Use title comparison samples and location practice to choose; Browser HRTF remains the default because relative perceived quality is individual and not proven by instrumented metrics. Physical iPhone/headphone localisation test remains necessary. No new music. Dataset: https://doi.org/10.5281/zenodo.12092466; license and attribution in hrtf/NOTICE.txt.
