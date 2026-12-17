# Alpha 3.2: renderer recovery and optical tuning

Baseline faac31139ebd53d4dd23bcbf8b2ed4200f33ae28. User screenshot 1864x949: dim/sparse fir, indistinct ornaments, dark glass. Screenshot alone cannot identify active renderer. Screenshot central tree ROI max RGB P95=50, P99=106 (8-bit; ROI x39–61%, y17–69%; descriptive, not color calibration).

## Root cause confirmed
OpenGL ES Mesa 3.2 (25.0.7-2), offscreen EGL: original particle vertex and fragment compile individually, link FAIL: declarations for uniform u_depthPass have mismatching precision qualifiers. Explicit mediump declaration on vertex side and matched varying precision: link PASS in isolated shader test. Original glass shader linked PASS. This defect can force High→Safe (34,000→2,400 tree points) while selector still displays requested High. The actual user's renderer remains to be confirmed via diagnostic info. GitHub Pages previous deploy completed, URL DNS unavailable in current environment.

## Changes
- Explicit uniform/varying precision in both programs. Particle stage premultipliedAlpha=true matches additive blend RGB stored with source alpha; glass pass stays straight-alpha (no blend).
- Show actual renderer/quality in settings, synchronize selector on fallback, retain requested profile in diagnostics and show fallback toast. QA now rejects silent fallback at initialization.
- Broader point sprite, profile-specific point size, larger brighter radial ornaments and corrected snowflake branch indexing. Depth proxy retained. Stronger refraction/specular highlights, sampled Canvas highlight fallback. These are initial parameter refinements, not visually approved.
- JS syntax and standalone consistency passed. Complete browser rendering and NT2 FPS not yet verified. Isolated EGL link and pixel checks on final shader should be recorded separately. Browser Chromium could not acquire WebGL context in this environment.
