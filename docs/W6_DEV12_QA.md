# Wave 6 · dev12 / Radiant Wings
User field feedback: dev11 circle failed again; remove the circle gesture, replace repeated wing flapping with a grand single unfolding and luminous radial particle burst.

## Design
- Circle has no trigger and never starts a ring effect. The circle template is kept only as a negative heart-recognition control; touch long-hold behavior remains unchanged.
- V reuses all tree vertices: 0–0.42 s gather, 0.42–1.52 s rapid eased unfurl, full open until 6.4 s; return to tree by 8.1 s with no flapping.
- Background rays: 72 angular lanes, golden-white and subtle violet motes, staggered outward-only launch speeds, thin luminous streaks on one quarter of points. GPU analytically animates a prewarmed static buffer; Canvas uses bounded line draws and cached point sprites. Fade by 6.4 s. Reduced motion suppresses the radial expansion.
- NT2 tree count remains 15,800; background rays max 5,250 in lieu of existing galaxy draw capacity; Canvas 2,400 tree and max 720 rays. At each frame retained galaxy + ray submissions <= baseline galaxy submissions. Larger streak footprints can affect fragment cost; there is no higher render-resolution request. Actual NT2 presented FPS is NOT_RUN.
- Heart, zoom, tap, hold, meteor, fireworks and audio paths preserved.

## Exact build
- index.html SHA256 beefb578c96506a149e7838a23a02905a6449cb8060ae4ce8ceb33d0a98aacbf
- site/app.js SHA256 2dd9556b8a0662e6127a78a5008529f00d1269f17055ed45c51d0f89c8977b03

## Evidence
- Standalone canonical check, JS syntax, ten regression scripts and 22 mock runtime checkpoints pass.
- 18 ordinary + 48 field-like synthetic circle paths ignored; old dev11 regression remains pinned to its historical source.
- Real Chromium software-rendered WebGL NT2 and Canvas safe mode: zero JS/GL errors. Both ignore sparse actual CDP touch circle after initial hold; true touch hold still fires exactly once; V, heart, pinch, restoration pass.
- NT2 screenshots show compressed luminous core at 0.42 s, burst and opening at 0.85 s, fully open at 1.52 s and stationary open behind radial trails at 2.655 s. No real vehicle camera/presented frame timing.
- See qa/w6-dev12/report.json and actual browser screenshots.
- Main stable dev9 and independent dev10/dev11 unchanged. Dev12 needs independent publish approval and physical test.
