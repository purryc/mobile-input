# Mobile Input Controls

21 standalone React input widgets for Xiaoyi Work and visual editing. The package is available as a local-install npm tarball and as editable source. Text polishing is excluded. The existing application and its deployment are not included or changed.

## Run the standalone example

Use Node.js 22 LTS and npm 10 or later. No Gemini key, account, bridge, backend, or model is needed.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5199. Every widget has a direct URL, for example `/#/color` and `/#/scanner`. Click the inline chip to open its widget. The example keeps data in React memory; refresh resets it. Use the language button for Chinese/English. Reset affects only the current example.

```sh
npm run check
npm test
npm run build
npm run test:browser
```

The browser suite uses installed Google Chrome; if unavailable, install Chrome or change `channel` in `playwright.config.ts` to a locally installed Playwright browser. Build output is `dist/`. Any static HTTPS host can serve it. Camera/screen permissions require localhost or HTTPS; there is no server endpoint to configure. Deployment of this example does not deploy Xiaoyi Work.

## Install the npm tarball

Download the `.tgz` from the top of the compact gallery. Put it in the root
of your React 19 app and use its filename in the install command:

```sh
npm install ./mobile-input-controls-1.9.0-preview.1.tgz
npx --no-install input-controls-assets ./public/input-controls
```

Install into a React app with React and React DOM 19 and Lucide 0.468.
npm resolves the package's declared peer requirements. Run the asset command
again when upgrading. It copies the bundled icons, artwork, fonts and notices to
`public/input-controls`. Set `WidgetProvider.assetBase` to the URL where your
app serves those copied files (for Vite, `import.meta.env.BASE_URL + 'input-controls'`).
Import `@mobile-input/controls/desktop.css` once. It contains the full
desktop chip, popup, attachment and widget styles, with relative font URLs.

Open **Integrate with React** in the gallery to copy a complete Vite
`App.tsx` with the time chip and its anchored widget. The same code ships in
`examples/react-integration.tsx` inside the installed package. Each of the
21 typed examples is also available under `examples/widgets/` and on the
corresponding gallery card. Use a direct subpath import such as
`@mobile-input/controls/duration-widget` to consume just one widget.
The host owns state, value callbacks, material confirmation and submission.
The shared CSS scopes component styles to `WidgetSurface` and the provided
popup container.

## Maintain the library

Make changes in `src/` and commit matching assets under `public/assets/` or
`public/reference-assets/`. Changes appear in the gallery from the same source.
For a new package release, bump the version (for example
`npm version patch --no-git-tag-version`), run type checks and regression
tests, then run `npm run build`. That build regenerates the tarball and
gallery together. To rebuild only the tarball, run `npm run pack:library`.

Component List uses `compact.html` as its public home. In a copy of `dist/`,
copy `compact.html` over `index.html`, then deploy that directory to the
existing `component-list` Vercel project. Set `VITE_INPUT_CONTROLS_RELEASE_URL`
only for a release page that already exists for the version being built.

Use `XIAOYI_DEMO_URL` with `npm run test:browser -- runtime-parity.browser.ts`
to compare the live desktop composer with the inline and anchored specimens.
The test captures all three for each widget and checks matching selection states.
Both dev and production gallery builds generate the download. Run
`npm run verify:package` to install the archive into a temporary Vite project
and verify the example in Chrome. Give consumers
the new versioned archive, then reinstall it and rerun the asset command.

## Integrate by copying source

Copy this entire folder, or `src/` plus `public/`, into your React project. Install the exact dependencies in `package.json`: React/React DOM 19.1 and lucide-react 0.468. Build with TypeScript 5.8 and a CSS-aware bundler such as Vite 6.3.

```tsx
import {useState} from 'react';
import {WidgetProvider, WidgetSurface, AuxiliaryPanel, DurationWidget} from './input-controls/src';
import './input-controls/src/desktop.css';

export function DurationExample() {
  const [minutes, setMinutes] = useState('10');
  return (
    <WidgetProvider language="en" translate={text => text}
      assetBase="/controls" theme={{accent: '#6266df'}}>
      <WidgetSurface>
        <AuxiliaryPanel title="Duration" onClose={() => console.log('close')}>
          <DurationWidget value={minutes} onChange={setMinutes}
            onDone={() => console.log('confirmed', minutes)} />
        </AuxiliaryPanel>
      </WidgetSurface>
    </WidgetProvider>
  );
}
```

This snippet is also available as a running composition in `example/minimal.tsx` (`?minimal=1`). Supply your translation dictionary: `translate` maps built-in Chinese action labels; `language` selects bilingual choice and capture labels. `example/widget-preview.tsx` contains a small English dictionary. Authored content and filenames are never automatically translated.

Copy `public/assets/` and `public/reference-assets/` to the host's `/controls/` static directory when `assetBase="/controls"`. The two bundled font URLs are relative CSS imports handled by Vite. Original artwork retains its own colors. `public/ASSET-SOURCES.md` records provenance and licensing limits.

## Independent entries

Each entry has exported typed Props; the barrel is `src/index.ts`. You can import a single source file directly to edit one widget without traversing the demo application.

Linear sliders accept a numeric `value`, `onChange` and optional `min`, `max`, `step`, `unit` and `onDone` props.

| Widget | Source | Controlled input / host callback |
|---|---|---|
| Opacity | `src/opacity-widget.tsx` | linear controls, 0–100% |
| Corner radius | `src/corner-radius-widget.tsx` | linear controls, 0–100 px |
| Font size | `src/font-size-widget.tsx` | linear controls, 8–160 px |
| Element spacing | `src/spacing-widget.tsx` | linear controls, 0–128 px |
| Stroke width | `src/stroke-width-widget.tsx` | linear controls, 0.5–40 px, 0.5 px steps |
| Angle | `src/angle-widget.tsx` | `value` in degrees, `onChange`, `onDone`. The dial wraps through 0° and supports keyboard adjustment. |
| Size | `src/size-widget.tsx` | `value: {width, height, locked}`, `onChange`, `onDone`. Unlock for independent dimensions and lock to scale both. |
| Duration | `src/duration-widget.tsx` | `value`, `onChange`, `onDone`; optional controlled `unit` and `onUnitChange` enable seconds (1–120), minutes (1–60) and hours (1–24). Existing minute-only callers keep minutes. |
| Color | `src/color-widget.tsx` | six-digit HEX `value`, `label`, `onChange`, `onActive`, `onDone` |
| Font | `src/font-widget.tsx` | `binding`, `definition`, `owner`, `onEvent` |
| Palette | `src/palette-widget.tsx` | same choice contract |
| Reference files | `src/document-widget.tsx` | controlled `materials`, `onChoose`, optional `project`, `suggestions`, `onAddSuggestion(id)`, `onDone`, `onPreviewMaterial(id)` and `onRemoveMaterial(id)`; also supports explicit catalog choices or custom children |
| Images | `src/image-widget.tsx` | pending children, `onChoose`, `onDone`, optional `project`, `suggestions` and `onToggleSuggestion(id)`. Legacy `onCapture` is ignored |
| Camera | `src/scanner-widget.tsx` | `items`, `onAdd`, `onRemove`, `onConfirm`, optional `adapter` |
| Freehand annotation | `src/sketch-widget.tsx` | normalized `strokes`, `onChange`, `onActive`, `onAdopt` |
| Expert | `src/expert-widget.tsx` | choice contract, single-select definition |
| Skills | `src/skills-widget.tsx` | choice contract, multi-select definition |
| Connectors | `src/connectors-widget.tsx` | choice contract, multi-select definition |
| Output formats | `src/formats-widget.tsx` | choice contract, host-available formats only |
| Web Search | `src/web-search-widget.tsx` | `adapter`, `start` (topic), optional `id`, `onReference({url, title, text})`, `onClose()` |
| Screenshot / recording | `src/capture-widget.tsx` | capture contract and injected adapter |

`ChoiceEvent` is `{type:'change'|'close'|'remove', owner, id, value?}`. Hosts validate both owner and binding ID before applying changes. A change callback contains the complete proposed selection, not a delta. `close` means the panel's Done action; it is never task submission. The root panel's close callback can preserve pending values. `ExpertWidget`, `FormatsWidget` and `SkillsWidget` use the packaged `expertsDefinition`, `formatsDefinition` and `skillsDefinition` presets by default. Pass a custom `definition` to override the options. Saved `html` values display as Web page. The `native-app` output and `native-app-development` skill are independent selections. Hosts can supply their own options; fixture experts, skills, and connectors do not install, authorize, connect, or execute services. `formats` is a preference picker, not an exporter.

## Chips and composition

`InlineChip` and `renderInlineChip` support controlled tokens. Semantic state is independent from origin:

- `needs-input`: no value/material has been bound; neutral dashed edge, entity icon, plus.
- `default-selected`: a concrete available value/name or selected acquisition method; neutral solid edge.
- `ambiguous-recommendation`: unresolved suggestion; ice-cyan to pale violet border and sparkle.
- `object-bound`: an actual file or material is bound. Set the full name in `label` and the number of remaining materials in `additionalObjectCount`. The chip opens the widget and has a neutral solid edge. Pass `onRemoveMaterial` bound to the displayed attachment ID for an always-visible ×. Render each confirmed attachment with its own remove action outside the picker, including the additional materials counted by the chip.

`origin` is `explicit | recommended | manual`. It does not infer `semanticState`. Default semantic state is `default-selected` for compatibility; new hosts should always pass it. A selected acquisition method is **not proof that any attachment exists**. Opening a chip does not change its semantic state.

Set `token.removable` and supply `onRemove` to show a separate keyboard-focusable removal action. Per the approved extraction contract, a recommended-origin default value may retain a removal button even with neutral selected styling. This differs from the 2026-11-16 Notion selected-no-cross rule; the host can set `removable={false}` to follow that rule. No removal changes original text or deletes source files automatically.

`expanded`, `disabled`, and `token.preparing` are separate flags. Hover, pressed and focus-visible use CSS. Loading suppresses interaction and exposes `aria-busy`. `animate` plus stable `sweepKey` uses the original recommendation timeline (7.6 s reflection, 5.4 s light-well and 4.2 s sparkle). The preparing state has a separate 2 s shimmer. Reduced motion retains the static visual. Retain the component instance/key to avoid replay. `renderInlineChip` can mount in an editor-owned DOM; the editor owns original-text offsets, copying and selection. `preserveSelection` is optional and prevents pointer focus only for that editor use case.

Use `useSinglePanel()` once per composition to keep one active ID, `AnchoredPanel` for positioning, and `AuxiliaryPanel` for chrome. The overlay prefers an 8 px gap below the chip, can open above it, and stays inside the viewport. Escape closes and restores focus. `portalRoot` can target your overlay container. `WidgetSurface` applies scoped theme variables; `WidgetProvider.theme` also travels to portaled panels. Avoid transformed portal ancestors because fixed positioning follows their containing block.

See the executable composition in `example/widget-preview.tsx`, including a second isolated instance, pending/confirmed attachments, file selection, gallery selection, photo / silent video / document scan, sketch and screen material adoption.

## Materials and adapters

The library does not persist, upload, recommend, or Send. Hosts own draft identity, bytes, confirmation, deletion, upload permissions, and cross-draft synchronization. Keep pending captures in the owning draft when panels close, and pass them back on reopen. Discarding a component releases its streams; it does not delete host-owned materials.

```tsx
import {ScannerWidget, browserCaptureAdapter, type CaptureAdapter} from './input-controls/src';
const adapter: CaptureAdapter = browserCaptureAdapter;
// For an authenticated native host, replace openCamera/openScreen with your bridge.
// Each promise must resolve to a real MediaStream; the widget owns and stops it.
<ScannerWidget language="en" adapter={adapter} items={pendingAndConfirmed}
  onAdd={appendPending} onRemove={removeOnlyThisDraftItem}
  onConfirm={confirmPending} onBusy={setCapturing} />;
```

Mount the widget when the user opens a camera chip. Its viewfinder starts in document scan mode. Pass `initialCameraMode="photo"` or `initialCameraMode="video"` for an explicit intent. The strip below the viewfinder switches modes via tap, swipe or arrow keys and reuses the preview stream. Pending media opens in review. For an initially visible catalog card, set `deferCameraUntilSelection` to wait for user interaction with the viewfinder or mode strip. Use Gallery to import existing scan images. Video starts only on a user action and stops within 60 seconds. New camera materials record `cameraMode`; older scanner materials are scans. Mount `ScreenCaptureWidget` directly from the chip click or keyboard activation handler, before awaiting other work, so the browser can open its sharing prompt. Pass `screenIntent="screenshot"` for region selection or `screenIntent="recording"` for the ready toolbar. The user selects a sharing source when prompted and explicitly starts recording. Omit the prop for the generic chooser. Pass `onCancel` to dismiss the owning popover and restore focus.

Browser adapter uses `getUserMedia` and `getDisplayMedia` only. The browser chooses tab/window/screen; rectangular crop is applied to the returned stream, not to a fake DOM screenshot. Native/freeform system selection is not implemented. Audio is off. Recording is explicit start/stop, maximum 60 seconds, and requires MediaRecorder/canvas capture support. A cancelled or failed acquisition yields no material. Closing or navigating away releases all streams and aborts pending acquisitions; hiding the page releases camera streams, while explicitly shared screen streams remain active so switching to the captured tab works; a late stream is stopped before use. Use `ScannerWidget` in photo mode for new photographs.

Pass a stable `ownerId` to capture, camera, color and sketch widgets, changing it whenever the draft/target changes. These components remount their acquisition/drag/history session on that change. For any composite host state, also use `key={draftId}` and keep pending arrays scoped to that draft. The package cannot infer a new owner from changed callback functions.

`CaptureMaterial` carries `id`, `kind`, `name`, `blob`, `size`, optional `duration`, and `confirmed`. `onAdd` emits actual bytes with `confirmed:false`; `onConfirm` asks the host to adopt. `AttachmentCard` and `CaptureTile compact` display compact removable materials. `SketchWidget` uses normalized points in [0,1]; geometry helpers preserve scale and bounded undo. Hosts choose their final image format.

By default each parameter resets to its value at mount. Use a new key for each target or set `onReset` and `canReset` to supply a different baseline. The host snapshots the current value whenever a panel opens.

### Web Search

Open `compact.html#/web-search` under Instant tools. Type a public web request in the task editor. The Xiaoyi Work demo and this sample share topic recognition, a 900 ms pause, a background job and automatic insertion into the initiating draft. Click the chip to see a live read-only browser in the widget with the search stage below. No separate query field or confirmation is required. A matching excerpt with its source is inserted once, with undo. Hiding the preview keeps the task running. Cancellation, failure and empty results preserve the draft.

Import `WebSearchWidget` and `WebSearchAdapter` from `@mobile-input/controls/web-search-widget`. Mount for the active draft revision with a scoped topic in `start`. Never send the entire draft, files or credentials. Supply a stable adapter whose `search(query, {signal, language, frame})` returns a relevant HTTPS reference or null. The optional preview uses JPEG data URLs. Respect abort and release the session. Apply `onReference` only to the originating draft, hide the panel on `onClose` and unmount on owner change. See `examples/widgets/web-search.tsx`.

The local Vite development host uses installed Chrome in an isolated, headless session. It searches Wikipedia for an exact introductory passage and uses Bing organic results for broader queries. Only the topic and language are sent by the demo. No accounts, interaction with results or file uploads. Static sites and the npm package contain no browser server. Other hosts supply their own search adapter.

### Project suggestions

File Picker and Gallery share the project chosen in the local Component List. The demo uses sample materials until the user chooses a folder. The folder picker takes a session-only snapshot. Select the folder again to refresh it. Changing folders replaces suggestions and leaves draft materials intact. There is no upload, persistent access or automatic filesystem scan.

For an existing workspace, pass its authorized files to `recommendProjectFiles(items, kind, taskText, limit = 3)`. Each item has a stable `id`, a `File` and a project-relative `path`. Supply an optional plain-text `summary` from the host's authorized project index. The helper ranks matches in the filename, document excerpt and subfolder, breaking ties by modification time. It skips hidden, build and common sensitive names. It never reads files. Enforce access rules in the host before supplying candidates.

The Component List demonstrates a product introduction deck. Its host preselects up to 24 eligible documents in the chosen folder, then looks for passages relevant to this task locally. Text, Markdown, CSV and TSV use up to 32 KiB. PDF and modern Office/OpenDocument files up to 8 MiB use lazy readers confined to the example. The readers inspect up to 8,000 characters, three PDF pages, sixteen slides or four worksheets, limiting Office XML to 2 MiB. This is a bounded preview, not a full index. Scanned, protected, older or unreadable files may only show metadata. Switching or disconnecting a folder cancels pending results. Sample descriptions are bilingual editorial copy. No system search service, model or remote file transfer is involved.

Both widgets accept an optional `project` with `name`, `onChooseFolder` and `onClearFolder`. Omit the picker callbacks if the host already knows the project. Each suggestion has an `id`, a `label` and optional `detail` for the subfolder.

- For documents, pass `summary`, `size` (bytes) and `lastModified` (Unix milliseconds) on suggestions when available. Derive an optional excerpt with `projectDocumentExcerpt(text, taskText)`. The picker displays up to three available candidates and infers the icon from the filename. Resolve `onAddSuggestion(id)` to the matching file. Add it to `materials` with the same ID so it leaves the slot. `projectDocumentAccept` provides the corresponding file picker extensions.
- For images, pass a `thumbnail` URL or Blob, `selected` and `disabled`. Update pending files with `onToggleSuggestion(id)` and attach them on confirmation. Gallery never requests camera access.

Freehand annotation (手绘批注) keeps the `sketch` ID. Render `SketchWidget` inside `SketchWorkspace` for a modal canvas or inline in a host surface. Store normalized strokes in the draft. Adopting exports an SVG and removing the attachment keeps editable strokes.

Start a new reference-file picker with `materials={[]}`. Append manually selected files to the owning draft with stable IDs. Pass their IDs and names to `DocumentWidget`, with `onPreviewMaterial(id)` and `onRemoveMaterial(id)`. Each file occupies one list row with a visible remove action. Use `DocumentFileList` for the same rows outside the picker. Hosts with a searchable catalog can still supply explicit `choices`.

## UI-only handoff for Gemini

1. Read this README and `AGENTS.md`. Start with the widget source listed above and `src/desktop-visual.css`; use `src/library.css` for the new chip states and package-level presentation.
2. Preserve controlled values, owner/ID callbacks, pending versus confirmed materials, stream cleanup, keyboard behavior, and `semanticState`/`origin` separation.
3. Keep CSS under `.input-controls-theme`. Do not edit application directories, network APIs, parsers, storage, task execution, or the old `packages/ui` library to restyle these widgets.
4. Preserve original logos, avatars, artwork and user-selected colors. Theme settings affect control accents, not content pixels.
5. Try each change in the per-widget preview. Check both languages, narrow windows, keyboard focus, long names, open/close, reset, confirmation and cancellation. Run check, tests, browser suite and build.
6. Consult `DESIGN-SOURCES.md` for authoritative references and known differences. Do not invent missing product capabilities from a Figma state.

The library has no Gemini integration to configure. If the host uses Gemini, keep its key and service calls in the host/backend; never add credentials to this package or public browser assets.

## Single-page Xiaoyi Work library

Run `npm ci && npm run dev`, then open **http://127.0.0.1:5199/compact.html**.
All 21 interactive widgets share one page. Parameters, Instant tools and References are followed by Archive, collapsed by default. Expand the divider to see the mixed product presentation example and six cards. Closing the group preserves edits during the session. Palette, Duration, Output formats, Expert, Connectors and Skills remain fully usable in Archive. Direct links such as
`/compact.html#/duration` open Archive and scroll to that card. The same showcase builds at
`apps/design-system/xiaoyi-controls.html`.

Each card has a standalone widget expanded by default and independent chip
examples for Needs input, Selected, and Recommendation. Selected shows the
resolved value or the name of the confirmed material. The add-file and standalone entries start empty. A separate Selected entry contains a readable example PDF.
Photos, scans, drawings, and screen materials update it on confirmation.
Opening a different chip closes the previous floating panel.

Expand **Source & usage** to download the exact component TSX file, view its
source, or copy its typed example. The TSX file uses the library's shared code,
stylesheet, and assets.
The snippets under `example/integration/` are checked by TypeScript. They use the
package's direct subpath exports. Install the tarball as described above to use
the `@mobile-input/controls` imports. For a
source-copy integration, replace those imports with the corresponding local
`src/` paths. Import the desktop stylesheet, configure WidgetProvider with
your language and assetBase, and use WidgetSurface for the theme scope.
The earlier developer playground remains at `/` with its original state tools.

`example/intent-spec.json` remains the derived source snapshot of the
[GenUI specification](https://www.figma.com/slides/ANhVxJPGEgYRcISFmQmgyg),
including all 325 bilingual intent examples. It can be regenerated with
`python3 scripts/extract-intent-spec.py /path/to/alignment-final-export-text.json`.

FontWidget defaults to ten named Windows families. Selection returns the CSS family name (for example, `Microsoft YaHei`). Each preset has a rasterized phrase specimen for cross-device comparison. The target editor or exporter needs access to the selected font for document layout. Pass a custom `definition` to use your own catalog.

The local optical review is available at /optical-review.html in the package dev server. Run `npm run prepare:lumina -- "/path/to/reference.zip"` in the package directory once to build its independent reference iframe. The public chip defaults to 32 px; pass `size="specimen"` for the 38 px board or `surfaceContext="artifact"` on colored artwork.

Compact examples open with a snapshot of the current control. Reset restores that snapshot, including material identity. Confirm applies the widget’s existing completion action. For a custom material host, supply `onReset` and `canReset` alongside its adoption callback. The separate selected reference-file sample is backed by a local PDF.

## Artifact capability examples

Each artifact has one example expert and one example skill. Related artifacts reuse a capability. The bilingual mapping lives in `example/artifact-capabilities.ts` (installed archive: `examples/artifact-capabilities.ts`); it does not automatically select capabilities when an output changes. These are demo presets, not installed or connected execution services. Optional `ControlOption.keywords` provides search aliases without changing visible labels.

| Artifact | Expert ID | Skill ID |
| --- | --- | --- |
| 文档报告 / Documents and reports | `writer` | `document-skills` |
| 表格数据 / Tabular data | `data-analyst` | `data` |
| PPT / Presentations | `ppt` | `ppt-implement` |
| 图表看板 / Charts and dashboards | `data-analyst` | `data` |
| 海报图片 / Posters and images | `graphic-designer` | `image-generation-editing` |
| 网站 / Websites | `software-engineer` | `frontend-development` |
| 原生 App / Native apps | `software-engineer` | `native-app-development` |
| 微信小程序 / WeChat mini programs | `software-engineer` | `wechat-miniapp` |
| 流程图与原型 / Flowcharts and prototypes | `interaction-designer` | `prototype-design` |
| 代码脚本 / Code and scripts | `software-engineer` | `code-development` |
| 音视频脚本与策划 / Audio/video scripts and planning | `script-planner` | `media-script-planning` |

Audio/video planning covers scripts, storyboards and shoot plans only. Native app selection records an output requirement; it does not build or validate an installable binary.

Preset artwork is resolved by stable `kind:id` in both choice panels and chips. Custom definitions that reuse a preset ID also reuse its artwork; use a distinct host ID for an unrelated role. Unknown IDs retain their category icon.

## Connector catalog and host recommendation policy

`ConnectorsWidget` uses the shared exported `connectorsDefinition` by default; pass `definition` to provide a custom host catalog. Six source IDs are available: `xiaoyi-knowledge-base`, `tencent-docs`, `feishu`, `wecom`, `mail`, and `ima`. Xiaoyi Knowledge Base and ima are separate sources with separate identities and artwork.

For an actual request to search, read or reference a knowledge base without a named platform, the host should offer an adjustable Xiaoyi Knowledge Base recommendation. An explicit service or recognizable service link takes precedence. Concept questions, refusal of external access, local-only inputs and direct reuse of supplied material do not trigger a new connector. Reuse of an already selected source does not require another recommendation. `connectorRecommendationPolicy` exports these defaults as static host configuration; it does not parse user text. Neither catalog presence nor selection grants authorization, connects a backend, retrieves data or executes service operations.

Examples: “参考公司知识库写一份产品说明” → Xiaoyi; “从 ima 知识库查产品资料” → ima; “知识库是什么意思？” → no connector; “不用访问知识库，只用下面的文字” → no connector. The host owns recognition, recommendation provenance, permission checks and execution.
