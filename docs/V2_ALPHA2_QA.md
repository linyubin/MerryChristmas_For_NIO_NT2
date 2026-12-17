# V2.0 Alpha 2 QA / release gate

Parent: eb55ff62ac5f4b40aaab4c172ade2f58fa3f92a0

Implemented: WebGL inner fir depth proxy (not per-needle geometry); Canvas attenuation; LOD {"high":1944,"balanced":1728,"car":1296,"lite":864,"safe":648} preserves all 18 groups; high/balanced scene texture SDF shader; car/lite/safe sampled Canvas (blur, not optical refraction); gradient last resort. Background asset composition is approximate, not full DOM capture. Glass caps for 900x450 panel: {"high":[640,320],"balanced":[480,240],"car":[320,160],"lite":[240,120],"safe":[240,120]}. Brush atlas 1140x518, cached camera, control reveal and checkpoint API.

## Executed
- V8 JavaScript compilation: PASS (not node --check).
- Finite mesh 11880 vertices, budget and size cap checks: PASS.
- Playwright harness syntax compilation: PASS; not executed.

## Blockers
Actual browser/GLSL compilation, rendered evidence, complete natural playback, input/resize/context-loss regression and NT2 30 FPS: NOT_RUN. Initial mock harness lacked URLSearchParams; after adding a minimal shim, mock safe-mode initialization and frame execution passed. This was a test-environment limitation. Do not merge based on static checks. Run tools/visual-qa.mjs, inspect 42 screenshots and report.json; add full uninterrupted playback and physical device evidence. Review shader and fallback separately.

## Remote source recheck
- Standalone JS/CSS inclusion and V8 compilation: PASS.
- Mock DOM/Canvas safe-mode checkpoints: 0, 5.8, 10.5, 14, 17, 20, 23, 30, 20, 30 s: PASS. Mock SVG paths have fixed artificial length; these tests do not establish actual handwriting geometry or pixels.
- Mock atlas cursor at 23/30 s reached 2800/2800 artificial samples, rewind to 20 s reached 1407, then restored 2800; extra terminal frame repainted zero particles. Canvas sampling route reached; real Canvas API/rendering remains NOT_RUN.
