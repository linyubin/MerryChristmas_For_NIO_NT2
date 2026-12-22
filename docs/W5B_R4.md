# W5-B R4 — Starfall Noel: Christmas Piano

2026-12-22；依据用户在 NT2 车内试听 R3 的反馈：铜管太多，增加钢琴伴奏及圣诞曲氛围。R4 是针对该反馈的钢琴主导重新编曲，不是 R3 单纯 EQ。继续 PR #7，保留 R1–R3。

## 编曲与音源
- 96s 音乐 + 3s 尾响、120 BPM、原视觉 cue 保留，MIDI/score 重建可复现。
- 0–10s：钢琴分解和弦、低音左手、原主题；10–18s：弦乐渐入、钢琴重音、铜管仅瞬态强化；18–26s：钢琴祝福；30–46s：钢琴主奏 Jingle Bells；46–62s：原作主题/冬日舞曲；62–78s：Jingle Bells 再现，弦乐配器；78–94s：交响钢琴终曲；94–99s：收束尾声。
- Jingle Bells 为 James Lord Pierpont 1857 年作品的传统副歌旋律；本项目自己重配器和渲染，无第三方现代编曲、成品录音或歌词。来源：https://www.loc.gov/item/2023812429/ ，https://imslp.org/wiki/Jingle_Bells_(Pierpont,_James) 。
- 真实立式钢琴：VSCO 2 CE CC0 录音（https://versilian-studios.com/vsco-community/），资源镜像 https://github.com/SanicBoom/vsco-upright-piano ，镜像 library.json 标明 CC0；14 个选定音频已逐文件通过 Git blob 哈希校验，实际使用 12 个，三档力度均有使用（327/210/50 事件）；最大移调 4 半音。编号 21+2*index，经频谱检查对应音高；部分获取失败样本不纳入 manifest；没有混入无法确认的极低/极高边界音源。
- 左手分解低音及右手琶音、旋律、和弦与关键帧重音；保留真实录音起音、自然衰减及有限踏板式重叠，不等于真实踏板/连奏模型。
- 原 R3 铜管持续声部删除，重新写 16 个短音（12 horn、2 trumpet、2 trombone），只在 13/17/25/78/86/94 秒出现；30–46、62–78 秒无铜管 note-on，原动效冲击仍由钢琴/打击/铃声保留。
- 独立 piano stem、原 8 stem，降低铜管/拨弦/竖琴相对混音电平；章节包络强化开场、祝福、终曲的强弱差，不使用音量暴增冒充节庆感。共享母带增益确保 stem 重构。

## 验收
| 项目 | R3 | R4 |
|---|---:|---:|
| 音符事件 | 2295 | 2266 |
| 角色 | 23 | 24 |
| 独立钢琴事件 | 0 | 587 |
| 铜管事件 | 217 | 16 |
| 铜管分轨整曲 RMS dBFS | -31.16 | -52.31 |
| 钢琴分轨整曲 RMS dBFS | N/A | -25.30 |
| 音轨数量 | 8 | 9 |
| MP3 LUFS | -19.36 | -19.45 |
| MP3 真峰值 dBTP | -2.60 | -2.34 |
| LRA LU | 8.80 | 8.60 |
| 24-bit stem 最大重构误差 LSB | 4 | 4 |

R4 铜管事件减少 92.6%，整曲铜管 RMS 下降 21.15 dB（时间占空比、混音共同作用，并不代表每个铜管音符都降低 21 dB），钢琴 RMS 高于铜管 27.01 dB、高于弦乐 2.69 dB。首轮 R4 LRA=4.30，因章节动态不足，主动重新渲染增加章节起伏，最终 LRA=8.60。响度接近 R3 可用于 A/B。数值验收 PASS；R4 主观听审/NT2 播放 NOT_RUN；用户 R3 主观反馈作为需求输入而非 R4 验收结果。
- 独立验证包括 cue、MIDI/score 字节一致、音符边界及同音重叠、Jingle Bells 两段音高/节拍、铜管数量及禁止窗口、钢琴样本哈希/移调、输出 SHA256、PCM 规格/9 stem 有声、分轨重构、响度与真峰值。QA 中约 -378 dBFS 表示该窗 PCM 为零（实现 RMS floor 值），并非可测声压。
- A/B HTML：相对路径或本地手动导入，切换保留位置；JS、Python 语法通过，实际浏览器操作未验收。

## 重建
Python 3.11+、numpy、scipy、FFmpeg；下载需要 GitHub 网络，匿名 API 限额可能要求跨小时下载/保留已完成文件。本环境使用 GitHub 连接器实际取得所有选定采样，shell 下载脚本未验证联网。
```bash
python audio/score/r4/arrange_r4.py
python audio/score/r3/fetch_samples.py --out /tmp/nt2-vsco
python audio/score/r4/fetch_piano.py --out /tmp/nt2-piano
python audio/score/r4/render_r4.py --samples /tmp/nt2-vsco --piano-samples /tmp/nt2-piano --out /tmp/nt2-r4
python audio/score/r4/verify_r4.py --samples /tmp/nt2-vsco --piano-samples /tmp/nt2-piano --out /tmp/nt2-r4
```
可选 --roles 生成 24 个独立干声角色 WAV。只提交 MP3、MIDI、score、清单、源码、报告；原 WAV 和约 274 MiB 分轨工作产物不入 Git。
仍为立体声混合音源，原 R3 无真实音源角色继续保留。不是商业专业库、不是 Dolby Atmos/7.1.4。待 R4 实车听审后再推进空间混音和最终动画整合；不修改 main 的旧动画时间轴。
