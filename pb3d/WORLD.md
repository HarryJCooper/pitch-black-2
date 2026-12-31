# One acoustic world for every sound

`pb3d/world.js` sits on top of `pb3d.js`. You describe rooms, doors and what they are made of. Every sound is a thing at a place, and what you hear is worked out from where it is and where you are. Guards ask the same question about you.

What it works out, for each sound:

- **Straight there**: direction, distance, and duller air further off.
- **Round corners and through doorways**: the shortest way round (worked out with wave theory, so a narrow gap passes less bass than a wide one, a slim pillar hides little of a deep voice, and a low shelf leaks over its top), how much each turn takes off, and where it seems to come from. A voice in the next room comes from the doorway, and slides to its true place as you come level with it.
- **Through walls and shut doors**: what the material lets past, mostly bass.
- **First echoes**: from the real walls round you, each with its own material, worked out for every sound. An open doorway is a gap in them, a pillar in the way hides them, and a broad pillar or counter sends back its own. All sound waits 2.1 ms, so that an echo that follows close can come on time.
- **The room**: size and materials decide how long bass, middle and treble ring on. Small tiled or metal rooms ring at a note. You hear the room you are in all round you, and other rooms through their doors. A sound from next door also sets off the room you are in.

```html
<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>
```
```js
const world = await PBWorld.create(ctx, {out, flat, bank: name => buffers[name], push: 1});
world.load({
  rooms: {
    nave:  {x: [-8, 8], z: [-30, 0], high: 14, wall: 'stone', floor: 'stone'},          // roof: as the walls unless you say
    porch: {x: [-2, 2], z: [0, 4], high: 3, wall: 'wood', floor: 'wood', full: .1},     // full: how furnished, 0 to about .3. Left out it is .03, a room in use. A truly bare one is .005: an empty concrete room measured in Espoo then rings right within 8% from 1 to 16 kHz and 17% below, where .03 makes it a third short
    yard:  {x: [-10, 10], z: [4, 30], open: true, floor: 'grit'}},
  doors: [{id: 'west', a: 'nave', b: 'porch', x: 0, z: 0, w: 1.6, kind: 'door', open: 0, mat: 'wood'},   // kind: gap, door or curtain
          {id: 'arch', a: 'porch', b: 'yard', x: 0, z: 4, w: 1.2}],
  props: [{x: -4, z: -10, w: 1.4, d: 1.4, high: 9, mat: 'stone'}],                      // pillars, counters. Under 1.4 m, sound goes over
  patches: [{x: 0, z: -5, r: 1, floor: 'glass'}],
  listener: {x: 0, z: 2, h: 0}});
```

A shut wooden door is quiet but crisp, and a wall is dull, so the two can be told apart by tone alone. From the first crack a door lets more by, and every step of easing it open is heard. In numbers, a voice through a wooden door at push 1 loses about this much at 250 Hz, 1 kHz and 4 kHz: shut 16, 18, 25; a tenth open 8, 9, 11; a third open 4, 3, 4; wide open 3, 0, 1.

`load` works out how every room rings, up to a third of a second for a dozen rooms. To hide that, call `world.prepare(map)` while the player is still in the last place, then `world.load(map)` with the same object: it does the work a room at a time between frames, and `load` is then next to instant. Starting the same place again is always quick. In a place with rain, say how hard it falls and every surface's drops are made too: `world.prepare(map, { rain: .5 })`. While rain is already falling it knows by itself. Without this, each surface takes up to a fifth of a second in one go the first time it is rained on.

Coming from 2.26 or before: guards hear by the same sums. The player is about 3 dB safer behind a shut door, and up to 5 dB easier to hear through one that is ajar, so run the guard tests again.

A door with `swing: 'nave'` opens into that room (one of its two), and past half open its leaf stands out from the wall and hides what is behind it, more the wider it is open. `hinge: 0` hangs it on the lower end of the opening (west or north), `hinge: 1` on the other. It is heard, not bumped into: `clear` lets a body through. Guards hear by it too, so an open door is somewhere to stand.

## Outdoors

`open: true` is a field: nothing comes back but what the other rooms and props send. Since 2.83 a place whose door stands open on it answers a sound made out there, your own steps and claps too. Three places have a sound of their own, taken from recordings and measurements of real ones:

### Rooms traced ahead of time

`await PBWorld.echoes('pb3d/echoes-mygame')` once, before any map is prepared or loaded, then `echo: 'name'` on each room. Its late sound then comes from following sound as it bounces through a detailed model of the place, made with `trace/` in the engine's own repository. The direct sound, the first echoes, doors and everything in the way stay live. A name nobody knows, or a file that can't be had, and the room makes its own sound.

- Its loudness comes from the tracing too, so guards hear by it. Run guard tests again when the traced files change. At `push: 1` a tracing lifts no room (from 2.42; before that by 2 dB at most), and lowers one that rings on, such as a church, by 2 dB at most: in life a church's echo is fainter than a tiled bathroom's, and a game wants it grand.
- At `push: 0` a traced room is played exactly as loud as it was worked out (from 2.50). Before that each file was set by the ring the engine would have made up, and rooms came out mostly 1 dB too quiet, the worst 6 too quiet or 2 too loud, so a game's rooms now differ in level as they would in life: check speech and guards again. Small soft rooms gain the most. `wet` still turns one up or down.
- How long it rings comes from the tracing as well (`rings` in the index). At `push: 1` rooms are taken further from an ordinary one: a dry room up to a quarter drier, a ringing one up to a third longer, never past 4.5 seconds, and the treble least. No echo is moved in time. `PBSpace.WIDE` holds how far; `[0, 0]` leaves the lengths as traced.
- The first echoes off its walls are as soft as the traced walls (`soaks` in the index), and what the floor and furniture near you send back fades with how far off somebody is (`drop`). Take the index along with the room files, always from the same version.
- A sound is answered by what stands about the spot where it is made (`around` in the index): a step in a corner or under a gallery gets up to 10 dB more, or less, in the first 80 ms than one in the open middle. This follows the traced furniture, so keep what the player can bump into where the tracing had it. Nothing to switch on. Guards hear as before.
- Pushed, a traced room has a ceiling that comes down the longer it rings: from -8.5 dB at .7 s to -16 at 4.5. Its first echoes come down by half as many decibels, because while somebody talks they are most of what you hear of a big hard room. Harry called such rooms heavy and too loud. `wet` on a room still turns its ring up or down from there (1.26 is 2 dB up), and `stretch: false` leaves the ring as long as it was traced.
- From 2.42 rooms ring 1 to 2 dB softer than in 2.39 to 2.41, bass most: the ears they were traced with had made what comes from above and below too loud. Set nothing of your own against it. A sound with a height (`y`) also fades with its true distance, so a bell 8 metres up is quieter than before when you stand under it. Listen again to anything high up, and turn it up with `g` if it has to carry.
- Play sounds with `world.play` where you can: the engine then picks what each one gets from the room by where it is. If a game must send something in by hand, connect it to `world.room(r).bus`. From 2.41 that feeds the whole ring; in 2.39 and 2.40 it reached only the first .4 s (tests/bus.cjs).
- Big rooms hold what comes back from somebody two metres off as well as from far away, and a sound moves from one to the other by its distance.
- `world.prepare(map)` fetches the files of every room in the map and waits for them. On a slow line load the map first and prepare one room at a time, `await world.prepare({rooms: {a: room}})`, the nearest first. That stays supported: a ring is kept by the shape of its room.
- Packed files (`"packed": true` in the index, two fifths of the size) need 2.39 or later. An older `world.js` plays them as noise, so always copy the whole folder together. `node pb3d/src/pack-echoes.cjs pb3d/echoes-mygame` packs, and checks every sample.
- `late.wasm` plays a room's four starts and its end in one go, for about a third less work. Without it the browser's own convolvers are used, and it sounds the same.
- A room's ring can stay in the room as you turn your head. Its entry then has `dirs` beside `parts`: for each of the four starts, in the same order, four parts `[at, frames, gain]` of two channels each, in the same file and packed the same way. Together they are the start's first fifth of a second by direction, from the same moment as in `parts`. An arrival of pressure p, bearing b in the room (clockwise, as `ear.h`) and height e adds p to the first channel, p cos(e)^m cos(m b) and p cos(e)^m sin(m b) to the next two for m = 1, then for 2 and 3. That makes seven, and the eighth is silence. No head goes into them, and how loud they are as a whole doesn't matter, as they are set against `parts`, but the four starts must be right beside one another. Three parts a start (up to m = 2) work too. `parts` stay as they are: they set the loudness and are played where `late.wasm` or the `heads/turn-` files can't be had. Where the entry has `around` as well, each sound's own answer is made from `dirs` too, and turns with the rest.
- A game that makes a new world for each place unplugs the old one's ears when it is over: `world.ears?.disconnect()`. They then stop and give back their memory.
- Beside `dirs` a room may have `lean`: how many places across and along, then for each place, row by row from -x -z, how much more of the first 40 ms comes from ahead (-z) than behind and from the right (+x) than the left, in fiftieths. By a wall or near an end that is 3 to 5 dB, and it is what tells you which way a big place goes on. It needs no setting. A long low passage hardly leans, which is as it should be.
- `full` is how many decibels the seven channels want on top once they are made into ears, room by room: .5 on average over the Listener's 29, 1.0 in the smallest. Without it (2.72) such rooms come out that much too quiet.
- A whole walk through Follow the Listener's opening with every room by direction takes about a quarter more computing than with `parts` alone (`realism/undercroft.cjs GAME 42 --live`, 2.72). Only rooms that are awake cost anything.
- All such rooms are added up, turned, and made into two ears once, with the filters in `heads/turn-H3.bin`. `setLight(true)` takes five channels in place of seven, and a room heard only through a doorway takes one. `PBWorld.create(ctx, {turn: false})` plays `parts` everywhere.


- `open: 'courtyard'`: walls all round and no roof. The wall echoes come from each side. A deep, narrow yard rings a little, less than a room as large. A wide one rings longer, because sound flies low from wall to wall, but faintly: since 2.21 a hard yard 30 m across rings for about two seconds. `secs` holds it to a length of your own.
- `open: 'street'`: walls along the two long sides, open at the ends. Echoes come from left and right as you walk down it.
- `open: 'wood'`: a soft wash from the trunks and leaves, no walls. `trees` is how many stand in a square metre (.18), `trunk` how thick they are in metres (.18).

```js
yard: {x: [-10, 10], z: [4, 24], high: 12, open: 'courtyard', wall: 'brick', floor: 'grit'}
```

`high` is how tall the walls are, and matters. `secs` and `wet` work as they do indoors.

A place at least 7 times as long as it is wide and high carries sound along its walls, so somebody far down a tunnel is louder than they would be in a hall.

A side can be made of something else than `wall`, or be open: `ends: {front: true, left: 'glass'}`. `front` is the end at the least z, `back` at the most, `left` at the least x, `right` at the most. An open side sends nothing back, to a click or a voice, and an untraced room rings shorter for it (since 2.49). It is for a place that stops there, such as an underpass on a street nobody can walk into. Where people can walk on, use a room beyond it and a door or a gap.

A doorway that stands open lets some of a room's own echo out as well as into the next room (since 2.49): 1.5 to 3 dB in a small hard room, hardly anything in a big soft one. So opening a door is heard in the room itself, and you need not make a room softer to allow for its doorways.

**A game that has its own way of facing** (its own `World` in place of ours) gives `turned(h,ahead,snap)` since 2.57, not `face(h)`: `PB3D.heading(ctx,h,ahead,snap)`. Without `ahead` the walls turn late.

**A game that keeps its own sounds** and only borrows the rooms (`room(r).take(...)`, `rings(busy, true)`) must say each turn what is sounding, or the room next door is taken for silent and switched off, and a hall behind a half-open door sounds like a cupboard: `world.playing([{home, x, z, g, send, mine}])` before `rings`. `home` is the room the sound is in, `g` how loud it is at a metre, `send` how much of it goes to that room, (or `sends`, a Map from rooms to gains of your own; if those already hold how loud the sound is, `g` is 1), `mine: true` the player's own. Say where it is: in a soft room most of what reaches the next one goes straight through the doorway (left out, the middle of the room is taken). Hand over the same object for the same sound each turn and the sums are kept. A list of nothing is fine when nothing sounds. The engine warns once in the console if rooms are rung and no list was given (since 2.50).

An opening also lets a room fall silent sooner, as long as what is beyond it doesn't ring on as long itself: a hard little room open on a big soft one rings half as long as shut. A room with `secs` or `lasts` rings as long as you say. A door or a curtain does the same for as far as it stands open, once it has come to rest: the new ring is worked out over the next half second or so, and what was ringing dies away as it was. `world.door` is all it takes, or `space.door` with `frame` going on.

## Upstairs and down

Give a sound `storey: 1` and it is on the floor above, over the point `x, z` of the map you already have. `-1` is the floor beneath. The map stays flat: nothing else needs to change.

```js
world.play('boot', {x: 2, z: -3, storey: 1, impact: true});    // somebody walking overhead
world.play(line, {follow: guard, storey: 1});                  // and talking
world.load({rooms: {hall: {…, above: 'wood'}}, stairs: [{x: -3, z: -4, w: 1.2, top: {x: -3, z: -1}}], …});
```

- `impact: true` is for anything that strikes the floor: footsteps, a dropped cup, furniture. On boards it comes through as a thud, on stone as a fainter and duller one, and on carpet only the bass does. `impact: 'hard'` is for metal on stone, a steel heel or a dropped tool: there the knock itself comes through. The thud of the floor itself is added, however little of it your recording has (from 2.51): don't put one in the recording. Without it a sound is in the air up there, and comes through faint and muffled.
- `round: true` is for anything that sounds all ways: footsteps, bells, drips, engines, falling things. A room's sound is its answer to a mouth, which throws little treble behind it, so without this a bell gets the dull answer of a voice. It adds 1 dB at 500 Hz, 2.5 at 2 kHz and 4 at 4 kHz to the room's sound (.3, 1 and 3 in a traced room, from 2.51) and leaves the bell itself alone. Leave it off voices, radios and whistles. `world.step` has it on. It is for the ears only: guards hear as before. Since 2.55 the walls answer it in full as well, and a sound without `round` or `facing` sends them 3.5 dB less at 4 kHz.
- `above` on a room says what the floor overhead is made of, and `below` the one under yours: `wood`, `stone` or `carpet`. Leave them out and the roof and the floor are used.
- `stairs` are where the storeys meet, and sound comes down them: `x, z` is the foot, `top` the head, `to: -1` for a flight that goes down. Without any, everything comes through the ceiling.
- **Climbing.** Set `s.storey` to anything between 0 and 1 for somebody on the stairs, .5 half way. Move `s.x` and `s.z` as well, and change nothing else as they arrive. Their footsteps fade out of the ceiling over the first few steps and come from the stairs after that.
- **Guards hear it too**: `world.hears({x, z, storey: 1}, {from: {x, z, impact: true}})` is somebody upstairs listening to your footstep.
- Put footsteps and the voice of one person in separate sounds, as only the feet are `impact`.

A bare timber floor stops speech by about 45 dB and a concrete one by about 53 in a laboratory, which would leave a game with silence, so ours let more through. How a footstep comes through is drawn from the ratings of such floors, not from a recording, and nobody has judged it by ear.

## Somebody to follow

`guide: true` on a sound makes it something to walk towards. It comes from the way you would go on foot to reach it, a couple of metres ahead: down the middle of the next doorway, round the pillar, to the foot of the stairs. It never comes from the wall it happens to be behind. It keeps to one way until another is a metre shorter, slides round corners, and never changes by more than 1.5 dB at once. If you call `space.lead` yourself, pass the same object for the voice every time: that is where it remembers its way.

```js
world.play('clicks', {follow: listener, guide: true, clear: true});
```

- Each corner between you still takes something off, so you hear it open up as you round one. It is never lost, however far off it is.
- When you can see each other it is an ordinary voice, at its true place.
- It leads through shut doors too, so the player hears which one to open. `pass: false` on a door or a gap says nobody can go that way.
- With `storey` on the sound it leads to the foot of the nearest way up, then up the flight, then on. While the player is climbing, set the sound's `storey` to how much of the climb is left; the maps can change over anywhere on the stairs. It gets some dB quieter or louder as you step off, when the walls up there start to count.
- Guards don't follow it. `hears` still gives them the truth.

In `tests/follow.cjs` a walker who can't see goes towards the voice and does nothing else, wrong by up to 20 degrees each time. They reach an ordinary voice from 26 of 75 hidden places, and one with `guide` from 74 or all 75. In `tests/climb.cjs` they start a floor below, and find it 60 times out of 60.

## Clicks that show you the room

```js
world.click();                                    // the player's own tongue click
world.click({x: 4, z: -6, facing: 0, guide: true, clear: true});   // somebody else's
```

One click brings back one answer from each surface in plain view: from where it really is, at its own time, with what it is made of taken off. It returns `{sound, answers}`, nearest and loudest first, each with `x`, `z`, `len` (there and back, in metres), `wait` in seconds and `mat`, so a lesson can ask "which side is the wall?" and know.

- An open doorway is not silent. The wall on either side still answers, about 14 dB weaker and duller, and whatever is through it answers later. A door easing open goes from one to the other.
- Cloth sends back about 13 dB less than plaster. A room with `dead: true` sends back nothing.
- The player's click goes where they face, so turning to a wall makes it louder.
- The ceiling answers too (since 2.82), at its real height: a low one makes a click full and close, a high one lets it go. It comes last in `answers`, with `over: true` and `ax: 'y'`, and it isn't brought up as a wall beside you is, so the walls sound as they did. Under the open sky, and in a room with a dome, there is none.
- A `round` room gathers its answers: up to 10 dB louder in the middle, from both sides at once. Under the middle of one of the `domes` a click comes straight back down.
- What the room does afterwards is still there, underneath, and tells its size.

You hear one click, whose sound changes because of what is around you, and never a click and then a copy of it. (The first version made the answers later and louder than life. Harry: "it sounds like a bad delay effect".) So each answer comes at its real time, a few thousandths of a second for a wall in reach, is spread out as a rough wall spreads it, is warmer than the click, and stays under it. A wall close by makes the click fuller and firmer, a doorway hollow, open space thin.

`easy` is one setting for the whole thing: 0 as in life, 1, where it starts, as clear as it gets while staying one click. Harry picked 1 by ear out of .3, .6 and 1. Each part can be set by itself:

| | at 1 | what it does |
|---|---|---|
| `lift` | 14 dB (4 for somebody else's click) | answers louder. Only those within about 30 thousandths of a second: walls further off, which could stand apart, stay as in life |
| `self` | 3 dB | the player's own click quieter |
| `ring` | 2.5 | how much of the click goes into the room, which is what tells its size |
| `stretch` | 1 | times longer that every answer waits. Leave it at 1: anything more pulls them loose |
| `dip` | 0 dB | everything else quieter around 4 kHz until the last answer is in |

A wall beside the player is brought up towards one they face, which in life is easier to hear. In a small room, where answers add up, all of them together are held under the click, and so are those of somebody else's click. The direction is never touched.

The later an answer comes, the quieter it has to be to stay part of the click. So each is held to a line, both measured by their loudest thousandth of a second: 3 dB under the click up to 6 thousandths late, 7 at 9, 11 at 12, 14 at 15, 20 at 20, 25 at 30, 36 from 60 on. None of the player's own is ever turned down below what it is in life. That means a wall more than about 3 metres off can hardly be heard in a click, as for most people in life, so don't build a lesson on one. `tests/apart.cjs` checks it.

Somebody else's click is as loud whichever way they face, at `easy: 1`. In life it would be drowned by its own echoes when they face away, which is no use to follow.

`skill` is how good the clicker is: 1 is a blind expert's click, sharp and high, 0 a beginner's, longer, lower and 10 dB quieter. The player starts at 0, everybody else at 1. `sound` puts a recording in its place. `PBWorld.tongue(ctx, skill)` gives the click by itself.

Leave about a second between clicks. Guards hear it only if you ask `world.hears` as for any other sound.

To teach it: one big bare wall within two metres, there and then gone, in a plain room and not a dead one. Then which side it is on, then doorways and the size of rooms. Leave posts, and hard against soft, for later. The figures are in `realism/PAPERS.md`; checked in `tests/click.cjs` and `tests/faces.cjs`, not yet by ear.

## Rain

Rain lets a blind person hear the shape of a place all at once: the path, the hedge, the car, the roof overhead. `rain.js` (load it after `world.js`) does this from the map you already have.

```js
const rain = PBRain.fall(world, {hard: .5});   // 0 none, .2 a few drops, .5 steady, 1 a downpour
rain.set(.9); rain.stop();                     // it moves with the player and into the next map by itself
```

- It falls on every `open` place, on whatever floor, patch or prop is there. What you pass near comes forward and what is under your own feet drops back, more so the higher `push` is.
- Surfaces with a sound of their own: stone, grit, earth, wood, leaves, metal, glass, cloth, tile and water. `top: 'metal'` on a prop says what its top is made of if that differs. `leaves` is a new material, for hedges.
- **Under a roof.** `top: 'metal'` on a room says there is sky above it and what its roof is made of. You hear the rain overhead inside: loud under tin, canvas or glass, faint under tiles, nothing under stone. Leave it out and the room is silent, as a cellar is. Other rooms hear the rain through any door that leads outside.
- `dry: true` on an open place or a prop keeps the rain off it, for a bandstand or a bridge. A dry patch in the rain is heard as a gap.
- **It covers footsteps.** Guards out in the rain, or under a tin roof, hear less. Steady rain roughly halves how far off they hear you. `cover: 0` turns that off.
- A line with `clear: true` is given room above the rain like anything else.

How each surface is coloured comes from 41 recordings of real rain (realism/rain.py), though water and wood rest on one each. How loud they are beside one another is our judgement, not a measurement. It uses at most ten sounds, six on a slow phone, without echoes of their own. The first shower on a surface takes a tenth of a second or so to make, up to about half a second on tin, so call `PBRain.patter(ctx, 'metal', 1)` while loading if that matters (0 a few drops, 1 steady, 2 a downpour).

Metres. x is right, z is towards you, north is -z. Heading 0 faces north and positive turns right. Rooms that share a side need a door to join them; rooms that overlap are one space, which is how to make an L.

Materials: stone, brick, concrete, tile, metal, glass, wood, plaster, earth, grit, cloth, carpet, books, water, or your own `{soak: [bass, middle, treble], stop: [dB, dB, dB], rough: 0 to 1}`. A room can also take `secs` (how long it rings) and `wet` (how loudly) to overrule the sums.

**What walls stop, from 2.48.** At `barriers` 0 a wall, floor or shut door stops what real ones were measured to, at 250 Hz, 1 kHz and 4 kHz: stone 45 58 63, brick 44 57 61, concrete and tile 42 56 62, plaster (board on studs) 31 44 52, wood (thin boards) 15 24 27, glass (a window pane) 23 29 27, metal (sheet) 20 30 32, a shut wooden door 19 20 21, an old floor of joists with a plain ceiling 23 40 47, of concrete 42 56 62. A voice at one metre is about 60 dB, so behind stone there is nothing left to hear: somebody in the next room is heard by way of the doorways, and is in the room next to a boarded wall but not a stone one. From `barriers` 1 up the old, much lower figures hold, made so that you know somebody is there. A game that moves to 2.48 at 0 has to try its guards and its speech again: give a place a door, a gap or a thin wall where somebody must be heard. Your own `{stop: [...]}` is used as it stands at every setting. Sounds that aren't loops start at least 12 ms after they are asked for, as some lost their first instant.

A room can have small sounds of its own that no sum would give it, such as cups that rattle on a shelf when something is hit: `extra: {name: 'cups', add: (rate, left, right) => [left2, right2]}`. `add` is given the room's ring, to set levels by, and gives back only what is to be added, as long as it likes. Give it another `name` when what it adds changes, because rings are kept by name. (Until 2.38 games changed `tail` or `conv.buffer` themselves. Those now hold only part of a ring, so use `extra`.) `lasts: [nine seconds, 62 Hz to 16 kHz]` sets exactly how long a room rings, with no stretching.

| Call | What it does |
|---|---|
| `world.frame(dt)` | Once per frame |
| `world.listener(x, z, h)` | Where the player is and faces |
| `world.amount(kind, g)` | How much of any room the sounds of one kind get, 1 at first. Give the sounds `kind: 'ball'` in `play`. It glides, so it can follow the game |
| `s = world.play(sound, {x, z, y, g, ref, loop, rate, delay, fade, follow, facing, loud, masks, plain, width, wet, echo, travel, clear, keep, clip})` | **The one way to make a sound.** Move it with `s.x`, `s.z`, or give `follow`, anything with x and z. `s.volume(g)`, `s.stop(fade)`, `s.ended`, `s.onend` |
| `world.step(side, sound, o)`, `world.mine(sound, {x, y, z})` | The player's own foot (beneath them) and body. They set off the room like anything else |
| `world.outside(sound, {g, loop, clear})` | Only for what is outside the world: music, a narrator, the player's own earpiece. `play(…, {flat: true})` is the same |
| `world.door(id, open, secs)` | 0 shut, 1 open |
| `world.at(x, z)`, `world.ground(x, z)`, `world.clear(x, z)` | The room, the floor material, and whether a body fits |
| `world.people = [guard, ...]` | Whoever can stand between the player and a sound: anything with `x` and `z` that you keep moving, such as what a guard's sounds `follow`. From 2.68 one who passes in between takes 1 to 2 dB off a sound at 1 kHz and 3 to 5 at 4 kHz, more the nearer they are to you or to it, and never off their own. `high` is how tall, 1.75 m if left out. Set it after `load`, which empties it |
| `world.hears({x, z}, {from: {x, z}, loud})` | `{level, noise, heard, from}` for a guard. `from` is where it seemed to come from, often a doorway |
| `world.path(source, listener)` | `{d, x, z, occ, shut}` |
| `world.setLight(true)` | Fewer echoes and sounds at once. Happens by itself if the phone falls behind |
| `world.setPush(v)` | How far past life everything goes: 0 as it is, 1 the default, 2 extreme |

- `g` is loudness at one metre (`ref: 3` moves that to three metres, for big things).
- `loud` is the distance in metres at which a sound can only just be heard outdoors in quiet. A careful step is about 2, a dropped tray 25. `masks: true` makes a playing sound cover for others.
- `facing` is a heading, or `'follow'` for whatever way the thing it follows is `facing`. Everything that isn't `round` sends 1.5 dB less into the room, as a mouth does (from 2.50 with `facing` only, from 2.71 with or without), so words stand clearer. Use it for voices. A voice turned away from you is quieter and duller, and the wall it faces answers more brightly than the voice itself. That can cost a line 6 dB. If the player must catch the words, `turned: .5` halves it, and 0 leaves only the walls. `plain: true` keeps enough treble for words you must follow, and still says which way and how far.
- An echoing room gives you away: a step on stone in a big church carries further than the same step in a carpeted cell.
- Record without playing in real time: use an OfflineAudioContext and call `frame` from `ctx.suspend(t)`. `tests/world.html` does it.

## Strange places

Real effects, exaggerated by `push` like everything else. Guards are fooled by them too, because `hears` uses the same sums.

| In the scene | What it does |
|---|---|
| room `dead: true` | No echo at all. Nothing comes back, not even from your own feet |
| room `tank: true`, or `[bass, middle, treble]` seconds | Rings for a quarter of a minute and fills up with whatever you do. Costs less than an ordinary church. At `push: 1` it is held up to 6 dB lower than it would be (2.43), as traced stone rooms are |
| room `carry: 1` | Still water on a cold night: a voice 200 m off is small, clear and dry. `-1` is a hot day, when it can't be heard. `world.carry(room, v)` changes it as you go |
| `curves: [{x, z, r}]` | A whispering wall. Within a metre of it, whoever is against it anywhere else is close, and so are you to them. Give the room `round: true` so its walls are where the curve is |
| `domes: [{x, z, r}]` | What is said at one spot lands at the same distance on the other side of the middle |
| `dishes: [{x, z, h, wide}]` | A listening dish. Stand on the spot: far things in line with `h` come close, and the rest drops away |
| `answers: [{id, kind: 'pipe', x, z, length, wide, block}]` | A long narrow pipe. A tap comes back as a falling whistle. The wider its mouth, the louder. `world.answer(id, {block: 12})` when somebody is 12 m along it |
| `answers: [{kind: 'stairs', x, z, steps}]` | A clap comes back as a chirp |
| `answers: [{kind: 'cliff', x, z, far}]` | A plain, separate echo, `far` metres beyond that point |
| `world.dive(1)` | Head under water: no left or right, and the air is a murmur. Sounds with `under: 1` are clear. `dive(0)` comes up |
| room `flutter: .9` | The metallic brrr of a clap between two hard walls. Off unless you ask. It lands on every voice and footstep in the room as an even buzz, so keep it for a place that is about that sound |
| `play(…, {hum: {hz: 110, along: 'x', from: 0}})` | A steady note with quiet lines in it, half a wavelength apart, to walk along |
| `PBWorld.wire(ctx, 400)` | A looped sound of wind in a wire. 130 is a bottle |
| `rule: (arrival, source, ear) => {}` | Your own rule. Change `arrival.air.loss` (dB in three bands), `.gain` (as if this many metres away), or push to `.more` |

- Clap or tap with `world.mine(sound, {echo: 2})` to bring the first echoes forward.
- Sound across a lake really takes time: `world.path(...).d / 343` seconds. The engine doesn't delay it, so delay the reply yourself.
- Loops don't set off pipes and stairs unless you say `answered: true`.
- **Making room for a line.** `clear: true` on the line, in the world or `outside` it, turns everything else down while it lasts, by just as much as it takes for the line to stand 6 dB above the rest where speech is (500 Hz to 4 kHz). It never takes off more than 10 dB, or 4 from the player's own feet, and gives it back within a second. In a quiet room nothing moves. `clear: 9` asks for more. A line behind a wall or far away stays as faint as it is: raise its own level if the player must catch it. `keep: true` on a sound leaves it alone, for the alarm that is meant to drown somebody out. Other lines are never turned down, and guards hear what they always did.
- If you play a node of your own and not a clip, tell the engine which clip is behind it: `clip: buffer`, with `delay`, `offset`, `rate` and `loop` if it has them. Without it the sound can neither be a clear line nor be turned down for one.
- For guards, pass `from: world.ear` when the sound is the player's, so being under water counts.

`PBSpace.Space` is the same sums with no sound, for tests: `node tests/world-paths.cjs`.

## How rooms sound, since version 2

- A room's late sound is worked out in nine octaves from its walls and from the air. Treble never outlasts the middle, whatever the materials say, and `push` makes big rooms longer, not brighter.
- `lasts: [nine seconds]` on a room, 63 Hz to 16 kHz, copies the decay of a real place. `out: [nine decibels]` says how much of each octave goes into the room; leave it alone for voices and steps.
- Close sounds have a gap before the room answers, far ones none, and the room's answer falls slowly with distance.
- Since 2.16 a room's own sound grows fuller in the bass within about a metre of a wall, and more so in a corner, as in life. Blind people find walls by it. It works on whatever is ringing, so give a room some steady sound of its own (`play` with `loop`) and the walls can be heard while standing still. Nothing to switch on.
- `still: true` (from 2.65) keeps a room's ring the same from one step to the next, as it was up to 2.64. In life it changes with every hand's width you move, and from 2.65 on it does here. For tests that hold one place against another.
- `barriers` (from 2.44) is the same dial for what stands in the way only: walls, doors, corners, stairs, distance and a turned back. `PBWorld.create(ctx, {push: 1, barriers: 0})` leaves the rooms' sound as it is and lets everything in the way be as in life. Left out, it goes with `push`. A game that works out its own hearing with `new PBSpace.Space(map, 1)` gives it there too: `new PBSpace.Space(map, 1, 0)`.
- `push: 0` is as in life, loudness of rooms included, and since 2.47 it is what a game should use. Then `wet` is 1 on every sound and room, `ref` is how strong a sound is a metre off, and nothing is turned down by hand: where a place rings too loud for speech, change the place. `new PBSpace.Space(map, 0, 0).rooms[i]` tells how it will be: `tone[4]` is how long it rings, and `1 / Math.sqrt(E[1])` how many metres off a voice is as loud as its echo. Older games use 1, where rooms are longer but quieter than life.
- Since 2.47 small rooms (under 150 cubic metres; from 2.70 under 500) play their own low notes, each strong in some places and gone in others, so the bass changes as you walk about. An untraced room next door sends its first echoes out through its doorway, its ring starts when it would in life, and what stands in front of an opening shades it.
- Since 2.47.1 a sound that starts at once sets its room ringing at once. Before, a room nobody had heard for a while (its ring and half a second) missed the first frame, so a lone click, step or latch had no ring at all.
- `PBWorld.version` names the engine. `realism/` scores it against measured rooms and lists what to do next. Take a new version only if its score is better.

- Since 2.10 no wall is the same all over: what it throws back changes as you move along it, and every room fades a little unevenly in its own way, worked out from its shape. `uneven` on a room says how much, 1 as it comes, 0 for bare concrete that is the same everywhere, 2 for a cluttered store. Since 2.18 a stronger setting no longer makes the walls brighter as well.

## Small fast things

A ball, an arrow, a bat. Move it every frame and pass `frame(dt)` the same time you moved it by: the engine aims a moving sound at where it is about to be, so it is heard where it is. Just after a bounce it is out for a frame or two, so play the bounce as a sound of its own, at the point of contact. `travel: 1` adds the rise and fall in pitch of something passing.

## Finding the player's ears

Everybody tells front from behind, and up from down, by the shape of their own ears. Since 2.16 the engine starts with a real person's, H3, in place of a dummy head: in two separate models people mix up front and behind less with it, by 8 to 11 in 100. A game that lacks `heads/H3.bin` falls back to the dummy. `PB3D.load(ctx, {profile: 0})` keeps the old sound, and `PB3D.fit(ctx, {profile: 0})` or `{profile: 8}` changes over while playing, so the two can be compared. `ears.js` lets a player choose between the best three by sound alone. The game does the talking, so it needs no screen. A game that asks for a head by number gets that head: 0 is the old dummy, 8 is H3, and only a game that names none gets the new one by itself.

```js
await PB3D.load(ctx, PBEars.saved());        // starts with what they chose last time
const t = await PBEars.find(ctx, {out});     // three rounds, each pair against each. Fetches two more heads, 1.4 MB
t.play(0); t.play(1);                        // footsteps go once round you to the right, then over your head, 9.6 s a lap
t.choose(1);                                 // which put them outside your head and in the right place? 0, 1, or null for can't tell
t.done; t.fit; t.cancel();                   // the answer is remembered and in use straight away
const q = PBEars.check(ctx, {out});          // in front or behind? Eight goes
q.play(); q.answer('front'); q.right; q.done;
```

Run `check` before and after `find`: if the score doesn't go up, say so, and let the player keep what they had. Copy `ears.js` and the whole `heads` folder as well as the usual five files. Not tried on people yet. In a model of 136 people these three do nearly as well between them as all twenty measured heads. A game that leaves all this out sounds the same as before.
