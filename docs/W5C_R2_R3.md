# W5-C R2 / R3 — 阶段性版本：干声对象与 ADM BW64

2026-12-22（在 PR #8 W5-C R1 基础上继续）。阶段性技术验收 PASS；Dolby 专有工具、NT2、主观听审未运行，不能签署正式 Atmos 成品。

## R2：从组级湿 stem 切换为角色级对象
- 重跑既有 R4 --roles：24 个独立 48kHz/24bit stereo 干声角色（预 R4 人工 room / 章节和母带），R4 立体声母带 SHA 与已验收 R4 完全一致。干声保留源采样自然空间，不是无响室录音。
- 使用原 R4 家族增益和章节包络，叠加 R4.1 cosine 修正（未重复施加 R4 stereo master 限幅；空间版本重新控制共享峰值）。保持 MIDI、音符与 cue。钢琴独立 L/R 对象；其余 23 角色按等功率和处理为 mono 对象，共 25 对象、24 角色。
- 四个动态对象（glock、sleigh、spark、swell）按照银河变姿、树成型、主题再现和终曲做连续轨迹；钢琴及弦乐主要保持前方，木管/竖琴/铃声/合唱定位按角色定义，不使用整组复制到环绕。
- 新增单独 7.1 room-return bed（FL FR FC LFE SL SR BL BR），七耳平面通道只包含各组的不同延时和带通组合；LFE 为打击乐 80Hz 低通低电平 send。room return 不是实测房间 IR，也不是 Dolby Atmos 7.1.2 bed profile。共 33 条 authoring tracks。
- R2 自研 equal-power 参考渲染器输出 12ch 7.1.4 PCM 和明确矩阵 stereo fold。角色、源哈希、25 对象、四运动源、33 PCM tracks、非静音、映射、99s、24bit 以及 R4.1 过渡测试 PASS。R2 17→18s stereo fold RMS 下降 3.95dB（原 R4.1 为 4.32dB），全曲 12ch 最大绝对相关系数 0.6834（4 倍抽取），非物理声场认证。

## R3：真正生成可读取的通用 ADM BWF/BW64
基于 EBU ADM Renderer (EAR) 2.1.0 的 ADMBuilder，构造 ITU ADM 音频节目、内容、audioObject、pack/channel/stream/track/track UID；床采用 Common Definition AP_0001000f（7.1 back）、每个对象自有 mono Objects pack；通过 CHNA 精确链接 33 条音频轨道。
- 25 Objects（四条动态对象以 10Hz ADM blocks 连续覆盖 99s，其余静态单 block），1 DirectSpeakers bed audioObject；共 26 audioObject 节点。对象立体声左/右轨独立，bed 不混入 dry 对象复制。项目坐标右为正，ADM polar azimuth 转换为左为正；跨 ±180° 正确归一。
- 48kHz/24bit BW64（ds64, fmt, chna, axml, bext, data），99.0s；471568720 bytes。嵌入 AXML 与单独 AXML 完全一致，压缩 AXML 另入 Git 供检查，gzip 解压后 SHA 与 ADM manifest 一致。
- EAR 独立读取 ADM、解析引用、验证时间和 33 RenderingItems；全部 PCM 样本回读与 R2 tracks.npy 最大差 1 个 24-bit LSB。
- EAR 2.1.0 实际执行严格模式、禁止自动修正 block duration、fail-on-overload：目标 4+7+0 和 0+2+0 均成功退出。4+7+0 为标准 12 声道；输出由 ITU layout 名称显式重排到 WAVE mask 0x2d63f（FL FR FC LFE BL BR SL SR TFL TFR TBL TBR）。不是将 R2 输出改名。
- R3 PCM 171072068 bytes，FFprobe 识别 7.1.4, 24bit, 48kHz, 99s；四个高度电平 RMS -39.960/-38.266/-39.331/-38.392 dBFS。最强通道 4x FIR 峰值估计 -4.505 dBFS；相关系数最大 0.9228（共享对象及渲染几何所致，不能据此认定听感相位无问题）。
- EAR 立体声原始 -21.60 LUFS / -2.02 dBTP / 6.90 LU。试听 MP3 受峰值限制未拉到 R4.1 的 -19.26 LUFS；实际 -22.43 LUFS / -2.64 dBTP / 6.90 LU，需等响度对比。17→18s RMS 下降 4.16dB。R2 fold -21.97 LUFS/-2.43 dBTP/6.80 LU。独立 R4.1 stereo 保留为最终兼容音轨候选，不应用空间渲染的 stereo preview 替换。
- 初次 R3 包装输出遇到 numpy 非连续内存视图问题，修复通道重排为 C-contiguous 后全量复跑验证通过。EAR/旧 attrs 在 Python 3.12 有兼容性及 pkg_resources 弃用警告；未观察实际渲染失败，固定依赖用于复现。

## 重建与使用
建议 Python 3.12 独立环境；R2 使用项目原 numpy/scipy/FFmpeg。R3 需要安装固定 EAR 依赖（requirements.txt）。当前环境确实完成安装与运行。
```bash
# 已合法取得 R3 orchestral / R4 piano samples，参见 W5B_R3.md、W5B_R4.md
python audio/score/r4/render_r4.py --samples /tmp/nt2-vsco --piano-samples /tmp/nt2-piano --out /tmp/nt2-r4-roles --roles
python audio/master/w5c/r2/render_objects.py --src /tmp/nt2-r4-roles --out /tmp/nt2-w5c-r2
python audio/master/w5c/r2/verify_objects.py --src /tmp/nt2-r4-roles --out /tmp/nt2-w5c-r2
python -m venv /tmp/nt2-ear-env
. /tmp/nt2-ear-env/bin/activate
python -m pip install -r audio/master/w5c/r3/requirements.txt
python audio/master/w5c/r3/run_r3.py --src /tmp/nt2-w5c-r2 --out /tmp/nt2-w5c-r3
```
R3 pipeline 构建、严格 EAR 两布局、验证，新的输出目录禁止旧产物混入；该 wrapper 集成命令与已实际执行的命令相同，wrapper 自身未单独再次全量执行。R2 及 R3 QA/manifest、源码、压缩 AXML 与 stereo MP3 进入 Git。大 WAV 与 599 MiB 对象工作数组不提交 Git；R3 ADM 和 7.1.4 WAV 单独交付项目文件。R3 ADM 是制作工程，不是车机播放文件；车机请使用 R3 7.1.4 PCM 并按 W5-A 执行逐声道测试。

## 阶段门禁
| 项目 | R2 | R3 |
|---|---|---|
| 24 角色干声渲染、25 对象、8 bed tracks | PASS | PASS |
| cue 保持、18–25s 过渡 | PASS | PASS |
| 7.1.4 PCM 99s | PASS | PASS |
| ADM BW64 / CHNA / AXML | N/A | PASS |
| EBU Renderer 严格读入及实际双布局渲染 | N/A | PASS |
| Dolby Atmos Renderer 打开及 Dolby ADM profile 验证 | N/A | NOT_RUN |
| 认证 12ch 响度计/实车相位听审 | NOT_RUN | NOT_RUN |
| DD+ JOC / Atmos 编码 | NOT_ENCODED | NOT_ENCODED |
| NT2 浏览器和原生物理声场 | NOT_RUN | NOT_RUN |

下一阶段 W5-D 要在合法 Dolby 工具中重新 author/检查床与对象，确认 Dolby ADM profile、trim、binaural、对象位置、响度/真峰值，才可转码成真正 DD+ JOC。开源 EAR 验收 != Dolby Renderer 验收；不能把 33 轨 ADM 或 12ch PCM 直接标作 Atmos。 
参考：
- https://github.com/ebu/ebu_adm_renderer
- https://ear.readthedocs.io/en/docs/BW64.html
- https://adm.ebu.io/guidelines/reference/excursions/chna_chunk.html
- https://www.itu.int/rec/R-REC-BS.2076/en
- https://professionalsupport.dolby.com/s/article/Overview-of-Dolby-Atmos-Master-File-Formats
