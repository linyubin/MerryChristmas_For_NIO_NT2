# dev13 playback clock hotfix
Andy reported dev12 Android browser stuck on the initial galaxy after Start, with the "音乐开" and pause controls visible.
The original timeline used currentTime whenever media playback was requested and ready, even if native media currentTime stayed at zero. This can reproduce the symptom in actual Chromium using a frozen media clock. The exact physical reason for the user's phone freezing is not yet verified.

## Correction
- Normal moving media remains authoritative; silent/muted/errored/ended media use wall time.
- Stale native media time for 1.2 active seconds triggers a sticky, monotonic wall-clock fallback for that media session/run. Later recovery attempts at most one seek to align audio, avoiding seek loops.
- Pause and hidden page still suspend the show; replay resets clock state. Audio format/transport and all visuals/gestures unchanged. Expose clock source, stale seconds and media time in diagnostics. Add audio=silent URL switch.
- No visual resource or performance-budget changes.

## Evidence
Actual standalone entry point, portrait 393x760 Chromium NT2 mode, click Start, no seek:
- dev12 baseline, fault injected: 7.5s with currentTime=0 held showTime at 0 (accretion); visually matches the reported symptom.
- dev13 same injection: 13+ s tree and terminal 30s reached while mediaTime stayed 0, no JS/GL errors.
- Real stereo MP3: native media time drove show to 30s.
- Silent: wall-driven show to 30s.
- Default online real 12 Opus decodes/rebuilt 12ch PCM (11.368s here), native media time drove show to 30s. No physical speaker/channel claim.
- Eleven regression scripts, real 12-channel FFmpeg transport/mock controller check, 22 mock runtime checkpoints and standalone canonical check pass.
- Reports + screenshot evidence in qa/w6-dev13.
- index.html SHA256 7213f4b6716e16ebafce420a3742be66ac5bc9b30ffcebb3b26f7de655893540
- site/app.js SHA256 92de177a6719feeba0ed89cc77839fcf653e1331c36a1a3970809ceb28ccd0ea
- User phone/NT2 playback verification remains pending.
