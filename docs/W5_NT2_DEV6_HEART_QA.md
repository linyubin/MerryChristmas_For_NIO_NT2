# NT2 Wave5 dev6 — volumetric gesture heart

Base: dev5 639be85fd99e4f6881fbcbcdf2865776487266e2. User feedback: more three-dimensional heart; several random small hearts of different colors flying outward.

- Large particle heart sampled over rounded front/back shells, rim and interior, with up to approximately 3.4 scene units of depth, baked color highlights and perspective yaw (up to 0.60 rad), forming, pulsing and dispersing. Temporary dimming of the tree and ornaments restores at effect expiry; no timeline changes.
- Each new gesture creates 5–7 distinct color trajectories with random order, size, delay, flight and slight yaw. Starts in center, scatters toward alternating sides over about 2 seconds, fades by 4.8s. Lower quality or competing spark activity reduces satellite count.
- Static GPU buffers, no repeated upload per activation; total heart plus existing sparks remains within the previous fx budget (640 NT2, 220 safe). Larger points and up to 7 additional draw calls can still affect fill-rate; actual NT2 performance is not established.
- No changes to audio, purple orbit, gesture classification or up-swipe fireworks.

## Evidence
- `node tools/nt2-heart-volume-regression.mjs`: verifies depth at six LOD values, 100 random layouts and color uniqueness, particle budgets with spark contention, reduced motion, expiration.
- `NODE_PATH=.qa-deps/node_modules NT2_CHROMIUM=/home/andy/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome node tools/nt2-heart-browser-qa.cjs`: Chromium SwiftShader WebGL 1 at 1000×1100 and Canvas 2D fallback, actual DOM pointer event path via synthetic closed-heart fixture, review checkpoints. Visual only, audio intentionally not served by the test HTTP server.
- Final screenshots at 1.25/2.2/3.0s were generated; 2.2s and 3.0s visually inspected. NT2 observed 450 main + 190 satellite particles (5 small hearts), safe 154 + 66 (3 small hearts). At 4.9s both zero. No page errors or GL errors. An earlier less-bright iteration had 7 small hearts on NT2, but final run randomly chose 5.
- Actual car touch and perceived depth, frame pacing and audio remain unverified. No publication or merge authorized by this feedback alone.
