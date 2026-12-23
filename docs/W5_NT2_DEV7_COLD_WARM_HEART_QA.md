# Dev7: first-play optimization and tree-to-heart

Base dev6: 6afccd4ce2d7a76c57023842e3bab473ff0a925a. Candidate standalone SHA-256 edfab9172930bd4fac87f79461f9e89c4bed1533d65fde0f1092d740fd1b8a67.

## Field feedback and changes
- Auto quality could enter balanced/car/lite, or fall from NT2 into car after two slow windows. On a near-square real browser, NT2 is preferred, including generic Android and unidentified hardware. Explicit NT2 and auto NT2 adapt pixel budget first (1.00/0.84/0.65) without lowering 15,800 tree particles; no NT2-to-lite drop. Software desktop without a vehicle/mobile hint retains the conservative fallback.
- The first tree interior atlas was constructed during the show (9,600 points); signature textures were painted at dock onset. NT2 now constructs these before playback, together with 332 tight brush chunks (~2.29 MB raw pixel allocation in test), static glow, violet and festive assets. NT2 writing blits complete chunks instead of painting every particle in live frames. A chunk can lag the pen slightly; final text remains complete.
- Glass no longer copies the live WebGL canvas or effects canvas into Canvas 2D on NT2. The lightweight layer and nebula still provide background sampling; no full-size per-frame blur on NT2. The tree underlay updates ~12.5/8.3/6.7 times/s by resolution tier; live particles remain on their own target 30 FPS cadence. Occlusion proxy uses 5,328 vertices instead of 11,880 on NT2. Quality tradeoff: reduced glass refraction detail and dynamic background underlay precision, not a claim of unchanged pixels.
- Reuse the exact existing tree position/color/size buffers and a single static 3D target buffer. A GPU uniform interpolation replaces the tree draw, instead of adding a heart pass. 15,800 reused in NT2, 2,400 in Canvas safe mode, zero extra heart particles. Background stars/galaxy are reduced; ornaments, ribbons, gifts and lettering recede during heart. Form (~1.1 s), hold and rotate, then return (~5.8 s total). Before tree completion, recognized gesture queues until 13 s. Existing audio, swipe fireworks and purple orbit apart from temporary heart focus are retained.

## Natural playback A/B (exact standalone candidate)
Chromium 159 SwiftShader on WSL, 1000×1100 CSS viewport, DPR 1.5; same synthetic NT2 user-agent, silent audio, sequential cold then replay for each. This is a software-rendered stress comparison with a small sample (not actual NT2 frame presentation). Candidate adapts to tier 2; baseline manual NT2 remains tier 0, so the measured gain includes reduced render resolution as well as code changes.

| Phase P95 draw-submit interval (ms) | dev6 first | dev7 first | dev6 replay | dev7 replay |
|---|---:|---:|---:|---:|
| Tree growth | 547.7 | 279.5 | 408.3 | 343.2 |
| Decoration | 1823.2 | 782.5 | 515.2 | 420.1 |
| Writing | 1190.5 | 595.1 | 1230.7 | 308.6 |
| Dock | 268.8 | 383.3 | 873.6 | 321.7 |

First-play grow/write improved ~49%/~50%; decoration ~57%; first dock had only one baseline sample and worsened, so no universal performance claim. First candidate warmup 271ms. Actual car FPS, loading-time impact, presentation, touch, audio and quality under thermal/network variation remain unverified. The field replay improvement is consistent with caching, not proven attributable to one cause. In software test deck decoration improved strongly on dev6 replay, writing did not; optimization addresses both lazy preparation and recurring cost. Natural playback 4/4 completed with no JS/GL errors, no new heart-only particles, screenshot at writing and heart/restoration reviewed.

## Reproducible checks
- deterministic galaxy, festive, projection, writing, profile, gesture and tree-to-heart volume regression; mock full timeline and mutually-exclusive interactions.
- `tools/nt2-dev7-cold-warm-qa.cjs` exact dev6 baseline supplied by NT2_BASELINE_HTML, candidate root; set NODE_PATH and NT2_CHROMIUM.
- `tools/nt2-heart-browser-qa.cjs` real DOM events (synthetic stroke) and visual checkpoints.
- No push/merge/production publication from this development step.
