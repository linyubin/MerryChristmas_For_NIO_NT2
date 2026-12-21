# W5-B R1 — Starfall Noel / 星落圣诞
2026-12-21 — 原创概念曲、编曲与分轨渲染，待人工听审

## 设计
电影奇幻圣诞交响风格：星空、聚合、欢庆、温柔书写、盛大终幕。120 BPM、4/4、48 小节，96 s 乐曲及 3 s 尾响。三组原创旋律及三个主题表现，21 世纪管弦乐配器思路，不使用既有圣诞歌曲、第三方录音、采样包或商业曲目。17 个 MIDI 乐器角色，8 组独立 stereo stems。所有当前声音均由 render.py 合成（谐波、音色包络、合唱共振峰、独立噪声打击乐、立体声混响）；不是实录交响乐，也不是最终专业采样交响乐，主旋律/乐段可先听审。正式音色升级可导入 MIDI 至 DAW 后购买或选用经许可的专业管弦乐音源；本 PR 不包含其资产。

## 版本绑定
工作区 Wave 4 R3 `site/app.js` 的 BUILD=2.1-beta1-w4-r3，CUE 含 formEnd=2.5、tiltStart=5.8、tiltEnd=8.8、decorStart=11、treeEnd=13、decorEnd=16、peak=17、gather=18、writeStart=19.5、writeEnd=25、dockStart=26.3、dockEnd=29、end=30。score.json 包含该 cue 版本及关键帧标记；重点音乐事件用实际秒数注明，不拉长视觉。GitHub main 检查仍为 60 s 的旧版；本 PR 不修改旧动画，也未声称音画同步实际验证。W5-E/F 必须先校验版本再接入，不适配时拒绝自动 cue 对齐。

| 时间 (s) | 乐段 | 编曲 |
|---|---|---|
| 0–6 | Starlight | 钟琴、竖琴揭示主题，柔和弦乐 |
| 6–10 | Galaxy tilt | 木管接主题、低声部渐强，5.8/8.8 s cue |
| 10–16 | Tree rising | 弦乐主旋律、圆号、铃铛与合唱，13 s 树成形 |
| 16–18 | First celebration | 大鼓、定音鼓、亮音色、17 s 强重音 |
| 18–26 | Written blessing | 减少铜管与打击乐，19.5/25 s cue，保留旋律 |
| 26–30 | Crown and dock | 逐步恢复节庆配器，26.3/29 s cue |
| 30–46 | Festival A | 主旋律再现，铃声、鼓点和弦乐 |
| 46–62 | Winter dance | B 主题、双簧管和声、转向 Bb/F 色彩 |
| 62–78 | Grand reprise | A 主题重新配器，铜管高音、合唱、木管八度 |
| 78–94 | Finale | C 主题，交响高潮及节庆节奏 |
| 94–99 | Resolution | C 大调收束及自然尾响 |

## 交付与再现
`audio/score/compose.py` → `score.json` + `starfall-noel.mid`（SMF format 1, 480 PPQ, 17 乐器轨 + tempo/cue conductor track）。
`render.py` → 8 组独立 48 kHz、24-bit stereo WAV：strings、brass、woodwinds、choir、keys、bells、percussion、ambience，以及同规格 full mix、160 kb/s MP3。湿分轨共享总增益，可相加重构主混音。它们是 stereo stems，不是 Atmos ADM 或对象母带；W5-C 需要单乐器 stem 或独立对象再制作。完整 PCM 约 245 MiB，未将大文件放入 Git；可从提交的源码生成，manifest 记录当前文件哈希（平台 DSP 实现可能产生末位浮点差异）。
`preview.html` 和 `starfall-noel.mp3` 放同一目录打开即可试听，支持用户选择本地音轨、按乐段及 cue 定位。没有联网依赖，不自动播放；先降低车载音量，驻车试听。
```bash
# Python 3.11+、NumPy、SciPy、FFmpeg
python audio/score/compose.py
python audio/score/render.py --out /tmp/nt2-score
python audio/score/verify.py --out /tmp/nt2-score
```
`qa-report.json` 与 `render-manifest.json` 是本次实跑证据。试听 MP3 已入仓，WAV 按需生成。原始曲谱、生成脚本及 MIDI 供后续修改编曲、音色替换及空间混音；当前不依赖 GPL SoundFont 或商业音源。

## 验收与限制
- PASS: 1966 个音符事件、17 乐器角色、11 乐段；所有事件落在时间范围，MIDI 字节与源码再生成一致；关键 cue 在 score.json 被记录（decorStart / end 仅时间标记，其他 cue 有独立点缀声）。
- PASS: 八组 WAV 均非静音且同长度 99 s；48 kHz/24bit/2ch；合并分轨与母带最大差异 4 个 24bit LSB，主混音峰值 -2.0 dBFS。
- PASS: FFmpeg 对 MP3 测量 integrated loudness -18.98 LUFS、true peak -2.43 dBTP、LRA 10.30 LU。loudnorm 输出值是分析滤镜内部的假设归一化结果，实际音轨只使用 input_* 测量结果。
- PASS: 乐段 RMS 范围约 -35.83 至 -18.99 dBFS。验证的是动态差异，不等价于“音乐一定好听”。
- PASS: 试听页 JS 语法；真实浏览器及听音走查未完成。
- NOT_RUN: 真人听审（旋律记忆点、节庆热闹程度、音色真实感、段落切换）；NT2 音画同步和播放；本地正式交响音源制作。
- NOT_APPLICABLE: Dolby Atmos 编码和 7.1.4 物理输出（属 W5-C/D/G）；本版是 stereo。
- 尚未签署 W5-B 完成验收：后续应在用户试听后进行 R2 改编，并以授权采样库替换合成音色，验证真实 DAW 导入/回放和 NT2。

## 下一步
W5-B R2：收集试听反馈，优先提升真实音色、钟铃冲击、高潮动态和主题辨识度；无需等待 W5-A 车机测试。W5-C：按对象分离输出 48kHz/24bit 音轨，制作 7.1.4 渲染与 ADM；W5-E/F：根据已发布 Wave4R3 对齐 cue 并保留独立交互 SFX。
