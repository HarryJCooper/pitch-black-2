# Third-pass B: physically consequential exploration
26 Dec 2026, isolated version; no changes to shared checkout, deployment or browser.

## Direction and evidence

This pass follows two concrete principles from the prior full-text research:
- Henry Jenkins, [Game Design as Narrative Architecture](https://electronicbookreview.com/publications/game-design-as-narrative-architecture/): a space should carry evidence and enact the story, and essential story information should survive freely chosen routes. Here the bureaucratic and hydraulic history is expressed through doors the player actually operates, actual spatial choices and later consequences, not another long explanatory recording.
- The earlier research memo's audio navigation synthesis: reliable cues and traversability must agree; ambiguity belongs to the mystery, not the control system. Gate state now changes both collision geometry and acoustic occlusion/rays/navigation fields at once. Audible side landmarks and consensual Interact remain, optional passage use never compulsory.

### Register of the Lost: a bureaucratic bargain
Original copied appeal and one-catch bypass preserved. If the original register is rubbed, the alarm and audit latch remain an audible consequence of extracting names. Leaving the drawer untouched now opens a physical staff passage directly from Pending dispatch into the lower stair; eliminates the previously duplicated audit-latch walk. Passage feels close, dry and hushed; an actual shutter sounds before the route becomes walkable. Names/appeal flags and later evidence stay unchanged. Neither route blocks the required inference.

### The Drowned Works: from enormous machine to hand-sized valve
Existing maintenance side discovery opens a real service grate between the little bypass room and intake gallery, with a quieter faster small pump as an optional nearby landmark. Behind it, smaller metallic grate room material contrasts the colossal pump gallery. Manual pressure advantage preserved; the huge intake stays the main route, and the public gallery is never shut. The register copy identifies the mechanical clack in Survey; not a hidden prerequisite. Explicit investigate and physical route choice still required.

### The Listening Chapel: action and consequence, not exposition
Outside door latch behavior is now physical. If both water branches were kept supplied, opening the practice-room release uncovers a low stone aisle between the lesson/bench/screen and a dry screen-side threshold. If all flow was diverted below, both passages stay closed to motion and sound, with water behind the threshold and a short intimate acknowledgement. All main chapel stages stay reachable by public stone aisle, and lesson clue still improves existing bearing exercise. No early hidden identities, no added mandatory dialogue/detour; journal discovery is the same genuine optional practice-room record.

## Implementation / QA

- Map wrappers delegate inside/clear/sight/route/sideRoute/zone to the current geometry, rebuilding a fresh bounded cache only when the new annex is physically unlocked. Closed collision and sound rays cannot leak; no teleport or global state mutation. Root acousticMap supports destination-keyed caching, so side route can share rather than double cache memory.
- Added three brief optional voice IDs in n3b-lines.json. All old voices preserved. Existing SFX only (all listed in need; fixed prior missing ns_pump_cavitation). New VO still requires central asset render/preload; test uses line placeholders for new IDs, actual existing data index/line definitions otherwise.
- `node --check epic-part-b.js` pass.
- `node tests/pass3-b-sim.cjs` PASS: four combinations (copy/leave, shared/lower water, no optional/all optional) across all three actual modules and current map/route/confirm helpers, with specific intentional gate exploration via normal turn/walk input. Asserted closed and opened collision+ray at actual coordinates; physically walked every open route; all three completed with zero errors, no auto-discovery on held Listen, no auto-exit, three genuine journal entries only when explored.
- `TAKE_GATE=0 node tests/pass3-b-sim.cjs` PASS: same four branches with unchanged default scripted route driver, proving new passages aren't necessary (and the default path intentionally may ignore them). 24 chapter simulations total. See tests/pass3-b-results.json and tests/pass3-b-default-route-results.json.
- VM uses mock voice duration based on word count, real control/map logic, no browser or actual binaural/occlusion audition. Timing in receipts is estimated mechanical rehearsal, not final real playtime. Real device/headphone/Blind player review remains necessary.
- Integration needs only epic-part-b.js plus three exact n3b VO definitions/assets. No changes to game.js, root driver, store keys or final branch architecture.
