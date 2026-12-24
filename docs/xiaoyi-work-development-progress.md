# Xiaoyi Work development snapshot — 2026-12-02

> Historical snapshot. Current Live Edit branch · [Product brief](xiaoyi-work-prb.md) · [Feature specification and acceptance tests](xiaoyi-work-specification.md) · [Artifact targeting](xiaoyi-work-artifact-labels.md) · [PPT guide](xiaoyi-work-ppt-live.md)

Branch: `codex/xiaoyi-poster-editor`. This is a development source backup, not a main merge or production deployment.

## Included progress

- Layered poster editor with title, printed text, feature icons, colors, background generation, sketch placement and screenshot-based product replacement.
- Fixed bottom composer with Live continuous dictation, hold-Space push-to-talk, per-utterance target binding and visible target chip. Applied colors collapse to a chip; click to adjust again.
- Saved “生成推广海报” task, per-task conversation, edit steps and object-specific undo/redo. Reset keeps the fresh poster entry.
- User-confirmed local PDF/TXT/Markdown sources for three selling-point captions. Generated captions are limited to eight visible characters; typography scales uniformly instead of squeezing glyphs.
- Shared controls pinned to the included `@mobile-input/controls` 1.8.3 archive, Agent capability recommendations, adopted-only attachment strip and stable widget positioning.
- Live composer bottom safe margin and expanded browser/unit regression coverage.

## Run locally

```sh
npm ci
npm run dev:workbuddy-demo -- --port 5209
```

Open http://127.0.0.1:5209/ and select “生成推广海报”.

```sh
npm run build:workbuddy-demo
npm test
npx tsx --test scripts/workbuddy-demo-service.test.ts tests/poster-file-source.test.ts tests/poster-voice.test.ts
npx playwright test --config playwright.workbuddy-demo.config.ts tests/workbuddy-poster-live.spec.ts
```

Gemini-backed operations require the existing local service configuration; credentials are excluded from Git. Camera, screen capture, browser speech support and local subject segmentation depend on runtime permissions and platform support.

## Validation boundaries

Type checking and the standalone Web production build passed in this backup run. Core tests: 305 passed. Service, file-source and voice-session tests: 12 passed. Live poster browser regressions: 19 passed (simulated recognition callbacks).

Browser speech regressions use simulated recognition callbacks, not real microphone acceptance. Template-based poster generation and editable layers are distinct from Gemini image generation. Recordings, Voice Memos audio, ChatCut projects, local captures and generated builds remain local and are not included in this source push. See `PRD-xiaoyi-work-poster.md` for product requirements.
