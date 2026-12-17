# V2.0 Alpha 1 development and QA

Baseline: ade0c4ddd213ba0c96f901afefaea1e4badcf442

Delivered: single galaxy with continuous tilt and world-space lowering; analytic camera fit; layered fir and star; 1944 ornament particles in 3/6/9 bands sharing tree rotation; brush-area particle sampling and chronological reveal; 30 s timeline (tree 10.5 s, ornaments 14 s, text 17–23 s, docking 27 s). Rear attenuation is not true occlusion. Glass remains gradient approximation.

## Checks
- JS compiled via V8 Function constructor: PASS, not node --check.
- Camera analytical bounds: [{"aspect":0.75,"sc":1.9423796270239224,"y":0.15438174043264352,"top":0.82,"bottom":-0.5497153095171669,"half":0.68},{"aspect":0.8,"sc":2.0136878453568903,"y":0.12994570768225744,"top":0.82,"bottom":-0.6000000000000001,"half":0.6609037613218371},{"aspect":1,"sc":2.0136878453568903,"y":0.12994570768225744,"top":0.82,"bottom":-0.6000000000000001,"half":0.5287230090574697},{"aspect":1.25,"sc":2.0136878453568903,"y":0.12994570768225744,"top":0.82,"bottom":-0.6000000000000001,"half":0.4229784072459758},{"aspect":1.7777777777777777,"sc":2.0136878453568903,"y":0.12994570768225744,"top":0.82,"bottom":-0.6000000000000001,"half":0.2974066925948267},{"aspect":2.3333333333333335,"sc":2.0136878453568903,"y":0.12994570768225744,"top":0.82,"bottom":-0.6000000000000001,"half":0.22659557531034416}]
- Timeline boundaries: PASS. Heart span ratio 1.090: PASS.
- Browser/GLSL, Canvas rendering, screenshot, natural playback, gestures, device performance: NOT_RUN.

## Blockers before merge
Capture 0, 2.8, 4.3, 5.8, 8, 10.5, 14, 17, 20, 23, 27, 30 s in car/high/safe modes and square/wide layouts; record uninterrupted playback. Review silhouette, ground, three ornament bands, persistent text/docking. Validate real occlusion, implement refraction, optimize particle LOD, run interactions and NT2 parked 30 FPS target. Static checks do not establish visual acceptance.
