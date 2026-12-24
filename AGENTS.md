# Xiaoyi Work · canvas playback and export

- Share one playback and export dialog across the current Live Edit and results canvases. Keep composition, asset rendering and recording in apps/web/src/presentation, with browser coverage in the existing workbuddy test suite. Preserve original previews, format downloads and editing history. Use the current artifact only, never capture the desktop, editor UI or microphone. Keep optional narration imports local and export the same frames as the preview. Cancel playback, recording and pending work on close. For the requested release, sync the reviewed branch and main, deploy the standalone snapshot to the existing xiaoyi-work Vercel project and verify public playback. Keep paired Chinese/English PRDs and handoff guides in docs/xiaoyi-work-{prd,handoff}.{zh,en}.md. Stage only clean standalone sources and checksums under artifacts/workbuddy-demo/release, and deliver a versioned folder inside Drive TEMP. Exclude credentials, machine links, draft data and recordings. Preserve local-only search on main.

# Xiaoyi Work · verified main integration

- Merge the published OpenAI Live Edit branch into main after verification. Keep the Component List source and local-only Web Search integration on main, the Work app's pinned 1.9.0-preview.3 dependency, home prompt styles and both browser suites. Keep the Vercel project and existing production address unchanged. Use the disposable merge worktree for validation, with generated artifacts under its ignored artifacts/ directory. Do not touch personal drafts or credentials.

# Component List publication

- Publish the reviewed 1.9.0-preview.1 catalog to component-list and merge its source onto current main. Preserve standalone prompt styles and the pinned Work package. Never publish a browser automation endpoint.

# Component List 1.9.0-preview.1

- Work standalone web search integration supersedes the earlier preview-only scope. Only the Xiaoyi Work web composer and Component List share the task search host. Keep recognition and insertion rules in packages/core/workbuddy-demo-web-search.ts, composer wiring under apps/web/src/, typed widget and scoped CSS in packages/input-controls/src/, local-only transport and task demo host in packages/input-controls/example/, server in its scripts/ and tests in the existing test trees. Never deploy the local browser. Search only a settled explicit web request; protect local/private intent, task ownership, cancellation, undo, and unsent edits. Clicking the chip reveals the read-only browser inside the anchored widget above its progress, closing it does not cancel the search. Keep mobile and the original standalone worktree intact.

- Web Search is the fourth immediate tool. Run the host task query in the background and automatically insert a matching excerpt with its source into the initiating draft. Never publish the local browser server.

- Show project-folder suggestions inside File Picker and Media Gallery. Rename the sketch control to 手绘批注 (Freehand annotation) while preserving its sketch ID, the product and the historical intent snapshot.

- Extend the original thirteen controls with seven numeric/angle entries, without a generic number widget. Preserve the original product, the thirteen-item comparison baseline and the historical intent corpus.
- Place the mixed example first inside the collapsed Archive group. Group live cards by parameters, immediate tools, references, then Archive (palette, time, output, expert, connectors, skills). See package rules for source and QA.

# Xiaoyi Work · home prompt styles and speech pauses

- Use the shared 1.8.3 archive for the same inline widget markup as the local Xiaoyi prototype. Keep the separate Component List source unchanged. Default to Chip, save Blue, Bold or Black underline locally and leave agent capabilities as chips.
- Keep speech literal until the transcript stabilizes for one second, preserve settled ranges and intentional typed line breaks. Test four styles, revisions, draft switching, widget position and the standalone release. Deploy only the Web source package to the existing xiaoyi-work project. Exclude unfinished artifact editing, credentials and recordings.

# Xiaoyi Work desktop widget placement

- Frame the chip rows once per draft. Opening or closing a widget preserves the reading position. Reserve space for materials above the text only after a real attachment exists.

# Xiaoyi Work · model-only Live Edit

- Supersedes local voice shortcuts. For slides, prototypes and documents send every submitted spoken or typed edit and its object context through one structured model contract. Never route by a local intent hint, reparse a model response as speech, or substitute an offline edit. Keep pointer binding, speech timing, capability/version validation, material confirmation, execution and undo in the client. Keep generation and speech transport independent. OpenAI only. Use GPT Live 1.2 for canvas dictation, GPT-6 Luna for the first structured decision on every submitted edit, and GPT-6.3 Astra for model-requested deep reasoning, writing and generation. No local model endpoint, offline intent fallback or native hint. Use OpenAI for auxiliary image and polish requests. Only analyze confirmed material. Keep test doubles isolated in tests.
- Preserve existing edits. Update service contracts and browser regressions using explicit model fixtures, distinguish real model and microphone coverage. Local work only.

# Xiaoyi Work · Live Edit response time

- For PPT and prototype voice edits, reuse the existing object resolver and executor directly for unambiguous, complete commands. Keep semantic routing for descriptive targets, rewrites and ambiguous requests. Preserve scoped history, confirmations, corrections, speech target locking and interruption handling. Avoid simulated processing delays for voice. Do not change home dictation or typed command routing.
- Measure from the last simulated transcript delta to canvas change and identify real service calls separately from microphone tests. Keep the performance pass local.

# 小艺Work Live Mode · PPT and mini-program walkthrough

- For directional qualitative edits, apply a small relative change first and keep the resulting parameter available in the existing collapsed widget for refinement. This supersedes the earlier opacity rule. A property name alone still opens an entry without applying a value. Respect explicit values, negations, scope, undo and blank-click dismissal.
- Use the existing ScreenCaptureWidget for mini-program image crops and button motion references. Apply only confirmed captures to the original target. Keep processing local, document the source used for recordings and distinguish supported effects from general video interpretation. Keep V8 scripts and evidence under artifacts/workbuddy-demo/poster/live-deck-five-v8-* and deliver versioned media in Demo. No publication.

# Xiaoyi Work · Haidilao mini-program sample

- Keep a ready-to-edit Haidilao ordering prototype next to the prompt and PPT samples. Reuse the declarative mini-program canvas, sitemap, Live controls and isolated preview. No live orders, external data or generation on opening. Preserve personal drafts, seed the sample once, restore edits on reload and reset it only on demo cleanup.

# Xiaoyi Work · mouse placement for canvas chips

- In the desktop PPT and prototype editors, place the chip 6 CSS px from visible text runs or the rendered object. Reserve the actual widget width before opening. Prefer the right, then the left. Keep 8 px inside the workspace and 8 px between chip and panel. Open downward when it fits, otherwise upward. Protect the target and step list, allow limited-height scrolling in tight layouts, and keep the chip stationary through open, close and slider preview.
- Use a local 8 px occupancy grid for nearby content avoidance with exact checks for bounds, selection and history. Keep the grid out of the visible product. No arbitrary weighted score. Preserve centered scanner, step-history, background and non-mouse behavior. Validate actual collapsed/open geometry, narrow layouts, resizing, undo and existing interactions in the browser. Local changes only.

# Xiaoyi Work · Live color feedback and plain-language rewrites

- Show a collapsed, adjustable color chip on the active slide after explicit color commands, including repeats. A microphone level event alone may preview the pointed target but must not displace a completed or pending edit. Preserve actual target changes and blank-click dismissal.
- Treat unquoted requests to rewrite selected text in everyday language as generation, never as replacement copy. Keep quoted literal text, object identity, version checks and undo. Verify with simulated speech and a real server request using sample content, without sending microphone data.

# Xiaoyi Work · local billing isolation

- When a dedicated OpenAI key is pinned in the local server configuration, reject a missing or mismatched key and skip the shared key file. Keep all credentials and fingerprints out of tracked files, client bundles and logs. Verify project membership without submitting user content.

# Xiaoyi Work · dismiss canvas selection

- In the shared PPT and prototype editor, clicking blank canvas or surrounding whitespace clears the active selection and its chips and cancels unconfirmed previews. Keep completed changes, per-object drafts, Live, object switching, background editing, marquee selection, history and widget interactions intact.

# Xiaoyi Work · canvas control routing and proximity

- Use the same supported widget choices for pointed speech and typing in PPT and prototype canvases. Keep explicit values, document scope and material confirmation paths intact. Qualitative opacity requests surface the opacity chip without guessing a percentage. Place the visible chip near its target and keep the opened panel clear of the target where space allows. Preserve history anchors, scanner placement, home and local data. No push or deployment.

# Xiaoyi Work · empty home

- Keep the home composer available at zero personal tasks. Exclude empty drafts and samples from the sidebar count and list, including after reload or reset. Preserve user material, input, history and the New task entry.

# Xiaoyi Work · prototype art direction and mini-app navigation

- Read .impeccable.md for the prototype design context. Let the model choose visual direction per brief. Generate only component artwork, with bounded local SVG fallback. Keep text, images and SVG symbols independently targetable. No standalone poster/image tasks, external runtime links or executable model markup.
- Mini apps use a named sitemap and local click-through preview without thumbnails or pagination. Retain PPT controls, histories and previous prototype data. Keep existing evidence paths and check both desktop and mobile layouts.

# Xiaoyi Work · object-editable Web and mini-program prototypes

- New home artifacts are PPT, document and Web / mini-program prototypes. Remove independent image/poster generation from this flow. Keep old data and image inputs. Generate bounded declarative components with Astra, never executable HTML, scripts, external URLs or live transactions. Use existing core/ and presentation/ modules for the schema, adapter, preview and scoped styles. Share Live Edit object identity, targeting, voice, controls and undo with PPT. Verify mock regressions and actual API behavior separately. Preserve prior changes. No push or deployment.

# Xiaoyi Work · generation and bounded editing decisions

- PPT, Markdown, slide layout, selling-point extraction and generative edits use GPT-6.3 Astra by default. Use server-side Decisions (GPT-6 Luna) on submitted PPT and document commands to choose visible targets, native actions and existing controls. Use Responses for free-form output or unresolved complex plans. No new tool execution, no raw audio to Decisions. Validate every result against the original registry, scope, local style and confirmation rules. Keep GPT-Live 1.2 silent and keep the existing controls, image and polish services. Verify real endpoints with synthetic examples separately from mocks. Preserve local work, no publication.

# Xiaoyi Work · silent canvas voice

- Only an explicitly started PPT canvas Live / push-to-talk session may stream microphone audio to GPT-Live 1.2. No playback or automatic model tools. Stop on cancel, blur and teardown. Bind the target at speech onset and send only submitted commands to a separate server-chosen GPT voice planner. Reuse validated actions, chip controls and confirmation boundaries. Keep home, chat dictation and typed editing unchanged. Distinguish simulated transport, real service and physical microphone checks.

# Xiaoyi Work · GPT generation and Live Edit

- Use server-side OpenAI Responses for PPT and Markdown generation, slide layout, selling-point extraction and submitted Live Edit semantics. Keep image generation, independent poster services and input controls intact. No secret or personal credential path in tracked code, browser or logs. Local configuration may point to the user-designated external credential file.
- Use the shared visible-object registry, bounded data and validated edits only. Preserve exact targets, user-confirmed materials, undo, and task/page/revision isolation. Never send interim speech, hover events or unconfirmed materials. Keep deterministic commands available offline and distinguish simulator tests from real API checks.
- Work locally in codex/xiaoyi-poster-editor. No automatic push or deployment.

# Xiaoyi Work · GitHub source and product documentation sync

- User requested publishing the accumulated Xiaoyi Work changes, PRB and complete feature specification to purryc/mobile-input on codex/xiaoyi-poster-editor. This authorizes a normal push of the current branch only. Leave main and deployments unchanged.
- Keep the Chinese product brief at docs/xiaoyi-work-prb.md, feature behavior and acceptance checks at docs/xiaoyi-work-specification.md, and implementation details in the PPT and artifact guides. Link them from README. Mark sample-only, service-dependent and future behavior explicitly.
- Include the pinned controls dependency, runtime images and tests. Exclude unused preview archives, local credentials, recordings, walkthrough scripts, generated output and personal source documents. Verify the staged snapshot, run the standalone build and regressions, then compare the remote branch with the local commit.

# Xiaoyi Work · shared HTML artifact targeting

- Derive hover names and typed or transcribed object references from a single ordered registry in packages/core. Scope by artifact and slide or document, keep stable object IDs through edits and undo, and exclude thumbnails and hidden objects. Never guess an ambiguous or stale target.
- Keep PPT and Markdown adapters separate from the reusable naming and lookup logic. Reserve spreadsheet and Web prototype adapters for later. Keep data local for deterministic commands and keep credentials out of client code. Verify core and browser editing, persistence and standalone build. No push or deployment.

# Xiaoyi Work · slide-wide sketch and three-column sample

- Drawing must leave the underlying slide at full brightness. Use ImageWidget with its project suggestions for the three pictures, preserving the active replacement column and single confirmation. No custom gallery tiles.
- Explicit drawing requests open a full-slide transparent ink layer with a toolbar above the canvas and a marker at the speech-start point. Keep existing object controls collapsed otherwise. Scale ink as a group. Preserve other slides and existing edited P4 layouts.
- In the demo, recognize the three-column sketch, align the three text rows below three picture slots, and let each grey slot's chip open the shared set of three preset product pictures. Allow individual local replacement, one confirmation, and separate undo for layout and pictures. Never present preset assets as AI retrieval. Keep changes local.
- Keep canvas UI in apps/web/src/presentation, deck history in packages/core, and browser regression in tests/workbuddy-live-deck.spec.ts. Verify persistence, cancellation, selection, narrow layout and standalone build. The pre-change source snapshot is backup/xiaoyi-before-sketch-20261222-165117.

# Xiaoyi Work · PPT image selection frames

- On the PPT editing canvas, frame the image object's rectangular bounds for pointer hover, history preview, selection and active instructions. Use the same neutral and active states as text. Keep the artwork's SVG clipping separate from editor feedback. Leave thumbnails, playback and exports free of selection feedback.

# Xiaoyi Work · PPT corrections and collapsed controls

- For new canvas instructions, show collapsed chips first. Only an explicit click on a chip or a blue step value opens its control. Confirmed values return to a collapsed state. Text edits stay direct.
- Revise an existing object parameter in its sentence across speech, typing and manual refinement, including explicit object names. Show only the latest color for legacy consecutive corrections without deleting the stored revisions. Preserve page, object, batch and undo boundaries. Verify the red to #B52626 case, reopen, cancellation, reload and undo locally.

# Xiaoyi Work · PPT history hover parity

- Use the canvas pointer hover appearance and component label for step previews, including cross-slide previews. Keep the command glow exclusive to active actions. History hover must preserve the current selection, widget and draft.

# Xiaoyi Work · PPT Live input highlight

- During continuous Live recording, put the single light-blue active ring on the canvas composer. Keep the Live button quiet with its listening label and waveform. Preserve keyboard focus feedback, the idle and push-to-talk states, and slide target feedback.

# Xiaoyi Work · PPT main-canvas targeting

- Thumbnails are read-only page navigation. Preview historical objects only in the large canvas, restore the active slide on leave and open the recorded slide for edits. New unqualified commands follow the active slide. Preserve explicit page targets, drafts and utterances already in progress. Verify P1 history while viewing P4, including Live, typed input and widget corrections locally.

# Xiaoyi Work · PPT sentence history

- Preview the exact slide target on history name hover without tooltips or selection changes. Group one request's adjustments to the same object into a readable sentence with individual blue controls. Refining an applied value updates its step in place. Preserve unrelated changes, persisted state, and undo/redo. Validate locally.

# Xiaoyi Work · PPT grouped edits and action chips

- Resolve named groups and manual multi-selection within one slide. Apply compatible changes together with one undo per action. Keep unrelated objects intact. Stack distinct same-object adjustment chips vertically and make the canvas composer edge clear while Live is on. Verify locally with the three subheadings example, widget switching, undo and speech simulation.

# Xiaoyi Work · PPT target feedback and compact input

- Keep hover and name-only targeting neutral gray. On pointed speech or a recognized action, light the target edge blue-violet, then retain gray selection after completion. In the compact canvas composer emphasize names inline only, adding a display-only name on speech onset for implicit targets. Keep raw transcript, input method behavior and chat independent. Match the send and Live surfaces and verify speech timing and targeting locally.

# Xiaoyi Work · PPT disclosure and Live styling

- Keep the steps chevron at the same right-hand position, pointing down to expand and up to collapse. Reuse the shared optical materials on the PPT Live switch. Keep its accessible states, transcript behavior, push-to-talk and separate chat controls intact. Respect reduced motion and verify locally.

# Xiaoyi Work · Compact PPT step status

- Collapse the history overlay to the latest step alone. Distinguish running work with a rotating indicator from waiting for user input, completion and undo. Keep blue values interactive and restore the five-row scrollable history on expansion. Verify transitions and slide stability locally.

# Xiaoyi Work · PPT widget placement and header

- Open history widgets directly below the clicked blue value without an extra chip. Keep canvas controls clear of their target, including left-side placement for right-hand objects. Preserve the slide title and actions in the header, with page navigation and count only below the slide. Verify history scrolling, chat toggles and responsive positioning locally.

# Xiaoyi Work · PPT canvas and history overlay

- Fit the full 16:9 slide to the available stage in both chat states. Keep modification history in a collapsible top-right overlay with a fixed heading and at most five visible rows. Scroll the list to new steps without shifting the slide. Preserve editing, step targeting and undo. Verify locally on desktop and narrow viewports.

# Xiaoyi Work · Separate chat dictation and PPT Live

- Supersedes the shared composer in split view. Keep Live, space-to-talk and targeted editing on the canvas. Give task chat its own editable draft, microphone toggle and explicit send action. Only one microphone session may run at a time. Stopping chat dictation never submits. Verify input isolation, task persistence, layout and existing edit behavior locally.

# Xiaoyi Work · PPT split view

- Open conversation as a full-height column from the top of the task, with one shared composer docked below messages. Keep the PPT header, slide navigation, canvas and steps together on its right. Preserve collapsed editing, draft, Live and current slide across toggles. Check sample and generated presentations locally.

# Xiaoyi Work · PPT slide navigation

- Show a simple one-based page number beside each 16:9 preview, with no caption below. Preserve accessible slide names and current-page state for sample and generated slides. Check desktop and narrow layouts locally.

# Xiaoyi Work · PPT plain dictation

- Remove the delete and parameter toolbar from the PPT composer. Keep Live and push-to-talk transcription as plain text with target feedback on the canvas. Preserve object binding, typed and spoken commands, and blue step values for reopening widgets. Verify locally.

# Xiaoyi Work · PPT step targets

- Emphasize only object names in modification steps. Preview the corresponding visible objects on row hover or keyboard focus, including waiting steps, without changing the selection, open widget or page. Verify locally.

# Xiaoyi Work · PPT parameter editing

- Pin the shared controls archive at 1.9.0-preview.3. Use shared widgetWidths and the canvas glass surface on slide object panels. Do not duplicate compact layout rules in the host. Use its seven parameter widgets for seeded and generated PPT slides. Route Live speech, pointed objects and editable blue history values through the same object-bound actions. Preserve existing task data, independent undo/redo and home behavior. Verify on the local Web demo. No push or deployment.

# Xiaoyi Work · text-only task navigation

- Supersedes the three-sample sidebar. Only show Prompt to Chip and the product slides sample. Keep legacy style-comparison drafts off the sidebar and out of search. Preserve home prompt appearance settings and user history. Align task names, including New Task, without task icons. Retain utility controls and the normal blank task flow. Validate locally without publishing.

# Xiaoyi Work · PPT-only Live Edit and action history

- This supersedes the four-sample and poster reset rules. Keep three samples. Hide legacy poster tasks by artifact type and preserve their stored data, including on demo reset. Remove the poster editor route and generation shortcut, retaining shared voice, media, style and asset dependencies for PPT and ordinary image results.
- One independent action per row, with pending and completed states. Use inline blue text for adjustable values. Show undo or redo on hover and focus. Preserve grouped title edits, owner/version checks and five-slide scanning. Test local seeded and generated decks, legacy recovery and the standalone build. No automatic publish or deployment.

# Xiaoyi Work · sidebar samples

- In the existing Live Edit worktree, group four reusable samples above personal history. Keep the two-sentence streaming demo and the existing full presentation prompt as independent editable drafts with real inline controls. Reuse saved poster and five-slide tasks without losing edits. Keep ordinary New Task blank. Sending a sample creates a personal result and restores the prompt sample. Reset restores all four. Check search, persistence, isolation and navigation locally. No automatic push or deployment.

# Work Web · streaming dictation

- For all four inline styles, show speech as continuous source text until the transcript has stopped changing for 1 second. Preserve settled ranges, keep corrections literal until stable and keep Agent recommendations separate. Never add presentation line breaks to speech or strip manual newlines. Use the real composer timer for the four synchronized slide recordings. Check revisions, repeated final events, switching drafts and the exact pause boundary using simulated speech.

# Home prompt widget appearance

- The home settings gear controls four local presentation choices for inline controls in the home prompt text only. The Agent capability row always keeps its original expert, skill and connector chips. Chip is the fallback. Blue, bold and black underlined text show just the inline value with no close button, including suggested durations. Underlined text retains the surrounding typeface, size and weight. Preserve accessible triggers, values, source offsets and widget anchors. Keep dismiss actions on regular chips and Agent recommendations. Keep shared controls, result pages, Live Edit and saved task data independent of this preference. Verify switching, persistence and keyboard operation locally.

# Component name editing across artifacts

- Use one vocabulary for hover and explicit component commands, for typed and spoken input. Resolve repeated labels by visible ordinal or a matching bound target, never by an unrelated prior selection. Keep legacy semantic aliases, current-page scope, undo, Live and saved tasks intact.
- Verify all displayed types for text, color, font, replacement and deletion as applicable. Explain unsupported operations without phantom edits. Test built-in and generated PPT, and use the same names on document and image results. Keep this iteration local.

# Live Edit component commands

- Resolve spoken and typed deletion by the displayed component name on the requested page, including saved decks. Visible footer notes, speaker notes and page numbers are separate targets. A missing or ambiguous component must never delete an unrelated selection. Keep deletion undoable and test simulated Live plus typed input locally.

# Artifact hover labels

- Anchor the tag to the hovered component's upper-left edge. Show the localized component name across artifact types (e.g. 主标题, 正文, 图片). Keep HTML tags, accessible names, voice labels, content and stable IDs separate. Preserve selection, editing, export and playback. Verify generated slides and document blocks locally.

# Home prompt to Live Edit · generated HTML presentations

- New presentations use the existing model service and validated WebDeck data. Render semantic HTML from known fields only. Preserve page order, text, notes, attachments and user styling. Use stable per-page object keys for mouse, voice and history.
- Never run the five-slide sample migration on generated work. Preserve saved legacy artifacts and access to sibling results. Test browser generation, speech targeting, state recovery and standalone build locally. No publish or deployment.

# Xiaoyi Work Live Edit source sync · 2026-12-17

- Publish the current five-page PPT editor on codex/xiaoyi-poster-editor and package its standalone Web source for Drive TEMP. Leave main and deployments unchanged. Keep all recording utilities, voice tracks, mock capture feeds and media outputs out of the release. The short video belongs separately in Drive Demo.
- Retain actual local scan recognition and editable five-page tasks. Include the editor tests, Swift service and handoff guide in the source package. Check the clean installation, build and uploaded file hashes.

# Xiaoyi Work Live Edit · five-slide walkthrough

- In the PPT capture step keep the preview, text and adoption buttons legible over dark slides, including the busy state.
- Re-record the PPT Live walkthrough in a fresh browser context. Keep five pages throughout, ending on 05 / 05. Preserve all existing user data, earlier recordings and manual slides. Use original editor interactions and the shared scanner. Resolve confirmed single-row handwritten process samples via local recognition into vector nodes and arrows. Preserve the original scan on recognition failure.
- Use artifacts/workbuddy-demo/poster/live-deck-five-* for recording scripts, audio and evidence. Deliver new 1440×1024 30fps narrated and clean MP4s and subtitles in the existing Demo folder. Document simulated transcription and camera input separately from actual recognition and rendering. No push or deployment.

# Xiaoyi Work Live Edit · 2026-12-17

- The default fifth slide is 业务流程图, with an editable title and empty body. “第五页加上我的手写流程” targets its document scanner directly from any slide. Fit confirmed scans below the title. Preserve user-added pages, scan history and explicit new-page commands on upgrade. Validate migration, cross-page Live, grouped titles and scan cancellation/adoption.
- Keep only the conversation toggle in the PPT header. Append blank slides by explicit command and open scans on canvas via Live or typed commands. Route adding a hand-drawn flow to the shared document scanner. Only adopt confirmed images on the originating slide, support rescanning and history, and preserve existing decks, sketch commands and poster tasks.
- Keep deck logic in packages/core and UI in apps/web/src/presentation. Validate simulated Live, camera lifecycle, cancellation, retake, undo and reload. Keep evidence in artifacts/workbuddy-demo/poster/live-deck-* and work locally without push or deployment.

# PPT Live source sync · 2026-12-17

- The user requested a GitHub update for the current PPT Live work on `codex/xiaoyi-poster-editor`. This supersedes the local-only scope below for this source sync. Include runtime assets, tests and the handoff guide. Keep walkthrough recordings, narration, local reference documents and generated outputs outside Git. Leave main and deployments unchanged.

# Batch presentation title styling · 2026-12-07

- Support explicit all-page main-title color/font commands and combined instructions. Match only text objects with role `title`; subtitles, captions and body remain unchanged. Reuse the installed shared FontWidget and preserve collapsed adopted chips.
- Persist each batch as one atomic transaction with stable owner keys, field scope and shared undo/redo. Refuse stale/partial transaction application; undo later edits on the same targets before the older batch. Preserve independent edits on other objects. Manual batch widget adjustments retain scope and create a new transaction only when values change.
- Validate combined Live/typed commands, shared font selection, cancellation, no-ops, scoped history, refresh, cross-page/version races and isolated non-title values. Local branch only; no push/deployment.

# Four-page dark product deck redesign · 2026-12-07

- Redesign the four editable slides from the dated 2026-11-02 product PDF and source presentation: graphite, warm white, restrained red; source facts and scenario illustrations stay distinguishable. Preserve Live, shared widgets and poster tasks. Local only; no push/deploy.
- Keep page/object IDs stable; add semantic groups, aliases and presentation styles. Version the template independently; retain a pre-upgrade snapshot and every user revision, refreshing only unchanged seed values and geometry. Text/icon/image/background remain separate layers.
- Source assets belong in the existing public Xiaoyi asset tree, design/content evidence and full-size previews in artifacts/workbuddy-demo/poster/live-deck-*; extend the existing handoff document. Validate editable semantic regions, real file grounding, capture fixtures, responsive layouts, history migration and source qualifiers.

# Multi-page Live presentation editor · 2026-12-07

- Add a separate saved `编辑产品演示 PPT` task with four editable 16:9 product slides. Preserve the poster task and existing user data. Keep this work local on codex/xiaoyi-poster-editor; no push, merge or deployment.
- Put presentation-specific UI in apps/web/src/presentation and its versioned object/history model in packages/core. Share the established voice session, widgets and capture services; keep stable task/page/object ownership through navigation and async work. One fixed composer, collapsed adopted color chip, direct text edits, explicit material adoption.
- Each new UI directory holds TSX, scoped CSS and seed adapters only; tests remain in tests or packages/core. Save QA under existing artifacts/workbuddy-demo/poster with live-deck prefixes; no media in source. Seed once and reset both template entries only on user-requested demo clearing.
- Validate four pages, cross-page voice, independent history, file grounding, capture cancellation/adoption and responsive positioning. Distinguish fixture ASR/model/capture evidence from live services. No PPTX import/export in this iteration.

# Current development source backup · 2026-12-02

- User authorizes committing and pushing the accumulated Xiaoyi Work poster development source to `origin/codex/xiaoyi-poster-editor`. This supersedes earlier local-only wording for this source backup. Preserve main, other worktrees and all original media. Include required local controls archives, assets, tests and progress documentation; exclude recordings, private captures, credentials and generated build output. No deployment or main merge in this update.

# Poster Live and push-to-talk · 2026-12-01

- Selling-point captions generated from local source files must be at most eight visible characters each, grounded in source evidence. Do not squeeze glyph widths to fit. Fit text with a uniform font size; keep icons and unrelated poster content intact. Verify the recorded prompt bar fully fits the viewport and the visible recording window. Keep a 32px bottom safe margin on the canvas-docked Live composer.

- Latest walkthrough scope: 1440×1024 at 30 fps, all four commands use Live and the user’s exported original Voice Memos audio. Show semantic title rewrite to 折叠屏敞开用, resolved red chip followed by manual color adjustment, actual local PDF analysis changing only three captions, and hover-targeted real screenshot/subject adoption. This cut excludes PTT, sketch and undo demonstrations. Keep isolated browser data and a silent master, preserve original audio and prior deliverables, disclose timed simulated ASR separately from actual Gemini and local segmentation.

- Walkthrough delivery: record the current real editor in an isolated browser profile, preserving the user's tasks. Keep a silent high-resolution master for the user's voiceover, a timing/narration guide, and an editable local ChatCut project. Include the full screenshot-to-product-adoption flow and independent undo/redo. Scripted ASR may drive visible dictation but must be disclosed in delivery notes; do not fake screenshot segmentation or generated results. Keep recorder/evidence under `artifacts/workbuddy-demo/poster`, final files under the existing `Demo` directory with a new descriptive name; preserve older deliverables.

- Show the bound object as a removable shared chip above the transcript in the fixed bottom composer. PTT binds and displays the hovered target at keydown; Live binds the hovered target at the first nonempty transcript of each utterance, falling back to selection only outside an object. Hover alone does not select or change the chip, movement during an utterance does not retarget it, and explicit semantic targets override the displayed target. Removing the chip cancels pending voice submission and unbinds without deleting the object.

- Space push-to-talk follows explicit canvas pointer intent even when focus remains on a previously used composer or chip. Moving over the poster makes it the shortcut target; focusing/typing in a field, operating a widget or leaving the poster restores normal Space behavior. Suppress repeated held-Space default actions, lock the object at keydown and submit once on keyup. Keep Live exclusion, IME/modifier guards and blur cancellation. Verify real keyboard events separately from simulated ASR.

- Clearing demo data keeps a fresh `生成推广海报` task backed by the original template. Remove all previous edits, history, conversation follow-ups, materials and drafts; retain only the initial generation request/result. Reset transient editor state by replacing the artifact identity. Prepare the fresh template before discarding data so a template-load failure leaves existing tasks intact.

- Color edits with a resolved value finish as a collapsed color chip across Live, push-to-talk, typed and external-dictation submission. Clicking the chip opens the existing color widget; confirming collapses it again, including confirmation of the unchanged value. Requests missing a color still open the picker. This completion-based rule supersedes automatic color widget expansion and the previous internal-voice-only exception; preserve material workflows.

- Sidebar follow-up: provide a saved, ready-to-edit task named `生成推广海报`. Reuse an existing poster task and its edits when available; otherwise seed the existing local template. Keep the active draft, task history and default collapsed conversation. This supersedes the earlier no-direct-entry rule for this specific task shortcut. No external generation, push or deployment.

- Local selling-point sources use the shared DocumentWidget. The user chooses and confirms PDF/TXT/Markdown before Gemini reads the material; apply grounded captions directly, without a text widget. Explicit row requests affect only that row; broad left-side selling-point requests affect the three captions. Preserve icon/style layers and per-object undo. Missing evidence, cancellation, target changes and stale responses must not overwrite the poster. Keep source filename and quoted evidence in the task receipt. No automatic filesystem selection, push or deployment.

- Text-content edits apply directly, including selling-point captions and titles. There is no text widget to open after a text edit. Text history chips select their object and focus the existing bottom composer; keep history and undo. Only actual supported parameter/material widgets open beside objects.

- This revision supersedes pointer-following transcripts and left-Command voice shortcuts in the poster editor only. Keep one bottom composer. Live listens continuously and commits complete final clauses after 800 ms of quiet; Space records only while held and submits once on release. Focus loss cancels submission and retains the unsent transcript.
- Hover previews only. Click or an explicit spoken target selects an object. Bind each utterance to its originating target; moving the pointer cannot retarget it. Keep the selected action chip and its widget until explicit dismissal or target switch. Use the shared controls and existing per-object history.
- Preserve the dirty poster worktree and all other product flows. No push or deployment. Record browser fixture evidence separately from real microphone evidence under artifacts/workbuddy-demo/poster.

# Local scanner revision

- Use the shared 1.8.3 scanner for both composers. In the local film show the real shutter and adopted attachment with one edit. Frame the complete filling sequence using the actual widget bounds and the laptop screen center.

# Xiaoyi Work widget framing

- Show the attachment strip only for adopted materials. Frame the visible content with camera margins; preserve the normal empty-composer padding in both Web and film. Transition directly from dictation to widget framing.

- Frame the composer and the space below its chips together when entering the filling stage. Opening, switching and closing widgets must preserve the reader’s position. Use the same framing throughout the recorded interaction. Keep the previous film and editable project.

# Xiaoyi Work capability recommendations

- Home and result composers show expert, skill and connector bindings in one capability row. Preserve raw prose and draft ownership. New inferred capabilities wait for the entire dictation to end or typed input to settle; other controls retain their timing. Keep the original ChatCut timeline and source film intact.

# Desktop poster editing prototype

- Keep the three feature badges separate from the initial poster plate and generated backgrounds. Share the same vector artwork between the generated preview and editor. All three backings use the same smooth theme gradient; replacing a pictogram does not repaint the surrounding background.

- Confirmed sketch workflow: open the shared sketchpad for layout or insertion requests, then place editable strokes on the poster before invoking Gemini. Keep object-local history, editable layers and bottom-anchored status. Explicit color edits apply immediately and keep their widget available until the user acts. On passive hover show the current adopted color with the shared action chip, without a target-name label. Center canvas actions and use a dark three-dot pointer trigger. Feature pictograms change independently of their circular backing; all three backings follow the applied background theme. An empty location can anchor an addition.

- The right-hand steps card owns completed edits, re-editing and per-object undo/redo. Keep each entry on one line, with its name and shared chip next to each other and the history action at the end. Canvas hover shows only the pointed outline and an ellipsis. Click locks a target; left Command toggles dictation on double tap or starts push-to-talk on hold. Use the shared 1.8.1 controls across this Web prototype; keep QA in the existing poster evidence directory.

- For pre-conversation tasks, show the saved poster and a factual restoration receipt in chat. Keep historical action logs available without attributing invented replies to the agent. Persist new clarification replies alongside the request.

- Follow the 02:04 app recording for the task conversation, artifact header and panel proportions. Share one input across chat, canvas and pointer. Persist factual edit receipts, keep Gemini Q&A read-only and scope responses to the originating poster.

- Dragging on the poster selects a region and its intersecting objects. Keep drafts scoped to the selected objects or region. Reuse the local edit parser and per-object history for supported group edits.

- In pointer mode show typed and dictated words only in the floating editor. Keep unsent drafts scoped to their target in the active poster. Use one send path for the button and Enter, and keep a running recording bound to its original target. Keep the full docked prompt bar and microphone in place, with a blank text area during pointer input. Record real pointer targeting and verify the object-specific result.

- Keep every printed content region separately addressable. Direct typography and badge edits share object history; existing product replacement requires adoption. A new background is a cancellable Gemini-only generation from a clean plate, saved with the task upon success. Never commit a flat substitute on failure. The pointer input returns on the first move outside paper or a real control; follow the reference panel toggle at 02:04.

- Preview a resolved semantic target during input, including the independent textured background. Keep each interactive chip above its widget with an 8px gap; retain one input and recording session with both the full bottom bar and a canvas pointer affordance.

- Resolve explicit poster object names before prior focus, narrow unnumbered feature groups to matching rows, and anchor product screenshot review to the resolved image. Only adoption writes new product pixels.

- Resolve colour edits at the actual object: show its Hover-style contour, then an anchored swatch and the shared picker. Typed and external input wait for Send or Enter outside IME composition; internal speech uses final clauses. Verify visible order, history and independent input paths.

- Route poster commands by target, property and value before writing copy. Keep local recommendation rules separate from UI and actions, preserve template pixels on undo, and verify style edits and palette history with the real shared widgets. Store poster QA under artifacts/workbuddy-demo/poster.

- Keep a single mounted text field and dictation session across bottom/pointer positions. The fixed template owns six independent feature targets (three icon/caption pairs); keep original pixels on undo, per-object history and old task compatibility. Pointer motion is presentation only. Verify pointer handoff, typed and simulated voice paths in poster QA.

- Work in codex/xiaoyi-poster-editor from 877674d. Enter the editor through a poster request sent from Xiaoyi Home. Keep conversation collapsed on entry.
- Keep the poster feature under apps/web/src/poster and original design assets under apps/web/public/assets/xiaoyi-work/poster. Keep the local foreground service in scripts. Verify capture and dictation separately from browser fixtures. Put QA in artifacts/workbuddy-demo/poster.
- Preserve other outputs and product callers. Keep changes local.

# Xiaoyi shared-controls adoption

- Consume the released 1.8.1 library archive in this Web branch. Open an explicitly invoked camera chip in Photo or Document Scan mode, adopt only confirmed material and keep its removable filename in the originating draft. Passive previews must wait for user interaction. Keep the workspace adapter for screen capture.

- The 13 shared React widgets, styles and assets are authored in packages/input-controls. Xiaoyi consumes a pinned installable package. Its draft, capture services, recommendation rules, dictation and polish belong to the Web host.
- Mobile Input retains its current UI and device contracts. Record future integration points in docs/shared-controls-maintenance.md. Keep standalone builds and tests independent.
- Start the migration from fe8abc8 and the 1.1 release line. Preserve subsequent main and library releases. The 1.7.1 delivery includes the independent GitHub branch, integration into main, and a production update to the existing xiaoyi-work Vercel project. Verify the public font picker after deployment.

# XiaoYi Work Web prototype integration

- Merge codex/workbuddy-web-demo at 2c7c428 into main while keeping its ref and this repository's current Design System and published input-controls source intact.
- The prototype owns its Web-only sentence composer and product polish. Published library changes and standalone prototype updates remain separately reviewed.
- Verify standalone build and fixture-based behavior, the clean source handoff, and existing component-library contracts before pushing only main.

# Publish Xiaoyi Work input controls 1.1.0

- User authorizes this GitHub source and Release update and the existing manual Design System Pages publication. Fast-forward only the reviewed library commit from this worktree, and preserve the original main worktree's local changes.
- Tag the exact release source as input-controls-v1.1.0. Include the installable npm archive, standalone editable source ZIP, and SHA-256 checksums. Verify the public download and copyable integration code.

# Xiaoyi Work single-page component library

- The approved single-page follow-up supersedes compact sidebar, priority navigation, and on-page intent examples. Keep the underlying 325-case source snapshot and existing package and site entry URLs.
- Show 13 independent React widgets with live chip examples and per-widget source, Props and copyable integration code. Use a shared popover controller across cards.
- Each compact card shows a separate expanded widget and a download of its exact TSX entry. Show three chip states up front except for reference files. Selected means a resolved value or a confirmed material. Material filenames use the existing additive object-bound token internally, with the same Selected presentation. Seed selected media examples with local sample bytes. The reference-file card starts empty across its chip and standalone entries. Its Selected state appears only after a user picks files; show these as rows with individual remove buttons.
- Keep this change in codex/xiaoyi-controls-lite. Preserve in-progress work and product callers. Validate the package and site locally, with read-only Claude CLI review.

## Installable npm distribution

- Generate a versioned local-install tarball for the same 13-widget source. Ship download and copyable install/integration on both compact entries. No npm registry publication.
- Document how to bump the package version and regenerate the gallery and tarball together. Verify an isolated consumer installation and the generated download.

# Xiaoyi Work compact library · 2026-11-16

- Visual parity follow-up: compare actual source demo controls, including descendant actions and browser reset styles; container-only parity is insufficient. Fix missing inherited styles inside the independent package, preserving original demo and all in-progress work. Save before/after evidence in existing lite QA directory.

- Build a separate, focused 13-widget library entry from the existing input-controls package. Exclude text polish, legacy controls, A2UI and device scenarios from this entry; preserve the complete library and Xiaoyi demo.
- Follow the final 31-page GenUI spec (Figma ANhVxJPGEgYRcISFmQmgyg; final export 2026-11-16), P0/P1/P2 ordering and all 325 bilingual intent examples. Derive data from the verified export, retain source links and explicitly separate design intent from implemented capability.
- Work on codex/xiaoyi-controls-lite. No automatic push, merge or deployment in this follow-up. Do not alter the dirty original main worktree.
- Use packages/input-controls/example for the compact host, source snapshot and scoped shell CSS. Add a separate apps/design-system/xiaoyi-controls.html entry using the same host; do not duplicate widgets or change default previews.
- Keep actual widget geometry/materials intact. State toggles are demonstrations, not automatic intent recognition. Missing support is documented, never simulated as successful capture or execution.
- QA stays in artifacts/design-system/xiaoyi-controls-lite-2026-11-16/. Verify 13 entries, bilingual cases, chip state/interaction, narrow layouts, runtime isolation, package and site builds. Claude CLI reviews read-only.

# Independent input controls integration · 2026-11-16

- Approved implementation extracts 13 widgets, inline chip semantic and interaction states, and interactive examples from Xiaoyi Work into packages/input-controls. Text polish is excluded from this new library and handoff.
- Work in this integration worktree. Reuse packages/ui and Design System previews from codex/design-system-components without changing product callers. Do not modify the standalone Xiaoyi demo worktree or deployment.
- Package views receive controlled values and host callbacks. Capture uses injected adapters, with separately exported browser implementations. No demo API, storage, bridge or model dependency.
- Evidence belongs in ignored artifacts/design-system/input-controls-2026-11-16/{sources,qa,review,release}. Keep source, styles, types and assets together. Handoff includes a minimal React example and English README.
- User authorizes scoped integration into GitHub main, manual Design System Pages publication, and source ZIP release. Preserve the main worktree's unrelated edits. Verify all 13 controls, chip semantics, isolation, extracted build, and read-only Claude CLI review before publication.
- Existing library rules below apply to the retained catalog. New controls are React-only unless explicitly registered and tested with A2UI.

# Mobile Input project rules

## User-requested source push · 2026-11-05
- User explicitly requests pushing the accumulated reviewed source update to `purryc/mobile-input` on `main`, including manual Mac transports, Bluetooth pointer follow-up, confirmed attachment synchronization and contextual actions. This overrides earlier no-publication wording for this source backup only. Include bilingual release notes and evidence boundaries; exclude credentials, private device captures/logs, signing inputs, recordings and HAP/build packages. Preserve unrelated work, do not force-push, deploy or operate devices.

## Continuous relative-pointer dispatch · 2026-11-05
- Reuse the standard relative-motion principle observed in the Geek Peripheral HID report, not proprietary code or an unverified claim of HID integration. Existing authenticated BLE remains the selected transport; the prior standalone public HID keyboard probe is separate evidence.
- Shared Mac relative movement may use a bounded, paced window of outstanding moves, retaining application receipts and exact deltas. Button/scroll edges are ordered barriers; failure, target change and background invalidate unsent movement and release held buttons. Demo absolute pointers retain their sequential contract.
- BLE single-MTU compact move packets may negotiate encrypted GATT Write Without Response; retain the application execution acknowledgement, bounded outstanding window and failure shutdown. Buttons, authentication and materials keep acknowledged GATT writes. No optimistic execution receipt or cross-transport fallback.
- Bound server pointer concurrency independently from expensive task operations. Never turn local enqueue into a successful execution receipt. Measure movement-only before/after on the same gesture and record proxy timing limits. Preserve manual transport selection, all data and unrelated changes; no real task submission or Git publication.

## Bluetooth pointer latency follow-up · 2026-11-05
- User confirms actual USB-unplugged BLE cursor control but reports slow movement. Distinguish delayed tracking from movement gain; do not claim fluid latency from connectivity alone. Keep manual transport selection and preserve all data.
- Mac relative-pointer travel uses a uniform 1.5x native gain over the previous mapping (all transports), addressing the separately reported short travel; gain is linear so coalescing does not change total displacement. Retain fine movement, screen bounds, current native position and exact button ordering.
- BLE may negotiate compact relative-pointer wire encoding; every packet must retain the full command ID, sequence, session, window and target. Expand before existing validation and deduplication. Legacy peers retain JSON; no implicit target or discarded relative deltas.
- Suppress pointer-only full state broadcasts over BLE and allow a BLE-specific quiet interval before background AX scans. Continue sending authoritative application/target/text/status changes and ordered pointer button receipts; do not bypass authentication, current-window validation, release safety or unknown-command protection. Verify locally and use movement-only live checks; no real text writes or task submission.

## Bluetooth material and unplug validation · 2026-11-05
- Native WorkBuddy attachment paste must first collapse and read back the exact existing text selection; never replace selected prose with file cards. Unverified caret collapse rejects before paste.
- WorkBuddy attachment-only reconciliation must not rewrite unchanged prose: verify the existing target/base and preserve native attachment chips and caret. A no-op text projection may not block material adoption or removal.
- User authorizes real Bluetooth image/file/sketch synchronization into a dedicated unsent draft, scoped removal of only these fictional test attachments, and physical USB-unplug stability testing. Preserve existing data and transport choice. No real task submission, model execution, unrelated document modification or publication. Save evidence under ignored `artifacts/bluetooth/`; distinguish upload, native adoption/removal, and USB-disconnected observations.

## Manual Mac transport selection · 2026-11-05
- Latest user override: remove USB automatic priority and cross-transport fallback. USB, Bluetooth and Wi-Fi are explicitly selected. Plugging/unplugging a cable never changes the chosen transport; reconnect retries only that transport. Preserve credentials/endpoints for all paired methods and keep actual connection state distinct from selection. This supersedes older USB-priority requirements.

## Bluetooth Mac connection and settings · 2026-11-05
- User additionally authorizes rebuilding only this phone–Mac OS Bluetooth pairing to diagnose reconnect failure. Preserve application trust, drafts/materials and secrets; never reset other Bluetooth devices or the global radio.
- User authorizes the selected settings design, real Bluetooth Mac transport, phone maintenance installation and scoped connection testing. Preserve generation, drafts, materials, permissions, pairing and secrets; no real Agent submission or Git publication.
- Settings order: interface language first, actual connection status, control destination, transport selection, then transport-specific next step. Omit connection-scheme preview. Keep bilingual UI and existing demo/distributed settings reachable.
- Bluetooth carries the existing authenticated control protocol over a secure native channel; no simulated Bluetooth success or HID-only claim of full state/material support. Transport changes require the explicit method selection; reconnection stays on that method. Unknown command outcomes never replay.
- Bluetooth follow-up replaces the one-way-observed macOS serial endpoint with public CoreBluetooth / Harmony BLE GATT adapters. Require encrypted characteristics plus existing application trust; verify notification backpressure, framing and actual bidirectional state/commands. No silent USB or Wi-Fi substitution. Preserve data and record transport-specific acceptance honestly.
- Native Bluetooth permission, discovery, pairing, transport security and actual state/command receipts must be verified separately. Unsupported hardware/API states remain honestly unavailable.

## Native relative pointer across displays · 2026-11-05
- Mac trackpad movement follows relative deltas from the current native cursor across all active display bounds, including negative origins and Dock. Do not constrain movement to the foreground window or one display. Read display geometry dynamically; retain legacy absolute packets for compatible clients.
- Merge unsent relative deltas without losing movement; preserve down/up ordering and release on disconnect/background/target change. Clicks use the actual cursor position in relative mode. Pointer capability does not grant text writes to unverified applications or editors.
- Reuse the existing USB/LAN companion and shared InputDock; no claim of Bluetooth HID emulation or identical macOS trackpad acceleration. Verify geometry, protocol and gestures with isolated tests; do not submit tasks or alter real documents. Preserve unrelated work and data; no Git publication.

## Design System website and A2UI sandbox · 2026-11-05
- Implement the approved bilingual documentation site in `apps/design-system/`; Notion remains the canonical design rule source. Published snapshots are derived, versioned evidence, never a second editable rulebook.
- Reuse product components; isolate preview state, storage, themes and fixture services from device/runtime imports. ImageInput is the public name; preserve legacy photo protocol and persisted identities. Confirmed attachments synchronize to the owning unsent draft; task Send remains separate.
- Ship the reviewed A2UI v0.9.1 catalog and local sandbox with allowlisted components/actions and fictional fixtures. Never execute model output as code, invoke real models/devices, or present fixtures as real generated results.
- The user explicitly authorizes scoped source commit/push and GitHub Pages publication to purryc/mobile-input for this website. Preserve unrelated worktree edits. Release through the manually dispatched Pages workflow; no device installation or Figma change.
- `.github/workflows/` contains the manually dispatched website build/deploy workflow; it uploads only `apps/design-system/dist/`. Do not add automatic publication triggers.
- New site directories: `src/` application/catalog/fixtures, `content/` reviewed release metadata, `scripts/` generators and checks, `tests/` meaningful contracts, `public/generated/` generated reviewed resources, `dist/` ignored build output. Use lowercase-kebab-case file names; generated files must name their source and be reproducible. QA evidence stays in ignored `artifacts/design-system/`.

## Confirmed attachment synchronization · 2026-11-05
- User override: after a file, photo or sketch is confirmed into the phone Composer, synchronize actual bytes and adoption to the verified destination draft immediately. This supersedes all older local-until-Send/adoption-does-not-upload rules below. Picker previews and unconfirmed sketches/photos stay local. Send remains a separate explicit task submission and must wait for verified attachment synchronization.
- Removing a confirmed phone attachment removes only its matching attachment from the destination's current unsent draft, never the original file, unrelated attachments or sent history. Keep owner-bound pending removal and an honest retry state on failure. Confirmed additions/removals may reconcile after reconnect; never replay a task submission or apply to a different owner.
- Use one attachment lifecycle across Mac, tablet demo and future real Harmony adapters. Actual unavailable capabilities remain unavailable; real Harmony cross-app support is not implied. Preserve real documents, current tasks, data, credentials and unrelated changes. Local simulated validation first; no real task submission, publication or unrequested deletion of user attachments.

## WorkBuddy native selection and review follow-up · 2026-11-05
- Follow the current observed contextual menu at every stage, rather than assuming Edit always leads to Accept/Reject. WorkBuddy's observed instruction confirmation and pending Send/Cancel are distinct stages. The shared phone UI renders actual labels/enabled states, optional evidence-backed diff, and invalidates disappeared/changed controls. Never invent result actions or treat confirmation of an idea as model execution.
- Extend the existing shared Agent selection/edit-review UI to real Mac WorkBuddy only through observed native accessibility structure. Keep source selection, instruction editor, proposal and result identity distinct; unknown controls stay unavailable. No guessed transcript buttons or fabricated modification results.
- Preserve drafts, attachments, pairing, credentials and demo generation. Inspect existing native states and reversible navigation; do not submit real Agent instructions, accept/reject existing changes, or modify real documents during validation. Local fixtures exercise consequential actions. Record missing live evidence honestly; no Git publication for this revision.
- USB follow-up: an unexpected native helper exit must terminate the unhealthy companion so its existing launch agent can restart a fresh command session. Preserve trust and drafts, never replay unknown commands; normal shutdown must not trigger recovery. Distinguish a healthy USB tunnel from a functioning native state reader.

## Explicit GitHub source backup · 2026-11-04
- User requests publishing the accumulated source updates to `purryc/mobile-input` on the existing `main` branch. This overrides earlier no-publication limits only for this source backup. Include bilingual change notes and truthful validation limits; exclude credentials, signing inputs, private AX/screenshots, device state, recordings and built packages. No device operation or real task execution is part of publication.

## Native edit review continuation · 2026-11-04
- Mirror the actual inline-edit result after explicit instruction submission: deletion/insertion preview plus current Edit / Reject / Accept actions. Read semantic AX deletion/insertion groups and scoped controls; never derive a review from ordinary transcript text or fabricate a diff.
- Bind each action to device/session/conversation/document, proposal identity and content version. Re-read before activation; stale/changed/disappeared proposals reject, pending/unknown operations never auto-replay. Accept and Reject require explicit phone clicks; opening or reconnecting does not decide.
- Continue Edit into the actual verified editor, with separate owner-scoped text and the shared caret/dictation/InputDock contract. Observed Codex review Edit returns to the original document editor, unlike selection-menu Edit instruction. Scope direct writing to that explicitly entered document and replace only the changed text span after verifying its caret; never Cmd+A/paste a whole rich artifact. A successful native click alone is not proof of an applied/saved document; read back the resulting UI and report unknown honestly.
- This maintenance change permits phone/Mac upgrades preserving all data and the demo generation. Observe existing proposals and open Edit only; validate Accept/Reject and submission through local fixtures, leaving actual decisions/model execution to the user. Update canonical PRD, no Figma change or Git publication.

## General selection actions, pointer scope and submission recovery · 2026-11-04
- Remove the persistent unknown-send warning/clear-confirmation block. Keep uncertain submitted content privately per owner and never replay it. Reconcile fresh authoritative composer state automatically; separate subsequent input from the already dispatched request instead of requiring a manual clear button.
- Shared trackpad supports tap, double tap and tap-then-hold-drag: second contact retains left-down while moving and releases on lift. Preserve explicit left-button dragging; cancellation/background/disconnection/target change release all held buttons. Double tap alone retains double-click semantics.
- Mac pointer uses the current display's full bounds including its Dock, rather than app-window bounds. Pointer access does not grant arbitrary text writes to other apps; changing the front application invalidates text and selection actions immediately.
- Reflect only observed, enabled selection/menu actions with stable target/selection identity. Add to chat/Edit are explicit actions. Afterward bind dictation to the verified resulting editor in the same application/conversation; no geometric-nearest guessing, no auto-submission or transcript overwrite. Apply the shared rule to Codex/WorkBuddy through adapters; unsupported menus remain unavailable.
- Maintain canonical Notion PRD/design rules and implementation evidence separately. Preserve all data and maintenance generation, no real task submission/Steer, reset, publication or unrelated edits during validation.

## Shared caret, dictation insertion and dock theme · 2026-11-04
- Shared text input retains the user caret/selection across chip renders and authoritative echoes. Insert typing/paste/dictation at the captured caret, replacing a selected range; leave the caret immediately after the inserted text, not at document start/end unless insertion occurs there. Continuous speech uses one frozen range and cumulative transcript; late results remain target-bound.
- Mac text projection maps source selection to target UTF-16 offsets and reads target selection back without echo-driven jumps. Setting text must also restore the intended selection; Codex uses verified native input events because direct AXValue writes were observed to reset/ignore caret placement. Require actual text/range readback rather than setter success. Never silently send a prompt or overwrite unrelated drafts during checks.
- InputDock idle/pressed/recording colors derive from the same application tokens for all destinations. Codex/ChatGPT use neutral tokens, WorkBuddy teal; no recording-only green fallback. Preserve dock geometry and voice gestures.
- Verify with fictional local fixtures first; maintenance upgrades preserve generation, pairing, materials and secrets. Do not submit or steer real tasks, clear user data or publish Git.

## Codex live composer and steering · 2026-11-04
- Mirror the verified current Codex composer actions even during execution; running alone must not disable editable prompt input or a target-supported submission. Distinguish sending/queuing a follow-up from the separate explicit Steer action, and read both from scoped accessible controls. Do not guess actions from transcript words or press Stop as Send.
- Bind action identity, enabled state and receipts to the conversation/editor and queued item; reject stale or disappeared controls. Keep explicit user submission, material checks and unknown-result protection. Never automatically steer after queuing or reconnecting.
- Permit scoped empty-draft fictional text/readback and restoration, local simulated submission, Mac/phone maintenance updates preserving data. Do not submit or steer a real running task for automated acceptance; actual execution is left to the user.

## Codex Recents and evidenced status · 2026-11-04
- Phone Codex tasks follow the actual accessibility Recents section in its native newest-first order, not project grouping, alphabetical order or locally invented timestamps. Keep current identity and ambiguity protection; do not change the desktop sort setting or claim complete history.
- Read status only from scoped row metadata and current composer controls. Working means running; Unread means a new unread reply, never completed. Exact row-level Need input / Needs input / Waiting for input indicators mean needs-input and take priority over running. Hide unknown/unprovided status entirely, without a badge or reserved line; do not infer Ready merely from an editable composer. Global activity notifications and transcript words are not per-task state evidence. Never infer completion merely because the task stopped running.
- Update the Mac companion and phone through preserved-generation maintenance builds; scoped readback and existing-task switching only. Preserve drafts, materials, pairing and credentials; no task submissions, deletion, reset or Git publication.

## Codex conversation synchronization repair · 2026-11-04
- Repair current-conversation readback and phone-initiated conversation switching using observed Codex accessibility controls. A successful activation call alone is not verified switching; require authoritative current-conversation readback before success. Preserve current drafts/materials and reject stale owners.
- This user-requested fix permits inspecting the paired Codex UI, switching existing conversations for scoped validation and updating the Mac companion and shared phone task strip through a preserved-generation maintenance upgrade. Do not submit tasks, modify conversation content, archive/delete chats or reset application data. Keep private AX evidence ignored; no Git publication.

## Reference-material design consolidation · 2026-11-04
- The native file uploader is platform-owned. Do not draw a system picker screen in Figma or add a custom selection page; show only the reference widget before and after selection.
- This request authorizes Figma and design-rule/registry maintenance only. All prose file chips open the shared reference-material widget; its Add action opens the native document picker. Returning a valid selection updates the file card and the original chip filename without an application confirmation step or task submission. Preserve task ownership, cancel behavior and local-until-Send staging.
- Remove obsolete reference-link widgets and unreferenced duplicate file flows after checking component and prototype dependencies. Keep reusable states in Design System and the single scenario flow plus referenced screen masters in the complete-prototype page. Maintain the existing Notion design page rather than a local duplicate; no program changes, device operations or publication.

## Real Agent attachment adoption · 2026-11-04
- Continue Codex, Chrome ChatGPT and Gemini attachment adapters using observed native Accessibility controls. Share existing phone widgets and actual byte transfer with WorkBuddy. Never substitute filename text for an attachment; sketches travel as real image files.
- User explicitly authorizes uploading dedicated fictional files/images/sketches into unsent drafts for this revision. Do not press real Send, execute models, overwrite existing user drafts, or use private materials. Preserve selected content locally on failures, scope upload receipts to the original conversation and editor, and never replay unknown submissions.
- Verify native upload completion and visible attachment identity before enabling real submission. Slow uploads must not block pointer/heartbeat or be reported as success prematurely. Keep current preservation rules; no automatic Git publication.

## Generic Agent controllers and real conversations · 2026-11-04
- User authorizes implementing the common Agent composer/task strip for demo WorkBuddy, Mac WorkBuddy/Codex, and Chrome ChatGPT/Gemini. Use native macOS accessibility only; no browser extension, hidden API, broad website access or guessed controls. Read actual AX structure before registering selectors. Unknown capabilities/status remain unavailable/unknown.
- All Agent scenes share sentence parameters, widgets, local materials, contextual polish and InputDock; only theme and verified target actions vary. Generation-only image requests stay prose; explicit reference/add/select/capture image requests suggest the image picker. Preserve manual parameters and original material ownership.
- Generic conversation/new/switch/attach/submit/stop adapters retain compatibility with legacy WorkBuddy operations. Owner identity includes device/session/app or webpage/conversation/editor; late results cannot overwrite another owner. Only explicit Send transfers verified bytes, adopts and submits; unknown results never replay.
- Update phone and Mac companion, and tablet when shared code/protocol changes, through preserved-generation maintenance builds. Keep existing drafts, materials, permissions, pairing and secrets. Validation uses mocked sends and read-only real AX/unsent input only; user performs real task/model execution. No Figma edit, uninstall, storage reset or Git publication.

## WeChat shared-controller maintenance installation · 2026-11-04
- Recheck Mac WorkBuddy and Codex against the same Agent scene/editing/dock contract; only theme and verified capabilities differ. User requests a second read-only Claude CLI architecture review. Reconcile findings against source and local tests before packaging; do not expose private data or credentials to the review.
- User explicitly authorizes building and upgrading both phone and tablet for testing this shared-controller/WeChat revision. Preserve existing data: retain the installed matching demo reset generation with --preserve-demo, pairing, permissions, native credentials, conversations, task drafts and materials. Never uninstall or clear application storage.
- Build both roles from one Web snapshot; verify device identity, installed generation, signed package hashes, installation and launch. No real task submission, test-message sending, model calls or Git publication. Leave recommendation, speech synchronization and polish interaction acceptance to the user; record installation separately from behavioral acceptance.

## Shared scene audit and direct WeChat input · 2026-11-04
- Select phone presentation by application/scene/capabilities, not transport. Share the Agent scene composition and widgets between demo and Mac adapters; retain separate authoritative state, task/material ownership and command validation. Real Harmony/real WeChat capabilities remain unavailable unless actually implemented. Document remaining legacy/specialized branches honestly.
- WeChat enters its existing conversation controller immediately with one visible reply composer. Tablet starts bounded meaningful-message reading from visible messages on conversation entry; show source, suggested replies and Hover next actions after the read completes. Reading does not focus or write the reply field. Typing, suggestion adoption or microphone start explicitly binds the current conversation reply target; preserve read context and keep voice identity stable through that focus acknowledgement.
- Suggested replies adopt into the same draft and never send. Starting input dismisses reply suggestions, preserves next actions and context, and synchronizes only the verified conversation target. Shared usePhoneEditing, ContextualPolishActions and InputDock own speech, clipboard, polish and geometry; no parallel WeChat speech lifecycle. End dictation offers distinct contextual polish actions, with target/version checks and undo; never auto-polish or auto-send.
- This scoped change permits source/local tests and a user-requested read-only Claude CLI review. Do not operate devices, install, modify Figma or push without a new request. Preserve data and previous paired build.

## Generic image selection and compact states · 2026-11-04
- User override: title the shared widget 图片选择 and use 图片 for interface labels. Recognize explicit image/photo/local-image/illustration requests with the same gallery and camera capabilities; retain legacy parameter identities and pending/adopted ownership. Never interpret 图表 or 画图 as a photo request.
- Shared demo/Mac photo input has two content-driven layouts. With no photos, show only the header/close and equal-width choose-image/camera actions; do not reserve preview space or show Confirm. Once photos exist, show the preview strip and bottom-right Confirm. Removing the last photo restores the compact state.
- Preserve original-task pending photo ownership and explicit confirmation before Composer adoption. Picking, capture, closing or reconnecting never confirms or submits. Keep the inline photo entry after adoption. Do not modify Figma. Validate against 1646:11696 and 2164:58664; the previously authorized paired maintenance release and source backup still apply.

## Settings, persistent WorkBuddy prompt and polish · 2026-11-04
- User authorizes initial and final GitHub source backups to purryc/mobile-input, bilingual release notes, paired maintenance builds/installations and scoped fictional validation. Exclude private inputs, credentials and binaries; preserve the current reset generation and all real Mac records.
- One settings gear retains connection status. Shared zh-CN/en UI labels sync through tablet authority; translate application chrome only, never authored content, task/file names or generated artifacts.
- WorkBuddy phone task prompt remains visible in task/artifact edit and preview scenes, including object selections. Bind to the owning task and freeze versioned artifact context at explicit Send; never overwrite artifact text as ordinary dictation. Fullscreen presentation retains dedicated controls. Completed status appears only in the task strip, not duplicated in lower result cards.
- Tablet accepted submissions drive one request-scoped 180 ms send feedback and running/stop state. Reconnection never replays it. Bilibili uses registered pink tokens and bottom safe-area layout, preserving shared InputDock geometry.
- Prompt polish exposes only contextual structure/concise actions. Protect minimal complete parameter anchors and material identities, rewrite plain prose only, restore/undo safely, clear busy state and report unchanged output honestly. Existing Gemini service only; do not submit real Mac tasks.


## Confirm photos before composer adoption · 2026-11-03
- Automatic composer focus is a conditional hint: the tablet ignores late hints after task changes, explicit selection or preview/playback entry. It must never replace the current task target with an older draft, including when returning to pending photo previews.
- Keep the inline photo parameter actionable after photo confirmation/adoption. Adopted thumbnails and the prose photo Chip have separate roles: the Chip reopens the same photo widget for review, removal or additional selection. Adoption must not turn that parameter into plain text or change its scope; only editing away the source phrase removes the entry.
- Camera/gallery results remain original-task local photo-widget previews until explicit widget Confirm. Only confirmed photos appear above Composer prose and enter the Send manifest. Closing or switching widgets/tasks, returning from the picker, and reconnecting never confirm photos. Preserve pending previews per owner; allow deletion and reopen. Demo and real Mac WorkBuddy follow the same rule; confirmed legacy photos remain adopted. Pending photos must be confirmed or removed before Send, never silently discarded or submitted. Keep the proven camera-return transport fix and preserve paired demo generation on authorized maintenance upgrades.

## Camera return and controller recovery · 2026-11-03
- Camera follow-up: transport availability and authoritative-state readiness are distinct. Foreground reconciliation over a live link must not announce disconnection, unmount a prepared controller, or discard local materials. Retain the controller inert until the current snapshot arrives; actual transport loss still uses recovery UI. An owned picker lease survives repeated background notifications, expires at its original deadline, and ends on foreground return. Diagnostics contain lifecycle/reason codes only.
- Repair camera/picker return without tearing down the paired demo transport merely because an owned system picker is foregrounded. Suspend input/voice/pointer controls, retain original material ownership, bound picker suspension, and reconcile authority before resuming. Ordinary background/lock safety remains intact.
- WeChat always shows its conversation controller when selected; recommendations still require completed screen reading. No unowned text writes. Shared Mac text editors fill their available Composer scroll area in all dock modes; app theme never determines geometry.
- A rejected native send fails immediately, and paused input sessions resume only when the phone is foregrounded with current authoritative state. Unknown submissions remain protected and may be reconciled without automatically sending again. Local tests/builds first; preserve all unrelated work and current device data, no model calls or publication.

## Current-worktree bilingual handoff · 2026-11-03
- User explicitly requests packaging the current code and uploading to the existing Google Drive TEMP folder. Include reviewed tracked and untracked source changes without committing or pushing. For this handoff, replace the committed-snapshot-only naming assumption with an explicit base-commit/worktree timestamp and per-file hashes.
- Put Chinese/English engineering handoff documents in docs/handoff-2026-11-03-zh.md and -en.md; package source separately from Web and signed HAP outputs. Exclude credentials, signing inputs, raw private references, device state, logs with user content, caches and Git history. Store checksums/upload readback in ignored artifacts/backup/. Verify cloud parent, size and checksum. Do not operate devices during packaging.


## Preserve and repair the accepted deck request · 2026-11-03
- An adopted sketch without a named page is valid layout context for Gemini. Pass its interpretation together with the full prompt; do not reject a completed deck merely because scope is 全文/整份/未指定, and do not deterministically force its layout onto every page. Explicit named-page bindings remain checked.
- Remove the phone 等待平板确认 footer. Explicit Send still transfers verified bytes then submits once, with disabled send while pending; no extra confirmation step.
- For this corrective release preserve the existing paired demo generation and current accepted task/materials rather than reset them. Use the explicit build maintenance flag, verify both generations match, and distinguish new package hashes/build time. Retry the already user-submitted failed request once after upgrading; no new task or unrelated model call.


## Narrow ASR theme-color alias · 2026-11-03
- Treat the observed ASR phrase 主题测试 as 主题色 only when immediately followed by a recognized color through the existing bounded punctuation/copula grammar. Preserve original prose/offsets, role identity, negation, manual values and polish protection. Never globally rewrite 测试 or infer a color across unrelated prose. Both WorkBuddy adapters use the shared parser.


## Exact WorkBuddy auxiliary widgets · 2026-11-03
- Use Figma section 2316:110521 and its current child frames as the implementation source for shared demo/Mac color, photo and layout widgets. Color panel: five role-specific swatches, 72 px gradient, 48 px hue target, HEX and confirm, total 288 px. Photos: local preview strip, album/camera/confirm footer, total 230 px. Layout: 328×192 drawing area with pen/eraser/undo/clear and confirm below, no seeded drawing.
- Preserve the registered WorkBuddy glass theme, existing Composer/AI polish/InputDock and local-until-Send material ownership. Use exported icons locally; photo imagery and sketch strokes remain user data. Palette colors are content values, never interface-theme overrides. Scope verification to these widgets and adjacent attachment sizing; do not redesign unrelated controllers.

## Explicit Gemini submission without keyword gating · 2026-11-03
- In the shared demo WorkBuddy task composer, explicit Send passes the current request and verified attachments to the existing tablet Gemini presentation generator. Do not require a PPT/presentation keyword or silently route unmatched wording to deterministic mock tasks. Keep dedicated approval/material-request workflows separate.
- Remove the attachment-only-for-PPT restriction message and its underlying client/core guards. Preserve local staging until Send, owner/version checks, byte verification, unknown-receipt reconciliation and explicit submission. Show the actual configured model. This uses the existing webpage-slide output contract, not arbitrary Office generation.
- Continue the already-authorized paired upgrade and scoped device checks. Preserve unrelated work and native secrets; no real Mac submissions or automatic publication.

## Local attachment staging and shared widgets · 2026-11-03
- Explicitly approved implementation and paired installation: colors remain independently scoped; 布局, 排版, 画一下 and 我画一下 suggest the inline sketch entry unless negated. Recognition never opens a widget. Photo entries open the shared photo panel before the native gallery. Keep one auxiliary widget open and preserve InputDock geometry.
- Phone documents, photos and adopted sketches appear together inside Composer above prose. Selection/adoption and reconnect only persist phone-local bytes and original-task ownership. Explicit Send freezes the request, transfers and verifies all bytes, then atomically submits; failure retains all input, uncertain submission is reconciled without replay. This supersedes adoption-time transfer, including queued legacy transfers. Existing sent assets/results remain intact.
- Raw phone sketch strokes stay local until Send; map pointer coordinates through the actual SVG transform and keep drawing geometry stable during a gesture. Ordinary text and parameter synchronization remain live.
- Build both roles from the same snapshot/generation, upgrade without uninstall, preserve native secrets/pairing/real Mac data. Record simulated tests and device observations separately. No real Mac tasks, unrequested model calls, Figma edits or automatic publication.

## Inline-input device release authorization · 2026-11-03
- User now explicitly requests installation/release for physical testing. This overrides the preceding local-only restriction for this revision: build both roles from one Web snapshot and one generation, identify the connected SUP-AL90 phone and MRDI-W10 tablet, upgrade without uninstall, launch, and check the demo controller/home/inline inputs. Preserve pairing, permissions, native credentials and real Mac records; follow the existing one-time demo reset generation policy. Do not submit real Mac tasks, call models without a new explicit test request, modify Figma or publish to GitHub/Drive. Record package hashes and installation/launch evidence separately from user interaction acceptance.

## WorkBuddy inline parameters and direct controller entry · 2026-11-03
- This revision is source/local validation only: no device operations, installation, real Agent submission, publication or Figma edits. Preserve unrelated work and existing records.
- Connected phones render the authoritative application's controller directly; remove the decorative phone desktop and activation confirmation gate. A verified current text target permits editing; missing/unknown targets never create an unowned composer. Reconnect revalidates state before writes; preserve WeChat read-before-recommendations timing and dedicated game/presentation controls.
- Unsent WorkBuddy drafts use the new-task home composition, including drafts created/selected from the phone task strip. Keep independent owners. Only accepted explicit submission enters the task conversation with its bottom composer; input activation, templates and material adoption do not submit or navigate there.
- Shared deterministic parameters accept scoped colloquial colors and adjacent ASR punctuation, retaining original offsets, negation and manual priority. All five modern input types share the same grammar across demo/Mac. Polish must preserve parameter identity, role, manual values and adopted materials; invalid results retain the original, with undo restoring bindings.
- Inline parameter faces retain 28 px visuals/32 px lines, with 1 px inset glass/inline-outline: theme accent at 30% in light themes, 44% in dark GoPaint. Widget-open state is separate from Suggested/Default; values color only swatches. No chevrons or legacy white outline overrides. Do not alter Action Chip or InputDock geometry.
- Speech completion restores submit readiness and stable polish after 400 ms; DOM selection restoration/ordinary echoes do not perpetually invalidate readiness. Empty auxiliary panels do not block Send; unadopted strokes and unverified material transfers do. Keep real target/connection failures protected and actionable.

## Continuous dictation and polish spacing · 2026-11-03
- User authorizes this scoped phone build, upgrade, launch, private Gemini credential provisioning and fictional-text validation; no real Mac task submission, document mutation, uninstall or unrelated reset. Preserve unrelated work and leave the tablet installed unless a verified gap requires an update.
- All editable targets share one speech lifecycle: hold after 300 ms until release, or tap on until the next press. Native recognition segments and sentence/silence completion never end a manually controlled session. Rotate manual audio segments before the SDK length cap (15 s PCM budget), keep capture continuous across bounded segment handover, use SDK-valid bounded segment IDs, reject stale callbacks and stop honestly on unrecoverable failures. Target identity changes, background and disconnect cancel safely; ordinary text versions and renders do not cancel.
- Microphone capture open/close each pulse once. Speech errors and empty recognition use one native bottom toast for 3000 ms, browser fallback only; no inline retry button or layout shift. This supersedes earlier separate engine-error UI. Preserve fixed InputDock geometry and label.
- Contextual polish is a Composer sibling with 8 px above and below its 48 px row. Shared layout owns spacing; no measured-parent-gap compensation or negative margins. Hidden actions leave no reserved gap. Existing phone Gemini remains independent of tablet generation; provision the user-designated private Google API.md credential only into phone Asset Store, never into source, bundle or logs.

## WorkBuddy direct editing replica · 2026-11-03
- Latest user authorization: install the corrected tablet HAP and validate real Gemini generation, direct editing, scoped AI editing and playback with dedicated fictional materials. Permit scoped tablet observation/control and independent-operation checks; preserve native credentials, pairing and real records. Do not operate the phone or submit real WorkBuddy tasks. Record connected-device, model and physically disconnected evidence separately.
- Follow observed Mac WorkBuddy 5.9.3: one task transcript with a bottom-pinned composer and an independently scrolling tabbed artifact pane. Gemini tasks use this same shell. Do not add permanent title/body/style forms or a second page-revision composer.
- Markdown edits in place; selected text exposes floating formatting and AI editing. Slides select editable canvas objects with selection outlines and contextual controls; AI instructions appear only after explicit AI Edit. Preserve existing phone object controls and fixed dock.
- Direct edits are local, undoable file-work-copy operations. Explicit AI requests use tablet Gemini and bounded file/page/object/range/version patches. Stale responses never overwrite subsequent edits or another target; failures retain instructions. Preserve old files and standalone operation; HTML slides do not imply PPTX compatibility.
- Update the existing Notion APP-WB-01 rule before code. This correction permits source/browser/build/native compilation only: no device installation/operation, real WorkBuddy submission, Figma changes or publication.

## Shared phone controller and paired installation · 2026-11-03
- User explicitly approved implementing and installing the unified controller update, including contextual polish and receipt-wait fixes. Build phone/tablet from one Web snapshot with one reset generation; install/start both without uninstall. Existing one-time demo reset remains in force; preserve pairing, permissions, Asset Store credentials and all real Mac records. No publication.
- Phone presentation is selected by app/subapp/scene/capabilities, not control destination. Share identity header, explicit task strip, Composer, contextual polish, auxiliary widgets and InputDock; destination adapters own state, receipts and execution. Real Harmony stays unavailable until independently implemented; never use demo state for it.
- WorkBuddy task strip is always present in new/ordinary/deck task input: authoritative tasks, selection and status, horizontal scroll and persistent new action. Unknown Mac status stays unknown. Share registered WorkBuddy theme across destinations; no implicit System-blue fallback for a known WorkBuddy scene. Preserve Codex neutral override and WPS subapp themes.
- Task/destination changes retain owner-scoped content and dock preference while cancelling gestures, speech and stale requests. Shared UI does not merge device sessions or allow unverified operations. Mac validation uses dedicated blank input only; no real task submission or real-document changes.

## Target-compatible assisted input · 2026-11-03
- Phone chips, pickers and drawing tools assist expression; project them into verified target capabilities before writing. Demo and real WorkBuddy share plain-text conversion: replace source-span color values with HEX and duration with numeric minutes, preserving scope and manual priority. Ordinary prose is unchanged. Continuous sync and explicit Send use the same projection; never append contradictory overrides at Send.
- Keep projection/source versions so authoritative echoes preserve phone widgets; external target edits invalidate stale parameters. Task switches, reconnects and late receipts never cross owners or replay submissions.
- Documents/photos/sketches require actual accepted attachments; sketches carry a scoped purpose. Names/paths are not attachment evidence. Unsupported or failed materials stay with their owner and prevent silent incomplete submission.
- Tablet new-task main area follows current Mac WorkBuddy 5.9.3; target composer shows plain text and actual attachments, never phone parameter chips. PPT entry adopts intent only; explicit Send starts existing Gemini generation. Display the real configured model. Preserve prior results and the fixed phone dock.
- Update canonical Notion G04/G05/G08 and APP-WB-01 without recreating a local Design mirror. This change permits source, browser and build validation only; device pause remains active.

## Standalone phone completion and contextual polish · 2026-11-03
- This change explicitly permits identifying, upgrading and launching the connected phone, pairing the phone/tablet demo, and one explicit end-to-end Gemini generation with dedicated fictional materials. Do not uninstall, clear real records, submit real Mac tasks or rebuild/reset the tablet unnecessarily. Verify installed resources and authority reset generation, not version name alone. Keep native and simulated evidence separate in the standalone implementation record.
- The separate contextual-polish change is source/local-validation only: do not install that change on devices or edit Figma. Perform the authorized standalone phone installation before the polish migration. Preserve unrelated dirty work and do not publish.
- ContextualPolishActions is a reusable Composer sibling: contextual helpers, Composer, 8 px gap, polish actions, fixed InputDock. It replaces all old editor-footer polish rules. Latest user clarification: follow current Figma/Notion G20 and APP-WX-02, with a fixed smart-pencil icon plus AI润色 title on the left and at most three text-only action chips on the right. No group card or launcher; share Action Chip glass states, theme tokens and 48 px targets, scrolling only the right-hand actions. Service chips remain in place.
- Stable editable text/selection only; hide empty/command/numeric/non-text painting routes without a reserved gap. Keep dock geometry unchanged. Only explicit action invokes the existing phone Gemini polish path. Bind results to target, content version and selection; preserve attachments/parameters, discard late results, and support undo/retry without send/save/execute.

## USB hot-plug recovery · 2026-11-03
- Device-type read failures remain retryable and are never cached as non-phone. A reverse mapping is ready only after reading it back from HDC; detect zero-exit failure text. Maintain only this bridge port.
- Native command receipt waits are bounded; timeout closes the uncertain route, releases controls and recovers from fresh authoritative state without replay. Preserve trust, materials and drafts through same-Mac USB promotion.
- Diagnostic records contain bounded phase/reason codes and timings only, never credentials, command text, file content or device identifiers. Distinguish detected USB, verified tunnel and authenticated USB session. User authorized phone/Mac update and three physical hot-plug verification rounds; no task submission or real-document writes.


## Native Mac application switcher · 2026-11-03
- The phone Mac app-switch button opens the real macOS Command-Tab switcher. Each explicit tap advances once; 1200 ms idle releases Command to commit. The OS owns the application list, including unadapted apps; switching never expands text/pointer adapter permissions. Disconnect, background, cancellation and helper shutdown release Command without committing a stale selection. No arbitrary key-code command is exposed.
- Keep one shared switch button across Mac Codex, WorkBuddy, WPS and unknown-app views. Errors use existing non-blocking feedback. USB insertion automatically promotes a trusted idle wireless session to the same bridge, preserving drafts, receipts and material ownership.


## Trusted Mac automatic reconnect and QR entry · 2026-11-03
- After one explicit pairing, persist phone trust in native device-only Asset Store and Mac trust outside the repository in a private user-only file. Never put resume credentials in Web/localStorage, QR status output, logs or source. A new bridge process creates a new command session even when trust survives.
- While Mac is selected and phone is foregrounded, retry authenticated connection automatically with USB first, then the saved wireless address. Reconcile a full authoritative snapshot before writes; never replay input commands or unknown submissions. Explicit disconnect disables automatic retries until user reconnects. Background and destination switches pause retries.
- Provide a Mac-local connection page and launcher showing USB status and current-network Wi-Fi QR. Pairing page stays loopback-only on its separate port; LAN control port never serves credentials. Refresh expired pairing codes and network addresses without interrupting trusted sessions.
- This change permits companion setup and local/browser/native-mock validation. User explicitly authorized installing and validating the phone automatic-reconnect update on 2026-11-03. Permit phone identification, upgrade, launch, pairing, USB reconnect and Wi-Fi QR verification for this change; do not submit tasks or edit real Mac documents. Other device-operation pauses remain in effect.

## Phone system rotation lock · 2026-11-03
- Ordinary phone scenes use `window.Orientation.AUTO_ROTATION_RESTRICTED` on launch and after leaving Mario, respecting the system rotation switch. Mario retains explicit `LANDSCAPE`; do not alter tablet orientation or poll/change system settings. Shared native window policy covers demo and real Mac controllers.
- User authorized installation of the rotation-lock phone build on 2026-11-03. Permit phone identification, installation and launch verification for this update; broader device-operation pauses remain in effect. Physical rotation-lock behavior must be verified separately.

## Automatic text reconciliation and connection failure · 2026-11-03
- User override: ordinary Mac text uses continuous synchronization without “采用 Mac／使用手机” confirmation. Read authoritative current target text on entry/reconnection. While connected, coalesce phone edits and drain newer edits after acknowledgements; ordinary snapshots of the same base never discard pending typing. A changed authoritative field supersedes conflicting phone text after preserving a bounded recovery copy; show a brief non-blocking notice. Preserve materials and never move text across targets.
- Unknown write results are not replayed. Wait for a fresh authoritative snapshot before resuming writes; stale target receipts cannot mutate the current editor. Explicit Send and file adoption remain separate.
- Unexpected connection loss shows one shared phone error dialog with retained input, dismiss and reconnect/settings actions. Successful reconnection dismisses it. Intentional disconnect, destination changes and background pauses do not raise a false error; brief route handover has a bounded grace period. Preserve input mode and do not submit on reconnect. Keep the editable Figma error state aligned with implementation.

## Standalone native web presentation · 2026-11-03
- Latest user override: phone and tablet must run without a PC. The phone transfers only explicitly adopted documents/photos/sketches over the existing paired LAN/distributed connection; tablet owns generation, editable files and playback. No Mac service pairing or runtime dependency for packaged HAPs. Internet access to Gemini is still required for generation and AI revisions; local editing/playback use cached assets.
- `apps/harmony/shared/DeckService.ets` owns tablet-only Google HTTP and a separate Asset Store credential. Configure once in the tablet's existing connection settings; never embed a key in HAP, Web assets, transport or logs. The existing phone polish credential remains separate.
- `packages/core/web-deck-generation.ts` owns shared bounded generation contracts; `apps/web/src/web-deck-device.ts` owns local IndexedDB assets, hash-checked chunk transfer and original-task pending adoption; `web-deck-native.ts` and `web-deck-settings.tsx` own fixed native requests/settings. Native picked files use bounded reads; rendering uses local Blob URLs. Preserve original task ownership through picker background/reconnect, and never submit on adoption or reconnect.
- Local ArkTS compilation and browser/native-mock tests are permitted. User explicitly authorized renewing the tablet signing certificate, rebuilding/installing the HAP and verifying launch on 2026-11-03, then authorized configuring the existing private Google API.md credential on the tablet and testing generation, editing and playback with fictional materials. Keep the credential only in tablet Asset Store; no source, bundle or log disclosure. This lifts the tablet pause for this scoped end-to-end check; do not operate unrelated devices or use private materials. Builds and mocked transport are not physical end-to-end verification.

## Shared collapsed dock and empty-recognition feedback · 2026-11-03
- Figma 1801:13915 / shared minimized dock 1493:55579: collapsed InputDock has a left keyboard/trackpad mode group and one long pill-shaped 智慧语音 button filling the remaining row. No empty middle spacer. Expanded keyboard/trackpad retain their existing action row. Geometry belongs exclusively to InputDock; scenes supply theme tokens only.
- Empty recognition feedback uses a shared bottom black toast for 3000 ms, with no retry/close button, no layout shift and no draft mutation. Repeated attempts may show a fresh toast; target changes clear old feedback. Keep actionable engine/permission errors separate. Dedicated game/presentation controllers remain separate.

## Web presentation happy path · 2026-11-03
- User override: remove the Laya runtime, integration and model gates. Shared deterministic input rules expose the five fixed Figma widgets; preserve explicit values, source spans, manual priority and task ownership. Historical evidence and ignored model caches are not runtime dependencies.
- Add a separate real Gemini web-presentation executor inside demo WorkBuddy. Explicit Send authorizes only this task materials and request; existing polish remains separate. Never complete generated tasks through deterministic demo ticks. Preserve real Mac adapters and old demo results.
- `packages/core/web-deck.ts` owns versioned deck data and guarded state changes; `apps/web/src/web-deck*.tsx` owns shared composer, rendering and editing; `scripts/web-deck-service.ts` owns bounded Google calls and private adopted assets; runtime/cache data lives in ignored `artifacts/web-deck/`. Keep credentials outside Web and logs; Google API.md is local private input.
- Reuse file work copies/history and InputDock. No device operations or automatic publication. Verify model, unit and browser results separately.


## USB-first Mac connection · 2026-11-03
- User-selected Mac control prefers an authorized USB phone connection automatically. The companion may discover USB-connected Harmony phones through HDC and create only this bridge's reverse-port mapping; never install/reset apps, change permissions or operate unrelated devices during discovery.
- Keep authenticated pairing even on USB. Live Wi-Fi-to-USB promotion must verify the same bridge identity and resume credential, wait for outstanding commands, and retain logical session/receipts/material ownership. Do not replay writes when switching or losing a route.
- When USB disappears, preserve input and try the previously paired wireless address. Connection UI reports the active USB or wireless route honestly; USB priority is separate from tablet-demo distributed/LAN selection.

## Shared Mac Agent layout and pointer responsiveness · 2026-11-03
- Codex and WorkBuddy share the same header, task-context strip, composer shell and InputDock geometry. Codex uses the user-requested ChatGPT neutral monochrome theme; application identity, drafts and available actions stay separate. Do not expose WorkBuddy-only files, Laya or task management as Codex capabilities.
- Pointer acknowledgements never trigger a full accessibility-tree scan. Defer background state polling during movement, keep fresh foreground/window/lock validation before pointer dispatch, and retain full authoritative checks for text writes and submissions. Measure native polling and pointer paths separately from browser checks.

## Real WorkBuddy implementation · 2026-11-02
- Implement the approved Mac WorkBuddy 5.9.3 adapter (`com.tencent.workbuddy.mac`) and Harmony phone input alongside the unchanged tablet demo. Real data, task identities, drafts, files and receipts are separate from demo reset.
- Real task input uses the current Figma product-PPT sentence composer: reference files, photos, independently scoped colors, user-drawn layout and explicit presentation duration. One auxiliary tool opens on explicit selection; drawings are never seeded. Photo/sketch thumbnails share the composer attachment row; material adoption never submits.
- Follow the current MI-F021 continuous-sentence exception: 28 px token visuals in 32 px line boxes, with independent actions retaining 48 px targets. Duration accepts explicit 1–60 minute values with numeric editing and one-minute steps; out-of-range prose stays intact. Keep new-task access visible while history scrolls.
- Shared local rules supply source spans and explicit values for five fixed input capabilities. Do not invent colors, durations, paths or drawings. Preserve manual edits and reject stale target/version results. Gemini polish and explicit demo presentation generation are separate paths.
- Native picker results remain owned by the original real task even if a lock or foreground change unmounts its controller. Persist adopted material to that owner; never discard it or append it to a newly focused task. Verified submission clears the submitted owner recovery record even if WorkBuddy creates a new target while acknowledging.
- Phone Send explicitly submits a real WorkBuddy task only after authoritative text and attachment checks. Unknown submission is never retried automatically; only verified acceptance clears the next input. Transfer bounded chunks into private session directories, verify size/hash, and expose only adopted files to WorkBuddy. No arbitrary filesystem/network command API.
- Validate a text/readback/file/submit vertical slice before declaring the full flow available. Preserve the user's phone/tablet pause until explicitly lifted for installation/testing. Local builds, model inference, Mac observations and real-device results are separate evidence levels. No automatic Git push or Drive upload.

## Latest implementation contract · 2026-10-19
- Documentation governance (2026-10-23): retain the existing PRD, Design and standalone Mermaid flow page IDs. The feature database https://app.notion.com/p/9f9a84afe5c04e2f92792078a11a2f4f is the sole PRD feature-detail and progress source (MI-F IDs; Idea retains its ID when adopted). The PRD overview embeds this database rather than duplicating requirements. Design owns behavior rules and references Figma for visual values; G/T/P/GEN/GAP/FR IDs remain mapped, not renumbered. Survey https://app.notion.com/p/402194db24c381ccaa06c2329f97a1f4 owns maintained research analysis and conclusions; local survey reports are dated historical snapshots, while raw data, experiment logs and reproducible materials remain local. Link feature cards to Figma scenes or explicitly mark missing/not-applicable design; never infer completion from design assets or a weaker evidence layer. Documentation edits do not authorize device operations or product-code changes.
- Control destinations (2026-10-23): phone connection settings first select 平板演示 / Mac 应用 / 鸿蒙应用（Mac 桥接）, then expose that destination's connection controls. Preserve the existing demo and its distributed/LAN choices. Real Mac Codex and WPS are the first live adapters; Claude and WorkBuddy require separate capability validation. Real Harmony applications use a separate Mac bridge adapter, never the demo state. Share InputDock geometry and editing/voice lifecycles, but isolate destination sessions, target identity, drafts, receipts and permissions. A reset clears demo records only, never real documents or Mac application history. Mac writes require authenticated pairing, a current allowlisted application/window/field and authoritative pre-write checks; commands are bounded, deduplicated and never replayed after reconnect. Explicit Codex submission and WPS save remain separate user actions. Capability availability and execution/readback evidence must be shown honestly. User's current request to avoid operating phone/tablet remains in effect until revoked; local builds do not authorize installation or device tests.
- Unified design contract (2026-10-23): https://app.notion.com/p/3f9194db24c38165996cf89b22e7d69e is the sole design-rule reading and editing source. The user requested removal of the redundant local Design MD after consolidation; do not recreate a standing mirror. Before generating panels, fetch the current Notion T01–T06 and P01–P07 plus the linked definitions; report unavailable access rather than silently relying on old snapshots. Ordinary apps default to desktop-icon color extraction; WPS follows the active document/table/presentation subapplication's W/S/P icon, with the parent icon reserved for confirmed WPS home. Resolve current identity before extracting color or selecting capabilities; retain manual overrides, scoped fallback and contrast validation. G IDs remain design rules; GAP IDs identify catalog/integration gaps. This is the generation design rule, not evidence that production scenes or native adapters have already migrated.
- Demo reset and direct field entry (2026-10-20): expose 重置演示 inside the existing connection popup, with an in-panel confirmation explaining the cleared records and retained pairing. Explicit reset restores all prototype business data to seed (phone drafts, sent chat/mail/danmaku, created WorkBuddy tasks/files/materials, edits and undo history), clears local recovery caches on both devices, and prevents stale commands/snapshots from resurrecting history. Preserve connection preferences, OS permissions and native Gemini credentials. Each newly built native package carries a reset generation; its first launch clears demo caches once, normal launches do not. This user instruction supersedes preservation-on-upgrade rules for these demo records. A connected, explicitly tapped adapted text field directly activates its matching phone controller without another confirmation or requiring an expanded dock; pairing alone still does not activate input. Keep WeChat read timing. Keyboard/desktop explicit entry retains its confirmation. Report unavailable transport distinctly from valid target activation; never show connected solely from transport discovery.
- Manual dock persistence (2026-10-20): the shared keyboard/trackpad mode belongs to the phone input session, never an individual WorkBuddy task, target or component instance. A user-opened panel stays open across task changes, result/object views, ordinary synchronization and restored connection; only an explicit mode/close action changes that preference. Dedicated game/presentation controllers may temporarily replace the dock without erasing it. Background/disconnect cancels gestures and voice, not the panel preference. System IME still requires explicit entry and resets safely. Initial auto-open applies only before a manual choice.
- Shared input correction (2026-10-20): all text/drawing/default phone scenes use InputDock as the sole owner of fixed input geometry. Scene styles may provide color tokens and outer placement only; they must not hide voice text or resize/reorder its internal controls. The visible voice label remains in collapsed, keyboard and trackpad modes and throughout recording. Trackpad short stationary taps send a left click; two nearby taps send normal first/second click and double-click semantics. Movement, multi-touch scrolling, held-button dragging, cancellation, disconnect and scope changes must not generate accidental taps. Keep the bounded coalescing pointer queue and compact receipts.
- Pointer transport follow-up (2026-10-20): pointer movement is transient state with its own command identity, not a business-document revision. Validate session/app as before, but acknowledge pointer state in one compact packet without publishing/persisting the full business snapshot per sample. Business edits retain normal revisions and receipts. Phone drag origins remain local within the gesture scope so delayed snapshots cannot jump the pointer backwards.
- Pointer latency correction (2026-10-20): never enqueue every trackpad sample behind a receipt. Keep at most one in-flight pointer command, replace consecutive unsent movement with its newest absolute position, combine bounded scroll deltas, and retain button boundaries. Cancel queued samples on application/session change, disconnect, background or unmount; never replay a previous gesture. Pointer receipts acknowledge authoritative execution without waiting for an unrelated full-state transfer. Keep document/task sends on their existing state-confirmed receipt path. Record delayed-transport tests separately from real-device latency.
- Keyboard entry correction (2026-10-20, Slides `ylIR7XjcoubXhUiTmEuNI6` / `148:882`): in this interactive replica, tapping the desktop taskbar keyboard entry or the open virtual keyboard requests phone input directly. Taskbar tap still toggles the keys-only keyboard; tapping its close control only closes it. The first request shows the existing phone confirmation, then the desktop controller; repeated taps preserve the same pending/active session and never record, submit, launch an app or modify drafts. Preserve the optional header and long-press entries. This supersedes the earlier long-press-only entry rule. Physical phone-to-screen contact detection is not implemented.
- Voice feedback override (2026-10-20): remove the recording-cancel popup/button and routine recording/status text. Keep the fixed 智慧语音 label and unchanged geometry; use only microphone on/off visual state. Tap toggles, hold after 300 ms records until release; a press while recording stops and consumes its release/click. Native microphone opening and closing each emit one short tactile pulse, deduplicated at capture lifecycle boundaries (not transcript events or React renders). Failed starts must not signal successful opening; unsupported vibration never blocks speech. Internal cancellation on gesture cancellation, target change, background or disconnect still invalidates late results and protects content. Stop never submits dictation.
- This section overrides older immediate-reply, focus-only routing and separate mouse-key rules below. Connection does not enable input. Explicit adapted field activation directly enables the matching controller; desktop/keyboard 手机输入 requests still confirm once per process/session/device. Background/disconnect pauses; foreground revalidates; a new phone process needs confirmation again. No physical screen-touch takeover is claimed.
- Enabled desktop uses the blue default phone panel with Search/Multitask/Esc, WeChat/Mail/WorkBuddy/WPS shortcuts and expanded dot-grid trackpad. The tablet keyboard remains keys-only; its long-press menu and header expose 手机输入. Keep nine apps, no new video editor.
- Shared trackpad footer has left mode controls, centered joined left/right keys and voice on the right; geometry at 390px: 96+8+146+8+96, 48px hit targets. No target means no unowned composer.
- Desktop default and WorkBuddy expanded trackpad use the same 368 px dock, 222 px dot-grid surface and labeled 96 × 56 智慧语音 button at 390 px width. Only application theme and valid-target availability vary. Keep shared bottom safe-area padding; do not stretch the desktop pad or hide its voice label.
- Reply suggestions adopt into the same synchronized draft, never send. Once independently edited or adopted, suggestions remain dismissed for that reply context, including after clearing. Services remain local Hover pages.
- WorkBuddy result opening expands trackpad. Selection formatting includes bold/italic/underline/strike/link, live color, 1pt stepper, paragraph alignment, mixed states and manual Office save. Voice opens the sole selection-bound instruction composer; explicit Send runs supported local edits, no phone review/apply. Receipt task is 票据汇总 with photo/document-only task materials.
- Local rules only; Gemini remains explicit polish only. Preserve existing state with one-time migration backup. Verify browser and device evidence separately; no automatic GitHub/Drive publication.

## Purpose and design context
- Desktop revision (2026-10-19): use the user-linked STCN HarmonyOS PC imagery as the new desktop composition baseline: dark blue planetary wallpaper, left-side launch icons for all nine demo apps, right-side compact widgets. This replaces the prior woven wallpaper and recorded widget positions, while retaining the no-Dock rule and top-right connection access. Latest screenshot correction: bottom-right is a compact system-style tray with time/date and Wi-Fi/audio/battery iconography beside the keyboard toggle. The floating keyboard contains keys only, with no search or text field; remove app filtering/search launch. Desktop has no text target, so keys must not change drafts or launch apps. Preserve case/numeric modes and Escape/Back dismissal. Clock uses device time; decorative status glyphs must not claim measured system values. This explicitly permits the desktop bottom clock while retaining no duplicate top clock. Do not substitute a screenshot for interactive desktop controls or copy source article photography into the runtime.
- Connection settings use a method-first radio group: 鸿蒙分布式 / 扫码网络建联. On first use show no QR or device-specific actions until a method is selected. Persist the choice, expose only that method’s controls, and keep Gemini API settings secondary. Distributed mode uses trusted same-account devices and native Ability Connection APIs; never display a simulated connected state. Switching transport releases controls, cancels old retries and preserves protected drafts; LAN remains available as an explicit alternative. System authorization is required before trusted-device discovery.
- Phone connection access shares each controller’s existing status/application row (WeChat, WPS and FC); do not add a second toolbar or subtract extra controller height. Standby and generic scenes retain a single connection row. WeChat highlight uses Hover-inspired cyan/blue/lilac pearlescent edges and a translucent glass sweep; preserve the 480 ms pulse / 2000 ms read protocol and readable text.
- Connection access is one persistent icon button at the top-right status area on both devices, including standby, presentation and game scenes. Pairing and live connection state share one panel; keep application switching separate. Opening the panel preserves drafts and releases active game/motion controls. Use the app status area adjacent to native system bars; never draw a second OS clock or gesture bar.
- Both installed applications and their launcher entries are named `Input Agent`. Keep existing bundle IDs so upgrades preserve data and permissions. The phone standby screen exposes an Input Agent connection/status entry; disconnected WeChat must expose pairing instead of trapping the user on a decorative screenshot.
- Build a local two-device HarmonyOS prototype for a sales professional: tablet is the primary visual/work surface; phone supplies contextual text, voice, tools and presentation controls.
- Desktop scope: one page with Mail, WPS (sales presentation editor at page one; office home remains reachable via Back), WeChat, Doubao, Notes, GoPaint, Mario, WorkBuddy and Bilibili. Preserve source widgets visually; non-demo widgets are decorative, without misleading launch actions. No all-apps launcher or placeholder app entries.
- Visual revision: preserve original application logos, widget appearance and measured layout from the supplied recording; no bottom Dock. Use the linked HarmonyOS PC image only for the desktop/window treatment agreed in the current conversation. Do not claim pixel identity without same-state pixel comparisons.
- `reference/private/frames/` holds private frame extraction and comparison sources; app bundles receive only reviewed non-email assets under `apps/web/public/reference-assets/`. Keep frame timecodes, crop coordinates and hashes in `reference/asset-manifest.json`.
- Match the supplied tablet recording and installed WPS interface. Use restrained, familiar application UI. Phone controls must be immediately understandable.
- Prototype applications are internal replicas, without real mail or WPS account integration. The explicitly authorized phone-native Gemini text-polish feature is the sole live model integration; task execution and third-party service pages remain local demos.

## Directory contract
- User-requested walkthrough delivery copies live under ignored `Demo/`: `对齐素材/手机/` and `对齐素材/平板/` contain matched pairs; `原始录屏/手机/` and `原始录屏/平板/` retain every native take. Name videos with scene number, feature, device model and take/status. Keep a manifest and edit prompt at the root. Preserve recording masters; never overwrite unrelated Demo files or upload this folder without explicit instruction. Temporary diagnostics stay in artifacts, not Demo.
- Walkthrough recording masters live under ignored `artifacts/walkthrough/YYYY-MM-DD/`: `raw/` preserves device originals, `aligned/` holds synchronized phone/tablet scene pairs, and `evidence/` stores capture diagnostics. Use matching numbered scene names with `-phone` / `-tablet`; record clock offsets, measured drift and unverified scenes in a manifest. Never replace real device video with screenshot sequences or browser footage. Preserve existing user drafts and use dedicated demonstration tasks.
- `apps/web/`: shared tablet and phone web UI.
- `apps/harmony/`: ArkTS shells and native network/speech integration.
- `packages/core/`: shared business data, state transitions and protocol.
- `scripts/`: reproducible development, packaging and checks.
- `reference/`: local reference index and source provenance; private recordings and captures are ignored.
- `samples/`: generated, editable fictional data exports; canonical seed is `packages/core/model.ts`.
- `docs/`: implementation, design and validation records.
- `artifacts/`: ignored builds, screenshots and test evidence.
- `vendor/`: pinned third-party source with provenance and modifications documented.
- New files use lowercase-kebab-case except platform-required names. Temporary inspections stay outside source; generated outputs may be recreated. Never delete source recordings.

## Privacy and integrity
- Never use recorded email bodies, subjects, senders, recipients, avatars, signatures, attachments or screenshots containing them in the product. All sales content is fictional with example.com addresses.
- No credentials, private signing profiles or passwords in source or Git. Local signing lives outside this project.
- Preserve unrelated work. No automatic Git push. No Spec Kit or OpenSpec initialization.
- UI contains necessary actions and status, not implementation explanations or tutorial copy. Put evidence boundaries in docs.
- Receiving a command is not completion: tablet state and execution acknowledgement are authoritative.
- Keep selected target/version stable during phone drafting. Release held game controls on disconnect/background.
- Preserve editable source and distinguish browser, build, signed-install and device-interaction verification.

## Verification and delivery
- Current implementation scope: WeChat message/composer targets, live per-conversation drafts, immediate suggested replies, functional phone editing tools, and imported Hover service sheets on the phone only. Source Hover project stays unchanged.
- All recommended services, including calendar, use imported Hover half sheets and full-screen mock destinations with local demo records. No native calendar or real third-party write integration.
- The phone app-switch control cycles nine demo entries on the tablet only; idle commit is 1200 ms. WPS launch and app cycling always enter the sales presentation editor at page one; fullscreen starts playback; Back exits presentation, editor, office home, then desktop. All applications expose persistent hierarchical Back.
- Imported Hover code lives in apps/web/src/hover/ with its reviewed assets under public/assets/. Record provenance in reference/; namespace imported styles under .hover-services. Generated captures and private emails must not be copied.
- Use per-conversation/message/action keys for service records, versioned drafts, idempotent sends and local service record recovery. Desktop icons use clean master assets rather than damaged recording crops.
- Phone FC controller follows Figma `ApFLno64NcMoA17MiPFfZh`, section `109:5273`, game frame `5:10639` (844 × 390). Preserve the top-right app-switch control and the existing 1200 ms tablet-only app cycle. Mario requests native landscape; leaving it restores normal phone orientation. Keep controls usable together and release every held key before switching, rotating or leaving.
- Reviewed Figma FC assets live in `apps/web/public/assets/figma/fc/`; provenance goes in `reference/`. Comparison captures and device evidence stay under `artifacts/`.
- Run typecheck, core/protocol tests, production build and relevant browser/device checks.
- Never report a simulated transcript as real speech recognition or a browser test as device proof.
- Document blockers accurately; do not replace failed integrations with success animations.
- Delivery includes Web build, two signed HAPs where signing is available, source and reproducible instructions.

## Source backup
- GitHub source backup uses the public `purryc/mobile-input` repository, as requested on 2026-10-08. Push only when the user explicitly requests backup or synchronization. Check source and Git history for credentials and unreviewed private material before public publication.
- Google Drive source archives go in the existing TEMP folder, named `mobile-input-source-YYYY-MM-DD-<short-commit>.zip`, generated from the same committed Git snapshot.
- Include editable code, reviewed runtime assets, samples, documentation and dependency lockfiles. Exclude raw/private recordings, signing material, installed dependencies, build output, caches and Git history.
- Keep upload receipts and archive checksums under ignored `artifacts/backup/`. Verify the remote commit and cloud archive metadata before reporting completion.

## WeChat and presentation revision
- While connected with an active composer/source, keep a gentle orbiting cyan/lilac light around that target until selection or connection ends. Phone WeChat must fit its default message, both replies, all three “推荐下一步” actions and input controls within the real portrait safe area; reduce redundant labels and decorative gaps, not essential touch targets. Reserve polish/recording space so the voice button never jumps.
- WeChat has no empty conversation level: entry selects Chen immediately and Back returns to desktop. Composer reads the latest actionable incoming message visible in the current conversation; never use an offscreen message as the recommendation target. All four conversations reuse Hover actions and mock destinations, with source-specific fields and no invented missing values.
- Presentation pen state classes must be scoped to the cursor, avoiding global canvas styles. A rejected or ended motion gesture stops its native subscription and outgoing samples; one gesture reports its failure only once. Pointer release events are idempotent.
- WeChat launches into Chen's conversation with four casual messages followed by the sole business message. Back up the prior scene once per version before updating; preserve the existing meeting date, unsent drafts and other conversations. Use identity-owned photographic Hover avatars including self and group members.
- Phone waits on the reviewed screenshot-style home view until the tablet composer is explicitly activated. Message selection only highlights the tablet bubble. Composer activation pulses its border twice (240 ms each), then surrounds and scans the last meaningful incoming message for 2000 ms. A tablet-authoritative completion opens the phone editor: two replies then three actions appear at 110 ms intervals. Cancel pending reads on conversation/app change or disconnect; drafts and reconnect never replay old animations.
- Source context, editing target and phone activation are independent. Voice controls stay fixed; AI润色 actions occupy a separate Composer sibling row with an 8 px gap. Runtime action/status copy is Chinese. Captured home imagery excludes baked system bars; raw screenshots stay private, reviewed assets and provenance are bundled.
- FC is centered in the usable native landscape area, with no synthetic gesture bar. Mario fills the tablet viewport with an aspect-preserving game canvas and black letterboxing; only a persistent 48 px Back overlay remains outside the game. Keep app cycling and held-key release behavior intact.
- WPS phone follows latest Figma 109:5269 / 5:9875 / 5:10065: 536 px manual notes (360 px in ink), ink navigation at y512; two 168 px square panels at y576 (pen settings left, hold-to-draw right), five concentric color controls, 1–12 px slider, undo and clear. Hold state uses deep red with a white pen and unchanged label; four fixed tools stay y756. Native system bars replace Figma's decorative home indicator. Every WPS/app-switch entry opens editor page one with timer reset; only explicit fullscreen starts playback. Phone controller is available in editor mode. Back exits playback, editor, WPS home, then desktop.
- Six sales slides have substantial, conversational, paragraph-based speaker notes shown only on the phone. Upgrade only known default notes, back up the prior notes once and preserve user-written notes, slide content and files. Refreshing quote data must not replace long speaker notes with the old one-line prompts.
- Pen mode tracks a visible pen hover cursor before touch. Press begins an independent stroke at that position; release finishes the stroke while preserving hover and calibration. Slide, app, background and disconnect stop both hover and ink; restarting requires fresh sensor events. Native rotation maps the phone's top-edge ray with the screen facing up, phone pointing at tablet; clockwise yaw moves right, raising the top moves up. Use 1.30× angular gain compared with the original 60-degree full span. Do not derive translational position from IMU. Laser and ink share calibration; normal drawing presses never recenter. Keep 30 Hz limit, ordered gesture/ink events and per-page ink.
- Keep native safe areas without synthetic system bars. Notes remain phone-only, real captions preserve ordered events and explicit failures. No sample transcript fallbacks. Fullscreen exit keeps controller available; presentation time excludes editor/inactive intervals.
- All new service pages remain local Hover mocks. No live calendar, navigation or booking integration; the separate, explicitly triggered Gemini text-polish feature follows the WorkBuddy rules below. Preserve existing FC implementation and unrelated edits.

## WorkBuddy replica
- Distributed capture transfers have a bounded 30-second acknowledgement/probe grace period. An accepted authoritative snapshot resets the liveness probe; never hide an active capture merely because its image is still transferring. Actual disconnect still stops writes immediately, preserves drafts and requires reconciliation.
- After an acknowledged task submission, archive the submitted input on the task and reset the next draft canvas, attachments and parameters. A rejected send preserves all input. Provide a pending “补充汇报材料” task with file selection and explicit app switching for capture; adoption preserves its owner and never submits. Return from cross-app capture to that exact task; keep the existing 1200 ms app cycle. A material-only submission uses the existing request as its instruction. Capture return resolves the acknowledged attachment owner, never a changed local selector. Reset receipt-task attachments as well as ordinary task inputs after acceptance.
- Latest design override (2026-10-16, Figma 1372:25427 / 1372:25846 / 1740:46458): stable task intent becomes a compact parameter token at its source phrase inside the single editable sentence. Tokens have 32 px visuals, non-overlapping 48 px hit rows, wrap naturally and stay visible while selected. One auxiliary widget at a time: another token replaces it; active token or Close collapses it. Preserve values, unfinished strokes, original prose and explicit Send. Confirmed sketches become inline thumbnails; never seed strokes. No separate recommendation row or duplicate top attachment for a bound token. Suggested / Default are the only visible parameter states; retain source and manual priority internally. Recording selection opens controls without starting. File paths are recognized text, never proof of an accessible file. This overrides the 2026-10-15 multiple-open/hidden-chip rules below.
- Latest user correction (2026-10-15, Figma 1286:6473): recommendations are derived only from confirmed current-task text and appear inside the sole composer. Opening a tool removes only its matching chip; closing removes the panel completely and restores its chip if its intent still exists. No top summaries or minimized tool bars. Multiple tools may remain open together and share the middle height with text and any expanded keyboard/trackpad; shrink and independently scroll bodies before obscuring fixed actions. Focus alone does not close tools. Retained drawings are materials, shown as editable inline attachments, never invented recommendations. This supersedes the prior one-expanded-tool and top-summary design.
- Distributed transport must reconcile the authoritative app/target/session/version after connection and foreground return, and periodically while foregrounded. While awaiting a matching full snapshot, cover stale phone controls with an explicit sync state without unmounting or deleting protected drafts. Detect lost updates with lightweight version probes; deduplicate resync requests, reject obsolete sync replies, and never replay commands to recover state.
- Auxiliary intent recognition applies identically to every task composer: home, newly created task, follow-up and material task. Recognize explicit everyday color/shade and layout phrases without requiring a Roadmap/template keyword; preserve negation, task isolation and source ranges. Inference derives from the current confirmed draft and must not overwrite a newer manually edited parameter. Open auxiliary tools take precedence over task-specific material panels.
- Native connection callbacks and queued writes belong to their original socket generation. Old connection failures must never disconnect a replacement connection; preserve packet order and cancel queued writes on disconnect. Keep existing command receipts and protected drafts. Distributed Service Kit feasibility is separate from a verified migrated transport; retain LAN compatibility until real two-device validation succeeds.
- Confirmed hand-drawn layouts appear as an attachment thumbnail at the top inside the sole task composer, above text. Thumbnail tap reopens editing; a separate accessible X removes only that task's sketch, preserving text, color and other materials. Deletion uses the authoritative versioned parameter command and survives task switching/reconnect; inference must never resurrect a removed attachment. Keep attachment editing and removal distinct from task submission. Sync runtime changes into existing editable Figma components and flow screens with recorded coverage.
- AI润色 offers at most three actions derived from the actual app and editable target: chat replies, Agent instructions, email, document text, presentation text, notes and artwork labels use appropriate wording. New tasks remain format-neutral. Numeric fields and drawing-command routes expose no text polish. Actions only rewrite the current field/selection, never answer a prompt, execute an instruction, invent missing facts or submit. Keep actions outside the Composer in the shared contextual row; scene mapping is local and only the explicit click invokes Gemini.
- User-authorized real AI润色 uses Gemini API directly from the phone, replacing the previous ChatGPT OAuth path (2026-10-15 user override). Keep scene-specific actions, selected-text-only requests, target/focus/version and unchanged-text guards, pending/cancel/error, original preservation and undo. Never submit messages or tasks. Store the user's key in native Asset Store with device-only/no-sync access; never expose saved credentials to Web state, tablet transport, logs, HAP or archives. Setup is secondary in connection settings; configured status is not proof of successful inference. No silent provider fallback or Mac runtime dependency. Local debug provisioning may import a private one-use cache file into Asset Store and must delete the import file immediately.
- Color recognition has one visible entry: “调整颜色”, with its live swatch. Never append generated HEX annotations to the task text or show a duplicate color parameter chip. Keep the color as structured task data and preserve manual settings. While a new color phrase is recognized, show a scoped cyan/blue/lilac text sweep; reveal its action only after stable recognition finishes. Cancel stale sweeps on target changes, negation or disconnect; returning to existing content does not replay.
- Phone synchronized composers suppress the native soft keyboard in minimized, custom-keyboard and trackpad modes. Only the explicit 系统中文输入 action enables it for that composer; returning to custom controls or changing target/background resets suppression. Keep caret, selection, clipboard and voice editable; never use read-only as keyboard suppression. Pairing and supplementary form fields remain normally editable.
- Generated auxiliary input panels use one consistent action geometry: Close at top-right; when confirmation/adoption is required, Confirm at bottom-right, both at least 48 × 48. Keep these actions out of scrollable content and separate from drawing space. Closing preserves task content and chips; confirming adopts only the panel input, never sends or executes. Color and other live parameters keep immediate updates without a new Done step.
- A dropped connection must retain the active WorkBuddy task editor and its local keyboard/emoji/clipboard input. Pause remote writes, task submission and pointer commands; show the actual recovery reason and a reachable reconnect/recover action. Do not replace the task editor with an unrelated generic page or silently gray every input button. Speech requires a valid connected target and offers reconnect when unavailable; never send protected offline text without explicit recovery.
- Text-derived auxiliary intent appears as a large, tappable chip inside the sole phone composer: recognized value preview plus a concise editing action (for color: actual color swatch + 调整颜色), with the original recognized phrase retained in the text and binding metadata, with at least 48 px height. Canvas, camera and document inputs use distinct icons. Recognition suggests the chip; tapping opens its corresponding auxiliary module. Closing hides the module but retains the chip, values and unconfirmed strokes for reopening. Do not restore permanent pen/palette shortcuts or use the whole blank composer as an open action. Chips bind app/task/target, text range, intent and input revision; stale, negated or removed phrases invalidate the suggestion without deleting confirmed materials. New stable intent updates/adds a chip without forcibly reopening a dismissed tool. Fixed dock and submit semantics stay unchanged.
- Across every WorkBuddy task, the phone composer has no permanent pen or palette shortcut. Color and sketch controls appear only from the user's expressed intent after recognition finishes (or equivalent typed intent), and stay scoped to that task. Existing confirmed parameters and sketch attachments remain editable; never seed them merely because a task input was opened.
- Tapping the tablet task input surface (including its blank padding) is an explicit phone-entry action: activate the matching draft and play focus feedback together. Re-tapping an already DOM-focused field must reassert the target after unfocus/disconnect, without clearing drafts or submitting/creating a task. Toolbar buttons retain their own actions.
- Explicit tablet task-composer activation uses the existing WeChat cyan/blue/lilac glass-focus language: two 240 ms edge pulses, a 2000 ms translucent sweep, then a gentle connected-target orbit. Only the composer is outlined; activation is visual feedback, not task execution or inferred task type. Draft sync and reconnect must not replay the activation animation; disconnect or target change stops it.
- Before a new task is submitted, the phone shows a neutral new-task composer. Do not invent a presentation task, Roadmap title or result type from demo defaults. Contextual tools follow explicit draft intent; their labels remain format-neutral until an actual task supplies its type.
- 2026-10-14 runtime revision: apply PRD G03/G11/G12/G23 to existing text scenes. Ordinary fields are one bidirectional edit session (target, focus epoch, content version, source/sequence), not a separate phone draft requiring confirmation. Unknown focus/disconnect protects unsynced content; competing edits require an explicit recovery choice. Application send/Agent submit remain explicit.
- Shared input dock keeps two fixed rows; keyboard/trackpad expand above the bottom row and are mutually exclusive. Use the designed keyboard with a system Chinese input option; never stack both keyboards. Trackpad buttons are left/right mouse actions within the replica. Presentation/game retain dedicated controls.
- Keyboard/trackpad visual baseline is current Figma `1493:55578` (Keyboard `1493:55590`, Trackpad `1493:55602`). At 390 px, expanded dock is 368 px: editing tools above a 288 px panel, with mode toggles and the sole voice button integrated in its 56 px final row. Keyboard uses ABC/123/emoji tabs and 48 px glass keys; trackpad uses a plain 222 px surface and two blank accessible click keys. No duplicate footer, chevron badges or pointer illustration. Preserve app themes, native safe areas, Chinese system input and real editing/pointer actions.
- Voice: tap toggles recording; 300 ms hold starts recording and release stops; when already recording, the next pointer-down stops and consumes its release/click. Stop never submits. Bind dictation/command route at recording start; stale transcripts never change route or target.
- GoPaint follows Figma 1443:16044, 1443:16163, 1472:16901: black/blue glass, six tools, 1–40 px size, hue/SV/HEX/six presets, no composer without a valid tablet text field. Add independent layered artwork, text layers, undo/redo and actual local smudge/liquify. Latest user override: recognized, unambiguous supported drawing commands execute once after successful recognition completion, without a second confirmation. Partial/error/cancelled/late results never execute; ambiguous commands offer supported choices. Text-focus speech remains literal dictation. Preserve legacy artwork and notes with migration backups. No native GoPaint integration or phone reference-photo import.
- The 2026-10-14 runtime revision implements the current PRD and Figma input scenarios as two independently verified tracks: `docs/workbuddy-adaptive-input-validation.md` and `docs/bilibili-input-validation.md`. The active umbrella goal remains until both tracks pass; design-only artifacts are references, not runtime acceptance.
- Bilibili becomes the ninth demo desktop/cycle entry; retain the existing eight and 1200 ms cycle. Use reviewed local Hover video assets. Media actions bind video identity and revision; list navigation never wraps. Phone shows input/connection/target state only; execution results belong on tablet. Coin is one local demo coin with no extra confirmation; never replay side effects after reconnect. Persist unresolved media requests before sending; reconcile receipts explicitly and seal unknown request IDs so late delivery cannot execute them. Danmaku has no attachment sending. Accepted danmaku must first be clearly visible inside the tablet video, then drift out even when paused or ended; display animation runs independently of video pause. Verify actual clipped geometry, motion and exit, not only history text or DOM presence. Future timestamp comments must not appear before their playback position.
- Object context and supplementary controls share an independently scrollable region above the sole composer; long context and keyboard contraction must not push Send behind the fixed input dock. Color tools also yield space while a task status row is visible.
- Sketch layout must account for native safe-area insets and long drafts with parameter chips. Shrink/scroll the drawing region before overlapping task cards or the fixed dock; keep the composer and Send within the available middle region.
- New WorkBuddy phone input follows the latest single elastic composer, visible task cards, fixed editing/voice dock, mutually exclusive keyboard/trackpad, live color input and confirmed inline sketch. Parameters, raw strokes, interpreted layout and materials belong to one task; selection or capture never submits. Preserve current sales/file-browser flows alongside the Roadmap story. Local deterministic execution must apply submitted parameters to actual demo artifacts.
- Object instructions retain their `wb:object` target identity; submitting an instruction is explicit and bound to object, draft, working-copy and saved-file revisions. The phone must not generate a separate modification preview, before/after card or Apply step. Ordinary text polish updates the bound text/selection directly and is undoable; object-task results appear on the PC. Direct field editing retains `wb:doc`; object formatting is saved with the same Office file. This is the current design rule; runtime migration is a separate task.
- Native camera output stays on the phone until explicit use. Opening the system picker keeps normal background release/disconnect behavior; a root-level pending-photo session survives controller unmount and reconnect, retaining the original app/task/target identity. A returned photo never uploads or submits automatically. Adoption requires a fresh connection and the original target identity, with an explicit button; duplicate photo IDs cannot create two references. Cancel clears local photo data and leaves task drafts unchanged.
- Capture previews allow vertical touch scrolling over the image until crop mode is explicitly enabled; only crop mode captures drawing gestures. Verify adoption controls are reachable by swiping the preview, not just by automated locator scrolling.
- Capture buffers belong to one app/target revision and are cleared on disconnect, background, target change or reload. Browser captures render only the active replica application element; native captures must crop to that same application area. Recordings are explicitly started/stopped, silent, bounded to 20 seconds and the existing 2 MiB network envelope. Preview/cropping never submits; only explicit use links a material to its owning WorkBuddy draft, including when collected from Bilibili. No media attachment is sent as danmaku.
- Capture selection offers screenshot, explicit start/stop recording and camera with source/scope preview; respect real platform capability. No fabricated capture, ASR, approvals or execution receipts. Task approvals and object-editing requests bind request, target and revision. Original references and design context stay private; reviewed reusable assets get provenance.
- In compact phone viewports, capture may overlay the middle editor instead of reserving its full visual height; preserve the draft and keep the fixed input dock reachable. The capture body must scroll independently with visible close/back controls. Keyboard and trackpad toggles close their active mode, including object-editing targets. Automatic intent inference waits until speech recognition finishes; intermediate transcripts remain editable drafts. Discard stale inference responses without presenting them as speech failures. Color input must also preserve the composer above the dock below 600 px, including native keyboard contraction; scroll supplementary color controls within their own region.
- Version 1.3.0 adds an application-internal fullscreen file browser and shared task result panel. Use fictional sales files only; do not add filesystem import, OS associations, native multi-window, real model calls or cloud uploads. A new window is another internal file view with its own tabs and return route.
- File views share document identities, saved revisions and change history. Office uses manual save; Markdown/TXT autosave after 500 ms; HTML saves on leaving edit mode. Guard dirty closes with Save / Discard / Cancel. A second view of a file is read-only; stale edits or AI results preserve drafts and offer Refresh / Save a Copy.
- File conversations are independent per file and retained after closing. Explicit tablet focus activates the existing phone controller with file/selection context. Office saves write the same OfficeFile data; WPS edits update the file revision. Migration backs up legacy state and preserves authored legacy text as Markdown copies.
- Reproduce the reviewed official blue tab bar, type-specific toolbar and collapsed-by-default AI panel; use 28% initial AI width with a draggable divider. Task views distinguish current-task artifacts, workspace tree, actual changes and local HTML browser tabs. Raw reference captures stay private; no automatic Git push.
- WorkBuddy uses the supplied private `Work Buddy.mov` (5.7.7) as its visual baseline. Official desktop documentation supplements office flows; mobile, mini-program, open platform, development and enterprise products are indexed in IA with evidence boundaries. Do not restore Fold PC support or posture diagnostics.
- WorkBuddy owns independent routes, task drafts, projects, files, experts, skills, connector configurations, automation and settings. Styles are scoped under `.workbuddy` / `.workbuddy-phone`; do not modify Doubao or reuse its shared draft.
- WorkBuddy launch opens New Task. Back closes overlays, preview and details, then returns home and desktop. With no editable focus the phone shows application shortcuts under the latest general input rule; no task composer opens until a tablet editable target is selected. Real native speech and clipboard reuse existing bridges; text/voice/editing synchronizes drafts without sending.
- Task execution is deterministic and local: default executes, plan waits for confirmation, ask creates no files. Unknown requests need an explicit result type. Sales artifacts use canonical products and record their data version; refresh preserves edited text. All connectors, assistants, sharing and mailbox actions are local mocks.
- Foreground automation checks due schedules only while WorkBuddy is active. Do not catch up offline runs. Stop/continue and stale execution epochs are enforced on the tablet; unfinished tasks restore paused and never silently rerun.
- Private recording and frame comparisons stay ignored. Reviewed brand assets have source URLs and hashes in `reference/`; IA, interaction coverage and layered validation records live in `docs/`. Source samples remain editable. No automatic Git push or Drive upload.

## Object-input recovery
- Core Speech Kit ASR uses the supported on-device configuration (`zh-CN`, `online: 1`). Retrying recognition must never switch to unsupported `online: 0`; keep the old bridge boolean compatible by normalizing it natively. Show actionable Chinese startup errors with safe numeric codes, preserve the current draft, and expose a real recognition retry rather than a misleading online-mode switch.
- GoPaint tablet visual baseline is the installed MRDI-W10 app `com.huawei.hmos.hicreate` 16.0.0.235, captured privately in `reference/private/gopaint/`, supplemented by Huawei interface/layer/brush documentation. Use a full canvas, left vertical dark floating drawing pill and upper-right editing capsule; panels float over the canvas and start closed. Remove the generic replica window/system bars for this scene. Keep a 48 px Back target and the existing top-right connection access without overlap.
- Layer thumbnails must render actual prototype layers. Brush/color panels use scoped dark styles and real editable parameters; preserve all existing drawings, per-layer undo and phone voice/text linkage. Native screenshots are measurement references only, never canvas backgrounds or bundled private artwork. Unsupported native filters/import/cloud features must not pretend to execute.
- Native speech completion carries the authoritative final transcript atomically. Drawing auto-execution consumes that completion payload and its original route/target identity exactly once; it must not depend on a separate React-rendered transcript catching up to the completion event.
- Progressive voice transcripts must serialize against tablet-confirmed draft revisions. An acknowledgement arriving before its state snapshot must not make the next edit stale. Keep local text and target guards on disconnect or conflict.
- A protected object draft must explain why it is held and expose an explicit confirmation/recovery action in the send location; never leave only an unexplained disabled send icon. Recovery only restores a valid input target; it does not execute an object-editing request. Keep explicit task submission, without adding a phone modification-preview or Apply screen.

## Bilibili playback controls
- Follow current Figma 1358:12215: phone play/pause, 1×/1.5×/2×, continuous volume slider and mute, fullscreen/list view switch, previous/next. Keep one composer and fixed input dock; no phone progress scrubber. Playback parameters change the actual tablet media element and are bound to the current video epoch. Preserve drafts and reactions during migration.

- Bilibili media revision: use continuous 30-second excerpts from the recorded Hover source videos when available. Preserve original sources; do not loop or slow a five-second clip to imply longer original footage. If the original source requires unavailable authentication, retain both Hover clips and add a credited 30-second open-movie excerpt. Record source/time range/hash, retain audio, and bundle the clips for offline playback.

## Bilibili demonstration playlist revision
- Latest user request overrides the prior non-looping playback rule: order the demo as Hua Fei (5-second loop), Big Buck Bunny (5-second loop), then Yu Yan (continuous 30-second excerpt, looping playback). Preserve original media, provenance and per-video user state when reordering. Never stretch or repeat a short source to claim a continuous 30-second excerpt.
- Like, favorite and coin actions show transient tablet animations only after authoritative applied receipts; do not replay animation on reconnect or receipt queries. Retain current phone control layout and local-only action boundary.
- Playback-list Reset Interactions restarts only the current video's local like/favorite/coin demo and refunds its demo coins. Preserve drafts, comments, other videos and command receipts, so old accepted commands remain deduplicated.

## Xiaoyi connector and corpus layout · 2026-11-30
- Approved follow-up: add independent xiaoyi-knowledge-base / 小艺知识库 / Xiaoyi Knowledge Base beside unchanged ima, six sources total. Shared packaged connector defaults; unspecified knowledge-base retrieval recommends Xiaoyi, explicit source wins; no language-recognition engine or backend integration.
- Update the live bilingual corpus to four visible columns (number, Chinese prompt, English prompt, bilingual recommendation/reason). Positive and negative sections each number 1–20. Preserve stable IDs and metadata in hidden columns, 520 cases, 260+/260−, 104 spoken, 14 tabs. Back up before write; Gemini CLI reviews changed connector definition/cases; read back all tabs.
- Use existing corpus directories with alignment-widget-dev-2026-11-30-xiaoyi-layout- prefix. Preserve unrelated work and historical sources. User authorizes 1.8.5 GitHub main/Release, Component List Vercel and source/npm archives in Drive TEMP; no npm registry publication.
