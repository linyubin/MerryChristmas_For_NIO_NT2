# W5-B R3 — Starfall Noel / 星落圣诞：真实管弦乐录音试音

2026-12-22，PR #7 延续；技术验收 PASS，主观质量及 NT2 实机验收 NOT_RUN。

## 目标与设计
解决 R2 通用 GM 音库的质感局限。保持 R2 原创乐谱、2295 事件、23 角色、48 小节/120 BPM、96s + 3s 尾响、所有 cue。仅替换演奏音源与混音，便于同曲盲听；不改动正式动画或 W5-A。R3 不是商业专业全套音库、不是 Atmos；公开立体声试听。

- 实际取得 VSCO 2 Community Edition 精选 56 个 WAV，逐文件确认 Git blob SHA，记录来源库、路径、奏法、根音、力度、哈希。53 个样本被乐谱使用。参考原始库：https://versilian-studios.com/vsco-community/ ，https://github.com/sgossner/VSCO-2-CE ；录音来自 VSCO 2 CE 贡献者（Sam Gossner、Simon Dalzell 等，Elan Hickler 参与样本编辑）。各分乐器 WAV 通过 SanicBoom 镜像取得，资源许可标注 CC0；具体 repo/path 见 sample-set.json。无需将原始采样提交仓库。
- 非均匀音高与力度锚点；FFT 初查发现多数 VSCO 文件名的八度定义与 MIDI 科学音高相差 +12 半音，竖琴及钟琴采用普通编号，按乐器记录映射。不能将谐波最大峰一概视作基频。
- 选择最邻近根音、力度层，重复音在同组的可用样本之间轮换；短小提琴在近根音范围内选择 spiccato，pizz 选录音拨弦；保留真实的起音、振动、衰减；立体声重采样与整体表情包络。没有建模真实连奏转换录音，当前有限样本不具有专业库所有动态及奏法。
- 16 个直接录音角色：violin, viola, cello, pizz, horn, trumpet, trombone, flute, oboe, harp, glock, sleigh, drum, cymbal, snare, triangle。bass 用低音大提琴变调代理；choir、celesta、tubular、timpani、spark、swell 共六个角色仍用原创程序合成。73 个事件移调超过七半音，仍可能影响音色自然度；未观察到 sustain 源短于音符的事件。
- 角色音量校准、减少附加混响、调整弦乐/铜管/打击平衡，统一 stereo-linked 5ms 块/10ms 前视/100ms 释放母带；八组湿 stem 同一增益，支持精确复混。可选 dry roles 供未来对象音频制作。
- A/B 页面可对比 R1、R2 公开合成、R3，以及本地导入 R2 sampled；保存播放位置，文件相对路径，克隆仓库后可离线使用。脚本语法通过，真实浏览器操作尚未验收。

## 实测验收
| 指标 | R1 | R2 原创合成 | R2 GM sampled | R3 |
|---|---:|---:|---:|---:|
| 事件 |1966|2295|2295|2295|
| 角色 |17|23|23|23|
| 集成响度 LUFS |-18.98|-18.85|-18.97|-19.36|
| MP3 真峰值 dBTP |-2.43|-2.07|-2.32|-2.60|
| LRA LU |10.30|9.00|11.10|8.80|
| WAV 峰值 dBFS |-2.0|-2.2|-2.2|-2.2|
| 24-bit stem 重构最大 LSB |4|4|4|4|

R3: 2049 对应录音事件（89.28%），45 低音代理（1.96%），201 合成（8.76%）。实际运行 PCM/MP3 生成与独立 QA 脚本。99s、48kHz/24bit stereo、8 stems、cue/MIDI 重现、各角色与 stem 非静音、样本/输出哈希、母带峰值、响度、音符统计及 stem 重构均通过。详见 qa-report.json、render-manifest.json。没有宣称主观音乐质量已经改善或达成最终验收。

## 重建
Python 3.11+，numpy/scipy，FFmpeg。GitHub 网络需要可访问；下载脚本使用 blob API 精确哈希（未在当前受限 shell 网络实跑；实际采样通过连接器下载并核验）。匿名 API 可能受 60 次/小时上限，可保留成功下载的文件后续继续。每次使用新输出目录。
```bash
python audio/score/r3/fetch_samples.py --out /tmp/nt2-vsco
python audio/score/r3/render_vsco.py --samples /tmp/nt2-vsco --out /tmp/nt2-r3
python audio/score/r3/verify_r3.py --samples /tmp/nt2-vsco --out /tmp/nt2-r3
# 可选 --roles 导出 23 个干声角色；输出哈希取决于运行环境与 FFmpeg 版本。
```
PCM 不入仓，公开 MP3 与生成代码、记录入仓。没有复用商业歌曲。

## 待验收 / 后续 
- 用户先听 R3 与 R2 同响度对比，确认音色质感、圣诞氛围、高潮冲击；若仍不够，先补完整多动态真实采样、真实低音提琴、合唱/钢片琴/管钟/定音鼓，并增加短弓/连奏/铜管攻击样本，再决定是否改编曲。
- 实际浏览器/NT2 驻车试听和视觉同步 NOT_RUN；不提前认定浏览器空间输出。Wave4 R3 30s 关键帧与主分支旧 60s 不同，接入前明确最终部署时间轴。
- 7.1.4 PCM、ADM、Dolby Atmos JOC 均非 R3 输出；后续 W5-C/D 处理空间混音和合规编码，W5-A 实机报告决定可用路径。
