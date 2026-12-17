# Agent development guidelines

## Product constraints
- Target NIO NT2 parked-vehicle browser first (near-square); support desktop without separate codebase.
- No external runtime dependencies or network-required visual assets unless explicitly approved.
- Keep the scene coherent: cool galaxy, continuous tilt into ground, warm tree as main subject. No family figures, chapter cards, logo or progress bar.
- Ornaments must be aggregated particles distributed along the full tree height, not filled icons. Maintain heart/snowflake motifs.
- Keep a thick, legible particle calligraphy after the comet writes it; borderless glass, then dock upper-left.
- Keep gesture interactions independent from the show timeline. Provide visible feedback for wishes and greetings.

## Engineering
- Use site/ as canonical editable source; synchronize the standalone root index.html for every release.
- Maintain WebGL and Canvas fallback, resource budgets, device diagnostics, and square/wide composition.
- Verify syntax using node --check site/app.js.
- Test natural playback, review-mode checkpoints, gestures, forms, resize, restart and fallback.
- Report actual evidence separately from assumptions. Do not claim NT2 performance or iOS-native glass equivalence without verification.
- Never commit private photos, credentials, personal wishes or greetings.
- Subsequent changes should use focused PRs with screenshots and explicit acceptance criteria.
