# Merry Christmas For NIO NT2

面向蔚来 NT2 近方屏车机浏览器的互动圣诞粒子光影秀，同时支持 PC 高画质模式。

## 当前版本

V2.0 Alpha 3.2：艺术表现重构第三阶段（待浏览器视觉和实车验收）。

- 银河姿态过渡、金色圣诞树、彩色粒子挂件、前景雪花、流星和烟花。
- 手写 Merry Christmas 粒子终幕，完成后缩小至左上区域。
- 滑动粒子互动、快速长滑流星、点击涟漪、长按烟花。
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

- 车机：`?quality=car&layout=square`
- PC：`?quality=high&layout=wide`
- Canvas 兼容：`?quality=safe&layout=square`
- 开发评审：`?review=1`

## Vercel

导入本 GitHub 仓库，根目录为仓库根目录，Framework Preset 选择 Other，无需安装依赖或执行构建。部署入口为根目录 index.html。车机以实际浏览器支持情况为准。

## 验证状态

V2.0 Alpha 3.2 已实施统一银河变换、枝层几何、三维挂件、笔画面积采样及30秒时序。仅完成 JS 编译及纯函数边界检查；WebGL/Canvas 实际渲染、车机实测、完整演出及交互回归尚待验收。液态玻璃为 Web 视觉近似而非 iOS 原生材质。Vercel 尚未实际部署。

本项目非蔚来官方产品。


Alpha 2：WebGL 深度代理、分画质挂件 LOD、背景采样玻璃和增量书法缓存。实际视觉验收仍未完成。详见 `docs/V2_ALPHA2_QA.md`。


Alpha 3: 分高度树体聚合、独立星冠、构图及深度修正、视觉验收脚本升级。GitHub Pages 发布说明见 `docs/GITHUB_PAGES.md`。

## 下一阶段：V2.1 Beta 1（计划）

- [开发任务书：Cinematic Atmosphere Upgrade](docs/V2_1_BETA1_DEV_SPEC.md)
- [任务台账及决策记录](docs/V2_1_BETA1_TASKS.md)

以 Alpha 3.2 为基线，重构银河开场、庆典氛围及 Merry Christmas 双构图。当前仅落盘任务书，运行时版本不变；后续在独立开发分支验证，未批准不发布 Beta。
