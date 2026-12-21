# W5-B R2 — Starfall Noel / 星落圣诞：演奏、采样及节庆编曲升级
2026-12-22；PR #7 延续，不覆盖 R1 成果。

## 本轮交付
保持 R1 的 48 小节、120 BPM、96 s + 3 s 尾响、Wave4 R3 30 s 关键帧。R2 原创事件 2295（R1 1966），23 乐器角色（R1 17），均有声音输出。增加 pizzicato、长号、管钟、小鼓、三角铁、渐强音效；主旋律音符尽量保留，加入对答、拨弦切分及终曲铜管重音；力度与持续时间随乐句变化，支持声部微小时差，视觉 cue 锁定。移除过密圆号叠音及超高木管重复；同音重叠规整，以免 MIDI 过早 note-off。新增多声部 CC11 表情（MIDI 端口元数据，23 乐器分轨，多端口 DAW 实际导入仍待验证）；音色/轨道分离适合后续乐器替换。

实现两条路径：
- Sampled hybrid：FluidSynth 调用用户给定 GM SF2/SF3，20 角色采样库、雪橇铃/星尘/渐强音效三角色原创程序音色。按角色独立渲染、校准活动电平、前后级声场处理与组混，非浏览器实时合成。
- Original fallback：所有角色由原创程序音色生成，无外部音源文件。可公开发布的 R2 MP3 放在 r2/ 下。
- 可选 `--roles` 输出 23 干声 stereo role WAV（预母带、预房间，保留 stereo，不是 ADM/Atmos；后续按对象处理）。默认生成 8 组湿声 48kHz/24bit stereo WAV 与母带；两条路径已经实际生成并验证，不将约 245 MiB/套 PCM 提交 Git。
- 统一母带前视增益，5 ms 分块、10 ms 前视、约 100 ms 释放；同一立体声 gain curve 作用每个湿 stem，保持分轨可重构性。源文件中的峰值不等于真峰值；最终 MP3 用 FFmpeg loudnorm input_* 测量。
- `compare.html` 提供 R1/公开 R2 切换并保留位置；可手动导入私有采样版和本地音频。JS 语法已检，真实浏览器测试未执行。

## 资源与许可边界
实际测试银行为当前环境安装的 TimGM6mb.sf2，SHA-256 c5378b62028c920cb11e4803327983fee2f2cdff5dc89c708e39da417e51c854，Tim Brechbill (2004)、David Bolton (2010)，Debian 包版权文档标记 GPL-2。TimGM 是约 5.7 MiB General MIDI 库，不等于高质量电影交响乐采样库。当前环境未取得 VSCO2 CE 或其他高质量库，专业试听验收不通过自动标记。
来源及许可参考：
- https://packages.debian.org/en/bookworm/timgm6mb-soundfont
- https://musescore.org/en/handbook/2/soundfonts-and-sfz-files
- https://github.com/arbruijn/TimGM6mb
- 推荐后续使用 CC0 VS Chamber Orchestra 2 Community Edition：https://versilian-studios.com/vsco-community/ （SFZ/WAV，需要 SFZ sampler 或依法转换；不能将 SFZ 直接传给 FluidSynth）。
- 另一候选为 GeneralUser GS：https://www.schristiancollins.com/generaluser.php ，作者明确允许用其制作及发布音乐；本轮未下载/未验证。

为不擅自改变项目许可、不假定 GPL 银行内各采样的输出授权，公开仓库仅同步原创合成 R2 MP3、MIDI、源码及两套 QA/manifest；TimGM 采样版作为私有试听文件交付，不公开重新分发银行/采样版。用户如要将采样版嵌入公开站点，在发布前应核实采样资源条款，或切换明确允许发布音乐的音源；本说明不是法律意见。没有使用既有音乐或第三方歌曲。

## 重建
从 repo 根目录，Python 3.11+、numpy、scipy、FFmpeg；采样版额外需要 libfluidsynth 和用户已合法取得的 GM SoundFont（SF2/SF3）。
```bash
python audio/score/r2/arrange.py
# 原创公开版本
python audio/score/r2/render_sampled.py --out /tmp/nt2-r2-original
python audio/score/r2/master.py --out /tmp/nt2-r2-original
python audio/score/r2/verify_r2.py --out /tmp/nt2-r2-original --baseline audio/score/qa-report.json
# 采样版本；不重新分发音源，替换实际许可已确认的 bank
python audio/score/r2/render_sampled.py --bank /path/to/bank.sf2 --out /tmp/nt2-r2-sampled
python audio/score/r2/master.py --out /tmp/nt2-r2-sampled
python audio/score/r2/verify_r2.py --out /tmp/nt2-r2-sampled --baseline audio/score/qa-report.json
```
用全新目录，master.py 禁止重复 master；若替换银行、渲染引擎或浮点平台，输出哈希可能不同；重新核验。MIDI 带多端口标记，以 DAW 独立乐器轨导入，不要求单个 16 通道 GM 播放器准确复现多端口文件。

## 实跑验收 (R1 / R2)
| 指标 | R1 自建 | R2 合成公开 | R2 采样试音 |
|---|---:|---:|---:|
| 音符事件 |1966|2295|2295|
| 乐器角色 |17|23|23|
| SoundFont 角色 |0|0|20|
| 时长（含尾响）|99 s|99 s|99 s|
| 集成响度 LUFS|-18.98|-18.85|-18.97|
| MP3 真峰值 dBTP|-2.43|-2.07|-2.32|
| LRA LU|10.30|9.00|11.10|
| WAV 峰值 dBFS|-2.0|-2.2|-2.2|
| 湿声分轨合成最大 24bit LSB|4|4|4|
R2 采样版未母带时 -22.50 LUFS，母带后 -18.97 LUFS；与 R1 差 0.01 LU，方便近似同响度试听。采样版首个高潮 17 s ± 指定窗口的 RMS -17.16 dBFS，终曲 78 s 窗口 -16.55 dBFS；详见 qa-sampled.json，仍不等价于主观好听。
PASS：两条路径都成功渲染，23 角色有声、48kHz/24bit/2ch 八 stem 非静音，99s 长度，分轨与主混音最大误差 4 LSB；每个 cue（除终幕 30s 边界为音乐继续，R2 仍有独立击中）保持 score 时间，MIDI 重建字节一致、同声部同音无重叠、文件哈希一致，真峰值未超 0、JS 语法。源音源存在性/加载由 FluidSynth 实跑确认。
NOT_RUN：真人听审、专业采样库真实性及授权验收、DAW 多端口导入/音色匹配、实际浏览器 A/B、NT2 车机播放/视觉同步。
NOT_APPLICABLE：W5-C/D/G Atmos 7.1.4、ADM、JOC。
保留旧版 main 的 60 s 时间轴，不接入正式演出，W5-E/F 需要发布和匹配 Wave4 R3 cue 后接入。尚不签署 W5-B 最终音乐质量验收。
