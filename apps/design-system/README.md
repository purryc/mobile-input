# Mobile Input Design System

Bilingual, designer-first documentation with real shared React specimens and an isolated A2UI playground.

```sh
npm ci --prefix apps/design-system --ignore-scripts
npm run dev --prefix apps/design-system
npm test --prefix apps/design-system
npm run build --prefix apps/design-system
```

The preview uses `/mobile-input/` and hash routes so component deep links survive GitHub Pages refreshes. `src/components.ts` is the public display export entry. `ImageInput` maps to product `AgentImageInput`; legacy photo parameter, protocol and storage identities remain unchanged.

## Source ownership

- Notion is the sole authoring source for design rules. `content/rules-snapshot.json` is a reviewed publication excerpt with source edit time, not a second rulebook. Update Notion first, then replace the release excerpt and version.
- `docs/input-design-contract/definitions.json` owns existing stable IDs. `content/component-bindings.json` connects those IDs to live examples and registers additional package controls. `scripts/prepare.mjs` combines them; the website does not maintain a duplicate catalog list.
- `src/catalog-api.ts` owns the executable A2UI APIs; renderer, schema downloads and examples use it. Official protocol v0.9.1, `@a2ui/react` and `@a2ui/web_core` 0.15.0 are pinned. Zod 3 is isolated from product Zod 4; React and icon dependencies resolve through the site.
- `public/generated/`, `public/reference-assets/`, `src/generated.json`, `src/prompts.json` and `dist/` are reproducible build output. Do not edit them. Generated assets include the package archive, editable TSX entry files, integration guide, public assets, metadata and example fixtures.

## Honest capability boundaries

The registry includes current and historical entries. Its live counts come from the generated catalog. Seven entries have A2UI bindings. Sources and design links are listed where available. Component screenshots are not shipped or used as substitutes for live controls. Registry evidence is not real-device acceptance.

`ContextualPolishActions` reuses real presentation, `contextualPolishActions` and parameter protection. The independent `DemoEditor` mirrors product text-history semantics without importing `usePhoneEditing`. Results are fixed fixture transformations, never model generation; custom text can evaluate actions but receives no fabricated output. Original internal model instructions remain untranslated and read-only.

The site does not import the product runtime, send model requests or write product storage. Locale is memory-only. Attachment examples use local state. The camera and screen controls may request browser permissions after an explicit action. The examples never submit real tasks.

## Component List 1.9.0-preview.1

The compact page at `xiaoyi-controls.html` and the individual `#/components/input-{kind}` pages share the package previews. The 21 widgets include the original 13, seven new React parameters and a host-backed background Web Search tool. The local development host starts a disposable hidden browser on demand. A sourced excerpt is inserted automatically. Archive lists Palette, Time, Output Format, Experts, Connectors and Skills in that order. These six controls keep their public imports and deep links.

- Opacity, corner radius, font size, spacing and stroke width each link a slider and numeric input. Angle uses a dial. Size supports independent width and height or a locked aspect ratio.
- Camera supports photos, silent video and document scans. Screen capture uses its own entry. The gallery can show host-provided suggestions. Freehand annotation (手绘批注) opens a large drawing canvas and keeps the `sketch` ID.
- The original prototype, design references and historical intent examples cover the original controls only. The preview does not add A2UI components.
- Check the full and compact previews with `tests/input-controls.browser.ts` and `tests/compact.browser.ts`. Set `DESIGN_SYSTEM_URL` to the site base including `/mobile-input/`, and set `INPUT_CONTROLS_PORT` if the package host uses a port other than 5199.

## Release and rollback

Only `.github/workflows/design-system-pages.yml` publishes. It has `workflow_dispatch` and no automatic push trigger. Enable GitHub Pages with the Actions build type, then:

```sh
gh workflow run design-system-pages.yml --ref main -f source_ref=main
```

For rollback, dispatch the same workflow with `source_ref=<previous-release-commit>`. The version page and `generated/release.json` identify the actual source commit, registry hash and rule hash. Keep the previous successful workflow/artifact and release SHA in the release record. First release has no previous website version.

## Validation

Run site tests/build and affected root checks for shared-source changes. Manually verify photo search, confirmation/sync failures, Prompt search, selection/undo/stale polish, A2UI automatic preview/reset/errors, CN/EN, keyboard access and 390px mobile layout. Save private QA logs/screenshots under ignored `artifacts/design-system/`.

The fixture host accepts static child ID lists, one-level data bindings and complete reachable component trees. Send data before components that bind it. These are deliberate sandbox restrictions, not claims about the full A2UI protocol. Valid message edits automatically rebuild the preview with a fresh host; invalid edits deactivate the old preview.

## Generative UI method and task composition

The canonical Notion section “生成式 UI：规则与接入流程 · 2026-11-05” is published in `content/rules-snapshot.json` with bilingual explanations and page references to the user-provided 25-page PDF. The PDF is a method reference, not the A2UI protocol or evidence of product performance; the original PDF is not redistributed.

Routes:
- `#/guides/generative-ui`: method, project adaptations, state/authority and publication rules.
- `#/a2ui/task-composition`: deterministic task → candidates → explicit entry → fixed template → validated A2UI → shared component demo.
- `#/a2ui/task-integration`: source connections, the proposed host contract and remaining production work.

`task-composition.ts` reuses the product's bounded Chinese parameter parser and contextual polish selector. Fictional target profiles demonstrate capability filtering, missing values and missing Catalog bindings. Selecting an entry initializes a fresh isolated sandbox; parameter changes stay in its copy and do not rewrite the original task. English chrome does not imply English semantic parsing. The generated `task-composition.json` contains source metadata, a local plan and validated messages for each available candidate. Plans are illustrative internal contracts, not official A2UI messages.

Production still needs a unified context/capability provider, constrained plan compiler with stable interaction lifecycle, and events bound to the existing editing session and verified adapters. The website neither imports a device controller nor establishes model planning or phone A2UI integration. Start product integration with the existing Agent draft's color, duration and image entries; retain explicit attachment confirmation/sync and Send.


## Prototype appearance and merge boundary

The shared JSX, original font files, product CSS, application ancestor classes, theme tokens and layout slots form one presentation contract. The documentation stylesheet stops at `.preview-host`. Product base/context CSS is generated from the owning stylesheets with source hashes, and font licenses travel with the original files. Fixed spatial panels retain their native coordinates; the surrounding display window crops or scrolls, without scaling the controls. `MediaActions` and `MaterialThumbnail` are shared subcomponents of the media and image examples.

`tests/style-parity.browser.ts` checks all 28 specimens against a separate fixture loaded with the **original product stylesheet cascade**, including six opened/changed states. It also verifies fonts actually load. This catches documentation interference; it is not an independent verification of fixture ancestry. `scripts/compare-live-product.mjs` separately pairs fresh browser-only product sessions, compares 52 selectors across 13 actual application families at matching states and dimensions, and records ignored screenshots/metrics. Its only CSS normalization is an equivalent interpolated gradient stop removed by production minification.

Run from the repository root, with these isolated local servers:

- Website production preview: port 5281, `/mobile-input/` (build first).
- Reference fixture: `npm exec -- vite --host 127.0.0.1 --port 5283 --strictPort`, with `apps/design-system/` as the working directory.
- The product checkout being compared: Vite on port 5282. This can be the untouched original prototype checkout.
- Fictional pairing bridge: `PORT=5291 HOST=127.0.0.1 node scripts/dev-bridge.mjs`.

Then run `node_modules/.bin/playwright test --config apps/design-system/playwright.config.ts` and `node apps/design-system/scripts/compare-live-product.mjs`. `PRODUCT_URL`, `DESIGN_SYSTEM_URL`, and `DESIGN_SYSTEM_REFERENCE_URL` can override the respective local URLs. Artifacts go to ignored `artifacts/design-system/`. The product comparison uses its own bridge and ephemeral browser contexts; it does not connect native devices, call models, or send tasks.

This cleanup is on `codex/design-system-components`. The running original checkout is untouched. A future merge must review the product compatibility wrappers and concurrent mainline changes; no merge, push or deployment is part of this cleanup. The visual checks establish browser appearance in the tested states, not real-device acceptance or every possible application state.

Validation for the 2026-11-05 parity correction: 37 site contracts and 231 core tests passed; product typecheck/build and site build passed. Four focused product browser regressions passed (media playback, native paint panels, presentation controls, image/color/sketch widgets). Live comparison used original prototype commit `e386c725500f9dfe57feba2d50f59fa982b66e95` and matched all 52 checked selectors across 13 families. These are selected state checks, complemented by the 28-example stylesheet-isolation sweep; they do not establish exhaustive visual equivalence for every state.
