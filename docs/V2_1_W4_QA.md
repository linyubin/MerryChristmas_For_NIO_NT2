# V2.1 Beta 1 Wave 4 — engineering acceptance and release gate

Date: 2026-12-18 (Asia/Shanghai). Source baseline W3: `ab930a60e5895361d068d433a9010b963c55e680`.
**Verdict: PARTIAL / browser + Owner + NT2 gates BLOCKED or NOT_RUN. Not release-approved.**
All baseline blobs were fetched at the immutable W3 SHA and verified against Git blob hashes before changes. No Pages setting, Alpha branch or PR base was changed.

## W4 changes
- Draw pacing: absolute deadline accumulator avoids 45 FPS falling to 30 or 24 FPS to 20 on 60 Hz RAF. Missed deadlines are skipped instead of replaying draws. Show time tracks visible wall time; effect integration capped separately. Hidden tabs reset timing. Frame p50/p95/max measured from CPU-side draw submission completion timestamps, not GPU presentation; bounded 360 intervals; pause, review and profile switches excluded/reset.
- Diagnostic build version, frame serial, cue, fired event keys, bounded pools, WebGL errors, stage and glass context-loss counts; actual profile/request separate. Review waits for nebula load and a real submitted render frame, supports deterministic ambient time. Seek does not reconstruct prior stochastic transients; natural playback remains a separate test.
- Replay resets gesture/event counters and pointer state; pointercancel/lostpointercapture no longer generate tap effects, binding guard prevents duplicated listeners; context-loss fallback clears pointer state, timing stats and trims sparks to Safe cap. Manual and auto LOD transitions clamp spark pools immediately. Reduced-motion particle time frozen. Small viewport writing width constrained.
- Canonical site/ → standalone build/check script; title and diagnostic version aligned. No new runtime or external asset dependencies. The provisional square-center / wide-left layout and aesthetic parameters from W3 remain intact (no owner selection or actual screenshot evidence); Car retains sampled blur.

## Reproducible evidence at this runtime
Runtime SHA256: site/app.js `7c30495e76a36b271e87da774611018f1c53c25f02674bf6edd0826297725df9`; index.html `301332218edb49ab14817db805a5d69f3fb3b035a1c5d8bc2c2c282f78b7721d`.

| Check | Result | Evidence / scope |
|---|---|---|
| JS syntax; standalone byte sync under defined inlining | PASS | `node --check site/app.js`; `node tools/build-standalone.mjs --check` |
| Galaxy | PASS | 5 LOD budgets, 3600 phase steps, 4096 deterministic samples, cue endpoints, 18 signature bounds |
| Projection | PASS | Actual extracted Canvas draw function, 3 simulated viewports, finite and expected positions |
| Writing | PASS | 2934 continuous layout samples, aspect and greeting clearance (not actual masks) |
| Festive | PASS | 5 budgets, 36,001 analytic samples through 600s, 30 capture geometries, 12 lane checks, 1040 ribbon samples |
| W4 cadence and cue regression | PASS | 12 target/refresh combinations 60/90/120 Hz × 24/30/45/60 FPS, bounded 360 samples, 12 cue boundaries; synthetic RAF |
| Full runtime mock | PASS | 22 seek checkpoints, render serial, terminal brush reuse, 38/45/60/600 ambient, simulated 30s natural timeline, pause/replay, pointer cancel and tap; 3,744,104 mocked draw calls; fake SVG paths, not artistic evidence |
| Production shaders native EGL | PASS | Actual program compilation/link; glass corner alpha 0 / center 194, refraction RGB changes [255,53,178] → [49,211,178], depth behind alpha 0 / front alpha 221; 3 GPU centroid vs CPU projection errors max 0.0022 px at 128×64. GL error 0; llvmpipe software driver, not WebGL/browser/device; [raw data](qa/w4-native-egl.json) |
| Chromium visual matrix, native playback, context loss, interaction, file:// | BLOCKED | Playwright browser binary absent; wrapper points to absent actual executable. Connected browser unavailable; cloud browser local URL yields unrelated HTTP 401. No screenshots or FPS claimed. [Block record](qa/w4-browser-blocked.json) |
| 12-angle ornament visibility, actual alpha-mask width, baseline A/B and aesthetic rating | NOT_RUN | Requires actual browser screenshots/recordings; 3-reader recognition and Owner/independent scoring pending |
| NT2 30 FPS / 10 min / network | NOT_RUN | Actual parked vehicle required. Desktop Car profile and simulated 600s schedules do not qualify. |
| Public deploy / URL / rollback execution | NOT_RUN | Owner approval and previous gates required; no deployment done. |

## Real browser handoff (run on a machine with Chromium and Git, no cloud or CI required)
From PR branch working tree after pulling final HEAD:

```sh
node --check site/app.js
node tools/build-standalone.mjs --check
for test in projection galaxy writing festive wave4; do node "tools/$test-regression.mjs" || exit 1; done
node tools/wave4-mock-runtime.mjs
# Linux with Mesa EGL/GLES shared libraries (supplement only):
python tools/shader-egl-qa.py
npm install --no-save --package-lock=false playwright
npx playwright install chromium
# In another terminal:
python -m http.server 8000
# Optional baseline in another terminal (frozen Alpha 3.2, not current Pages):
git worktree add --detach ../nio-alpha32 d5db609294bfc181203cd72d1042e749e59bc2aa
# cd ../nio-alpha32 && python -m http.server 8001
W4_BASELINE_URL=http://127.0.0.1:8001/ W4_SOAK_SECONDS=600 W4_VIDEO=1 node tools/wave4-browser-qa.mjs
```

Use `W4_CHROMIUM=/path/to/chrome` if using an installed Chromium; only use `W4_SOFTWARE_GL=1` as labeled software compatibility run. Run hardware with default settings for PC performance. Verify `report.json`, natural recordings, per-case failures, 12 angles and six dimensions; T01–T07 + Lite / Mobile-Safe. Test records are unique timestamped directories under qa-output/v2.1-beta1/<commit>/; preserve failed runs. The older visual-qa remains available (its Canvas position guard and layer tests are complementary). Actual browser scripts have been syntax-checked, **not executed past launch**; correct any harness defects with red evidence retained. Functional script status is not an aesthetic, PC GPU, vehicle or deployment approval. In particular, inspect alpha-mask coverage before/after writing and compare real depth visibility at different angles; separate reviewer ratings from numeric checks.

## Release checklist / rollback plan (not executed)
- Owner signs square-center versus square-left and aesthetic weights in dev spec: total >=4.0, each dimension >=3.5, no hard regressions. Independent reviewer needed. Car blur versus refraction remains a decision based on real NT2 profiling.
- Verify the exact candidate commit on PC and parked NT2. Car p50 <=36 ms / p95 <=50 ms, 10 min; High p50 <=20 ms / p95 <=33.3 ms. Observe actual visible fluidity plus diagnostics and sample counts; CPU submission interval is a proxy, not hardware presentation timestamp. Document any exception and get explicit Owner approval.
- After Owner confirms, capture current Pages source branch, exact deployed commit/version and published URL. Publish only approved candidate (prefer dedicated Pages branch) with synced root HTML and .nojekyll. Verify deployment job success, HTTP 200, version and query parameters after hard refresh, actual NT2 reachability. No unapproved merge or Pages change.
- Rollback if deployment fails, render faults, hard layout regression or vehicle failure: restore the pre-deploy Pages source or publish the preserved Alpha 3.2 artifact from its verified commit as a new commit; verify URL/version on reload. Keep history; no force-push or branch deletion. Alpha baseline SHA above is for comparison, verify actual deployed SHA before any switch.

B21-00/02/04/06/08/09/10 remain PARTIAL; B21-01/03/05/07 DONE_CODE. No task upgraded to VERIFIED absent mandatory evidence.
