# Wave 5 — 音频专项开发任务书（2026-12-21）

## 目标与边界

目标是让 NT2 驻车互动演出获得高品质、情绪丰富的电影级圣诞配乐及有层次的空间声场。音乐质量独立于 Atmos 能力；7.1.4 是目标逻辑渲染布局，不代表车内实际扬声器数量。W5-A 本轮独立于正式演出，不改变 Wave 4 正在修改的视觉代码，不声称已完成车机认证。不使用私有车机接口，不在行车时测试。所有第三方素材须核对许可；不得将测试专用素材作为配乐或提交到公开仓库。

## 开发计划与退出门禁

| ID | 优先级 | 实施路径 / 任务 | 验收标准 |
|---|---|---|---|
| W5-A1 | P0 | `site/audio-test/index.html` 独立文件；零依赖，file://；MediaCapabilities(file/MSE)、canPlayType、MSE、AudioContext 诊断 | 四种布局与 AC-3/DD+/JOC/AC-4 分开查询；失败/异常/缺失 API 记录；无网络请求 |
| W5-A2 | P0 | 同页 WAV 生成：WAVE_FORMAT_EXTENSIBLE、48kHz/s16、明确 mask；单声道、顺序、移动序列、原生媒体及离散 Web Audio 双路径 | 2/6/8/12 声道；每个段非目标声道样本全零；peak≤0.12；FFprobe 识别 7.1.4；不足声道时 Web Audio 拒绝而非假装通过 |
| W5-A3 | P0 | Dolby 官方样本获取链接，本地文件 Blob 播放，人工记录来源/格式证据/SHA256；FFmpeg 生成非 JOC E-AC-3 对照 | 同一车机分别尝试普通 DD+ 与真实 JOC；鉴定依据和播放结果分开；JOC 不随 repo 再分发；未取得原件时 NOT_RUN |
| W5-A4 | P0 | 独立 Web Audio 交互短音；不把编码音轨送入 Web Audio 解码；报告记录媒体前后状态、听感 | 文件播放进度及混音事件可追踪；人工记录两路共存/中断/降级；API 不推断物理 Atmos |
| W5-A5 | P0 | JSON schema v1、人工逐声道记录、离线条件、车机版本、音效模式；`tools/wave5-a-pcm-test.cjs`、`tools/wave5-a-qa.cjs` | JSON 含原始声明、事件、手工证据；可在 PC 复现；实车矩阵独立签署 |
| W5-B | P0 | 计划 `audio/score/`：原创作曲、MIDI 与独立弦乐、铜管、合唱、钟铃、打击等 stems；与演出现有 cue 对齐 | 完整旋律、两段以上变化和高潮；听审不再单调；无授权风险；不延长成树节奏 |
| W5-C | P1 | 计划 `audio/master/`：48kHz/24bit stems；专业 DAW/Renderer 输出 ADM BWF、7.1.4 PCM、独立 stereo 下混；对象轨迹文档 | 母带可由 Atmos Renderer 打开；高度和环绕非简单复制；无削波、相位异常、响度报告 |
| W5-D | P1 | 授权 Dolby 编码工具输出 DD+ JOC MP4，区分普通 EAC3；预留资产 manifest、来源、哈希、格式鉴定 | MediaInfo 或具备 JOC 鉴定的工具确认对象编码；受支持播放器和 NT2 原生输出验证；普通 FFmpeg EAC3 不作为 Atmos |
| W5-E | P1 | 计划 `site/audio-engine.js`：原生媒体音乐 + 独立交互 SFX；用户启动，明确可用性和降级策略 | JOC→兼容 PCM/stereo 按实测选择；无强制自动声道切换；拒播、静音、重启、暂停恢复、离线回退测试；更新独立根产物 |
| W5-F | P1 | `site/app.js` cue 接口；银河、星星、烟花和手势同步；固定配乐走音轨时间，动态音效走交互事件 | 对齐关键帧，交互不拖慢帧率；记录音画偏差；不把 PannerNode 当作 Atmos object API |
| W5-G | P0 | 实车 A/B：浏览器文件播放、原生车机播放器、系统 Atmos 指示、逐声道/高度、混音前后、长时间稳定性 | 两种链路分别记录；高度四声道辨识与声场验收；如果无可信证据仅标注未证实，不宣传原生 Atmos |
| W5-H | P2 | 可选离线 MP4 电影版及兼容版 | 车机播放器支持则播放；不与交互版混淆；分辨率及编码能力经实测 |

依赖：W5-B 可独立开始；W5-C/D 依赖音源与编码工具；W5-E 依赖 W5-A/G 的初次车机结果；W5-F 依赖 cue 合约。W5-A 不依赖正式动画构建；W5-H 在技术路线确认后执行。

## W5-A 操作说明

直接打开 `site/audio-test/index.html`（无需启动服务）。也可用 GitHub Pages 静态部署，但离线验收必须实际在本地 file:// 下执行。下载整套仓库或从 GitHub 文件页面点击 Raw / Download 保存独立 HTML。车机如果不允许打开本地 HTML，记录为平台限制，不视作通过。

1. 驻车、低音量；记录车型、车机版本、音效模式和听音座位。尽可能关闭可选的环绕增强/上混。
2. 检测 API，初始化 AudioContext；记录 maxChannelCount，它不是物理声道数量。
3. 对 PCM 两条链路分别选择 2.0→5.1→7.1→7.1.4；点击各声道并记录正确/错误/无声/不确定。顺序每秒一声道，移动为逐点跳转而非连续对象轨迹。LFE 仅 65 Hz，车机低频管理产生其他喇叭的声音不能单独证明串音。
4. 如果 file:// 本地文件不可打开，使用独立静态服务作为辅助对照，但不是离线通过。原生 WAV 的播放器可能拒播或降混；Web Audio 离散通道的索引也不保证与物理扬声器匹配。
5. 在 PC 联网获取官方素材，然后复制到车机。官方汽车内容：https://professionalsupport.dolby.com/s/article/App-Development-for-Automotive-Test-Content （仅测试用途）。SPOTT https://ott.dolby.com/ 仅在线对照。页面包含官方域名的两个候选直链（未在本环境验证可下载性或原始文件编码）；若失效使用官方文章对应资源。用户下载后自行保存，勿提交样本到公开仓库。
6. 取得原件，记录来源、SHA256，并执行 `ffprobe -v error -show_streams -of json input.mp4` 与可识别 JOC 的 MediaInfo。只有明确的 Atmos/JOC profile 或可信编码出处加证据才标注 JOC，普通 ec-3 标签/5.1 核心不够。工具无法识别时写 UNKNOWN；不要将文件名视作证据。页面类型仅是操作者声明。
7. 先播放普通 E-AC-3、再 JOC，记录原生媒体播放、系统 Atmos 标志和声音高度感。JOC 的兼容核心可能普通 DD+ 解码正常，但不代表对象元数据已渲染。可对车机原生播放器做同一文件 A/B。
8. 在编码媒体播放中点击混音，检查背景是否暂停、降级、静音或仍保持系统 Atmos 指示。导出 JSON。重新断网打开本地 HTML，再重复关键测试。
9. 导出报告，如需公开分享先删除车辆/软件详细信息及个人文件名、笔记。报告仅本机导出。

## 测试资产与技术数据

WAVE_FORMAT_EXTENSIBLE mask 从低位到高位决定文件顺序：Stereo 0x3 FL FR；5.1(side) 0x60f FL FR FC LFE SL SR；7.1 0x63f FL FR FC LFE BL BR SL SR；7.1.4 0x2d63f FL FR FC LFE BL BR SL SR TFL TFR TBL TBR。测试音自产，非实际配乐。每段 1 秒，0.75 秒带淡入淡出信号，余下静音。12 声道序列 PCM 约 13.8 MB，按需生成而不内嵌二进制。

PC 上运行：
```bash
node tools/wave5-a-pcm-test.cjs /tmp/nt2-audio-assets
# 可得到所有 PCM WAV 与普通 plain-ddp-control.mp4；不生成 JOC。
# 可选浏览器验收：安装开发依赖 playwright 和 Chromium（或指定 CHROMIUM）
node tools/wave5-a-qa.cjs
```
两个脚本需 ffmpeg/ffprobe；浏览器脚本额外需 Playwright。运行结果以脚本退出状态及日志为准；浏览器音频被静音，只检查软件链路，不代替物理测试。

## 验收分层及当前结果

| 层 | 当前状态 | 证据/限制 |
|---|---|---|
| 静态 JS 语法 | PASS | Node 编译 |
| PCM 数据、掩码、解码识别 | PASS | 四布局逐样本隔离、频率与峰值、FFprobe |
| 普通 E-AC-3 对照 | PASS（生成及识别） | FFmpeg 7.1.6；不包含 JOC |
| 自动浏览器测试 | BLOCKED | 环境 Chromium 启动器存在但二进制缺失；脚本已提供，未宣称跑通 |
| 官方 JOC 原件/编码鉴定 | NOT_RUN | 测试专用素材未下载；直链可用性未验证 |
| NT2 浏览器/实车 | NOT_RUN | 需实际车机、设备和人工听音 |
| 实际原生 Atmos / 7.1.4 | UNVERIFIED | 不能从 API、文件播放或声道数直接推导 |

参考：
- https://professionalsupport.dolby.com/s/article/Dolby-Audio-and-Dolby-Atmos-in-web-apps
- https://professionalsupport.dolby.com/s/article/What-is-Dolby-Digital-Plus-JOC-Joint-Object-Coding
- https://professionalsupport.dolby.com/s/article/What-is-in-the-exported-MP4-file-and-how-are-these-encoded
- https://optiview.dolby.com/docs/theoplayer/examples/streaming/dolby-atmos/
