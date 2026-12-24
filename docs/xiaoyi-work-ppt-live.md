# 小艺 Work 多页 PPT Live 编辑 · 本地交接

日期：2026-12-22。分支：`codex/xiaoyi-poster-editor`。本版使用独立分支，不涉及 main 和线上部署。

[产品需求简报](xiaoyi-work-prb.md) · [当前功能规格](xiaoyi-work-specification.md) · [PPT 与文档共用的对象定位](xiaoyi-work-artifact-labels.md)

## 第四页手绘重排

1. 打开「编辑产品演示 PPT」第 4 页。新示例依次列出会前准备、现场修改、会后交付。模板版本 2 的第 3 次修订保留已有修改的第四页，包括撤销过的记录。
2. 开启 Live，指向「现场修改」并说「这个布局变成纵向的排列，我来画下布局」。笔标记跟随开口时在页面内的指向。也可以键入「我来画一下」。普通的「调整布局」仍先给出收起的控件。
3. 开启画笔时原页保持原亮度。在整页绘制三个大致并排的图框，在下方各画一两条文字示意线。加减按钮缩放整组笔迹。确认后按三等列对齐。未识别时可补画，按 Esc 放弃本次草图。
4. 点击任一灰框的「图片」，可在共享图片选择控件的「项目推荐」中查看三张示例图。勾选标记对应当前要替换的列，可点另一张切换。点「选择图片」可替换该列，再点「确认」一次采用三张。关闭控件会丢弃未确认的选图，保留排版和灰框。
5. 在「修改步骤」依次撤销三列配图和页面布局，再按相反顺序重做。采用后的图片可用「图片 2 旋转 15 度」等指令独立调整。

第四页在确认后将归一化笔迹和用户要求交给 Astra 判断三列布局，不解析手写字。预设图片依次为办公场景、手写批注和折叠形态，前两张是示意图。推荐图片来自预设素材，不搜索磁盘。手动替换图片在本地解码，长边最多 1280 像素。其他页的草图继续走已有布局服务。

## PPT 对象参数

从侧栏打开「编辑产品演示 PPT」，或在首页生成演示。键入指令时可以先点选目标，也可以直接说出或输入页码和组件名。明确的页码与组件名优先。

- **跨页定位**。悬停修改步骤中的对象时，主画布临时显示对应页并高亮对象。移开恢复当前页、原选择和草稿。点击对象名或蓝色参数才切换到那一页继续编辑。缩略图只负责翻页和同步预览。Live 翻页结束后，新指令默认作用于当前页，翻页前已开始的语句仍绑定原对象。
- **悬停定位**。指向「小标题 1」时，画布显示灰框，输入框保持原样。打开 Live 或按住空格后，开口说「改成红色」，目标亮起蓝紫光边，输入框显示「**小标题 1** 改成红色」。补充的名称只用于显示，提交的原话仍是「改成红色」。
- **语音定位**。说「小标题 1」只定位，不产生修改记录。继续说「改成红色」时光边亮起。直接说「把**小标题 1**改成红色」时，原话中的名称只出现一次。执行完成后灰框保留，可继续说「再大一点」将字号增加 2。
- **锁定时机**。Live 优先用本地麦克风活动锁定目标，未检测到时按首段有效转写锁定。空格按下时锁定对象，检测到语音后才在输入框显示名称。

| 对象 | 可直接试的指令 |
| --- | --- |
| 文字 | 主标题字号改为 48，字间距改为 4 |
| 图标 | 第二页第二枚图标线宽改为 3 |
| 场景图片 | 第三页图片圆角改成 32，透明度改成 70%，旋转 10 度 |
| 图片尺寸 | 把图片宽度调到 600，或单独说「调整图片尺寸」打开宽高面板 |
| 流程图 | 第五页流程图线宽改为 5 |
| 背景 | 背景透明度改为 80% |

尺寸以 1280 × 720 的幻灯片坐标计算。默认锁定宽高比，明确指定宽高时取消联动。文字的间距控制字间距，图片的线宽控制边框，图标和流程图使用自身笔画或连线。透明度沿用控件库读数，100% 为完全可见。角度按顺时针计算，「旋转 15 度」在当前角度上增加，「角度改成 15 度」指定绝对值。

说出或输入调整要求后，画布先显示收起的 chip。点击 chip 或修改步骤里的蓝色参数可以展开控件，确认后收起。截图、扫描和文件由用户点击后启动。明确说「我来画一下」直接开启全页画笔。拖动时只预览当前画布，按 Esc 或关闭会放弃预览。确认后更新缩略图和历史。同一对象的同一参数再次调整时，在原句更新蓝色数值，其他参数保留。旧版本连续微调同一参数的记录合并显示，一次撤销回到调整前。确认相同值不会添加步骤。参数按单个对象调整，原有全页主标题颜色、字体批量操作保留。

## PPT 修改步骤与旧任务

在 [本地首页](http://127.0.0.1:5209/) 打开「编辑产品演示 PPT」。首页生成的演示也使用同一个编辑器。转写定稿或键入提交后，右侧将同一轮对同一对象的多个参数合成一句，各参数可单独点击。不同对象分行，批量操作保留完整对象集合。

- 在第三页说「标题改成红色，产品图换成我的截图」。列表先显示两行。颜色写入后第一行打勾，第二行等到采用截图才打勾。取消截图只移除对应的等待行。
- 点击蓝色值可重新调整。悬停或用 Tab 聚焦步骤可定位对象和使用撤销、重做。批量主标题的颜色与字体分别可调，整组一起撤销。一次文件更新或布局调整也只占一行。
- 说「第五页加上我的手写流程」后，在原来的第五页扫描。确认材料后显示识别状态，流程图或保底扫描图实际写入后才完成。
- 侧栏仅显示「新任务 · Prompt 转 Chip」和「编辑产品演示 PPT」两个示例。首页的四种文本样式仍可从设置切换。旧分层海报原始记录保存在本机 IndexedDB 的 `archivedPosters`，不参与侧栏、搜索或演示重置。普通图片和混合任务中的其他成果仍可访问。浏览器清除站点数据会同时移除本机归档。

## 用悬停名称编辑

- PPT Live 和键入共用组件名称表。同页重名组件按当前可见顺序编号，例如「小标题 2」。说「小标题二改成折叠随行」「第二个小标题改成红色、微软雅黑」或「删除第二页小标题 2」都能定位。删除和撤销会刷新显示序号，历史仍绑定原对象。没有序号时优先使用同类已指向或已选对象，仍有歧义时等待补充。
- 文字可以改内容、字色和字体。要把色名作为文案可以输入「注释改成『红色』」。图标可换图形和颜色，背景可改色，图片改色会叠加保留透明度的色调，替换通过截图确认。流程图可重新扫描，已识别的流程还可以说「流程图改成需求、原型、验证」。没有文字层的组件不应用字体。
- 文档和图片在结果页输入框听写或键入后发送，指令只作用于当前打开的成果。删除表格单元格清空其内容并保留表格结构。文档颜色和字体随任务保存，下载的 Markdown 只包含源文字。图片可选本地文件替换，调色后下载为 PNG。
- 字体使用控件库的字体名称。设备缺少指定字体时沿用海报的本机回退字体。

## 首页生成可编辑 HTML 演示

在项目根目录执行 `npm run dev:workbuddy-demo -- --host 127.0.0.1 --port 5209 --strictPort`。打开 [小艺 Work 首页](http://127.0.0.1:5209/)。生成和 Live Edit 读取服务端 GPT 配置。发送「做一份三页的 PPT，主题是城市骑行。第一页是封面，包含标题和副标题。第二页列出三条骑行准备要点，第三页总结。深蓝色背景，白色文字。」

生成完成后进入当前任务的 Live Edit。默认不打开麦克风。点 Live 后说「第二页第二条改成检查头盔与车灯」，或指向任意一条说「把这个改成检查车灯」。也可以点击对象后在底部输入改法。说「第二页讲稿改成出发前记得检查车辆」会打开对话栏并更新该页讲稿。顶栏可放映和下载含当前修改的 HTML，左上返回任务成果可查看同一任务的其他文件。

- `packages/core/generated-deck.ts` 只接收通过校验的生成数据，按页构建章节名、标题、副标题、独立段落或列表项、引用的图片和背景。讲稿单独保存在该页，放映时隐藏。页面顺序取自生成结果，内置五页模板的升级逻辑跳过这些任务。
- `SlideCanvas.tsx` 用 section、h1、h2、p、ul/li 和 img 渲染。标签由应用按内容类型指定，模型返回的字符串始终作为文本。每页和对象的标识随任务保存，用户改写标题或段落不会改变标识。语音、鼠标和撤销共用同一份编辑记录。
- `ArtifactHoverLabel` 在组件左上方显示通用组件名，例如主标题、正文、列表项和图片。PPT、文档和图片共用 `data-artifact-part` 类型表。HTML 标签负责内容结构，语音和读屏保留原有具体对象名。悬停提示不进入保存内容和导出文件。
- 下载的 HTML 可离线查看，连续滚动翻页。继续编辑请打开浏览器原任务。图片以整张为目标，照片里的文字没有单独的对象。旧版普通成果仍使用原编辑器。

## Xiaoyi Work Live Edit · 2026-12-17

在「编辑产品演示 PPT」开启 Live，从任意页说「第五页加上我的手写流程」。系统定位到已有的第 5 页「业务流程图」，在画布内显示收起的扫描入口，点击后打开文档扫描。也可以直接键入同一句话。标题下方默认留白，确认后在同一页绘制带节点、步骤编号和箭头的矢量流程图。

- 旧版任务升级时会保留已有修改和扫描记录。原先手动追加的页面从第 6 页开始排列。
- 顶栏不放扫描和新增空白页按钮。说出或输入「新增一个空白页」可追加页面。在新增页上说「我这边加一个手绘流程」会扫描到该页。「我来画一下布局」仍打开手绘板。
- 拍摄后可以框选裁剪或重拍。确认后将裁剪扫描图发给 OpenAI 的 Astra，识别按顺序排列的 2–6 个短标签和可选说明。连线按顺序生成，不推断分支或回路。未识别到有效流程或服务不可用时保留扫描原图。整张流程图作为一个对象保存，可重新扫描、撤销、重做和刷新恢复。关闭、翻页或切换任务放弃未确认画面。摄像头不可用时可以导入扫描图片。
- 测试入口在 `packages/core/live-deck.test.ts` 和 `tests/workbuddy-live-deck.spec.ts`。浏览器用模拟转写及相机流，实际走共享扫描控件和持久化。

## 历史模板 · 五页深色科技产品演示（修订 2，第四页已由修订 3 替代）

2026-12-17 · 模板 `templateVersion: 2 / templateRevision: 2`。深石墨底、暖白正文、克制红色强调；保留蓝金色产品屏幕。外层小艺 Work、共享控件、海报入口不换主题。

| 页面 | 内容来源 | 独立编辑对象与区域 |
|---|---|---|
| 1 产品封面 | 产品资料 PDF 第 1、3–5 页 | 主标题、产品名称、副标题定位、折叠产品图；18 英寸、13 英寸、约 1.16 kg 三项数据及各自条件；背景、页眉、注释 |
| 2 三大卖点 | PDF 第 3、6–8 页 | 大屏看全局、多方式表达、跨设备衔接；每组独立图标、8 字内短标题、解释和依据；导语、背景和适配条件 |
| 3 使用场景 | PDF 第 9–11 页 | 场景大图；对照资料、调整提案、标注反馈三项任务及说明；标题、导语、背景和示意图注释 |
| 4 价值总结 | PDF 第 11–14 页 | 三阶段的标题、说明、成果和重排后可选的三张配图，另有产品价值、结束语和背景 |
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
- 接入 GPT 前，真实 PDF 通过网页选择、确认、真实 Gemini 返回与刷新恢复；语音使用模拟 ASR，截图/分割使用固定服务响应。未把这些自动化路径描述为真人麦克风或真实系统截图验收。
- 检查 1440、1280、1024、800 px 窗宽，聊天栏开合、单输入框、widget 与 chip 的 8px 间距及完整确认按钮。
- `npm run build:workbuddy-demo` 包含 TypeScript 检查并通过；正式构建包含两张素材及来源清单。网页原生对象可编辑，无 PPTX 导入/导出。

本轮证据：`live-deck-dark-page-1.png` 至 `live-deck-dark-page-4.png`（1280×720）、`live-deck-dark-overview.png`、`live-deck-dark-overview.html`、`live-deck-dark-desktop.png`、`live-deck-dark-regions.json`，以及同前缀 core / services / build / browser-final / final-targeted / migration 日志。文件均位于 `artifacts/workbuddy-demo/poster/`。

---

## 启动与入口

```sh
npm ci
npm run dev:workbuddy-demo -- --port 5209
```

打开 http://127.0.0.1:5209/ ，在左侧任务栏选择 **编辑产品演示 PPT**。首次加载自动加入一次。旧海报入口已隐藏，原有记录留在本机。页面刷新恢复上次页码、修改与草稿，对话默认收起。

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
- 颜色、文件、手绘和浏览器截图沿用已安装的 `@mobile-input/controls@1.9.0-preview.3`。系统截图和主体分割仍使用原本机服务。
- `scripts/slide-layout.ts`：根据确认的手绘向 GPT 文本服务请求对象位置；只写入校验后的页内坐标，失败保留原页。

指令绑定任务、页、对象及版本。处理中的旧请求不得覆盖新改动或抢回当前页。换页关闭上一页浮层；已开始的直接编辑仍归属原对象，待采用材料请求取消。清理演示时保留两个干净模板入口；它属于用户显式操作，本轮没有清理用户的数据。

## 前版基础验证留档

- 类型检查及 `npm run build:workbuddy-demo` 通过。
- `npm test`：311 项核心测试通过。
- `npx tsx --test scripts/slide-layout.test.ts scripts/workbuddy-demo-service.test.ts scripts/poster-file-source.test.ts tests/poster-voice.test.ts`：13 项通过，含独立 ESM 服务加载。
- PPT 9 项与原海报 Live 19 项浏览器回归通过，另 1 项真实 PDF 浏览器测试通过：跨页保存、明确跨页语句、迟到回调、目标草稿、中文选词、失焦、任务切换、空格按住说话、文件确认、截图取消/采用、独立撤销/重做、手绘失败重试、清理入口兼容。
- 页面布局已检查 1440、1280、1024、800 px 宽、1024 px 高；对话开合时固定输入可见。颜色 widget 与 chip 保持 8px 间距，确认按钮完整在视口中。
- 接入 GPT 前，实际 PDF 已发送给本地服务并由真实 Gemini 返回：`展开18英寸`、`玄武水滴铰链`、`星闪无线连接`，带源文证据。原文件未复制进源码仓库。

证据保存在 `artifacts/workbuddy-demo/poster/live-deck-*`，不进入 Git：

- `live-deck-cover.png` / `live-deck-features.png`：1440×1024 真实页面截图。
- `live-deck-color-800.png`：800 px 宽窗口的完整颜色面板。
- `live-deck-real-pdf-ui.png`：浏览器真实 PDF 采用与刷新恢复（第三条由模型返回为「屏占比92%」）。
- `live-deck-real-file.json`：真实本地 PDF 服务返回（与自动化固定返回值区分）。
- 浏览器回归：`tests/workbuddy-live-deck.spec.ts`。

**验证边界**：Live 和按住空格使用真实 UI / 键盘事件及模拟 ASR 回调，未以真人麦克风完成验收。截图取消、采用和历史使用固定截图/分割返回做回归，本轮未重新操作系统截图授权窗口或验收新截图的真实分割质量。手绘的 UI 与位置采用/失败路径使用模拟服务；实际布局模型结果仍需设计验收。封面和其他初始幻灯片为本地分层模板，文字/颜色直接修改没有伪装成图像生成。

真实 PDF 的浏览器路径可显式运行（会调用现有 GPT 服务，需本地密钥配置）：

```sh
LIVE_DECK_REAL_FILE=1 npx playwright test --config playwright.workbuddy-demo.config.ts tests/workbuddy-live-deck.spec.ts --grep 'real product PDF'
```

密钥延续项目既有本机配置，不写入源代码。测试浏览器使用隔离数据，不污染用户正在使用的海报和 PPT。

## Batch main-title color and font · 2026-12-07

Say in Live, or type and send:

- `所有页的主标题都改成红色、微软雅黑。`
- `所有页主标题颜色改成红色。`
- `所有页主标题字体改成微软雅黑。`

Only text objects with `role: title` participate. Each instruction commits its changed owners atomically and appears once in 修改步骤, with separate blue color and font links. Click either link to use the installed shared ColorWidget/FontWidget at the current values; historical links retain their original values. Confirmation of a different value creates one new batch; cancel or an unchanged value creates none. The canvas widget stays collapsed after adoption. Color and font remain separate from content and geometry. Font family IDs come from the shared Windows font catalog, with Noto Sans SC/sans-serif rendering fallback on machines missing the selected font; this package does not redistribute proprietary font files.

Batch undo/redo moves all participating objects together and survives refresh. Subsequent changes to one of these titles must be undone first; unrelated subtitle/body edits never block or change with this transaction. Async operations snapshot every owner version and abort the entire batch if any owner became stale. Older tasks without font/transaction metadata remain compatible.

Implementation: optional `SlideValue.fontFamily`, revision batch ID/owner keys/field list, atomic `changeSlideBatch`, grouped `deckSteps` and guarded `undoSlideBatch`. Both the canvas and thumbnails use the persisted font family. No PPTX import/export, deployment or shared package source changes.

Validation for this increment: 317 core tests passed; 15 distinct PPT browser regressions passed across the full run and final targeted run (the optional real-PDF integration was not repeated). TypeScript and standalone production build passed. Browser coverage includes simulated Live with terminal punctuation, four-title color/font commit, unchanged non-title snapshots, shared font cancellation/reset-to-current/confirmation, historical value versus current widget value, grouped undo/redo after refresh, color scope, 1440/1280/1024/800px panel bounds, page changes and superseding instructions during async edits. Existing file/capture tests use fixtures; no new microphone or real capture acceptance is claimed. Evidence: `artifacts/workbuddy-demo/poster/live-deck-batch-{core,build,browser,regression}.log` and `live-deck-batch-font.png`.

## 静默语音验收

打开五页示例的封面，点击 Live，等到「收音中」。指向主标题说「这个字贴得太紧了，我想自己调一下」，核对「间距」入口收起、原字距不变。保持鼠标位置，接着说「帮我找到讲重量的那个数字」，应定位到「约 1.16 kg」。关闭 Live 后指向标题，按住空格说「把主标题改成红色」，松开后仅修改一次。

本地 Chrome 使用 Kokoro 中文合成音频通过虚拟麦克风接入真实 GPT-Live 1.2，已验证以上指令。接入 Decisions API 后再次验证了推荐间距控件和跨对象定位重量，生成式改写与复杂解析由 GPT-6.3 Astra 处理。虚拟输入不覆盖物理麦克风的系统授权、环境噪声和真人口音。自动回归使用隔离的识别器和模拟事件，避免测试发送音频。
