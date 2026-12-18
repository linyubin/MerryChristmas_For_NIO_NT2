# Wave 2 — calligraphy implementation and QA

Runtime commits df096c2c37a9ca1341310fd771fbac46c17df26c and 06a2cb229b2a7a040ce0095c9afee08e461cf846. Alpha 3.2 Pages branch unchanged.

- 18–19.5s deterministic star-crown-to-pen gather; 19.5–25s incremental brush atlas plus same-stroke luminous trail; 25–26.3s alpha-mask-clipped gold sweep; 26.3–29s continuous two-word texture translation and uniform scale. Both word textures contain the exact existing particle geometry and original underline. This is group affine motion, not independent GPU physics. The old handwriting path is retained, not a new typeface. Word texture built once; terminal brush and word cache reused. Provisional normal layout auto = centered square signature / upper-left wide signature. Review overrides remain. Personal greeting position interpolated continuously; square camera reserves header space. High/balanced/car/lite/safe gather caps 180/120/76/44/28. Reduced-motion skips gather/trail motion/sweep. Existing glass renderer reused; optical refinement deferred to B21-06.

## Executed evidence
- V8 syntax check PASS; 19 full-source mock safe checkpoints through gather, write, sweep, morph, rewind and terminal cache reuse on first W2 commit: PASS (synthetic SVG path geometry, stub Canvas). Not actual pixel or performance evidence.
- 2934 continuous layout samples across 6 sizes and 3 variants on final runtime source; representative word bounds, aspect ratios, viewport and 24 square-camera/greeting checks PASS. Max per-frame movement 6.363 px in this synthetic test; min measured gap 16.380 px after greeting reservation. These do not establish actual SVG glyph clearance during the whole morph.
- Added tools/writing-regression.mjs and updated actual-browser harness; browser harness not executed. Actual browser SVG rendering, image mask equivalence, glass, live audio/gesture, natural playback, frame timing and NT2 remain NOT_RUN. No new shader source in W2; W1 shader compile/link gate remains open.
- Next: W3 B21-06/07/08; real baseline/visual review and owner approval pending. Do not merge or switch Pages to this development branch without approval.
