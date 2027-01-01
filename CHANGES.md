# Version 1.28.3 (1 January 2027)

- **The counterweight.** Holding Forward is enough, as you are told. It used to stop part of the way, for good, unless you also pushed right. `tests/knock.cjs` now holds only Forward.
- **The glass.** It is a choice with two answers, and it waits. Asking to hear somebody again, or resting a finger, used to count as an answer. `tests/glass.cjs` checks it.
- No event or ending has changed.

# Version 1.28.2 (1 January 2027)

- **Touch.** The road, the slow door, the three doors and the bells under the credits had no gestures, so nobody could get past the first three by touch. Each has them now, and a spoken lesson the first time. `tests/gestures.cjs` fails if any way of playing has no gesture, and `tests/door-taps.cjs` tries the doors.
- No event, choice or ending has changed.

# Version 1.28.1 (31 December 2026)

- **Engine 2.81.1.** A big room no longer loses its ring for good when many sounds start at once.
- Nothing else has changed.

# Version 1.28.0 (31 December 2026)

- **Engine 2.81.** Still sounds stay put while you turn, whispers close up no longer bring too much echo, and busy rooms take less computing.
- One spoken line that has to be heard over bells is 3 dB louder in its first half.
- When the rooms become lighter or go plain because a device can't keep up, the game writes that down on the device itself (`pbnight.sound`, the last twenty times). It is sent nowhere. `tests/noted.cjs` checks it.
- No event, choice or ending has changed.

# Version 1.27.0 (31 December 2026)

- **Engine 2.77.** The first echoes come on time, off the walls that are really there, also at gaps and past pillars.
- The automatic test player no longer stands waiting for minutes when it plays several chapters in a row. The guards are as they were: `tests/padded.cjs` crosses the padded hall unheard, without throwing anything.
- No event, choice or ending has changed.

# Version 1.26.1 (31 December 2026)

- **Engine 2.74.1.** The rooms no longer crackle: each place's turning part has a memory of its own.
- No event, choice or ending has changed.

# Version 1.26.0 (31 December 2026)

- **Rooms hold still as you turn your head.** All 96 traced rooms are kept with the direction every echo comes from, and by a wall more of it comes from that wall.
- **Acoustic engine 2.74.** Rooms are ready sooner, and a new sound's echoes off the walls start in the right place. The first echoes of a sound reach both ears, as in life. A mouth sends less into the room than a bell does, and somebody turned away is as quiet as seven studies of real voices say.
- No event, choice or ending has changed.

# Version 1.25.0 (31 December 2026)

- **Acoustic engine 2.71.** The first echoes of a sound reach both ears, as in life. A mouth sends less into the room than a bell does, and somebody turned away is as quiet as seven studies of real voices say.
- **The bass changes as you walk about a room.** Rooms up to 500 cubic metres ring in low notes of their own, strong in some places and gone in others, for every sound in the room with you. `tests/deep.cjs` checks it.
- **The bell under the old passage rings out before anybody speaks**, and the next stroke waits for the end of the line.
- No event, choice or ending has changed.

# Version 1.24.0 (31 December 2026)

- **Acoustic engine 2.70.** The first echoes of a sound reach both ears, as in life, and the bass of rooms up to 500 cubic metres rings in notes of its own.
- **Guards on their rounds are in the way.** One who passes between you and a sound takes a little of its treble. `tests/between.cjs` checks it.
- **Nobody explains a guarded place over the noise that hides you there.** They wait for the pump, train or bell to stop, and it starts nothing until they have finished.
- **One voice in the Examination Ward no longer repeats faintly off the ceiling.** The speaker stands closer to you in the last room, so the voice itself hides it.
- No event, choice or ending has changed.

# Version 1.23.0 (31 December 2026)

- **Acoustic engine 2.67.** A room's echo changes with every step you take and as you turn, as it does in a real room.
- No event, choice or ending has changed.

# Version 1.22.0 (31 December 2026)

- **The archive under the church is a low strongroom full of files**, not a second church. It rang for 1.5 seconds and now rings for 0.65 (`handover/life-rooms-6.json`), and it no longer has a church's hum laid over it, or thuds from beyond the walls.
- **The vault has a machine of its own.** The noise that hides your steps there was the crypt's water pump, so the two places sounded alike. It's now the machine that keeps the vault's papers dry, a real compressor recording (CC0, KingBowser, Freesound 253628), and the tunnels after it have moving air in place of the crypt's drips.
- **Your own steps no longer flutter.** On Standard, the ceiling's echo of each step came 4 thousandths of a second late, as if your ears were at your feet.
- **The service passage's door has its own traced room**, the last one that still made up its echo on either way through.
- **Acoustic engine 2.64.** Two rooms that share a doorway fill each other as fast as in life, and a traced room gives its neighbours what it really has. Rooms several openings away are as loud as they would be, steps and bells ring a traced room with their own bass and treble, and it takes less computing. It also has what 2.58 brought: Echoes off walls stay smooth as you turn and walk, heads have true bass, a door that has moved no longer costs sounds next door their first bounces, and the walls get less of a voice's treble, as a mouth throws it forwards. It also has what 2.54.1 brought: Traced rooms are exactly as loud as they were worked out, which brings small soft rooms up most. A door standing open lets a room's ring out, and more of it comes in from next door. The game now tells the engine each turn what is sounding and where (`told` in `pb3d/world-ep2.js`).
- **The vault has a steel floor** in the archive and round the safe, and its clock is heard nowhere before it. The way on out of the crypt is marked by the chain on the vault's gate, stirring in the draught.
- **Four lines are a little louder:** the pressure chart, what to do when the pipe whistles or knocks, the arrival at the arcade, and one of Little brother's beside the siren.
- **The traced echoes of all 95 redrawn rooms are in this repository** (`pb3d/echoes-ep2-life`), so it builds from a clean copy.
- No event, choice or ending has changed.

# Version 1.21.0 (30 December 2026)

- **Nothing is turned down while somebody speaks.** Real rooms don't do that. Backgrounds used to drop by 19 to 28 dB, guards by 22 and boots by 11. Now a line is clear because of what is near it and when it is said. The player's own Voice clarity setting still turns the rest down, as far as they choose (`PB.DUCK` and `PB.give` in `engine.js`).
- **Empty places are about as quiet as real ones**, and machinery is much nearer to as loud: from 22 dB(A) in the Lantern House to 67 beside the pumps (`LIFE` and `WORKING` in `game.js`). `handover/levels.md` sets each chapter beside levels measured in real places, and says where it still differs and why.
- **A pump cuts out when somebody reaches it to work on it**, and he talks once it has.
- **More places have a small sound of their own**, off beyond the walls: timbers in the school, drips in the crypt, other games in the arcade.
- **Nothing is loud enough to hurt** at a usual level, and `tests/loudest.py` checks it.
- **People raise their voices where it is loud**, by 1 to 3 dB, and someone calling across a yard really shouts. Tapes and radios don't.
- **A line's second take is as loud as its first.** Some of the guards' were 3 dB down.
- **Voices in the Examination Ward are in front of you**, not off to the right.
- **The last chapter's alarm** is loud in the passages and dull in the vault, as an alarm out there would be.
- **Tests fail if the room acoustics give up** (`PB.acoustics.failed`). The game plays on without them, so nothing used to notice.
- **Acoustic engine 2.48.** Walls and doors stop what real ones do, and a room's ring passes on through a doorway: heard through a part-open door, the big room holds on to a drip 14.6 dB more than the cupboard (`tests/crack.cjs`). It was 7.7.
- No event, choice or ending has changed.

# Version 1.20.1 (30 December 2026)

- **Three places easier to know by ear.** The vault fight has a steady sound of its own, an old extractor fan (`air_fan`, made by `pass10/airs.py`), and the ones under the last chapter and the pressure tunnels can be heard again.
- **Every room indoors has a traced echo.** The cupboard behind one of three doors, and the sheltered corner up the tower, made up their own. `pass8/replay.sh` now lists any room that does. The open deck beside that corner counts as open air. 94 places are now drawn again (`handover/life-rooms-5.json`).
- **Speech:** a hurt man waits for the alarm to run down before he speaks, and no siren starts over him. A few lines are clearer, and four remembered ones quieter.
- **A press meant for the last thing** no longer skips the next line: Skip works from 0.6 seconds into a line.
- No event, choice or ending has changed.

# Version 1.20.0 (30 December 2026)

- **As loud as in life.** Echoes, walls and distances follow what is measured in real places, with nothing set by ear (`PUSH` and `BARRIERS` are 0 in `pb3d/world-ep2.js`). `tests/life.cjs` plays a sound in four rooms, at three distances and all round, and holds the game to the engine within 1.5 dB.
- **89 places drawn again**, because the old ones really would have been that loud: what stands in them, what they are made of, and in some their size (`handover/life-rooms-1.json` to `-4.json`). Each was traced again. **Those echoes are not in this repository:** `python3 tests/traced.py` says what is missing, and nothing gets built without them.
- **Acoustic engine 2.47.1.**
- **Voices** speak more softly up close and louder far off, as people do. Everything is turned down together, so the last stage no longer flattens near and far.
- **Standard has first wall echoes.** The browser's own 3D sound had none, so very dry rooms came out too quiet.
- **Short sounds ring their room in full**, steps included, and a room that opens partway through a chapter has its echo ready (`tests/late.cjs`).
- **Alarms, the chase and the water jets** no longer bury speech, and faint lines are louder or nearer.
- **Three shut doors** can still be told apart: `tests/crack.cjs` times a drip behind each.
- **The wardens at the tune lock walk.** They jumped a metre or two with every phrase they hummed. Now they come and go at one pace and the tune moves with them, so you can tell them from yourself.
- No event, choice or ending has changed.

# Version 1.19.1 (30 December 2026)

- **Lighter reverb.** Acoustic engine 2.43, with all 186 rooms traced again: they had been about 3 dB too loud, with too much coming from overhead. The longer a room rings, the quieter its ring and its first echoes. Rooms still ring for as long as they were traced to. The crypt's cistern and the tank, which were never traced, are held back to match.
- **What stands about a sound answers it first.** A step in a corner gets more back at once than one in the open middle.
- **Less work to play.** Each room answers all its sounds in one go.
- **Sounds high above you** fade with their true distance, not only with how far off they are along the floor.
- No event, choice or ending has changed.

# Version 1.19.0 (30 December 2026)

- **Repeating sounds no longer click.** Some looped past their own end, some had the wrong length, and a few were cut in the middle of a wave. `tests/loops.cjs` starts all 89 as the game does and checks every join.
- **Rooms ring to their end.** In 1.18.0 to 1.18.2 this game fed only the first moments of each room, so every echo stopped after 0.4 s. `tests/ring.cjs` plays a short sound in five rooms through the game's own code and times it against what was traced. Rooms ring for as long as they were traced to and are not drawn out.
- **An echo follows its sound.** One from far off gets the room's far answer, with less at the start. Steps, bells, water, engines and things that fall get all of the room's treble; voices, whistles and radios don't.
- **Acoustic engine 2.41.** The new reverb takes less work to play and its files are less than half the size (`pb3d/late.wasm`, packed `pb3d/echoes-ep2`). Soft, furnished rooms are drier. Always copy the whole `pb3d` folder together.
- **For testing:** the app started with `--phonecheck` measures how hard the game works the phone, silently, and closes.
- **Places that sounded alike** in the works, the station and the ward have clearer steady sounds.
- **Guards make way for the story.** One who is already talking drops his voice, and leaves the rest of a radio call unsaid.
- **Small things:** a loud raindrop that came round every 14 seconds is softer, and a chapter's steady sound no longer starts again just as it ends. A heavy gate shuts now and then, far off, in the Examination Ward.
- **Faint lines** in the last chapter and the Floodline are louder, and the last alarm drops back for speech.
- No event, choice or ending has changed.

# Version 1.18.2 (30 December 2026)

- The fix for repeating sounds above, on its own on top of 1.18.0. 1.18.1 had the first part of it.

# Version 1.18.0 (30 December 2026)

- **A new reverb.** The late sound of 182 rooms was worked out ahead of time by bouncing sound round a detailed model of each: ceiling shapes, pillars, beams, furniture and what every surface is made of (`pb3d/places-ep2.json`, `pb3d/echoes-ep2`). A place fetches only its own rooms. Rooms without one make up their echo as before.
- **Less echo.** No room is louder than its walls would make it, and how long it rings follows how big it is.
- **Acoustic engine 2.38**, with rain made ahead of time (`prepare(map, {rain})`).
- **Four rooms that were easily taken for others** have a clearer steady sound of their own.
- **One thing at a time.** Guards start no tune, talk or radio call while somebody in the story is speaking to you, and the far-off siren in the last chapter drops back for speech.
- **The warden in the tank** hums, mutters and has a radio. He only hummed, over and over.
- **Faint lines in the last chapter** are louder.
- No event, choice or ending has changed.

# Version 1.17.0 (29 December 2026)

- **Nearly every scripted scene is in the full simulation.** `stand(room, [x0,x1,z0,z1], more)` in `game.js` puts a scene in a real room for as long as it lasts, so talk, doors and falls are heard in the place they happen. The rotunda and the lake keep their own special sound on purpose.
- **Acoustic engine 2.37**, with each place worked out before you get there (`prep`, then `into` or `arrive`).
- **The directions no longer send you round in circles.** At the mouth of one passage in After the Fall, `route()` could point forward and back by turns.
- **The first lesson** tells the open door from the shut one by what the walls do to the sound.
- **The guard who passes the desk in the listening post hums**, and so does the one outside the tune lock, whose keys go with his feet. Their steps can't be taken for yours.
- **Finn's calls in the first chapter** come from a place in the world, as 1.16.1 did for After the Fall.
- **Padded rooms have cloth walls.** They had stone ones.
- **The steel tank rings as a real tank**, 7.3 m high. At 6 m its echo repeated every 42 ms, a faint flutter.
- `tests/doors.cjs`, `tests/phone.cjs` and `tests/voices.cjs` allow for a slower machine. `INIT` gives the recording driver a script to run in the page.
- No event, choice or ending has changed.

# Version 1.16.1 (29 December 2026)

- **Finn's voice in After the Fall comes from where Finn is.** Its position was read as metres from the player's head, not as a place in the yard, so it came from the wrong side and his lines beside you were about 20 dB too quiet. `fix:false` on those five lines puts it right.

# Version 1.16.0 (29 December 2026)

- **Repeat always answers.** A hint the story does without (`CUT` in `game.js`) was refused even when you pressed Repeat or stood still, so in some places nothing was said at all. Anyone who asks, or is stuck, now gets it. `tests/hints.py` checks that each hint plays once, and that somebody standing still is told something at every place that waits for them.
- **More to do and less to listen to** in After the Fall, The Floodline, District Five, Slater's arcade and Little Brother. A beam to pull, shorter lines, and several cut.
- **More real recordings, all CC0:** cart, whistle, valves, wheel, timber, the safe's dial and its door handle, clocks, dripping, keys, bolts, knocks, doors. `pass11/real.py` lists what each one replaced.
- **Two wardens you can tell apart.** The second one sings under his breath in his own voice. At the tune lock they hum as they come and go, one at a time and never over the notes. The captain's tune is played for long enough to recognise.
- **Places that sounded alike have been moved apart**: their own air, and something far off now and then (`GROUND`, `AIR`, `PASSING`).
- **The school lesson is in the full simulation.** Its Music room had the machine dead centre between two equal walls, which doubled every word on "Our own 3D sound". In places still on the simple room, two walls at nearly one distance are now set a little apart. A talking machine or a radio on a belt counts as a thing in the room.
- **Acoustic engine 2.34.** `PB.acoustics.ready(name, options)` can work a place out before it is needed.
- **Fixed:** turning on the spot was silent on some floors, because the chapter had loaded that floor's steps without its turns. Slater finishes his line before anybody else speaks.
- `PERSON=1` on `soundcheck/record-main.sh` plays the way somebody does who stops to listen.
- No event, choice or ending has changed.

# Version 1.15.1 (29 December 2026)

- **Corners block sound in open places as they do everywhere else.** Acoustic engine 2.26.3. In the streets, the yard and most of the guarded crossings, sound came round corners up to about 20 dB too clearly. Sound in plain sight is unchanged.
- **What you have to find is still easy to find.** The wheel in the yard, the pouch and the chain in the porch, the draught and the finds in the crypt gallery, and the noises that hide your steps at guarded crossings are now heard from the way to them (`guide`), as Finn already was.
- **No lines are left in Finn's old voice.** Four of his are recorded again. Five that only explained a control or a choice are now said by the game's own voice, and eight of its older lines, which were in another voice, are recorded again to match.
- Nothing else has changed: no places, guards, events or controls.

# Version 1.15.0 (29 December 2026)

- **Slower, with one new thing at a time.** The first ten minutes stay in one area: the school, then the hall and the yard over it. Finn is above you from the first minute, holding something up, and getting to him is the goal. The controls lesson is taught once, by the game's own voice. Every place has a few seconds of its own sound before anybody speaks (`later` in `game.js`).
- **You can tell a guard from yourself.** Every round-walker whistles, hums, talks to himself or answers a radio (`MANNERS` and `manner`), with a different habit for each place, and says everything he has before repeating any of it. A guard who whistles can't hear you over himself. The captain's tune is his alone.
- **Finn is recast and says about 60 lines instead of 236.** `pass11/finn.txt` lists every line he had and what became of it. Whatever only explained a control is said by the game's own voice. He carries a tin you can always hear, and it snaps shut when you reach him (`reached`).
- **Mother is unmistakable.** Whenever she speaks the real place goes dull and far off and her music box starts (`PB.memory`, and `say` in `game.js`).
- The guards in the Pressure Tunnels and the captain have sounds of their own too. The captain stops whistling when he means to hit you.
- **Real recordings** for bells, keys, boots, chains, shutters, coins, crowds and more, all CC0 (`rights/believable-credits.json`, `pass11/real.py`). Bells ring slowly and are left to ring, and the cover they give fades with them.
- **Nobody knocks on pipes any more.** Trapped people shout. Several lines have a better reason to be said where they are said: the arcade, the listening post and the ward most of all.
- Acoustic engine 2.26.1. Somebody on another floor is heard through it (`storey` and `impact` on any sound), and a voice to walk towards is heard from the way there (`guide`). Rain on a roof or open ground with Standard as well.
- **Fixed:** a line replaced twice stopped its chapter from loading, and a phone too busy for the first try at decoding a sound now gets a second.
- `tests/market.cjs` listens from every half metre of the market, and runs in every build. The release check fails while any line is still a stand-in. `pass11/maps.py` draws every place for whoever is building the game; the maps spoil it, so don't show them to anyone who means to play.

# Version 1.14.0 (29 December 2026)

- **A hint for anyone standing still.** When the game waits for you and you press nothing for 30 seconds, it says what Repeat would say. If you still do nothing it tries again after one, two and four minutes. Where someone is listening for you, the hint about them comes first. `STILL=1` on `tests/night-playthrough.cjs` stands still in every place and says what it heard.
- **Walls you can hear.** The steady sound of a place fills out in the last metre before a wall, and more in a corner (`wallsNear` in `game.js`).
- **Fixed:** a sound exactly in line with you and the edge of a wall could drop by 10 dB or more in plain sight, the market crowd most of all.
- Acoustic engine 2.18.2, without its rain. The patrol road rings like a street. "Our own 3D sound" can be heard through a real person's ears, which is new, or the studio head it had. Both are under Headphone sound; Standard is still what the game starts with.
- `--perfcheck --profile=heads` times Standard against both heads on a phone.
- **Places in the open air**: the market square, the high courtyard behind it, the workers' memorial, the patrol road, the yard after the fall and the church yard have no roof now. The two streets and squares give back what their walls do; the memorial and the church yard give back almost nothing.
- The crypt's own sound is louder in the chase, where feet and water buried it, and the door at the end of it is a place of its own.

# Version 1.13.0 (29 December 2026)

- **Doors you ease open** (`easeDoor`): at the top of Slater's stairs and at the hatch out of the vault. The hinges can be heard, so you push while a bell or a pump covers them. Shut, the door leaves the room beyond a murmur; it comes in round the edge as you push. Pushing at the wrong moment brings the listener to the door, and pushing again slams it. Two new lines from Finn. `tests/door.cjs` plays it the wrong way and then the right way.
- **A patrol road to cross by ear** (`crossRoad`): on the way into District Five, and near the end with Charlie beside you. Two lanes, one each way, and an iron grating to stand on between them. The quads change pitch as they pass. `tests/road.cjs`.
- **Nobody talking:** a covered walk out of the listening post to the church, and the stair down the signal tower.
- **Three shut doors** (`threeDoors`): in the crypt and the Pressure Tunnels. Hold a direction and that door eases to a crack and waits. The same drip falls behind each, so the room is what differs: a cupboard, a large room with somebody breathing in it, and a large empty one. Keep holding to go through. `tests/doors.cjs`.
- **Little brother's ending**: you choose whether to drink the water, the three bells of the first lesson are yours to play before the names, and two spoken credits are left to the title screen.
- A guard's boots, keys and coat drop while someone speaks, your own steps drop by less, no bell starts over a line at a heavy door, and 24 lines that were covered are raised.
- Acoustic engine 2.13.1. A room corner off to one side no longer hides a sound in plain sight. Bare pipe and tile are even, shelves and rough digging are not (`UNEVEN` in `pb3d/world-ep2.js`).

# Version 1.12.1 (29 December 2026)

- 1.12.0 with one repair to its acoustic engine: a room corner off to one side no longer hides a sound in plain sight.

# Version 1.12.0 (29 December 2026)

- Fixed spoken directions that never played: "There's something here" and all four directions in the Pressure Tunnels, and the archivist calling you over in District Five. `tests/spoken-lines.cjs` checks every chapter for lines it can speak but does not load.
- **Lara's lesson:** she walks off into the dark and you stay close enough to hear her breathe. It ends with a bout where nobody says what is coming.
- **Little brother:** find Charlie at the vault door by his knock, and follow it out from under the bell frame to the water.
- **Pressure Tunnels:** find the iron stair by the chain swinging on it.
- You can hear which way a guard is facing. A voice turned away is quieter and duller, and gets clearer as he turns towards you (`facing` on any sound, in `engine.js`).
- Acoustic engine 2.10: walls that are not the same all over, big rooms no brighter than the real ones they stand for, a first echo from each wall, sound that bends round corners and through doorways, and treble that fades as it does in 55 real places. The five shared files in `pb3d` are copied from the `real-rooms` branch unchanged.
- Nearly every `quietCrossing` and `walkTo` now runs inside the engine. `ground-map` in `pb3d/world-ep2.js` turns their rectangles and zones into rooms with openings, so nothing has to be described twice. The listener hears your steps by the same path you hear him. Pass `world:false` to keep the old sound, as the causeway does. The rotunda does too, because its whispering wall is made by hand.
- The crypt, the vault and Little brother: the newest places have backgrounds of their own (`AIR`), and the chapter's own sound stays up while someone is listening for you.
- The crypt's cistern is darker. Eight lines are clearer.
- Two more lines cut and two more directions wait. The test player now follows Lara instead of standing still.

# Version 1.11.0 (28 December 2026)

**More to do between the talking**
- Six new stretches with nobody speaking. A causeway after **Across the water**, where the men on the far bank can hear you too. The walk out of **Slater's**, with his last warning called after you. A bone store after **The crypt**: one more of them stands between you and the ticking of the vault. If you left the last one's door unlocked he hears you less well, and less again if you opened the sluice. The archive after **The vault**, past the man who whistles. The landing at the end of the **Ward**. The way out with Charlie, who goes ahead and knocks.
- They use the quiet ground from 1.9.0, with no hint unless you are caught twice. `quietCrossing` takes `hint:null`, and `feet`, `tell`, `turns` and `voice` for a listener who isn't a guard. `walkTo` is the same without a listener.
- Fifteen lines are cut and eight directions wait until you stop making progress (`CUT` and `LATER` in `game.js`).
- `python3 soundcheck/script-pace.py . OUT` says how much of each chapter is talk, line by line, from a `record-main.sh` recording.

**iPhone**
- iOS can stop a game's audio clock while still calling it running, which leaves everything waiting in silence. The app now notices within a second and starts it again (`ios/Shared/GameView.swift`). Found in Hush, on a phone, after going back to the title.

**Echo**
- In the chapters outside the acoustic world, every pitch used to ring for the same time, which sounds like hiss. Now each fades as it does in 37 measured rooms (`realism/measured.json`): in the largest, 8 kHz goes in about a third of the time of 1 kHz. Early echoes are blurred by the wall instead of being clicks.
- Room echoes no longer come back at an even beat, which could be heard as a flutter behind footsteps and taps. `node soundcheck/flutter.cjs` checks every room: 20 of 126 repeated in 1.10.0, and now only three almost silent ones do. Voices across the water lost their short second copy, and no room in the acoustic chapters adds a flutter of its own.
- The market murmur and the tower wind each had a faint beat of their own, ten times a second. `pass10/unbeat.py` takes it out of the murmur and makes the wind again.
- The crypt, the Lantern House and Under the bells use acoustic engine 2.3.1, whose echoes glide as you walk and whose tank doesn't repeat itself. See `realism/`.

# Version 1.10.0 (28 December 2026)

**The game's own voice**
- From Play until the title page, Finn reads the controls, the choices and the pause page. The device's voice only says what has no recording. The lines are the `rd_` ones in `pass10/lines.json`, and the game finds them by their words, so change a sentence in `touch.js` and there together. `node tests/voices.cjs` lists any that are missing.
- All 173 lines are recorded, in three packs: controls, choices with chapter names, and the pause page. `pass10/pack.py` sets them to one loudness, measured on the speech alone, because they are read one after another. A transcriber checked the takes. Nobody has listened to them yet.
- In the iPhone app VoiceOver hands every touch to the game from Play onwards, pause page included, so it doesn't talk over the story. Before, this only began after the first pause.
- A control is never explained in silence. The voice is loaded before the world is held, and if a device's voice doesn't start within about two seconds, play goes on.

**Fixed**
- The small sounds for pressing and releasing Listen were silent in nine chapters, among them the lesson, After the fall and The tank. Every chapter now loads them. `node tests/listen-press.cjs` checks all 21.

# Version 1.9.0 (28 December 2026)

A new opening, fewer voices, and places you can tell apart with your eyes shut and the words ignored.

**The opening**
- The quad bike and the pumping station pages are out of the running order (still in the code). You wake in a school buried under the station. A machine there gives four short lessons: which door is clear, the notes, a tune to follow from room to room, and turning until a voice is in front of you. Then you knock.
- **After the fall** (the collapsed station), then The Floodline, then **Across the water**: a reservoir at night, where Listen brings voices from the far bank.
- The Listening Chapel is out of the running order too. Its lesson is now the first chapter, so the knock at the end still works.

**Places**
- Your own steps ring every room in full, and the room alone decides how loudly it answers. Small rooms answer with hard early echoes and a hum of their own size. Hold Listen and a click tells you how far the walls are.
- Every part of the story has one steady background that nothing else uses: a breathing organ, insects at night, rails that chirp, dozens of time locks. `pass10/airs.py` makes them from noise and tones, and `GROUND` in `game.js` says where they go. `AIR` lays something different over each room. Repeat also sounds the goal.
- Backgrounds sink for a few seconds every twenty or so, and drop for speech, for Listen and wherever someone is listening for you.
- **The tank**: an iron cistern with a very long echo. Strike a pipe and walk while it roars. If you sent the street's water below, it is wetter and louder.
- **The rotunda**, before the Register: a whispering gallery. By the wall you hear the guard beside you, and he hears you.
- **The padded hall**, before the ward: nothing comes back at all.
- The crypt, the Lantern House and Under the bells use the acoustic world in `pb3d/world.js`. `?oldsound=all` goes back. See `pb3d/WORLD.md`.

**Playing**
- Quiet crossings in seven places: cover from a pump, a train, steam or your own noise, and stones to throw. A stone covers your steps even after you have been heard. Turning on the spot is silent.
- Five school bells are hidden from the market on. Each adds a note of the tune. Three change the Captain's fight, five change the ending.
- You walk to the Captain in the last chapter instead of listening to a minute of talk.

**Voices**
- You, Finn and Charlie carry the story. The whole game has 13 voices instead of about 20, with 7 before the market. The narrator's story lines are now Finn's.
- `CUT` in `game.js` lists lines the story does without, and `LATER` lists directions given only if you are still there after 16 seconds.

**What the main mechanics rest on**
- Turning to find a sound: moving the head settles front from back, though not every time (Wightman and Kistler, 1999).
- Which door is clear: blindfolded people can judge an opening from the sound behind it (Gordon and Rosenblum, 2004).
- The tune: people keep the shape of a melody better than its exact notes for a short while (Dowling, 1978), so the tune is one rise and one fall.
- Cover: low sounds hide higher ones better than the reverse. Steam alone would not hide a footstep, so a pump now runs under it.
- The click: people can learn to judge size from echoes, but it took ten weeks of training (Norman and others, 2021). So the echoes here are exaggerated, and nothing needs them.
- These were checked from summaries and abstracts, not by reading every paper in full.

## Checked
- All 21 chapters played from start to finish on both routes by an automatic player. No errors or missing sounds.
- By touch at iPhone size: `quiet.cjs` in places 20, 22, 11, 12 and 19, `bells.cjs`, `knock.cjs`, `ward.cjs`, `nave.cjs`, `shoes.cjs` and `chapel.cjs`. `rights/check_release.py` passes.
- `soundcheck/check.py`: 75% of four second clips without speech are matched to the right place, against 49% in 1.6.1. Guessing gets 5%. 4 of 693 stretches of speech are hard to hear. After the fall's background was turned down slightly after that check.
- The words of every new line were checked by a transcriber.

## Not done
- No person has played or listened to this version yet.
- The crypt (37%) and Little brother (48%) are still the hardest places to recognise. The Ward, the arcade and the Register are next.
- The backgrounds in the market, the arcade, After the fall and the Drowned Works leave little quiet, and the Floodline's hides the size of its rooms.
- Charlie's voice is close to the player's and is the least natural of the three.
- The three chapters in the acoustic world have not been timed on an older phone.

# Version 1.8.0 (28 December 2026)

**Streamer mode** turns the sound into light, for people who are watching. Turn it on in Settings or in Pause. It is off until you do.

- Nothing is drawn. Every sound that is playing puts light where it is heard, as strong as it is loud at that instant. Rumbles are deep red, voices amber, hisses pale.
- The light behaves as the sound does. It spreads, stops at walls, comes round corners, and hangs for as long as the place echoes. Something muffled is a dim, wide smear. A sudden sound sends one faint wave through the rest. In silence the screen is close to dark.
- Every place has its own colour of air. One quiet line says what the player is trying to do, then steps back.
- "Close your eyes for the best experience" stays on screen the whole time it is on, on the title, in play and in Pause.
- Captions are always shown while it is on. Your own caption setting comes back when it is off.
- It only looks. Loudness is read from the recordings themselves at the point they have reached, so nothing is added to the sound's path. It never changes the game or takes a touch, and screen readers skip it. If drawing is slow it gets softer; if it breaks it stops and the game carries on.
- `streamer.js` and `light.js` are also in Audio Pong 2, so change both. `stage.js` says where each sound of this game belongs. A new sound or scene needs nothing: it lights up by itself. A new chapter can have a colour in `PLACES`, and a new passage without a map its width in `LANES`.
- In a chapter that uses the acoustic world, the light comes from where the sound arrives, such as the doorway it came through, as dull as the walls made it. The walls are the rooms of that world. A padded place lets go of the light at once.
- A sound with `hidden=true` only brightens the air. The five school bells have it, so a viewer sees that something rings but not where. `tests/bells.cjs` checks this.

## Checked
- Every chapter played from start to finish by an automatic player with Streamer mode on, and the start of three of them by touch at iPhone size. No errors or falls. All 21 were played again after the whispering gallery, the padded hall, the guard crossings and the acoustic world went in.
- Scenes from every chapter looked at on a wide screen, and some on an upright phone.
- Without a graphics chip, the light switches to plain soft glows after a few seconds. The game then runs at full speed, never more than 4 ms late.
- `knock.cjs`, `nave.cjs`, `shoes.cjs` and `rights/check_release.py` pass.

## Not done
- Not tried on a real phone, or in a real stream.
- Nobody sighted has been asked whether they can follow it.

# Version 1.7.0 (28 December 2026)

Playable on a phone without looking. Before this, about half the screen did nothing during play, there were around 35 different button layouts, Right sat on the left in two of them, the title was silent, and VoiceOver could not hold a button.

- **The whole screen is the control.** Put a finger down anywhere. Slide up to walk, left or right to turn or sidestep, keep still to listen or guard, tap to interact or strike, flick to throw or change lane. Where a scene asks for two or three answers, the screen is split into halves or thirds, left to right. `touch.js` lists every scene's controls in one place.
- **Every control is explained aloud the first time**, with the world held still. "What do I do here?" in Pause says it again, and the settings can explain everything again.
- **Choices speak before they act.** Touch one to hear it, double tap to choose it.
- **Spoken menus.** On the title, settings and pause pages, flick left or right to browse, double tap to choose, flick up to go back. Two fingers tapped together pause, and again to carry on. Two fingers flicked down repeat the last instruction. Arrow keys read the title page too.
- **VoiceOver.** In the iPhone app, touches go straight to the game during play even with VoiceOver on. Safari does not allow that, so the page suggests turning it off there. If a screen reader presses a button anyway, the first press starts walking or turning and the next one stops it.
- On-screen buttons are still there: turn on "Use on-screen buttons instead of gestures". Right is now on the right everywhere.
- `eyes-free.js` (speech, gestures, spoken menus) is also in Audio Pong 2, so change both. The small click when a slide takes hold is made in code, not a recording.
- `pass8/serve.cjs` now sends the stylesheet with the right type. Browsers had been ignoring it when the game was run that way.

## Checked
- All 20 chapters played from start to finish with synthetic fingers and nothing else: `HANDS=touch` in front of `tests/night-playthrough.cjs`, which loads `tests/touch-hands.js`. No errors or missing sounds.
- Real browser touches at iPhone size: title, settings, a choice, the first walk, pausing, resuming and repeating.
- Keys, the on-screen buttons setting and screen reader presses. `knock.cjs`, `chapel.cjs`, `nave.cjs`, `ward.cjs`, `shoes.cjs` and `rights/check_release.py` pass.

## Not done
- Nobody has tried it on a real iPhone or with VoiceOver itself, and no blind player has tried it. Ask three to five before relying on it.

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
