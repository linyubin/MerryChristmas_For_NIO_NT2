# Dev9 – random satellites and six heartbeat cycles

Base dev8 b52290df9160568a093a2d3c32c1ab857073ec39; user confirmed on actual NT2, requested varied positions, 3–8 small hearts, inconsistent sizes and six heartbeats. Candidate standalone SHA-256 6cb2c5021bfbab5520d27eb7dfcb9fecb02c56ee5c37eb2f6132b6f1a274d7fb.

- Each new independent gesture draws a uniform random count 3–8; randomly phased continuous perimeter layout covers all four sides, with tangential/radial jitter, variable size (0.085–0.160 of the main target), 8 shuffled colors, launch order, bend, yaw and drift. Transient button regions avoided. No fixed six lanes.
- Eight static group IDs in the target buffer are mapped modulo the active count. All 1,975 satellite particles are reassigned without allocation or a further draw, leaving 13,825 main particles; still exactly 15,800 NT2 (2,400 safe). One GPU draw, 8 group transform/color uniforms maximum.
- Six double-peak pulse cycles, period 1.36s. The sixth peaks at 7.92s and 8.14s. End hold 9.16s, then 1.7s smooth return; entire effect 10.86s. No seventh beat during restoration. Reduced-motion unchanged.
- Equal-area 3D target sampling retained, center density ratio 1.098. Dev8 first-play and non-heart audio/animation settings unchanged.

## Verification
- 1,000 deterministic random layouts exercised every count 3..8: 159/161/161/163/178/178. All four edges and quadrants. Representative NT2 view projection sampled 197,500 satellite vertices across 100 full-flight layouts: zero off-screen centers. Minimum center separation 0.242 normalized units. This is a geometric check, not every viewport or every transient pose.
- Six double peaks, no seventh, hold and restore, no extra vertices, random locations/colors/sizes, projection, gesture, writing, galaxy, festive, NT2 profile and 22 mock timeline checkpoints passed.
- Final Chromium WebGL fixtures forcibly selected 3 and 8 satellites via a scoped seeded random source, plus Canvas safe 8. At 3s correct count; at 7.92s beat 6, pulse 1.05251 and heart still formed; at 11s restored. No JS/GL errors. Final 8-heart screenshot visually inspected for spacing/four sides. Prior layout also passed 8.14s second pulse.
- Actual NT2 subjective acceptance and real frame rate pending. No new particles/passes; no claim of measured frame-rate parity. No publication until authorized.
