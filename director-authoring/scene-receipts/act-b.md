# Director pass B — Register, Works, Chapel

Source: isolated copy of `pitch-black-episode-2-dramatic-opening`; replacement module is `epic-part-b.js` here. No shared source or deployment edited. New voice manifest: `db-lines.json` (19 IDs, including short directional teacher cue).

## Register of the Lost
- Start with a closing door, one mechanical sound, a hushed interruption and recorded bureaucrat. Brisk navigational responses break up the slow realization; protagonist says the three names rather than treating the seal as a free-standing mini-game.
- The original dispatch seal actually releases the ledger drawer (shutter cue); the background beds duck to protect the two chime-group tests. Repeat replays actual seal, not just instructions.
- Audit alarm raises tension without obscuring the directional latch. The leave-vs-copy branch still works; copy route urgency has slightly quicker walking and a calm relief beat.
- Optional duplicate-desk alcove: distinct paper rustle, a clear invitation and local cue. Go where desired, press Interact close to the desk, hear unopened appeal, retain a copy regardless of whether the main ledger is left. Journal entry `register-copy` (`db_rx2`).

## The Drowned Works
- Protagonist connects the water machinery to the archive's register; tactile pump struggle and old civic instruction record are staged separately, with short practical cues and genuine moral branch.
- Background pump/flood levels transform during each mechanism; high/low pressure and split-flow cues remain protected. Counterweight release produces a dramatic drain and long hollow chamber, followed by a reflective beat instead of another block of narration.
- Optional maintenance alcove: follow quiet mechanical clack, explicitly Interact to read procedure and open return valve. Starts pump at 0.37 vs 0.27, reduces pressure decay and shortens required stable period; still requires manual fill/drain and branch valve control. Journal `works-bypass` (`db_wx2`).

## The Listening Chapel
- Transition from loud Works: near-silence, soft observation, then clear and intimate lesson voices. The existing character memory beat is given room; no rhythmic repetition of same gaps.
- Echo comparison uses a protected quiet room and Repeat replays actual pair. Bearing test replaces repeated long bureaucratic lesson phrase with one brief, actual spatial teacher call separated by listening gaps; Repeat temporarily pauses the call to give instructions.
- Private cylinder remains a player choice. If heard, the protagonist connects anonymous numbers to the earlier named ledger without revealing the later vault identity.
- Optional abandoned practice chamber: distinct faint clockwork tick, freely navigable side room. Hear former exit protocol, unsettling discovery and useful clue about false reflection. Earlier discovery modestly improves bearing tolerance; always records journal entry `chapel-practice` (`db_cx2`).

## Accessibility and QA
- Same mandatory goals/modes/keys and normal driver. No forced side objectives, teleportation, fixed route or modal trigger on merely passing a landmark. Side cue and route proxy quieten outside walking and never change main S.nav. Nearby short voiced prompt and Repeat guidance; explicit Interact required. All per-run side flags independent of journal persistence.
- Simulation uses existing real acoustic-map/navigation functions, original controls, estimated voice durations, both branches with optional discoveries off and on. Browser entry test is a local isolated copy only; temporary voice aliases exercise actual engine entry/control path but do not verify final new voice delivery. Central integration must use final db_* renders, not copied aliases.
