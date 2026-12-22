# NT2 layered rendering dev4 — local test candidate

Base: PR #9 head 42990f7f0e679a3403f67c87bd558e30db13a9bc. R3 baseline 4af8c3e0c8efee754de81dd1ec9fd28500d298ff.
Build: 2.1-beta1-w5c-r3-nt2-layer-dev4.
No push, merge or deployment. Original R3 audition remains untouched.

## Scope
- NT2 auto recognition now selects the dedicated 30 FPS target; explicit Balanced / Car / Lite / Safe remain available.
- 1.25 M pixel cap, 17.5k galaxy and 15.8k live tree particles versus Balanced 1.8 M / 26k / 18k. Cached 384 px dust rotates with the arms and tilts into the floor; nine projected translucent branch tiers plus baked needle grain behind a separate deterministic 3D tree edge batch. Not a pre-rendered video. Real foreground particles retain gestures; low-frequency background textures are not individually displaced.
- Cached glow and snowflake stamps, capped low-resolution underlay, cached glass captures; auto degradation first reduces the underlay/capture cost, then pixel budget, then drops to Car/Lite. Explicit profiles remain fixed. Phase/profile buckets distinguish terminal draw-submit intervals from active cues. This is CPU-side draw timing, not presented-frame timing.
- Greeting waits for dock completion to avoid overlapping the full-size calligraphy. Existing W5-C R3 assets/timeline unchanged.

## Evidence, exact final source
- SHA256 site/app.js: c66a84b4ae64d4abf23807a79044032a9b1a69b0497c9bf0ab1b9e450d80a418
- SHA256 index.html: 53e9464ce8c2f85bb18f46b0078343ce988b7cd823ae141c0fc2b1fb85a933e4
- JavaScript syntax; build and consistency check; galaxy, cadence, festive, projection, writing, mock-runtime, 12-channel FFmpeg/mock-controller, NT2 profile/cue diagnostics: eight regression scripts passed.
- Actual Chromium 159 headless with SwiftShader, 1000x1100, DPR 1: NT2, Balanced, Car, Safe six checkpoints each passed; actual mouse tap and hold mutually exclusive, wish, greeting, 25s hidden and 30s visible, context loss -> Canvas passed. Synthetic inputs only. Screenshot A/B showed dev2 bands were visually unacceptable; dev3 softened them; dev4 has denser green/gold needle texture. Original defect (greeting overlapped writing at 25s) corrected. No real NT2 hardware check.
- Natural playback at 1000x1100 DPR 1.5, separate sequential runs with the same software GPU, real media clock. Results are functional evidence, one run per case, not device performance acceptance.

| Case | Start ready ms | Render px | Final actual profile | Recent p95 draw-submit ms | Result |
|---|---:|---|---|---:|---|
| baseline-balanced-stereo | 6562 | 1279×1407 | balanced | 1102.3 | PASS_NATURAL_FUNCTIONAL |
| nt2-stereo | 4953 | 1066×1173 | nt2 | 661.1 | PASS_NATURAL_FUNCTIONAL |
| nt2-online | 10945 | 1066×1173 | nt2 | 671.5 | PASS_NATURAL_FUNCTIONAL |
| nt2-auto | 3656 | 1066×1173 | lite | 570.1 | PASS_NATURAL_FUNCTIONAL |
| nt2-silent | 4170 | 1066×1173 | nt2 | 580.5 | PASS_NATURAL_FUNCTIONAL |

Baseline vs forced NT2 stereo final recent-window p95 was 1102.3 vs 661.1 ms (about 40% lower on this software renderer, neither meets 50 ms). Auto escalated reductions and ended Lite; no 30 FPS hardware claim. Mid-show media-clock differences sampled under 2.5 s; physical routing unknown. Online transport was reconstructed and media played, not proof of 7.1.4 speaker assignment. Silent initial attempt failed because the diagnostic snapshot still showed stereo after mode switching; retained first report, reran only the silent case while waiting for the actual kind, passed. No 10-minute vehicle soak.

## Reproduction
Serve repo root via local HTTP; install Playwright dev-only and point NT2_CHROMIUM to a Chromium binary. Use tools/nt2-browser-qa.cjs and tools/nt2-natural-qa.cjs (NT2_BASE_URL, NT2_BASELINE_URL, NT2_QA_OUT, NT2_SOFTWARE_GL=1 if required). Use NT2_CASES to select a natural case. The served browser must use the exact build above. The release zip is an HTTP static bundle, not a deployed URL. Use in parked vehicle only, record actual profile/renderer, version, phaseFrameIntervals, audio, and compare with fixed original balanced, not auto after a downgrade. Target 30 FPS and p95 <= 50 ms on actual NT2, then 10-minute soak. Stop if repeated UI stalls occur.
