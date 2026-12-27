# Started, not finished

Work begun after 1.5.1 on 27 December 2026 and stopped part-way. **None of it is in the game.** `patches/` holds the recorded code changes in order. They will not apply as they are: edits made in other ways and all the new recordings were not saved, and the lines named `nr_...` have no sound yet.

| Idea | What it does | Needs |
|---|---|---|
| A knock Charlie recognises | The chapel saves the gap between your two knocks (185 to 840 ms). At the final door you can knock again, and Charlie answers that rhythm. It never makes the choice for you. | New voice lines `nr_knock_*` and `nr_door_*` |
| Voices that move with the guards | In the Lantern House each call stays with the guard who made it, and a stone interrupts the right one. | New voice lines `nr_watch_*` |
| Whole footsteps | Steps cut from the recordings with the quiet heel kept before the louder sole. | Re-cut sounds from `pass10/steps.py` |
| Wet shoes | Each foot carries water onto a dry floor and dries separately. Carpet and grit dry it at once. | New sounds `sole_film*` and `sole_grate*` |
| Footsteps slider to zero | It stops at 10% today. Zero needs a warning beside it: you also stop hearing floor changes, and guards still hear you. | Code only |
| Ward scene | Mother's hand on his knee, remembered two ways. | New sounds `ward_knee` and `ward_bag` |
| Tunnel instructions | Finn responds to a bolt you have already thrown instead of explaining it. | New voice line `nr_pipes_done` |

The scripts `pass9/` that made the 1.5 sounds, and the tests written with them, were also not saved. The finished sounds are in `audio/`, and `rights/` lists their sources.
