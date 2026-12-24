# 小艺 Work · 项目交接

2026-12-24 · [线上应用](https://xiaoyi-work.vercel.app) · [产品需求与交互规格](xiaoyi-work-prd.zh.md) · [English](xiaoyi-work-handoff.en.md)

## 1　先跑通一次导出

解压后在含 `package.json` 的根目录运行以下命令。使用 Node.js 24、npm 及桌面 Chrome。首次安装需要联网。

```sh
npm ci
npm run dev:workbuddy-demo
```

打开 [本地应用](http://127.0.0.1:5198/)。若端口已占用，运行 `npm run dev:workbuddy-demo -- --port 5209` 并访问新端口。浏览器按来源保存草稿。端口不同会看到不同的数据。

1. 打开「编辑产品演示 PPT」，切到第 4 页，点「现场修改」，右上角点「播放与导出」。片段应为 04，高亮对象跟随所选文字。
2. 加上标注，切至下一片段再切回，确认标注仍在。预览、暂停、全屏，Esc 退出全屏。导出默认五页应得到 25 秒横版 MP4。
3. 打开海底捞示例，默认三屏应导出 15 秒竖版视频。上述流程无需 API Key。修改示例数据会影响实际结果。

## 2　服务配置与数据边界

本地在根目录创建不入库的 `.env.local`，仅在服务端配置下列变量，改后重启。生产用项目环境变量。禁止使用 VITE_ 前缀或把密钥发进聊天。

| 变量 | 用途 |
|---|---|
| OPENAI_API_KEY | 生成和语义编辑用项目专属 Key。服务调用可能计费。 |
| WORKBUDDY_OPENAI_KEY_SHA256 | 可选的 Key 指纹。存在时必须匹配，否则服务停用，禁止回退。轮换时两项一起改。 |
| WORKBUDDY_OPENAI_KEY_FILE | 仅本地，未设 Key 或指纹时可从单密钥文件读取。 |
| WORKBUDDY_OFFLINE | 启动进程前设为 1 可禁用真实模型请求，用于自动化测试。 |

访问 `/api/workbuddy-demo/status` 核对 configured 和模型名。此检查只证明配置被读取。真实模型访问需要另做授权请求。生成用 `generate`，编辑决策用 `interpret`，WebRTC 握手用 `live-session`，文本润色用 `polish`，草图和扫描用 `slide-layout`、`slide-flow`。同源入口见 `api/workbuddy-demo/[action].ts`。

配置的路由为 gpt-live-1.2 静默转写、gpt-6-luna 快速决策、gpt-6.3-astra 生成与复杂编辑、gpt-image-2 辅助配图。实际可用性依赖账户权限。语音和确认的材料可能离开设备。视频预览、旁白解码和 MP4 编码留在浏览器内。公开演示使用样例数据，勿提交敏感资料。

## 3　源码地图

| 维护任务 | 从这里开始 |
|---|---|
| 首页、输入、控件、成果和存储 | `apps/web/src/workbuddy-demo-{main,composer,popover,results,storage}.*` |
| 对象注册、文档修改、演示和原型 | `packages/core/{artifact-targets,artifact-result-edit,live-deck,prototype-canvas}.ts` |
| 选择、收音和画布 | `apps/web/src/presentation/{PresentationEditor.tsx,SlideCanvas.tsx,LiveRecognition.ts}` |
| 播放与导出 | 同目录的 VideoExport.tsx 适配成果，VideoDialog.tsx 管理片段与播放，video-render.ts 合成与编码，video-export.css 管理样式。文档分页在 workbuddy-demo-results.tsx。 |
| 服务与模型 | `scripts/workbuddy-{demo-service,openai,semantic,decisions,live-session}.ts` |

共享控件固定为 `@mobile-input/controls@1.9.0-preview.3`，归档随附本地安装包。新格式需提供稳定对象与可见名称、支持的动作、只读画面及视频目标映射。不要复制缩略图选区或把编辑工具烘焙到视频。

## 4　验证、发布与回退

```sh
npm run check
npm test
npm run test:workbuddy-demo:service
npm run build:workbuddy-demo
npm run test:workbuddy-demo -- workbuddy-live-deck.spec.ts workbuddy-demo-results.spec.ts --workers=2
```

浏览器测试使用桌面 Chrome、独立端口 5298 和模型替身。真实 PDF、麦克风、相机与账户扣费单独验收。导出按钮无响应时先检查浏览器 H.264 编码能力，带旁白还需 AAC。素材加载失败时检查来源和图片可读性。长视频占用内存较多，先缩短片段排查。

发布来源为 [独立分支](https://github.com/purryc/mobile-input/tree/codex/xiaoyi-poster-editor)。从仓库运行 `node scripts/workbuddy-demo-release.mjs artifacts/workbuddy-demo/release/<new-name>`，或直接使用解压后的独立包。在已核实的项目目录运行 `vercel project inspect --non-interactive`，核实为 purrycs-projects/xiaoyi-work，再运行 `vercel deploy --prod`。勿将仓库根目录作为演示站发布。主分支额外包含本地网页搜索实验，线上无浏览器自动化服务。

发布后用无登录窗口核对原地址、状态接口、横竖屏导出及取消。若线上回归，在同一项目将上一个已验证的生产部署恢复到原域名，再查构建日志。源码清单位于 SOURCE-MANIFEST.json。交接包不含密钥、项目绑定、用户草稿、录制文件或 node_modules。
