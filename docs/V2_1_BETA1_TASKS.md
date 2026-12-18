# V2.1 Beta 1 任务台账

基线：`d5db609294bfc181203cd72d1042e749e59bc2aa`。详细需求、实施方法和验收标准以 [V2.1 Beta 1 开发任务书](V2_1_BETA1_DEV_SPEC.md) 为准。本台账初始状态均为 NOT_STARTED，不代表现有 Alpha 3.2 的功能未实现。

| ID | 优先级 | 任务 | 依赖 | 状态 | 证据 / Commit |
|---|---|---|---|---|---|
| B21-00 | P0 | 基线与真实构图原型 | — | PARTIAL | [W1 QA](V2_1_W1_QA.md) |
| B21-01 | P0 | 四层银河几何 | 00 基线 | DONE_CODE | [W1 QA](V2_1_W1_QA.md) |
| B21-02 | P0 | 自转与倾转解耦 | 01 | PARTIAL | [W1 QA](V2_1_W1_QA.md) |
| B21-03 | P0 | 银河开场光效 | 01,02 | DONE_CODE | [W1 QA](V2_1_W1_QA.md) |
| B21-04 | P0 | 双布局和横签字形 | 00 | PARTIAL | [W2 QA](V2_1_W2_QA.md) |
| B21-05 | P0 | 高能书写和金色笔触 | 04 | DONE_CODE | [W2 QA](V2_1_W2_QA.md) |
| B21-06 | P1 | 玻璃材质 | 04,05 | PARTIAL | [W3 QA](V2_1_W3_QA.md) |
| B21-07 | P1 | 四层节庆氛围 | 02,03 | DONE_CODE | [W3 QA](V2_1_W3_QA.md) |
| B21-08 | P1 | 树体与挂件精修 | 07 | PARTIAL | [W3 QA](V2_1_W3_QA.md) |
| B21-09 | P0 | 渲染/性能/兼容门禁 | 贯穿全部 | PARTIAL | [W4 QA](V2_1_W4_QA.md) |
| B21-10 | P0 | 视觉 QA、发布、回滚 | 01–09 | PARTIAL | [W4 QA](V2_1_W4_QA.md) |

状态：NOT_STARTED / DONE_CODE / PARTIAL / BLOCKED / VERIFIED。每项更新须含时间、HEAD、命令与实际证据；审美评分、NT2 实机、Pages 公开预览各自独立。未取得证据不能关闭对应门禁。

## 待决策
- D01：NT2 顶部居中横签 vs 紧凑左上横签（B21-00 / Owner）
- D02：30 秒内高潮的精确时点、银河臂数量和亮度（W1 实际录屏后）
- D03：Car 玻璃走采样模糊还是低分辨率折射（B21-06/09 实测后）
- D04：是否开放未实车验收的 Beta 预览（B21-10 / Owner）

## 验收记录
初始：未执行 V2.1 开发或验收，保留 Alpha 3.2 线上预览。 

W1 runtime commit: bdc3b9c300fa4afb84863f99f901853c9a26115f. Actual screenshots, GLSL and owner decision pending. Review-only layout prototypes.

W2: continuous signature morph, gather/trail/gold sweep implemented; provisional auto square-center and wide-left on isolated development branch. Original stroke groups including underline retained. B21-04 remains PARTIAL pending owner selection and real pixel review. B21-05 DONE_CODE only. See [W2 evidence](V2_1_W2_QA.md).

W3: new festive layers and adjusted tree/ornaments, padded glass sampling. Independent EGL shader link and glass pixel probe PASS; full browser and NT2 remain open. B21-06 PARTIAL (Car sampled blur, no measured shader performance or aesthetic signoff), B21-07 DONE_CODE, B21-08 PARTIAL (12-angle actual visible ornament checks pending). See [W3 QA](V2_1_W3_QA.md).

W4 (2026-12-18): frame cadence/diagnostics, review settle, input/fallback hardening, byte-sync build and comprehensive browser regression harness. All 5 pure regressions + full mocked runtime + native EGL shader/depth/glass/projection probes PASS. Real Chromium blocked at launch; Owner visual review, NT2 10min and release/rollback execution not run. No VERIFIED promotion, no merge or Pages switch. [W4 QA](V2_1_W4_QA.md).
