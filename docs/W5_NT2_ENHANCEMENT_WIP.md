# NT2 performance experiment — work in progress

Base: 4af8c3e0c8efee754de81dd1ec9fd28500d298ff (W5-C R3 vehicle integration).

Car profile experimental changes: 30 FPS target unchanged; pixel cap 1.1M → 1.0M, galaxy 12k → 15k, tree 8.5k → 11k, smaller point sizes, batched snowflake strokes. No measured performance or artistic gain is asserted. Balanced profile remains unchanged. W5-C audio assets and timeline are inherited.

Validation: JS syntax; galaxy and cadence regression; mock playback and interaction. These are not browser/GPU, audio, visual or in-vehicle validation.

Remaining: layered rendering redesign and visual review, browser natural playback and audio tests, square/wide and fallback coverage, exact deployed commit, in-car timing and 10 minute test. Do not treat this branch as vehicle-ready or release it as a finished version.
