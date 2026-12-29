# How we compare with the best

Written 28 December 2026 at engine 2.7, and our own column brought up to 2.20 on 29 December. What others do comes from their own papers and documentation. We have not run their engines beside ours, so nothing here says that one sounds better than another. "Not found" means their pages that we read did not say.

| | Purple Jam 2.20 | liveRAZR (Oldenburg, 2025) | RoomAcoustiC++ (Surrey) | Steam Audio (Valve) | Meta Acoustic Ray Tracing |
|---|---|---|---|---|---|
| Runs on | A web page, phone included | A strong desktop processor | C++ library | Game engines | Game engines, headsets |
| Shape of places | Boxes, pillars, doorways, round rooms | Boxes | Any | Any | Any |
| First echoes | 18: once off each surface and twice off pairs, each with its own material, blocked where there is no wall | Three bounces | From the real shape | Traced rays, as many bounces as you pay for | Traced rays |
| Bending round corners | Within 1 dB of exact for one edge, opening or box. Several in a row are added up | Two in a row, solved together | Yes | Paths worked out beforehand | Yes |
| Late reverberation | One smooth stereo tail per room, matched to nine octaves | 12 to 24 directions | Yes, directions not found | Any direction, or one plain tail to save effort | Yes |
| Next-door rooms | Yes, through every doorway | No | Not found | Yes | Not found |
| Which way a voice faces | Averaged from measured men and women, for the voice and each wall | Measured | Yes | Yes | Not found |
| Your own ears | A choice of eight measured pairs, found by ear without a screen | Any set | Any set | Any set | Not found |
| Whispering galleries, focusing domes, lakes, tanks | Yes | Not found | Not found | Only as far as rays find them | Only as far as rays find them |
| Bass that swells as you near a wall, which blind people steer by | Yes, since 2.16 | Not looked for | Not looked for | Not looked for | Not looked for |
| Rain that lands on what the map says is there, so you can hear the place | Yes, since 2.18 | Not looked for | Not looked for | Not looked for | Not looked for |
| Footsteps overhead, through boards or stone, and down the stairs | Yes, since 2.20, from the published ratings of floors | Not looked for | Not looked for | Not looked for | Not looked for |
| Characters hear by the same sums | Yes | Not found | Not found | Not found | Not found |
| Checked against real rooms, published | Yes, this folder | Yes, with listeners | Not found | Not found | By others |

## Where we fall short, worst first

1. **Nobody has done a listening test on ours.** RAZR, which liveRAZR grew from, has been judged by groups of listeners against real rooms. Ours has been judged by numbers, and by Harry.
2. **Shapes.** Slanted walls, sloping roofs and odd furniture have to be made out of boxes.
3. **The tail has no direction of its own.** In a long corridor or beside an open side, real reverberation is stronger from one way. Ours is even all round, except for what comes through a doorway.
4. **Third and later bounces** are part of the smooth tail and not placed.
5. **Several obstacles in a row** are added up. Real doorways are still about 2.5 dB away from ours on average.
6. **Ears.** There are eight pairs to choose from, but nobody has yet shown that choosing helps on ours, and nobody can bring their own measurements.
7. **Low notes.** Small rooms boom at certain spots below about 200 Hz. Nobody in this table does it. In a 2026 test the Meta engine missed it entirely.

## Where we are ahead, as far as we could find

- It runs in a web page on a phone.
- The odd places are worked out, not recorded.
- What a guard can hear and what you can hear are the same sums.
- Its score against real recordings goes up or down in the open with every version.

## Sources

- liveRAZR: Forum Acusticum 2025. Facebook's comparison of real-time engines: listeners preferred a simple box of mirror images to a ray tracer about two times in three.
- RoomAcoustiC++: https://roomacousticpp.readthedocs.io/ and https://openresearch.surrey.ac.uk/permalink/44SUR_INST/15d8lgh/alma991016666102346
- Steam Audio: https://valvesoftware.github.io/steam-audio/doc/unreal/settings.html
- Meta: https://developers.meta.com/horizon/documentation/unity/meta-xr-acoustic-ray-tracing-unity-overview/
- The low notes test: https://dael.euracoustics.org/confs/fa2026/data/articles/000713.pdf
