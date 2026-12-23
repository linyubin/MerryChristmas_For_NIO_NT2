# Wave 6 · NT2 gesture and detail view
Approved by Andy on 2026-12-23. Stable dev9 main remains untouched.
- Pinch after tree formation: 1–2.2x focal anchored view; two-finger pan bounded to the viewport, reset control, stationary UI. No greater render resolution; point footprints grow only modestly.
- Circle: fit a closed round stroke independently of heart; direction determines gold/violet orbital ring spin. V: two straight descending/ascending arms, either stroke order; transform tree into a mirrored, volumetric feathered light wing. Both morph and return; no extra tree particles, shared source/color/meta, static target buffers warmed before first use.
- At most one tree transform at once; suppress satellite clipping by smoothly returning to default composition during effects and retaining the user's previous zoom afterward. Existing heart/fireworks/hold/tap and reduced-motion behavior preserved.
- Multi-touch consumes its entire contact sequence; prevent stray tap/hold/swipe and browser page zoom. Reset on restart and view reset; controls stay screen-aligned.
- Test actual standalone entry, WebGL NT2 and Canvas fallback, circle CW/CCW/V/negative strokes, pinch expand/shrink/pan/cancel/reset and legacy heart; compare bounded particle counts, GL errors, frame cadence against dev9. Real NT2 FPS remains pending physical acceptance.
