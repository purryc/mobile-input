# Xiaoyi Work · Product requirements and interaction specification

2026-12-24 · Web · [English handoff](xiaoyi-work-handoff.en.md) · [中文 PRD](xiaoyi-work-prd.zh.md)

## 01　Purpose and scope

Product managers, designers and presenters can dictate a brief, confirm materials, generate editable work, point at an object to revise it, and export a narrated video in one task. Acceptance requires correct targeting, visible changes, reversible edits and a usable output.

| Artifact | Editable content | Playback and delivery |
|---|---|---|
| PPT | Titles, body, metrics, notes, images, icons, backgrounds, flows and speaker notes on HTML pages | One clip per page. Generated decks keep presentation mode and HTML download. No PPTX round trip. |
| Document | Markdown headings, paragraphs, list items, cells and source | Download Markdown. Video reflows text to measured lines and available page height. |
| Web / mini-app | Components and navigation by screen | Sandbox preview. Video sequences static screens in page order without recording clicks. |
| Legacy image | Replace, tint or delete the whole image | One clip. Original download or PNG after tinting. Export disabled when deleted. |

New work centers on decks, documents and prototypes. Legacy layered posters remain archived. A format preference such as Excel or PDF does not imply a native editor.

## 02　Tasks, composition and speech

| ID | Trigger and expected result |
|---|---|
| T01 | Start with zero personal tasks. Empty drafts do not count. Save meaningful text, materials or manual controls. The text-only sidebar supports search and collapse. |
| T02 | Separate examples cover Prompt to Chip, the five-page deck and Haidilao ordering. Sending the prefilled example creates a personal task. Reload restores edits. Confirmed demo reset restores the examples. |
| T03 | Settings control locale, dictation language, inline style and diagnostics. Filenames and original content remain intact. IndexedDB is origin-local without automatic device sync. |
| I01 | Home streams plain speech first. After one stable second, actionable spans become chips, blue text, bold text or underlined original text. All four open on click. Only revised spans wait again. Keep the sentence continuous. |
| I02 | Capability recommendations remain chips below the sentence. Inferred items wait for stopped dictation and stable text. Reserve no attachment space before confirmation. Remove the row with the last file. |
| I03 | Chat, documents and images support dictation with manual send. Revise text before submitting. Canvas Live is for decks and prototypes. Enter must respect IME composition. |
| I04 | Live adds a blue rim to the composer. Lock the point at speech start or first transcript. Allow about 300 ms after terminal punctuation, otherwise 800 ms or up to 1,300 ms without silence data. Credit elapsed silence. Incomplete turns wait for more input. |
| I05 | With Live off, hold Space on the canvas to lock, then release to drain final speech and submit once. Mouse motion, key repeats and mid-sentence pauses do not retarget or execute. Preserve ordinary control keys. Blur, exit and task changes stop listening and preserve unsent text. |

## 03　Home control inventory

| ID | Behavior and confirmation |
|---|---|
| W01 | Adjust time with steppers or slider. Suggested durations remain editable. |
| W02 | Bind background, text and theme separately. Confirm a swatch or custom color. |
| W03 | Select a named font. Missing fonts use device fallback. |
| W04 | A palette supplies coordinated swatches and respects explicit overrides. |
| W05 | Add reference files repeatedly and remove them individually. An empty picker contributes no file. |
| W06 | Preview, replace or remove images. Adopt only on confirmation. |
| W07 | Camera and scan share a viewfinder. Support retake, crop and camera release on close. |
| W08 | Sketch with pen, color, eraser, undo and clear. Confirm to attach. |
| W09 | Users explicitly initiate capture or recording. Ignore denial, cancellation and stale results. |
| W10 | Choose one expert, replace or remove it. |
| W11 | Choose multiple skills and keep the original wording. |
| W12 | Select multiple connectors. Selecting a source grants no access or sending permission. |
| W13 | Word, Excel, PPT, PDF, Markdown, CSV and HTML capture delivery intent. See 01 for real outputs. |
| W14 | User-initiated polish or shortening supports selection, stop, restore and retry. Keep parameters, negations and material bindings. |

## 04　Generation, decisions and targeting

- R01　Validate text and pending materials, then freeze the submitted request. Stream progress, allow stop and retry, and retain completed artifacts. Switch results with tabs. Generated decks and prototypes open Live Edit with the microphone off.
- A01　Resolve task, artifact, page or document, stable object ID and version together. Number visible names in reading order. Speech, typing and pointing use one registry. Renumber after deletion while retaining surviving IDs, styles and history.
- A02　Hover shows a neutral rectangle and top-left component label. Click selects. Add an implied target in bold only when speech starts. Explicit page and object names take precedence. Show a blue-violet edge during an action and return to gray on completion. Blank clicks dismiss selection and chips.
- A03　Submit speech text or typed instructions to the decision model. Complex rewrites and cross-page requests can escalate to deeper reasoning. Validate scope, actions and values. Ambiguity waits. Failure retains drafts without local guesses. Late work may update only a still-current original target without moving focus.
- A04　Apply explicit values and keep parameter chips collapsed. Missing values wait. Stack multiple controls vertically. On click avoid covering the target, leaving about 6 px to the object and 8 px between chip and panel when space permits. Apply copy changes directly.

## 05　Canvas, examples and edit history

P01　Navigate by numbered thumbnails, bottom pager, spoken page or cross-page instruction. On navigation dismiss prior overlays and retain drafts on their own page. Live may continue. Add objects with Shift, Command or Ctrl and click, or drag a marquee. “Make all main titles red in Microsoft YaHei” must leave subtitles and body untouched.

| Sample | Action | Acceptance |
|---|---|---|
| P1 Cover | Replace the main title, then “Make it red” | Copy changes first. Fine-tune the color chip, confirm and update its existing history entry. |
| P2 Benefits | “Update three benefits using my file” | Confirm material. By default update only three short headings of at most eight visible characters each. Preserve descriptions and icons. |
| P3 Scenario | Point at the image and offer a screenshot | Cancel retains the old image. Confirm replaces the entire image. Its internal pixels are not separate objects. |
| P4 Layout | Sketch three image-over-text columns | Mark the start point. Draw on a transparent full-page layer with a top toolbar and stroke scaling. Confirm to reflow three rows into columns. Open a gray slot’s image chip, optionally replace the three presets and confirm together. Undo images before layout. |
| P5 Flow | “Add my handwritten flow on page five” | Scan, crop and confirm on page five. Render 2–6 ordered nodes or keep the scan if unreadable. Import an image if camera access fails. No automatic sixth slide. |

V01–07　Expose parameters by object capability. Font size 8–160 px, letter spacing 0–128 px, opacity 0–100% (100% fully visible), rotation 0–359°, proportional sizing within the page by default, corner radius 0–100 px where supported, stroke width 0–40 px in 0.5 increments. Distinguish relative rotation from absolute angles. Qualitative edits use the model’s adjustment and retain refinement controls.

H01　The floating history shows up to five rows before scrolling. Collapse to the latest status. A hollow circle means waiting, a spinner means processing and a check means committed. Group changes to one target in a turn. Blue values open distinct controls under the clicked text and corrections update in place. Hover previews the target and page on the main canvas and restores on leave. Bold names navigate. Hover reveals undo or redo. Check every batch member before a grouped rollback.

## 06　Documents, legacy images and prototypes

- D01　Hover or select document blocks. Headings use levels. Paragraphs, list items and cells have separate numbering. Commit direct edits on blur or send “Make paragraph 2 conversational” through chat. Deleting a paragraph renumbers survivors. Deleting a cell clears its contents. Reconcile blocks after source edits. Documents and legacy images keep up to 30 snapshots per artifact. New edits clear redo.
- M01　Replace a legacy image with PNG, JPEG or WebP. Recoloring applies a tint. No internal type or font changes on flat images.
- WP01　Generate a 1–5 screen Web or mini-app prototype. Brand art, hero image, title, buttons, fields and background are separately editable. The mini-app uses a sitemap without a slide pager. Edit button copy or follow the arrow. Preview supports selection, fields and navigation. Exit discards preview inputs and retains edits. The Haidilao example takes no real orders or payments.

## 07　Playback and export

| ID | Interaction and acceptance |
|---|---|
| E01 | Open at the top right of the editor. Narrow headers use a play icon. Stop canvas listening and prepare a read-only snapshot. Decks and prototypes start on the current page and selected object. Legacy results have the same entry. |
| E02 | Select clips, step, play, pause, scrub the whole timeline, mute preview or enter full screen. The still starts mid-clip to show labels. First play starts at the selected clip’s beginning. Switching preserves other settings. Export includes every clip. |
| E03 | Select an object or none. Default to an orange box at 20% of the clip, adjustable from 0–100%. Choose ellipse, box, underline or spotlight, six presets or a custom color. Labels have a 36-unit input limit, four corner positions and optional arrow. |
| E04 | Default to a fixed view. Pan, zoom in or pull back. Enter with none, slide up, slide right or fade in. Motion and entrance default to 1.2 and 0.6 seconds, each adjustable from 0.1–5 seconds. Each clip defaults to 5 seconds and accepts 1–300. |
| E05 | Chinese and English tracks store separate audio, captions and durations. Import one browser-decodable file per clip, up to 25 MB and 5 minutes. The clip cannot be shorter than its narration. Preview mute retains the track. No automatic speech or translation. |
| E06 | Edit each caption. Decks prefer speaker notes, then subtitle or title. Reserve a lower band and distribute long lines over time without word alignment. Export uses the selected track and a global caption toggle. |
| E07 | Edit the filename with .mp4 added automatically. Encode H.264 at 30 fps locally, 1280×720 landscape or 720×1440 mini-app. Narration adds 48 kHz mono AAC. Progress locks settings. Stop keeps the sheet open. Adjust and retry after errors. |
| E08 | Esc exits full screen first. Closing the sheet ends playback or export, releases audio and discards session edits. Preserve the original artifact, draft and undo history. Stack panels on narrow screens with accessible footer actions. |

## 08　Acceptance and references

Cover both locales, dialog layouts from 1440×1024 down to 375 px width, capture denial, task switches, late responses, page restoration, grouped undo, track switching and actual MP4 decoding. Automated speech uses simulated events. Test real microphones and services separately. Check anonymous access, the entry and a playable download on the original domain at each release.

These earlier requirements, designs and examples provide context. Use this release’s interaction spec and handoff for current behavior.

[PRB](xiaoyi-work-prb.md) · [Detailed specification](xiaoyi-work-specification.md) · [Object labels](xiaoyi-work-artifact-labels.md) · [PPT](xiaoyi-work-ppt-live.md) · [Home scenarios](workbuddy-demo-scenarios.zh.md) · [Archived poster PRD](PRD-xiaoyi-work-poster.md) · [Figma](https://www.figma.com/slides/H8wby5LmAk5qzUYG4nLmzH/IntentUI--v2?node-id=4118-108)
