# Opt-in physical SE3 sustained diagnostic
Native test-only change, not shipping gameplay behavior. No device/browser launched to prepare it, no shared files edited. Apply sustained-native.patch with patch -p1 at ~/Code/pitch-black-ios, then use the root's fresh controlled build/install pipeline. Native flag limited to Episode Two, nonpersistent WebKit data store so player's campaign unaffected.

When exact new build is installed and phone unlocked, root may explicitly launch:
    xcrun devicectl device process launch --device <verified-device> --terminate-existing --console --timeout 150 com.purplejam.pitchblack.episode2 --sustainedperf --profile=D1 --seconds=60

Use native/D1/D2; optional duration 60–90s (allow an extra 30s timeout for longer variant). One profile per launch; avoid repeated tests if phone warm or in use. Output JSON and native thermal poll lines every 5 seconds. Preserve log in exact versioned receipt folder and run:
    python3 /tmp/pb2-night-pass8-sustained/validate.py <log>
Incomplete logs, serious/critical thermal stop, user locking/backgrounding, interruption, source loss are NOT passes. Keep partial logs even if launch exits 0. No launch automated.

* 33s actual scene beginnings (Market → Ward → Market): actual voice and ambient source onset, normal prefetch and cache eviction, no time skipping.
* 60s sustained actual production audio engine and selected HRTF, 18 moving sources, ~30 genuine node retire/recreate, ~7 shared room replacements. Stress explicitly synthetic, not full gameplay.
* Audio clock vs elapsed, source presence and retirement, median/p95/p99/max frame times, >50ms frames, max unchanged clock, 5s snapshots engine-managed decoded/encoded/cache and HRTF counters. Game master -120dB, no system volume change or user preferences persistence.
* Native ProcessInfo thermal sampled across run. Abort for serious/critical, hidden/paused/stopped audio, wall deadline. Native thermal not inferred from frame rate. No claim of WebKit process memory/RSS or whole-device CPU. Engine bytes don't include room/HRTF retained buffers, system/implementation overhead. Short test cannot prove hour-long thermal, human localization, physical SPL, output/DAC underrun, or full game completion.
* Validator modest gates: completion, no errors, sound/voice <6s, actual scene peak decoded <200MiB, repeated scene <=2MiB retained decoded delta, stable clocks, sustained 18 source count/29+ rotations, p95 <=33.5ms, <1% stress frames >50ms, no serious thermal. Diagnostic scope only.

iOS arm64 SDK typecheck passed (existing WKUIDelegate near-match warning, deliberate nonawaiting thermal safety signal warning). node test.cjs executes exact injected JS with deterministic virtual scene/time/audio fixture, completes path, 30 replacements, seven room swaps, caught faults (hide, thermal abort, missing voice, source loss, frozen clock). Only actual updated iPhone launch establishes native performance.
