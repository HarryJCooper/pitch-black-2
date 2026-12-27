# Late-act direction pass — C and D
Only `epic-part-c.js`, `epic-part-d.js`, and the local C QA driver are intended source changes. The local data.js contains placeholder audio aliases strictly for test; **do not integrate it**. New exact voice script is director-c-lines.json (12 new voiced beats).

## Examination Ward
- Two optional off-route rooms connected through traversable corridors: an unlisted recording booth and maintenance bypass. Distinct physical sources and quieter doorway leakage; map occlusion applies. They are not required for the list/fight/hatch outcome.
- Approach, press Interact or face and hold Listen; locomotion is free before and after each. Main exam panel requires deliberate Listen, not automatically entering a puzzle when walking nearby.
- Witness recording establishes deliberately reordered alarm/water chronology, independent of the potentially dangerous names list. Its discovery changes the later dialogue. The maintenance lever opens a real shorter escape passage if player chooses stealth.
- Journal records each genuine discovery. Per-run flags reset on chapter start, independent of journal.
- Evidence playback has restrained, variable pauses and acoustic room contrast. Only the first correct response receives redundant spoken approval; later progress is confirmed by impact sounds rather than identical praise. Ambient mechanical layers gradually recede to expose the personal names scene. Original five recordings, choice, combat and fallback exit remain.

## Pressure Tunnels
- Every passage has a genuine lateral drainage recess accessible only through its aperture. Crouch/stand, directional motion and noise-reactive real guards are unchanged. The recess has actual quieter, close acoustic character and protects from hearing/interception; no forced detour.
- Toolbox contains an additional throwable bolt (real additional inventory rather than invulnerability); a second recess contains a hidden fugitive message. Both earned through actual movement + Inspect. Discovery journal records both; a spare bolt only affects that passage.
- Steam vent phases and patrol cadence differ more naturally; rising threat speed, safer recesses and useful diversions create changes in dynamics rather than repeated fights. Warden lines now originate from live patrol positions during movement.
- Controls remain physical Left/Right/Forward/Back/Crouch/Throw plus Inspect recess. Three-column layout recommended for small mobile screens.

## Broken Signal Tower
- Open free-roam relay deck creates contrast after confined tunnels. Main clockwork panel is reachable directly; player may explore two attached side rooms. The panel requires deliberate Interact/Listen to proceed.
- A hidden rope clamp reduces the real wind impulse and improves stabilization while stopped. An independent censored transmission can be discovered even when the tunnel capsule was left; it adds story evidence rather than duplicating capsule content. Both optional and journaled.
- Original relays and capsule bonus circuit retained; timing of reference pulses subtly varied while preserving accurate count and replay. Gust timing and intensity vary across the two real spans; safety clamp is useful but not compulsory.
- Parent QA integrates minimal updated epic-c-driver.js for actual walk steering/listening; D driver already handles goal.listen.

## Both finales
Hand route retains Charlie cooperation, catches, safe rail timing and character trust, with a quiet beat after the intimate revelation and ambient bells receding toward the ending. Run route keeps crane lanes and a fork, but the dispatch motor is now a fixed spatial source at the real parked pickup point; left lane contains actual crane sound. No altered canonical branch/epilogue or restored QTE combat.

## QA
Browser test tests/director-c-browser.cjs drives actual held keyboard movement and Interact, navigates map doorways, checks journal and consequences. Uses temporarily aliased existing raw assets for new voices (no listening quality claims). A successful Tower run already collected both optional discoveries and continued to ordinary relay, zero errors/falls; old Ward test exposed auto-trigger, now corrected and re-run. Pressure reached toolbox through actual new recess. Final integration must verify all chapters with newly rendered voices and subjective headphone listening.

Final pacing follow-up: test recordings exposed old 105s Pressure and 63s Ward entrance narration blocks. Pressure now starts motion following only controls/stakes, with emotional exchange in post-passage lull and incidental PA/guard/hint from the actual passage when safe. Ward now starts walking after spoken stakes and navigation; memory/official register voice comes when first examiner is reached, optional hint while in motion. Existing line identities retained, current files syntax checked. Targeted D retest proved intentional arrival and two discoveries; Pressure and Tower both route explorations likewise passed (placeholder voice audio only).
