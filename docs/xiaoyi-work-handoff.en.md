# Xiaoyi Work · Engineering handoff

2026-12-24 · [Production](https://xiaoyi-work.vercel.app) · [PRD and interactions](xiaoyi-work-prd.en.md) · [中文](xiaoyi-work-handoff.zh.md)

## 1　First successful export

Run these commands in the extracted directory containing `package.json`. Use Node.js 24, npm and desktop Chrome. The first install needs network access.

```sh
npm ci
npm run dev:workbuddy-demo
```

Open the [local app](http://127.0.0.1:5198/). If busy, run `npm run dev:workbuddy-demo -- --port 5209` and use that port. Each browser origin, including the port, has separate drafts.

1. Open the product PPT sample. On page 4 select the middle stage heading and click Play & Export at top right. Clip 04 should target that heading.
2. Add a label, advance and return. Check the label, play, pause, enter full screen and press Esc. The unmodified five-clip deck exports a 25-second landscape MP4.
3. The original three-screen Haidilao sample exports a 15-second portrait MP4. Neither example needs a key. Existing edits may change the results.

## 2　Services and data boundaries

Create an ignored root `.env.local` for local development. Set these server variables and restart. Use project environment variables in production. Never prefix secrets with VITE_ or paste keys into chat.

| Variable | Purpose |
|---|---|
| OPENAI_API_KEY | Dedicated project key for generation and editing. Service usage may incur charges. |
| WORKBUDDY_OPENAI_KEY_SHA256 | Optional key digest. A mismatch disables access without fallback. Rotate both together. |
| WORKBUDDY_OPENAI_KEY_FILE | Local only. A file with one key can be used when the other two variables are absent. |
| WORKBUDDY_OFFLINE | Set to 1 before starting the process to disable real model calls for tests. |

Check configured and model names at `/api/workbuddy-demo/status`. This only confirms configuration. Real model access requires a separate authorized request. Use `generate` for creation, `interpret` for editing, `live-session` for the WebRTC handshake, `polish` for rewriting, and `slide-layout` and `slide-flow` for sketches and scans. See the same-origin adapter in `api/workbuddy-demo/[action].ts`.

Configured routes use gpt-live-1.2 for silent transcription, gpt-6-luna for fast decisions, gpt-6.3-astra for generation and complex edits, and gpt-image-2 for artwork. Availability depends on account access. Speech and confirmed materials can leave the device. Video preview, narration decoding and MP4 encoding stay in the browser. Use sample data on the public demo.

## 3　Source map

| Maintenance task | Start here |
|---|---|
| Home, input, widgets, results and storage | `apps/web/src/workbuddy-demo-{main,composer,popover,results,storage}.*` |
| Object registry, document edits, decks and prototypes | `packages/core/{artifact-targets,artifact-result-edit,live-deck,prototype-canvas}.ts` |
| Selection, speech and canvas | `apps/web/src/presentation/{PresentationEditor.tsx,SlideCanvas.tsx,LiveRecognition.ts}` |
| Playback and export | In that directory, VideoExport.tsx adapts results, VideoDialog.tsx owns clips and playback, video-render.ts composites and encodes, and video-export.css styles the dialog. Document pagination is in workbuddy-demo-results.tsx. |
| Services and models | `scripts/workbuddy-{demo-service,openai,semantic,decisions,live-session}.ts` |

The archive includes the pinned `@mobile-input/controls@1.9.0-preview.3` tarball. For a new format, supply stable objects, visible names, permitted actions, read-only frames and video target mappings. Keep thumbnail selections and editor chrome out of the video.

## 4　Validation, release and recovery

```sh
npm run check
npm test
npm run test:workbuddy-demo:service
npm run build:workbuddy-demo
npm run test:workbuddy-demo -- workbuddy-live-deck.spec.ts workbuddy-demo-results.spec.ts --workers=2
```

Browser tests use desktop Chrome, port 5298 and model fixtures. Validate real PDF processing, microphones, cameras and billing separately. Check H.264 support for export and AAC for narration. For loading failures check image availability and origin. Shorten clips when diagnosing high memory use.

The [standalone branch](https://github.com/purryc/mobile-input/tree/codex/xiaoyi-poster-editor) is the release source. Run `node scripts/workbuddy-demo-release.mjs artifacts/workbuddy-demo/release/<new-name>` from the repo or use the extracted package directly. From a linked deployment directory, run `vercel project inspect --non-interactive`, verify purrycs-projects/xiaoyi-work, then run `vercel deploy --prod`. Keep the repository root out of the web deployment. Main includes a local Web Search experiment. The production app has no browser automation service.

After release check the original URL, status, both aspect ratios and cancellation in a fresh session. On regression restore the previous verified production deployment to the same domain and inspect build logs. SOURCE-MANIFEST.json identifies the source. The handoff omits keys, deployment links, user drafts, recordings and node_modules.
