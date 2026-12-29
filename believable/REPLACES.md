# What each new sound replaces

Drop-in: same names, mono, 48 kHz, close and dry (outdoors, no room on them), so the engine's rooms can do the rest. Sources are in `credits.json`; all are CC0. The radio music at the end is public domain, with its proof in `radio.json`.

## Bells (approved by ear)

| New | Replaces | Where |
|---|---|---|
| `sounds/bell0.flac`, `bell1.flac`, `bell2.flac` | `bell0`, `bell1`, `bell2` | wherever they are used |
| any one of them, faded early if it must be short | `memorial_bell` (1.7 s, fails the check) and `bell` | only if a big church bell is what is meant there |
| `sounds/bell_run.flac` | nothing yet: a second option, seven strikes in one take | kept in case it is wanted |

Changing the files alone will not fix it. The ringing has to change too, or the new bells get cut off like the old ones:

- Leave 2.1 to 2.4 seconds between strikes, a little uneven, not exactly 0.93. That spacing is the one approved.
- Vary the loudness of each strike by 1 to 2 dB. Play at the normal rate: do not change the pitch, because each bell is its own real bell.
- Never stop a bell that is ringing (`s.stop(.35)` in `levels.js`). Let each die by itself, about 11 seconds. If a peal must end on a cue, stop striking and make the sound of the catch, but leave the ring.
- Cover should follow the ring: full for about 2 seconds after a strike, then falling as the bell dies, gone about 5 seconds after the last one. Fewer strikes, further apart, cover the same time as before. Set the number of strikes from the time wanted: two or three where there were five.
- `bell2` is about 2 dB quieter than the other two: turn it up if it matters.

## Whistling, radio, steps and keys (not judged by ear yet)

| New | Replaces | How to use |
|---|---|---|
| `whistle_f0-4`, `g0-9`, `h0-9` | `wha*`, `whb*`, `whistle` (all made in code) | Three real people. One letter per character, never shared, so each is known by who is whistling. Do not change the pitch. Mix the phrases with pauses of 2 to 8 seconds. **Letters a to e are withdrawn: do not use them, see below.** |
| `radio_open0-2`, `radio_cut0-2`, `radio_hiss` (loops), `talk_button0-2` | `radio_open`, `radio_cut`, `chatter0-3` | Real button and real hiss from a handheld radio. For a caller's voice, record the line dry, then `python3 tools/walkie.py line.wav out.wav`: it opens, speaks and closes. Real words are better than the old babble. |
| `guard_leather0-9` | `boot0-9` on stone | Leather soles on concrete. Differs from your steps by 5.2 dB in tone; two of your own steps differ by about 2.6. Still not enough to tell somebody else by alone. |
| `guard_boots0-9` | another walker's steps | Closer to yours (3.2 dB), so only with another cue. |
| `you_stone0-9` | `st_stone0-9` (these passed; swap only if you want softer steps) | Light shoes on concrete. |
| `keys_jangle0-3` | `warden_keys*`, `courier_keys*`, `room_keys` | 1.5 to 3 s each. Now and then, not on every step. |

## Water, weather and machines (all loops, joined end to end)

| New | Replaces |
|---|---|
| `rain_street` | `drizzle`, `air_rain` |
| `rain_glass` | `skylight`, `skylight2` |
| `gutter` | `gutter`, `air_sluice` (still the weakest: little real gutter water to compare it with) |
| `weir` | `weir` |
| `water_run` | `cistern_run`, `lw_crypt` |
| `plughole` | `plughole` |
| `drip` | `ns_pipe_drip`, `chapel_drops` |
| `gust` | `gust`, `ns_wind_shear`, `ep_wind_tower` |
| `draught` | `draft`, `air_howl` |
| `pump` | `pump`, `ns_pump_cavitation` |
| `washdrum` | `washdrum` |
| `turbine` | `air_turbine`, `air_gears` |
| `crowd` | `crowd` |
| `watch` | `watch` |

Set levels by ear or by loudness against the sound replaced: peaks are all near 0.6 here. If a sound covers your steps, check it still covers them as it did.

## Limits

- Everything here was chosen by measurement. Only the bells have been judged by a person.
- The made-or-real check cannot judge radio: it calls 10 of 24 real radio recordings made. The radio sounds are here because their parts are real, not because they scored well.
- Whistling and other people's songs. A free recording does not cover a song somebody else wrote, so only whistling its maker describes as random is kept:
  - `g`: "me, doing some random, tuneless whistling" (98195, grrlrighter). The safest, and the most phrases.
  - `h`: "Sound of someone whistling randomly" (542692, BonginkosiMakhubu190225).
  - `f`: "Whistling randomly", tagged "notune" (390865), and three more by the same person, "me whistling randomly" (390810, 390815, 390816).
  - Withdrawn: `a` (457967), `b` (369296, "random whistling tunes", tagged "songs"), `c` (561051), `d` (532754, a regular melody), `e` (594635, "weird whistling song"). None was matched to a song; nothing rules one out.
  - `tools/tunes.py` compared every kept phrase with about 60 well-known tunes, any key and speed. None came closer than its own notes in a shuffled order do. That is a short list written from memory, so it cannot prove a phrase is clear. Somebody should still listen before release.

## Doors, hatches, locks, chains, knocks and rubble (single events)

| New | Replaces | Notes |
|---|---|---|
| `door_church0`, `door_church1`, `door_wood0-3` | `lesson_door`, `door_var1-2`, `doorc_var1-2` | Heavy wooden doors, 2.5 to 4 s. `door_church0` was recorded outdoors, so it has the least room on it. The slam is 1.2 s in on both church doors: line it up with the moment the door shuts. |
| `door_shut0` | a door closing in one hit | |
| `door_prison0-2`, `metal_unlock`, `metal_open` | metal doors, `ward_gate` | |
| `hatch_metal0-3` | `ep_hatch`, and `ep_shutter` if a hatch will do | The slam is 0.6 s into 0, and 2.3 s into 1. 0 rings the longest. |
| `gate_metal0-1` | `ward_gate` | |
| `lock_key`, `latch_lever`, `bolt0-3` | `chapel_key`, latches | |
| `chain_handle0-4`, `chain_drag0-3`, `chain_rattle` | `chain`, `censer` (its links) | |
| `knock_door0-5` | `worker_knock0-1`, `cistern_knock0-1`, `room_knock`, `hatch_rap` | Knuckles on wood, all one person. Not for pipes. |
| `bricks_fall`, `brick_tumble0-3`, `rocks_fall0-3`, `stone_debris0-1` | `settle`, `air_rubble`, `crash` | Play singly, at random times, instead of one looping bed. |
| `pail_creak`, `pail_set0-3` | `pail` | |
| `pour_sink` | `pour`, `last_water` | |

## The last few

| New | Replaces | Notes |
|---|---|---|
| `pipe_tap0-7` | `bolt_strike*`, `ns_survey_knock0-2`, any tapping on pipes | Single taps on a real metal radiator. 0 and 6 are left to ring. Several takes, so never the same one twice running. |
| `siren0-2` | `siren`, `air_alarm` | A Swedish civil defence siren, distant, 13 s each. |
| `train_pass0-1` | `air_rail` | 12 and 15 s. |
| `wire_howl0-1` | `wire`, `air_wires` | Wind in a real barbed wire fence, 14 s loops. The check calls 1 of the 2 made; both are real field recordings, so this is the check's weakness with steady tones. |
| `coin_wood`, `coin_metal`, `coins_drop`, `coin_pouch` | `coin`, `coins`, `coin_roll0` | |
| `desk_bell`, `desk_bell_angry0-3` | `clerk_bell0-1`, `ping` | |
| `cloth_move0-4`, `jacket0-4` | `cloth_var1-2`, `coat_up` | |

| `hum_a0-4`, `hum_b0-5` | humming | Two men going "mm" to themselves, half a second to a second and a half. Not a tune: the longer hummed melodies found could not be cleared of being somebody's song. |
| `bar_crowd0`, `bar_crowd1` | `bar` | 20 s loops. 0 was recorded in Czechia, 1 in New York. Listen for a clear conversation or music behind it before release. |
| `shutter_shop`, `shutter_roll` | `ep_shutter`, `roof_roller` | 2.6 s by hand; 12 s by motor. |
| `paper0-4`, `paper_long` | `ep_archive_paper` | |
| `tape_button0-2`, `tape_eject` | `cylinder_trip` | |
| `crunch_glass0-4` | `crunch` | |
| `steps_metal0-9` | `sole_grate*` | Boots on metal. |
| `steps_wet0-9` | `sole_film*` | Shoes on a wet floor. |
| `chain_handle1-2` | `duel_snare` | A short clink from the chains above. |
| `sleeper0`, `sleeper1` | `snuffle` for people | Two people asleep, breathing slowly, loops of 20 and 12 s. Do not play them at other speeds: 0 is a man in deep sleep, 1 is lighter. |
| `old_dog0-4` | `snuffle` for a dog | 0 deep breaths, 1 breathing and sniffing about, 2 a sniff, 3 groaning and breathing, 4 one low grumble. Cut from four different dogs, slowed to 0.87 so they sound bigger. Not loops: play 0, 1 and 3 in turn, with 2 and 4 now and then. |
| `ear_rub0-1` | wax or fingers at the ear | A microphone being touched, and being scratched. Play in the head, not in the room. |

## Seven more

| New | Replaces | Notes |
|---|---|---|
| `cart_pass0`, `cart_pass1` | `cart_passing`, `lw_cart` | Wooden wagons rolling, 6.0 and 5.8 s, moving the whole time. They have no halt and last creak at the end, so either let the cart roll on out of hearing or fade as it stops. The sound tools' list has no word for a cart: add "a wooden cart rolling over cobblestones" and both come first. |
| `lost_whistle0-2` | `whistle` where one is dropped or lost | Real pea whistles, one short blast each, 0.46 to 0.74 s. Let the whole blast play; do not cut it at 0.32 s. |
| `valve_pull0-3` | `valve_turn0-2` | 0.58 s, one squeaking pull each: 0 to 2 from one garden hose tap, 3 from a sink tap. Play in turn. |
| `wheel_ratchet0-1` | `ns3_wheel_ratchet` | Real ratchets slowed so they sound bigger, 1.1 and 0.9 s. Read as a winch or a ratchet. No chain in them: add `chain_*` if it should be heard. |
| `safe_click0-4` | `safe_tooth0-5` | Single clicks of one real ratchet, 0.16 s. Tested in rows 0.12, 0.2 and 0.3 s apart: always read as a ratchet, never as a safe's dial. A real safe's dial was tried first and read as a tape recorder's button or hammering. Play quietly and never the same one twice running. |
| `timber_strain0-3` | `timber0-2`, `ep_platform_creak` | 1.4 to 2.8 s. Old wood creaking under load; 2 is a pier. |
| `hand_shoulder0-2` | `hand_pat` | A hand taking hold of cloth, 0.8 to 0.9 s, soft start. Read as cloth, then a thud, then a hand on a jacket, with no slap. Longer than the old one (0.62 s), so leave 0.95 s before the next sound. Play quieter than speech. |

## Music for a small radio

Rights and proof for every piece are in `radio.json`. Three second options (`rad_warm_b`, `rad_uneasy_b`, `rad_church_b`) have an arranger still to confirm: see `not_settled` there before release. All are 48 kHz, mono, equally loud, dry, with no radio speaker sound added, and loop without a gap.

| File | Length | What it is |
|---|---|---|
| `rad_warm`, `rad_warm_b` | 82, 88 s | Light orchestra, 1909. Accordion jigs. |
| `rad_wistful`, `rad_wistful_b` | 88, 87 s | Slow orchestra, 1913. A slow show tune, 1909; it has a real pause of 0.6 s at 67 s. |
| `rad_uneasy`, `rad_uneasy_b` | 84, 97 s | Dark solo piano. Low wind solo over a steady pulse. |
| `rad_hopeful`, `rad_hopeful_b` | 79, 87 s | A swelling show tune, 1911. A lively dance band, 1915. |
| `rad_church`, `rad_church_b` | 91, 75 s | Slow solo piano. Full orchestra, broad and grand. |
| `rad_static` | 8 s loop | A real radio between stations. |
| `rad_dial0-2` | 1.2 to 1.4 s | Turns of the dial, with no voices or music found in them. |
| `rad_switch_on`, `rad_switch_off` | 0.4 s | A real valve radio's switch. |

To sound like a small speaker: pass 260 to 5200 Hz, lift 1100 and 2700 Hz by 4 dB, squash gently, and keep the static 30 dB under. For a weak station: pass 650 to 2500 Hz, let the level wander by up to 13 dB over 3 to 14 seconds, and bring the static up to 15 dB under.
