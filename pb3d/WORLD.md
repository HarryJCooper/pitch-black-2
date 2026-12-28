# One acoustic world for every sound

`pb3d/world.js` sits on top of `pb3d.js`. You describe rooms, doors and what they are made of. Every sound is a thing at a place, and what you hear is worked out from where it is and where you are. Guards ask the same question about you.

What it works out, for each sound:

- **Straight there**: direction, distance, and duller air further off.
- **Round corners and through doorways**: the shortest way round, how much each turn takes off, and where it seems to come from. A voice in the next room comes from the doorway, and slides to its true place as you come level with it.
- **Through walls and shut doors**: what the material lets past, mostly bass.
- **First echoes**: from the real walls round you. An open doorway is a gap in them.
- **The room**: size and materials decide how long bass, middle and treble ring on. Small tiled or metal rooms ring at a note. You hear the room you are in all round you, and other rooms through their doors. A sound from next door also sets off the room you are in.

```html
<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>
```
```js
const world = await PBWorld.create(ctx, {out, flat, bank: name => buffers[name], push: 1});
world.load({
  rooms: {
    nave:  {x: [-8, 8], z: [-30, 0], high: 14, wall: 'stone', floor: 'stone'},          // roof: as the walls unless you say
    porch: {x: [-2, 2], z: [0, 4], high: 3, wall: 'wood', floor: 'wood', full: .1},     // full: how furnished, 0 to about .3
    yard:  {x: [-10, 10], z: [4, 30], open: true, floor: 'grit'}},
  doors: [{id: 'west', a: 'nave', b: 'porch', x: 0, z: 0, w: 1.6, kind: 'door', open: 0, mat: 'wood'},   // kind: gap, door or curtain
          {id: 'arch', a: 'porch', b: 'yard', x: 0, z: 4, w: 1.2}],
  props: [{x: -4, z: -10, w: 1.4, d: 1.4, high: 9, mat: 'stone'}],                      // pillars, counters. Under 1.4 m, sound goes over
  patches: [{x: 0, z: -5, r: 1, floor: 'glass'}],
  listener: {x: 0, z: 2, h: 0}});
```

Metres. x is right, z is towards you, north is -z. Heading 0 faces north and positive turns right. Rooms that share a side need a door to join them; rooms that overlap are one space, which is how to make an L.

Materials: stone, brick, concrete, tile, metal, glass, wood, plaster, earth, grit, cloth, carpet, books, water, or your own `{soak: [bass, middle, treble], stop: [dB, dB, dB]}`. A room can also take `secs` (how long it rings) and `wet` (how loudly) to overrule the sums.

| Call | What it does |
|---|---|
| `world.frame(dt)` | Once per frame |
| `world.listener(x, z, h)` | Where the player is and faces |
| `s = world.play(sound, {x, z, y, g, ref, loop, rate, delay, fade, follow, facing, loud, masks, plain, width, wet, echo, travel})` | **The one way to make a sound.** Move it with `s.x`, `s.z`, or give `follow`, anything with x and z. `s.volume(g)`, `s.stop(fade)`, `s.ended`, `s.onend` |
| `world.step(side, sound, o)`, `world.mine(sound, {x, y, z})` | The player's own foot (beneath them) and body. They set off the room like anything else |
| `world.outside(sound, {g, loop})` | Only for what is outside the world: music, a narrator, the player's own earpiece. `play(…, {flat: true})` is the same |
| `world.door(id, open, secs)` | 0 shut, 1 open |
| `world.at(x, z)`, `world.ground(x, z)`, `world.clear(x, z)` | The room, the floor material, and whether a body fits |
| `world.hears({x, z}, {from: {x, z}, loud})` | `{level, noise, heard, from}` for a guard. `from` is where it seemed to come from, often a doorway |
| `world.path(source, listener)` | `{d, x, z, occ, shut}` |
| `world.setLight(true)` | Fewer echoes and sounds at once. Happens by itself if the phone falls behind |
| `world.setPush(v)` | How far past life everything goes: 0 as it is, 1 the default, 2 extreme |

- `g` is loudness at one metre (`ref: 3` moves that to three metres, for big things).
- `loud` is the distance in metres at which a sound can only just be heard outdoors in quiet. A careful step is about 2, a dropped tray 25. `masks: true` makes a playing sound cover for others.
- `facing` is a heading. A voice turned away from you is duller. `plain: true` keeps enough treble for words you must follow, and still says which way and how far.
- An echoing room gives you away: a step on stone in a big church carries further than the same step in a carpeted cell.
- Record without playing in real time: use an OfflineAudioContext and call `frame` from `ctx.suspend(t)`. `tests/world.html` does it.

## Strange places

Real effects, exaggerated by `push` like everything else. Guards are fooled by them too, because `hears` uses the same sums.

| In the scene | What it does |
|---|---|
| room `dead: true` | No echo at all. Nothing comes back, not even from your own feet |
| room `tank: true`, or `[bass, middle, treble]` seconds | Rings for a quarter of a minute and fills up with whatever you do. Costs less than an ordinary church |
| room `carry: 1` | Still water on a cold night: a voice 200 m off is small, clear and dry. `-1` is a hot day, when it can't be heard. `world.carry(room, v)` changes it as you go |
| `curves: [{x, z, r}]` | A whispering wall. Within a metre of it, whoever is against it anywhere else is close, and so are you to them. Give the room `round: true` so its walls are where the curve is |
| `domes: [{x, z, r}]` | What is said at one spot lands at the same distance on the other side of the middle |
| `dishes: [{x, z, h, wide}]` | A listening dish. Stand on the spot: far things in line with `h` come close, and the rest drops away |
| `answers: [{id, kind: 'pipe', x, z, length, wide, block}]` | A long narrow pipe. A tap comes back as a falling whistle. `world.answer(id, {block: 12})` when somebody is 12 m along it |
| `answers: [{kind: 'stairs', x, z, steps}]` | A clap comes back as a chirp |
| `answers: [{kind: 'cliff', x, z, far}]` | A plain, separate echo, `far` metres beyond that point |
| `world.dive(1)` | Head under water: no left or right, and the air is a murmur. Sounds with `under: 1` are clear. `dive(0)` comes up |
| room `flutter: .9` | The metallic brrr of a clap between two hard walls. Narrow hard passages do it by themselves. 0 turns it off |
| `play(…, {hum: {hz: 110, along: 'x', from: 0}})` | A steady note with quiet lines in it, half a wavelength apart, to walk along |
| `PBWorld.wire(ctx, 400)` | A looped sound of wind in a wire. 130 is a bottle |
| `rule: (arrival, source, ear) => {}` | Your own rule. Change `arrival.air.loss` (dB in three bands), `.gain` (as if this many metres away), or push to `.more` |

- Clap or tap with `world.mine(sound, {echo: 2})` to bring the first echoes forward.
- Sound across a lake really takes time: `world.path(...).d / 343` seconds. The engine doesn't delay it, so delay the reply yourself.
- Loops don't set off pipes and stairs unless you say `answered: true`.
- For guards, pass `from: world.ear` when the sound is the player's, so being under water counts.

`PBSpace.Space` is the same sums with no sound, for tests: `node tests/world-paths.cjs`.

## In episode 2

`pb3d/world-ep2.js` puts three chapters of the main game in this world: the Lantern House, the crypt and the bell passage. The other chapters use engine.js as before.

- A chapter calls `PB.acoustics.enter('nave-patrol')` and `PB.acoustics.leave()`. Its rooms are described under `PLACES`. Everything the chapter plays with `play` or `fx` is then heard through the rooms, so nothing else in it changes.
- Sounds keep the player's chosen 3D sound, one position each. Inside a chapter `PB.setRoom` is ignored, because the rooms ring by themselves.
- Speech and critical cues are softened by walls less than other sounds. The draught in the chase is never blocked.
- Long echoes are set with `rings(seconds)`, which states how long the room should be heard ringing. Keep the sizes well apart.
- While someone speaks, rooms and sounds that never stop step back. `clear` on a voice lifts its upper half by that many dB, for murmurs from right behind the player.
- To put one chapter back: set it to `false` in `CHAPTERS`. To try that without changing code: open the game with `?oldsound=crypt` (or `nave`, `bells`, `all`).
- If the world fails, the chapter goes on with the old sound.

**Cost.** This is an estimate. It has not been measured on an iPhone. The audio thread was held back to a share of one 2.1 GHz server core while a test player ran the chapters in Chrome:

| Share of the core | Lantern House | Crypt |
|---|---|---|
| 50% | keeps up | keeps up |
| 40% | keeps up (run again with the longer nave echo) | not run |
| 33% | slips once, by about a quarter of a second | keeps up |
| 25% | drops to the light version, then to the old sound | drops to the light version |

The 50% and 25% rows were run before the last trimming, so they err on the slow side. An iPhone SE (third generation) scores 2361 on one core in Geekbench 6, and a similar server chip about 1400, so the phone should have room to spare. Heat and Safari's own engine could change that. The limits are `RINGING` (two rooms at once), `LONGEST` (3.2 seconds of tail, or a room's own `longest`), and `keepUp()`: after about four seconds of the sound falling behind, only the room you are in rings; after four more, the old sound comes back until the game is reopened.
