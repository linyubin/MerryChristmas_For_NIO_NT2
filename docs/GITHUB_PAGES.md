# Static publishing: GitHub Pages

The product is a static, offline-capable single HTML artifact. GitHub Pages can serve it without Vercel or a runtime backend. Do not publish an unaccepted draft unless the owner explicitly requests a preview.

## Recommended: dedicated gh-pages branch
1. After visual acceptance, choose the exact approved commit. Create a local worktree for a dedicated gh-pages branch (or publish the approved main root for the simplest setup).
2. Copy the approved root index.html and the empty .nojekyll file to the publishing root. Commit/push. Do not include QA artifacts, secrets or personal messages.
3. GitHub repository Settings → Pages → Build and deployment → Deploy from a branch → gh-pages / (root) → Save. Enable HTTPS when available.
4. Expected URL: https://linyubin.github.io/MerryChristmas_For_NIO_NT2/ . Verify actual deployment status, HTTP 200, HTML version and query parameters before announcing.
5. Test NT2 car link with ?quality=car&layout=square on the actual vehicle network while parked. GitHub Pages uses Actions internally even for branch publishing; Actions policy/outage may block deployment. Vercel remains a fallback if GitHub access is unreliable. Do not promise China network reachability or a vehicle-specific FPS.

Official docs: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

No Pages settings changed during Alpha 3; no public deployment was confirmed.
