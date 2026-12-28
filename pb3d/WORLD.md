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
| `world.setPush(v)` | How far past life everything goes: 0 as it is, 1 the default, 2 extreme |

- `g` is loudness at one metre (`ref: 3` moves that to three metres, for big things).
- `loud` is the distance in metres at which a sound can only just be heard outdoors in quiet. A careful step is about 2, a dropped tray 25. `masks: true` makes a playing sound cover for others.
- `facing` is a heading. A voice turned away from you is duller. `plain: true` keeps enough treble for words you must follow, and still says which way and how far.
- An echoing room gives you away: a step on stone in a big church carries further than the same step in a carpeted cell.
- Record without playing in real time: use an OfflineAudioContext and call `frame` from `ctx.suspend(t)`. `tests/world.html` does it.

`PBSpace.Space` is the same sums with no sound, for tests: `node tests/world-paths.cjs`.
