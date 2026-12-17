# V2.0 Alpha 2 QA / release gate

Parent: eb55ff62ac5f4b40aaab4c172ade2f58fa3f92a0

Implemented: WebGL inner fir depth proxy (not per-needle geometry); Canvas attenuation; LOD {"high":1944,"balanced":1728,"car":1296,"lite":864,"safe":648} preserves all 18 groups; high/balanced scene texture SDF shader; car/lite/safe sampled Canvas (blur, not optical refraction); gradient last resort. Background asset composition is approximate, not full DOM capture. Glass caps for 900x450 panel: {"high":[640,320],"balanced":[480,240],"car":[320,160],"lite":[240,120],"safe":[240,120]}. Brush atlas 1140x518, cached camera, control reveal and checkpoint API.

## Executed
- V8 JavaScript compilation: PASS (not node --check).
- Finite mesh 11880 vertices, budget and size cap checks: PASS.
- Playwright harness syntax compilation: PASS; not executed.

## Blockers
Actual browser/GLSL compilation, rendered evidence, complete natural playback, input/resize/context-loss regression and NT2 30 FPS: NOT_RUN. Mock browser initialization was initially blocked by missing browser URLSearchParams in execution environment. Do not merge based on static checks. Run tools/visual-qa.mjs, inspect 42 screenshots and report.json; add full uninterrupted playback and physical device evidence. Review shader and fallback separately.
