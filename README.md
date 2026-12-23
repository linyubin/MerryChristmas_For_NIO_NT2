# Merry Christmas For NIO NT2

面向蔚来 NT2 近方屏车机浏览器的互动圣诞粒子光影秀，同时支持 PC 高画质模式。

## 当前版本

**NT2 dev13 稳定版（2026-12-23）**：用户确认效果并批准合并主分支、发布为主页面。访问 [正式页面](https://linyubin.github.io/MerryChristmas_For_NIO_NT2/)。dev9 及此前测试版本仍可独立访问。

- 银河姿态过渡、金色圣诞树、彩色粒子挂件、前景雪花、流星和烟花。
- 手写 Merry Christmas 粒子终幕，完成后缩小至左上区域。
- 点击涟漪、长按烟花、快速滑动流星、上滑流星烟花、画心形使树体变为立体爱心（六次心跳、3–8 个随机小心形）。
- V 字手势触发一次性展翼与金白放射光迹；成形后双指捏合缩放；画圈无动作。
- 7.1.4 在线重建、立体声或静音选项；音频时钟停滞超过 1.2 秒时切换到独立动画计时。
- 音乐、许愿及个性化祝福；仅本机处理，分享祝福链接会包含输入的文本。
- 无家庭人物素材；仅建议在车辆驻车时播放。

## 目录

| 路径 | 用途 |
| --- | --- |
| `index.html` | 当前可直接打开的完整单文件 Demo，亦为静态部署入口 |
| `site/index.html` | 分离式 HTML 入口 |
| `site/app.js` | 动画、WebGL/Canvas 渲染、交互和音乐 |
| `site/style.css` | 样式和内嵌星云资源 |
| `site/heart.js` | 历史几何资产，保留用于后续开发 |
| `AGENTS.md` | 开发约束和验收原则 |

## 本地运行

直接打开根目录 index.html，或运行 `python -m http.server 8000` 后访问 http://localhost:8000 。

查询参数：

- 车机：`?quality=nt2&layout=square`（默认自动模式亦优先 NT2）
- PC：`?quality=high&layout=wide`
- Canvas 兼容：`?quality=safe&layout=square`
- 立体声：`?quality=nt2&audio=stereo`；仅动画：`?quality=nt2&audio=silent`
- 开发评审：`?review=1`

## Vercel

导入本 GitHub 仓库，根目录为仓库根目录，Framework Preset 选择 Other，无需安装依赖或执行构建。部署入口为根目录 index.html。车机以实际浏览器支持情况为准。

## 当前稳定版验收

- dev13 源码：`60bac23bfb40dbeb5d532d91e6b902a1d83ecf44`；用户认可效果并授权正式发布。真实车机帧率和物理声道输出未测定。
- [dev12 放射展翼验收](docs/W6_DEV12_QA.md)、[dev13 自然播放与时钟保护验收](docs/W6_DEV13_QA.md)。
- [dev9 工程验收](docs/W5_NT2_DEV9_RANDOM_HEARTS_QA.md)，含随机布局、WebGL 和 Canvas 回归。
- [dev9 原稳定页](https://linyubin.github.io/MerryChristmas_For_NIO_NT2/vehicle-nt2-dev9/) 独立归档；dev4–dev8、dev10–dev13、R3、V1 保留原路径。

## 历史验证状态

V2.0 Alpha 3.2 已实施统一银河变换、枝层几何、三维挂件、笔画面积采样及30秒时序。仅完成 JS 编译及纯函数边界检查；WebGL/Canvas 实际渲染、车机实测、完整演出及交互回归尚待验收。液态玻璃为 Web 视觉近似而非 iOS 原生材质。Vercel 尚未实际部署。

本项目非蔚来官方产品。


Alpha 2：WebGL 深度代理、分画质挂件 LOD、背景采样玻璃和增量书法缓存。实际视觉验收仍未完成。详见 `docs/V2_ALPHA2_QA.md`。


Alpha 3: 分高度树体聚合、独立星冠、构图及深度修正、视觉验收脚本升级。GitHub Pages 发布说明见 `docs/GITHUB_PAGES.md`。

## V2.1 Beta 1 开发与验收

- [开发任务书：Cinematic Atmosphere Upgrade](docs/V2_1_BETA1_DEV_SPEC.md)
- [任务台账及决策记录](docs/V2_1_BETA1_TASKS.md)

以 Alpha 3.2 为基线，重构银河开场、庆典氛围及 Merry Christmas 双构图。W1–W4 已进入开发分支：四层银河、横向书法、玻璃采样、彩带、礼花、能量流和帧时诊断。方屏顶中方案仅为待 Owner 确认的原型。

- [Wave 4 验收报告、测试命令和回滚门禁](docs/V2_1_W4_QA.md)
- 源码同步：`node tools/build-standalone.mjs`；检查：`node tools/build-standalone.mjs --check`。
