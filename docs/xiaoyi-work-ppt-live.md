# 小艺 Work 多页 PPT Live 编辑 · 本地交接

日期：2026-12-17。分支：`codex/xiaoyi-poster-editor`。本版使用独立分支，不涉及 main 和线上部署。

## Xiaoyi Work Live Edit · 2026-12-17

在「编辑产品演示 PPT」开启 Live，从任意页说「第五页加上我的手写流程」。系统定位到已有的第 5 页「业务流程图」，在画布内打开文档扫描。也可以直接键入同一句话。标题下方默认留白，确认后在同一页绘制带节点、步骤编号和箭头的矢量流程图。

- 旧版任务升级时会保留已有修改和扫描记录。原先手动追加的页面从第 6 页开始排列。
- 顶栏只保留对话开关。说出或输入「新增一个空白页」可追加页面。在新增页上说「我这边加一个手绘流程」会扫描到该页。「我来画一下布局」仍打开手绘板。
- 拍摄后可以框选裁剪或重拍。确认后由 macOS Vision 在本机识别单行中从左到右的 2–6 个短标签。连线按顺序生成，不推断分支或回路。未识别到有效单行或本地服务不可用时保留扫描原图。整张流程图作为一个对象保存，可重新扫描、撤销、重做和刷新恢复。关闭、翻页或切换任务放弃未确认画面。摄像头不可用时可以导入扫描图片。
- 测试入口在 `packages/core/live-deck.test.ts` 和 `tests/workbuddy-live-deck.spec.ts`。浏览器用模拟转写及相机流，实际走共享扫描控件和持久化。

## 初始模板 · 五页深色科技产品演示

2026-12-17 · 模板 `templateVersion: 2 / templateRevision: 2`。深石墨底、暖白正文、克制红色强调；保留蓝金色产品屏幕。外层小艺 Work、共享控件、海报入口不换主题。

| 页面 | 内容来源 | 独立编辑对象与区域 |
|---|---|---|
| 1 产品封面 | 产品资料 PDF 第 1、3–5 页 | 主标题、产品名称、副标题定位、折叠产品图；18 英寸、13 英寸、约 1.16 kg 三项数据及各自条件；背景、页眉、注释 |
| 2 三大卖点 | PDF 第 3、6–8 页 | 大屏看全局、多方式表达、跨设备衔接；每组独立图标、8 字内短标题、解释和依据；导语、背景和适配条件 |
| 3 使用场景 | PDF 第 9–11 页 | 场景大图；对照资料、调整提案、标注反馈三项任务及说明；标题、导语、背景和示意图注释 |
| 4 价值总结 | PDF 第 11–14 页 | 会前准备、现场修改、会后交付三阶段的标题、说明、成果；产品价值、结束语、背景 |
| 5 业务流程图 | 用户手写流程 | 主标题、可重新扫描的流程图、背景 |

原资料：`/Users/hmi/Documents/mobile input agent/sample/华为MateBook-Fold非凡大师-产品介绍-2026-11-02.pdf`，以及同目录 `华为MateBook-Fold非凡大师产品介绍 副本.pptx`。这是 2026-11-02 的资料快照，未声称重新核实当前官网参数。屏幕矩形测量、重量不含键盘、笔与跨设备适配条件均保留。

两份图像复用原文件字节，来源见 `apps/web/public/assets/xiaoyi-work/live-deck-sources.json`。封面由原形态图右侧产品轮廓在 SVG 渲染层裁切；第三页是明确标为 AI 示意的办公图，不把图内文字或设备子部件假装成独立可编辑对象。采用截图后保持主体比例，并清除模板裁切信息。

### 新增可说的目标

- “第二页中间的卖点改成自由表达。”只改第二条短标题。
- “第二页中间图标换成羽毛。”只换图形，不改标题和面板底色。
- “第二页第二条卖点说明改成用适配的手写笔记录想法。”只改解释。
- “三个卖点参考本地文件重新整理。”默认仅改三条短标题，仍各不超过 8 个可见字符。
- “三个卖点参考本地文件，说明也一起更新。”明确要求后才同时改三条说明；每条解释不超过 36 个可见字符，并由源文证据支撑。
- “第三页场景大图错了，我截图给你。”打开截图控件，采用后替换整张场景大图。
- “第四页最后一步改成完成交付。”定位第三阶段标题。
- “结束语改成感谢聆听。”保持其他步骤不变。

语义名及分组在每页对象数据中声明，精确名称优先于宽泛区域名称。对象 ID、分组 ID、名称、别名和位置的完整清单：`artifacts/workbuddy-demo/poster/live-deck-dark-regions.json`。

### 模板兼容与接口

`LiveDeck` 增加独立模板版本、修订号和一次性 `templateBackup`。`LiveSlide` 增加主题、语义区域；`SlideObject` 增加分组、别名与排版样式；图片值支持原图裁切视窗和适配方式。稳定页 ID、对象 ID、任务归属保持不变。

升级时先保留原始页面、草稿、当前页和聊天快照。只有在所有历史版本中都未改动的字段才采用新模板默认值；用户改过的文字、颜色、图片、布局、删除状态和撤销/重做索引保留。用户图片的源地址、比例与轮廓作为整体保护，避免新模板裁切误伤截图。新模板增加的对象独立初始化，不生成虚假修改步骤。

`SellingPointFile` 和文件服务增加可选 `includeDescriptions`，默认 false，原海报调用行为不变。PPT 明确要求同步解释时才置 true；服务和采用端均检查长度与目标版本。

文字按正常字宽换行，不使用横向压缩。编辑后的长文可使用本区域下方空白，但不覆盖同列下一个对象；字号有下限，极长内容可在对象内滚动修改。初始五页已逐一检查无文本溢出。

### 此前版本的验证记录

- `npm test`：314 项核心测试通过，含语义区域、模板幂等升级、用户图片裁切保护、旧修改与重做保留。
- 核心服务、文件解析、布局服务和语音会话：16 项通过，含说明字段默认不写入、显式启用、空值及长度拒绝。
- PPT 共 13 项浏览器用例通过（含真实 PDF），原海报 Live 19 项回归通过。初轮运行中热更新干扰一次控件点击，另一启动命令冲突清掉录屏临时文件；停止并行运行后对应两项均重跑通过。迁移测试已等待真实修改保存完成后才写入旧版本 fixture。
- 真实 PDF 本轮通过网页选择、确认、真实 Gemini 返回与刷新恢复；语音使用模拟 ASR，截图/分割使用固定服务响应。未把这些自动化路径描述为真人麦克风或真实系统截图验收。
- 检查 1440、1280、1024、800 px 窗宽，聊天栏开合、单输入框、widget 与 chip 的 8px 间距及完整确认按钮。
- `npm run build:workbuddy-demo` 包含 TypeScript 检查并通过；正式构建包含两张素材及来源清单。网页原生对象可编辑，无 PPTX 导入/导出。

本轮证据：`live-deck-dark-page-1.png` 至 `live-deck-dark-page-4.png`（1280×720）、`live-deck-dark-overview.png`、`live-deck-dark-overview.html`、`live-deck-dark-desktop.png`、`live-deck-dark-regions.json`，以及同前缀 core / services / build / browser-final / final-targeted / migration 日志。文件均位于 `artifacts/workbuddy-demo/poster/`。

---

## 启动与入口

```sh
npm ci
npm run dev:workbuddy-demo -- --port 5209
```

打开 http://127.0.0.1:5209/ ，在左侧任务栏选择 **编辑产品演示 PPT**。首次加载自动加入一次；已有的「生成推广海报」和编辑记录保留。页面刷新恢复上次页码、修改与草稿，对话默认收起。

内置五页 16:9 演示，包含封面、三大卖点、工作场景、总结和业务流程图。文字、图标、图片均是独立对象。此版本不包含 PPTX 导入、导出或整套重生成。

## 可直接使用的演示台词

1. 开启 **Live**：“把主标题改为折叠屏敞开用。”停顿，等待文字更新。
2. “改为红色。”停顿，颜色修改完成，色值 chip 默认收起。点击 chip，手动调为喜欢的颜色，确认后再次收起。
3. “切到第二页。”然后说：“这三个卖点参考我本地的资料重新整理。”选择并确认 PDF / TXT / Markdown 文件。采用的三条卖点各不超过 8 个可见字符；图标不变。
4. “切到第三页。”鼠标指向产品图，说：“这个图错了，我截图给你。”选择系统截图或浏览器截图，选定主体并采用。取消时作品不变。
5. “把第四页标题改为感谢聆听。”系统自动定位第四页。可以继续说：“把正文改为期待与你一起展开未来。”
6. “第五页加上我的手写流程。”在文档扫描中拍摄或导入图片，然后点击确认。
7. 点击右侧先前步骤，可返回对应页面及对象。撤销和重做只影响该页该对象。刷新后检查结果仍在。

未开启 Live 时，可在画布上 hover 对象并按住空格说话，松开后提交。输入框与控件内空格保留正常作用。打字通过发送按钮或 Enter 提交；中文选词 Enter 不提交。

## 数据与组件分工

- `packages/core/live-deck.ts`：版本化页/对象数据、语义页导航、对象定位、局部历史与版本校验。
- `apps/web/src/presentation/seed.ts`：五页模板及一次性任务初始化，复用原产品素材。
- `apps/web/src/presentation/PresentationEditor.tsx`：任务级编辑宿主、固定输入、页面导航、材料确认、历史列表。
- `apps/web/src/presentation/SlideCanvas.tsx`：16:9 对象渲染及产品轮廓；坐标为每页 1280×720，不复用海报坐标。
- `apps/web/src/artifact-voice.ts`：从原海报提取的公共语音会话。`poster/poster-voice.ts` 保留原 API 的兼容导出。首页语音不变。
- 颜色、文件、手绘和浏览器截图沿用已安装的 `@mobile-input/controls@1.8.3`。系统截图和主体分割仍使用原本机服务。
- `scripts/slide-layout.ts`：根据确认的手绘向已有 Gemini 文本服务请求对象位置；只写入校验后的页内坐标，失败保留原页。

指令绑定任务、页、对象及版本。处理中的旧请求不得覆盖新改动或抢回当前页。换页关闭上一页浮层；已开始的直接编辑仍归属原对象，待采用材料请求取消。清理演示时保留两个干净模板入口；它属于用户显式操作，本轮没有清理用户的数据。

## 前版基础验证留档

- 类型检查及 `npm run build:workbuddy-demo` 通过。
- `npm test`：311 项核心测试通过。
- `npx tsx --test scripts/slide-layout.test.ts scripts/workbuddy-demo-service.test.ts scripts/poster-file-source.test.ts tests/poster-voice.test.ts`：13 项通过，含独立 ESM 服务加载。
- PPT 9 项与原海报 Live 19 项浏览器回归通过，另 1 项真实 PDF 浏览器测试通过：跨页保存、明确跨页语句、迟到回调、目标草稿、中文选词、失焦、任务切换、空格按住说话、文件确认、截图取消/采用、独立撤销/重做、手绘失败重试、清理入口兼容。
- 页面布局已检查 1440、1280、1024、800 px 宽、1024 px 高；对话开合时固定输入可见。颜色 widget 与 chip 保持 8px 间距，确认按钮完整在视口中。
- 实际 PDF 已发送给本地服务并由真实 Gemini 返回：`展开18英寸`、`玄武水滴铰链`、`星闪无线连接`，带源文证据。原文件未复制进源码仓库。

证据保存在 `artifacts/workbuddy-demo/poster/live-deck-*`，不进入 Git：

- `live-deck-cover.png` / `live-deck-features.png`：1440×1024 真实页面截图。
- `live-deck-color-800.png`：800 px 宽窗口的完整颜色面板。
- `live-deck-real-pdf-ui.png`：浏览器真实 PDF 采用与刷新恢复（第三条由模型返回为「屏占比92%」）。
- `live-deck-real-file.json`：真实本地 PDF 服务返回（与自动化固定返回值区分）。
- 浏览器回归：`tests/workbuddy-live-deck.spec.ts`。

**验证边界**：Live 和按住空格使用真实 UI / 键盘事件及模拟 ASR 回调，未以真人麦克风完成验收。截图取消、采用和历史使用固定截图/分割返回做回归，本轮未重新操作系统截图授权窗口或验收新截图的真实分割质量。手绘的 UI 与位置采用/失败路径使用模拟服务；实际布局模型结果仍需设计验收。封面和其他初始幻灯片为本地分层模板，文字/颜色直接修改没有伪装成图像生成。

真实 PDF 的浏览器路径可显式运行（会调用现有 Gemini 服务，需本地密钥配置）：

```sh
LIVE_DECK_REAL_FILE=1 npx playwright test --config playwright.workbuddy-demo.config.ts tests/workbuddy-live-deck.spec.ts --grep 'real product PDF'
```

密钥延续项目既有本机配置，不写入源代码。测试浏览器使用隔离数据，不污染用户正在使用的海报和 PPT。

## Batch main-title color and font · 2026-12-07

Say in Live, or type and send:

- `所有页的主标题都改成红色、微软雅黑。`
- `所有页主标题颜色改成红色。`
- `所有页主标题字体改成微软雅黑。`

Only text objects with `role: title` participate. Each instruction commits its changed owners atomically and appears once in 修改步骤, with separate adopted color/font chips. Click either chip to use the installed shared ColorWidget/FontWidget at the current values; historical chips retain their original values. Confirmation of a different value creates one new batch; cancel or an unchanged value creates none. Completed chips stay collapsed. Color and font remain separate from content and geometry. Font family IDs come from the shared Windows font catalog, with Noto Sans SC/sans-serif rendering fallback on machines missing the selected font; this package does not redistribute proprietary font files.

Batch undo/redo moves all participating objects together and survives refresh. Subsequent changes to one of these titles must be undone first; unrelated subtitle/body edits never block or change with this transaction. Async operations snapshot every owner version and abort the entire batch if any owner became stale. Older tasks without font/transaction metadata remain compatible.

Implementation: optional `SlideValue.fontFamily`, revision batch ID/owner keys/field list, atomic `changeSlideBatch`, grouped `deckSteps` and guarded `undoSlideBatch`. Both the canvas and thumbnails use the persisted font family. No PPTX import/export, deployment or shared package source changes.

Validation for this increment: 317 core tests passed; 15 distinct PPT browser regressions passed across the full run and final targeted run (the optional real-PDF integration was not repeated). TypeScript and standalone production build passed. Browser coverage includes simulated Live with terminal punctuation, four-title color/font commit, unchanged non-title snapshots, shared font cancellation/reset-to-current/confirmation, historical value versus current widget value, grouped undo/redo after refresh, color scope, 1440/1280/1024/800px panel bounds, page changes and superseding instructions during async edits. Existing file/capture tests use fixtures; no new microphone or real capture acceptance is claimed. Evidence: `artifacts/workbuddy-demo/poster/live-deck-batch-{core,build,browser,regression}.log` and `live-deck-batch-font.png`.
