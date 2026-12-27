# Finale direction pass (scenes 8–10)
## Deliverable
- `finale.patch`: only original scenes 8/9/10 in game.js. Apply to dramatic-opening baseline/integration branch; no shared directory modified.
- `df-lines.json`: ten new exact voice lines, role and direction; centrally authored Qwen render required. My local data.js contains test-only aliases and must NOT be merged.
- `scene8.js`, `scene9.js`, `scene10.js`: separate scene block references; the final game.js patch is authoritative (scene10 received two small later cleanup updates).
## Direction
- **Lara:** threat from outside, quiet memory transposition via fire, close human coaching before actual exercises. All four attack/defence tutorial goals preserved. Repeated failure no longer replays the same long correction after every drill. Last line prepares for listening and character recognition after combat. No extra side exploration in a combat lesson.
- **Captain:** location and approach are communicated through moving boots and familiar whistle before speech. Controlled music/room volume before phase boundaries, spatial mercy consequence, original three free-moving phases and final grab unchanged. Retry checkpoints retain prior hits; repeated recovery no longer forces full taunt exchange after first fall. Music box and tune recognition get silence, final win has consequence rather than a duplicated strike.
- **Little brother:** breathing is heard in a quiet space before recognition. Finn interrupts, and tape competes with brother; the actual choice remains untimed and spoken in full. Charlie accuses at actual separation. Both existing independently interactive routes preserved; after reaching an exit, coda is a place rather than an additional auto-run. Whispered contradiction, quiet Mother and final heart. Ending record is still written after final line, both endings and credits intact. No resolution to identity/water/subject-three mystery.
## Tests
Headless actual Chromium / isolated HTTP server. New lines point to same-role existing FLAC slices only in local copy, so these are implementation/control flow checks, not actual new VO timing or listening verdict.
- `finale-combat.json`: 8→9→10, 61.7s with optional dialogue skips, zero errors/warnings/falls, successful movement/guard, evasion of charge/grab and two strikes, all three Captain phases and final free-moving grab.
- `finale-mercy.json`: 9→10, 39.0s, FREED=true injected for prior mercy; phase 3 foe count 7 (normal route 9), zero errors/warnings/falls.
- `finale-hand.json`: 10→title, 134.6s, hand=true, finished=true, catches and actual rail sections, zero errors/warnings/falls. This load preceded final minor quiet-whistle cue reintroduced from baseline and explicit heart preload; root final full-build test should cover actual final patch.
- `finale-run.json`: 10→title, 158.0s in game audio clock, hand=false, finished=true, all three crane lanes and dispatch movement; zero errors/warnings/falls.
- No integrated input driver changes; local `finale-driver.cjs` optionally injects FREED at START and records pbopening endings/escape rather than obsolete pbcommercial namespace.
- Node syntax check passed. No unrelated gameplay or shared asset edits.
