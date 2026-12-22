# W5-C R1 — 7.1.4 PCM 空间混音原型与实车测试

2026-12-22。基于 W5-B R4.1（18–25s 修复后）9 组湿声 stems，实际完成固定扬声器布局 7.1.4 PCM 渲染。此版本为 W5-C 的可运行第一阶段，不等于 Dolby Atmos master。ADM BWF、授权 Renderer、JOC 在后续阶段，未完成。

## 设计
坐标：听者中心，前方 0°，向右为正，耳平面仰角 0°。耳平面 FL/FR ±30°，FC 0°，SL/SR ±90°，BL/BR ±150°；高度环 TFL/TFR ±45°、TBL/TBR ±135°，仰角 45°近似。不是 NIO 真实扬声器几何测量。
- 9 个已含混响的 stereo stems，每个分为左右两个独立 PCM 源共 18 个发声源；按 scene.json 的位置、宽度、增益和时变关键帧 panning。
- 钢琴和弦乐稳定前方、木管与竖琴/其他键盘在侧面、合唱在后方、打击与铜管保留前方。铃声及氛围通过耳平面/高度环的相邻双扬声器 equal-power panning 产生环绕和抬升；方位连续插值，允许 unwrapped angle 旋转。不是将 stereo 完整复制到每个扬声器。
- LFE 源仅打击乐 mono，4 阶 80Hz 低通、-15dB 谨慎送入；不是低频管理，未依据实车的分频/座位校准。LFE 电平较低是有意设计。
- 所有输出共享峰值保护增益，不逐声道归一化；stereo fold-down 使用明确矩阵（FC/side/rear -3dB, height -6dB, 不含 LFE），是工程试听而非 Dolby 认证 downmix；优先保留 R4.1 原独立 stereo 母带为兼容路径。
- 动态轨迹为项目自定义 JSON，不是 ADM XML，不是可由 Dolby Atmos Renderer 直接读取的对象格式。大部分声部仍是组级 wet stereo，后续须以 24 个干声角色重建 bed/object 母带；此步先验证空间路由和 NT2 PCM 文件链路。

## 输出及数值验收
- `Starfall-Noel-W5C-R1-7.1.4-PCM.wav`: 171072068 bytes (163.15 MiB)，99s, 48kHz, 24bit PCM; WAVE_FORMAT_EXTENSIBLE channel mask 0x2d63f，文件顺序 FL FR FC LFE BL BR SL SR TFL TFR TBL TBR。大文件不提交 Git，源码可重建；私人测试 WAV 已交付用户。SHA256 见 manifest。
- FFprobe 实际识别 12ch 7.1.4 pcm_s24le；FFmpeg 解码整个文件，原始 PCM payload 与解码字节 SHA256 完全一致。
- panning 精确基准方位、平方和≈1、跨 ±180° 连续性测试 PASS；12ch 非静音且不存在完全复制；最大绝对通道相关系数（4 倍抽取）0.9395，反映共享空间源的相关性，不等于完成独立声场/相位听审。
- 4 个高度 RMS -35.15 / -35.60 / -35.03 / -35.05 dBFS；最强声道 4x FIR 峰值估计 -4.919 dBFS，未见数字削波。LFE >150Hz 能量比例 0.00630。尚未使用经验证的 7.1.4 集成响度计，不能将 stereo LUFS 当作 Atmos master LUFS；12ch 认证真峰值亦未做。
- Stereo fold MP3 -20.59 LUFS / -3.07 dBTP / 7.90 LU；矩阵重建误差 2.12 LSB，独立 R4.1 stereo -19.26 LUFS。听感 A/B 时使用相同舒适音量并考虑 1.33 LU 响度差。
- 重新执行 W5-A PCM 资产回归，四布局掩码、逐声道隔离、普通 DD+ 非 JOC 对照均 PASS。
- `listen.html` 本地原生媒体试听/文件头识别/人工观察 JSON 导出，JS 语法 PASS，实际浏览器交互未验收。通过原生 HTMLAudioElement 播放不表示物理 12ch；W5-A 的单声道测试才用于识别实际输出。

## 重建
Python 3.11+、numpy、scipy、FFmpeg 7.1.6（FFprobe 需要支持 7.1.4 标签）。
```bash
# 先按照 W5B_R4.md / W5B_R41.md 重建并验收 R4.1
python audio/master/w5c/render_spatial.py --src /tmp/nt2-r41 --out /tmp/nt2-w5c
python audio/master/w5c/verify_spatial.py --src /tmp/nt2-r41 --out /tmp/nt2-w5c
```
可通过 --scene 指定另一个合法场景（验证脚本默认仅签署本文件 scene.json，修改时须更新测试和 manifest）。Git 提交 scene、脚本、试听页面、QA、manifest 和立体声下混 MP3；大 WAV、源采样/干声均不提交 Git。

## 实车验证清单
驻车、低音量。记录 NT2 型号/系统版本/音效模式，尽量关闭额外增强。先 W5-A 单声道 7.1.4 再尝试播放完整 WAV；优先原生播放器，再独立 HTML 导入本地 WAV，对比 R4.1 stereo。观察系统是否拒播、降混、音频进度和高度感；导出 JSON。不要仅凭 Atmos 图标或听感认定 JOC。文件无法播放时降级到 stereo，不转码成普通 EAC3 后宣称 Atmos。

## 状态与 W5-C 后续
R1 数字路由/文件/样本级回归 PASS，NT2 真正 12 输出、浏览器链路、主观听审、12ch 认证响度、ADM 导入及 Dolby JOC NOT_RUN。
- C2：从 R4 --roles 输出并同步 R4.1 修正，建立真实干声对象/bed，设计动画 cue 轨迹，避免重复湿混响与对象声场。
- C3：经合规 DAW/Atmos Renderer 创建并实际打开 ADM BWF，检查对象 IDs、定位与听感，完成正式响度/真峰值记录。
- D：合法工具 DD+ JOC 编码与真实识别，基于 W5-A/G 的 NT2 输出证据决定最终播放链路。
