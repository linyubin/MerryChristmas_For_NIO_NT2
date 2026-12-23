# Dev8 – tree-to-heart refinement

Field feedback: dev7 overall effect good on NT2; remove bright central plane, bring back colored small hearts, add lively heartbeat and changing hues. Dev7 source 1b434c2cdb5351cefb92dc9fe14513e2b7ef335e. Dev8 standalone SHA-256 938455314eb4d727c1d24fc2c0fb312b0baccf3d9d4baa2ed182593b1ea0c75f.

- Replace polar radial sampling (sin³ term concentrates points near x=0) with uniform projected-area rejection sampling inside the 3D implicit heart. Solve the front/back depth by bounded bisection at every sampled XY; preserve rounded volume.
- Equal-area stripe diagnostic in the central y band: center/adjacent density ratio dev7 2.641 (692 center / 524 across two side strips), dev8 1.098 (307 / 559). This is a static target-coordinate density metric, not a photometric measurement. Actual rendered screenshots confirm the bright seam is gone at the tested pose.
- Six satellite hearts, each using a deterministic share of the existing tree vertices, with randomized side ordering, size, color permutation, start delay, location, drift and yaw per gesture. Positions near the perimeter; final screenshot verifies six separately visible.
- Main heartbeat double pulse peaks ~5.25% scale, second ~2.8%; repeats every 1.36s while held. Pink/orchid/rose tint shifts smoothly. Reduced-motion setting suppresses pulse, yaw and flight drift. Return to tree after ~5.8s.
- No additional particle draw: NT2 13,825 main + 1,975 satellites = 15,800 existing tree particles. Six groups ~329 each; Canvas safe 2,100 + 300 = 2,400. One GPU draw and one static target buffer, 6 transform/6 color uniforms updated only during heart. Dev7 first-play optimizations retained. No changes to audio or non-heart gestures other than the existing transition focus.

## Verification
- All deterministic geometry/LOD/writing/gesture regressions passed, plus full mock runtime. Final browser tests verified WebGL/Canvas; peak at 2.48s pulse=1.0525128, six satellites, 0 extra particles; at 6s complete tree recovery; no JS/GL errors. Screenshots at 2.48, 3, 6 seconds.
- `tools/nt2-heart-perf-qa.cjs` exact SHA matched dev7 and dev8, fixed NT2 tier 0, 1000×1100, Chromium SwiftShader, silent audio, two short terminal interaction trials per build. Completed draw submissions / wall second: dev7 2.11, 2.73; dev8 2.57, 3.15. No slowdown observed in this noisy CPU-rendered fixture; not physical NT2 FPS, not proof of performance parity. Prewarm reported 238ms vs 307ms in that run (new target generation upfront).
- Actual car subjective visual acceptance and performance pending. No production changes or publication performed in this development round.
