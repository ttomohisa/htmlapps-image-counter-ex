# Architecture

## Overview

### EX local detection

The editable template separates pure geometry/filtering in `AUTO:CORE`, inference in `AUTO:ENGINE`, and example-editor state in `AUTO:UI`. All user-facing detection uses `QUICK:CORE`, `QUICK:RUNNER` and `QUICK:UI`. The dialog edits saved examples; it no longer has a separate inference/candidate-application path. The existing `image-counter` schema identifier and storage slug remain compatible.

Each run lazily decodes the built-in compact model and CPU/WASM runtime, then reuses one Worker/session/reference prompt for its captured photo list. A reference pass extracts a 512-float VPE from the union of the example boxes. Each target pass uses the cached VPE with a zero mask. A reference is a lossless 640 × 640 letterboxed PNG with normalized boxes, independent of its original photo. Bitmaps transfer to the Worker and close after use. Saved projects contain no model-derived embeddings. Output returns to normalized original-image coordinates before NMS; the main thread validates ownership and the full result before adding the accepted boxes directly to the count.

`autoPromptMask()` preserves the existing ceil-based intervals on the 80 × 80 prompt grid. A positive-size example can nevertheless collapse to an empty interval, depending on position or letterboxing. Only a collapsed axis falls back to the cell containing the transformed box center, clamped to 0–79. Each valid example then contributes to the OR mask even when larger examples are also present. This rule is shared by save validation and inference; it does not expand saved boxes, change the model or establish improved small-object accuracy.

For file-origin compatibility, the detection runner starts a classic Blob Worker, transfers a fresh copy of the embedded runtime module bytes, and creates/imports its module URL inside the Worker. The module URL is revoked after session initialization (including failure); the main thread revokes the bootstrap URL on termination. No additional network permission, data-URL script or JavaScript eval is required. Stop, finish, stale ownership and page navigation terminate the Worker and revoke remaining Blob URLs. Each photo commits additions/removals/checks/completion atomically after duplicate filtering against retained markers and accepted candidates. Positive imported rectangles smaller than the new `.003` drawing minimum still participate in duplicate checks. One lazy history transaction covers a run; valid zero results still record the detection timestamp.

ORT Web remains embedded through `dependencies.json`: WASM 1.29.0 bundle + threaded WASM with `numThreads=1`. The default build stages only the readable HTML in `cloudflare-dist/` and rejects other entries and sizes over 25,000,000 bytes. Both standalone downloads remain available under `dist/`. The UI offers no model, backend or precision controls and always selects the built-in model with WASM / FP32. `wasmBinary` avoids fetch under `connect-src 'none'`; `wasm-unsafe-eval` permits WASM compilation without JavaScript eval. The model is a pinned `source: local` dependency with repository-confined paths and SHA-256 checks. `bytesAsync` supplies fresh transferable copies from its lazily decoded cache. Prompt caching across runs remains deferred. See `docs/YOLOE_VALIDATION.md` for actual test coverage.

The repository separates editable source from the release artifact:

```text
app.config.json              Product metadata
APP_SPEC.md                  Product behavior and acceptance contract
dependencies.json            Exact npm packages and files to embed
components/                   Reusable source snippets copied/adapted into apps
src/index.template.html      Editable application source
build-standalone.ps1         Dependency fetch, hash, embed, and build
scripts/verify-standalone.ps1 Static release checks
image-counter.html           Tracked readable release alias for downstream consumers
dist/index.html              Generated readable release artifact
dist/index.self-extract.html Generated gzip self-extracting artifact
dist/build-size-report.json    Generated size and embedded-asset storage report
```

`image-counter.html`, `dist/index.html` and `dist/index.self-extract.html` are generated and must not be edited manually.

A default build copies the readable output byte-for-byte to the tracked root alias. Custom `-OutputPath` builds leave that alias unchanged. Commit changes to build inputs first, then rebuild and commit the alias separately. The builder can then record a clean source commit without trying to embed the hash of the commit containing the generated file. With uncommitted build inputs or no Git metadata, the builder leaves the revision empty and links to the repository root.

The repository check uses `-CheckReleaseAlias` to compare the existing root alias with a fresh build before any alias write. The tracked alias and GitHub Actions builds require a full source revision. Both the link destination and the displayed source address in Help and in the viewer template must agree with that revision. Only those revision fields and the build times may differ between builds, along with equivalent gzip encodings produced by different .NET versions. Before comparing decoded assets, it verifies compressed lengths, decoded lengths, and SHA-256 against the embedded manifest; source, configuration, and other metadata must still match. A stale alias makes CI fail instead of silently repairing the working tree. The same check verifies exact self-extract payload parity and runs camera lifecycle, counting/cancellation, ZIP export, language/restore-ownership, Help/header, type-dialog focus, and paired-dialog return tests against source, readable output, root alias, and unpacked self-extract output. Node.js 24 is installed by each CI build workflow.


## Sensitivity preview

The single-photo preview uses the same run lock, worker, geometry checks and additive commit as quick counting. Each dialog caches scored candidates per example type and accuracy mode at the lowest supported score (0.01). Switching types retires the worker with its type-specific embedding. A generation counter discards pending decodes and inference when changing settings or closing the dialog. The original photo, markers, area and rotation must still match at commit.

The threshold is `0.05 × 5^((50 − level) / 50)` with exact endpoints for the three presets. Greedy suppression visits higher scores first. Filtering the sorted result by threshold therefore preserves earlier matches. Preview classifies overlaps with existing markers separately from overlaps between proposals, then updates only visibility and counts on slider input. Exclusions refer to candidate objects within the dialog. Matching standard and detailed boxes with IoU of at least 0.5 share exclusions.

In sensitivity preview, Add writes the optional integer `category.detectionSensitivity` (0–100) to the project, alongside new markers in one history entry. The quick preset control reflects the active category, including a custom option for intermediate values. Drafts and work HTML retain the value under schema 4. Preview state, cached proposals and manual exclusions are discarded on close.

## Temporary examples for missed items

The missed-item dialog shares the preview’s run lock, source checks and score filtering. A photo-local draft holds up to three boxes in unrotated image coordinates. Taps use the nearest same-type box size, falling back to saved example proportions or a square in image pixels. The worker derives the prompt directly from the target bitmap before cropping or tiling. Editing examples terminates the worker and clears its cached embedding and score pool. Matching new boxes inherit exclusions at IoU ≥ 0.5.

The preview filters against both existing markers and the draft boxes. Thumbnails use the displayed photo and load as they scroll into view. Add passes the draft boxes first through the same duplicate filter and appends the remaining suggestions in one history entry. Only automatic suggestions receive the replaceable flag. The operation never writes the draft or its sensitivity to the category. No project schema change is required.

## Corrections, exclusions and comparison

The correction dialog uses the same run lock and photo geometry as the missed-item preview. Its draft holds added boxes, selected automatic markers, any accepted suggestions carried from a recheck, and a read-only comparison target. The target is the following project photo or the source at the end. Source identity, marker array, references, rotations, regions and request tokens are checked before accepting asynchronous work. Back cancels pending inference. Close discards the draft.

Positive corrections append snapshots to `category.detectionReference`. The optional schema-4 field `category.detectionExclusion` contains an integer `strength` and a separate `reference` with the same validated format, 640 × 640 snapshots and 20-example limit. The normalizer retains these fields. Build and validate the full prospective project before creating one history entry. User-added boxes are manual. Only retained suggestions from a recheck receive automatic replacement eligibility.

Each run assigns a prompt ID to each distinct reference. One worker and model session cache a separate 512-value embedding for each ID. Without exclusions, normal counting keeps its single positive scan. With exclusions, a nonempty positive result triggers a second scan at threshold 0.01 in the same original-image area and accuracy mode. Both scans must succeed before any replacement. A truncated scan contributes to the existing incomplete-result guard.

For a positive score `p`, require an exclusion box with intersection over union (IoU) at least 0.5 and a score at or above the indicated limit. These thresholds are heuristics. Strong suppression can remove genuine objects.

Only High can adjust this score decision. The worker samples a 12 × 12 interior grid on the already decoded 640-pixel input. It returns five quantiles for each of two color differences and weighted luminance. Use the aligned reference boxes for positive examples and the original boxes for exclusions. Each prompt retains its profiles for the run. Map merged tile detections back into the first pass’s crop before sampling. Skip target boxes below 16 pixels on the short side. Profiles travel separately from marker data.

If every exclusion is clearly different in color from every positive, look for at least three positive-like boxes in the Medium results. Use up to seven at scores of 0.25 or above, which appear at every sensitivity. Require at least three and 70% of those boxes within a factor of 1.08 of the median square root of area. Within a factor of 1.10, keep positive-like matches. Outside this range, drop only weaker matches that closely resemble an exclusion before or after correcting for the group’s median color shift. Otherwise keep the original High decision. This preserves the score-prefix property used by preview and accuracy checks. The thresholds were tested on a small parts sample and are heuristic.

| Strength | Minimum exclusion score |
| --- | --- |
| 0 · Low | `max(0.05, 1.5 × p)` |
| 1 · Medium | `max(0.025, p)` |
| 2 · High | `max(0.01, 0.5 × p)` |

Comparison evaluates each distinct saved and proposed prompt once and releases the worker. Filter the cached scores and deduplicate as on an empty photo. Match each new box to at most one previous box using the best remaining IoU of at least 0.5. Unpaired boxes show gains and losses even when totals are equal. Limit thumbnails to eight per direction while retaining all boxes in the overlay. The comparison itself never updates counts or review status.

## Example sets

The Saved examples dialog owns the library session. Browser records share the IndexedDB state store with the draft under independent keys. One transaction writes or deletes both the lightweight `example-info:` summary and the `example-set:` payload. Listing loads only summaries. Browser storage failure leaves the file path usable.

Version 1 of `image-counter-examples` stores a set name, integer sensitivity and positive sources. Optional exclusions have their own sources, strength and disabled flag. Each side supports 20 boxes across at most 20 sources. Reject oversized files before reading (120,000,000 bytes, enough for 40 base64 PNGs at the 2 MiB source limit). Project and deployment budgets are separate. Copy only validated fields, decode the 640 × 640 PNGs, and reconstruct any composite using the ordinary editor path. Never serialize embeddings or derived composite sheets.

Only the final confirmed apply changes the destination category. Validate the proposed project before pushing history. Source changes, dialog closure and page exit invalidate pending reads. Previously applied settings and library records have independent lifetimes.

## Accuracy check

The accuracy picker shares the quick-run lock, preview gestures, worker and per-reference embeddings. Completed photos with no pending reviews are eligible. Each selected photo uses its own area and the same high accuracy mode for both prompts. Candidate scans run at 0.01, including the saved exclusion prompt even when disabled so the user can compare strengths. Refuse truncated or invalid results. Release the worker after scanning. A preview token and project, type, source, example and label guards reject stale work.

Labels are the active type's in-area marks in unrotated normalized coordinates. Exclusion filtering precedes ordinary duplicate suppression with an empty marker set. Build each prediction's eligible edges once (box IoU ≥ 0.5 or point inside). In descending score order, an augmenting path can reassign an earlier match to maximize the number of one-to-one pairs. Record the matched count for each prefix. Each sensitivity threshold selects a prefix because lower scores cannot suppress higher scores. Only the displayed photo needs explicit pairs for drawing.

Sum misses and false positives across selected photos for each setting. Break ties by misses, distance to the current sensitivity and distance to the current strength, in order. The 101 or 404 scores and photo overlays stay in memory for this dialog. Apply validates a copy of the category and updates sensitivity and optional exclusion in one history step. The schema-4 optional boolean `detectionExclusion.disabled` bypasses exclusion on future runs while retaining the reference and numeric strength. Omitted means enabled. No photo is recounted or edited.

## Scoped detection (introduced in dev.14)

`Detect list (N)` captures `matchingPhotos()` in project order before asynchronous preparation; later status changes do not change the run's target set. It uses the existing batch Worker, ownership guards, cancellation and one-history transaction. Detect all still takes the complete project list, and totals/exports keep full-project scope.

Each photo may carry `detectionRegion:{x,y,w,h}` in normalized original-image coordinates. Validate finite positive-size rectangles contained in the image at import; missing regions mean full image for older schema-4 projects. Draft and work serializers preserve the optional rectangle independently of image compression. A pending editor copy commits only on Save/clear, with one history/autosave transaction and completion reopened; cancellation and unfinished gestures leave persisted state unchanged. Use the existing orientation/view transforms for drawing and pointer geometry. References retain their own source coordinates.

The Worker rounds the saved rectangle outward in decoded bitmap pixels and draws the source rectangle directly into a reusable 640 × 640 letterboxed canvas. Without a region, it uses the full frame. The .003 size floor applies in each inference window. Remap valid predictions through the pixel crop offset and size, then apply the inclusive center test against the exact normalized region. For Replace, scope removal of eligible automatic markers by the same region. Outside markers remain for duplicate filtering and counts.

High accuracy is a transient run option. After the base scan, extend each quadrant past both midlines by 5% of the longer dimension, rounded outward and capped one pixel short of the full extent. Skip subdivision if either dimension is at most two pixels. Ignore predictions touching an internal cut within one model pixel. Each window reuses the same prompt and session. Send progress for each pass and a single result per photo after all tensors validate. Apply score-ordered NMS within each pass and merge across passes at IoU ≥ .5 or intersection / smaller area ≥ .8. Cap each pass and the final list at 1000 and propagate any truncation so replacement cannot erase prior results on incomplete output. Cancellation and errors discard the current photo’s pending passes.

Between per-window and global NMS, check quadrant boxes within four model pixels of an internal edge. A matching box must come from across that edge, clear both internal edges of its own quadrant by more than four model pixels and score at least .05. The fragment must cover 20–80% of the proposed length along the cut axis and 76–115% of its perpendicular span. Require the intact end and perpendicular center to agree within 12% of the respective dimensions, with at least 93% of the smaller box contained. Copy the best match’s geometry and preserve the fragment’s score before merging and sampling colors. The full-area pass is excluded from this matching step.

For both positive and exclusion prompts, retain quadrant candidates down to the lower of .05 and the requested threshold for matching. Only candidates meeting the requested threshold enter global NMS. This keeps direct scans consistent with filtering the .01 sensitivity preview without another inference pass. The 1000-box safety cap includes supporting candidates.

## Photo workspace (dev.18)

All counting tools share a bounded photo workspace. The photo position opens Photos. Photos, Detection and Summary use a side panel in desktop and phone landscape layouts, and a bottom sheet in phone portrait. Closing the sheet or choosing a thumbnail returns to the canvas.

The photo header separates position and completion. The canvas owns marker selection and contextual editing, including the entry to bulk selection. The photo counting action reuses saved references and exposes the result in place.

Inspector open/selected-panel state belongs to the active project but is not serialized or added to history. Accepted project replacement resets it; same-project edits and language changes retain it. Cancel pending canvas gestures before panel visibility or responsive changes can alter coordinate transforms. Keep progress and Stop outside inert editing roots, and apply the existing processing/import/modal guards to new actions. Focus repair applies only when its owner is hidden and must respect newer native-dialog/control ownership. Escape closes the inspector only when a dialog, editor or input does not own the key. These presentation changes do not change detection scope, schema 4, model assets, inference or export behavior.

The toggle remains inside the viewer header, preserving mobile viewer-inert and focus-fallback behavior. Its separate label span updates without replacing the sidebar icon; visible/accessibility labels, title and expanded state follow the same open state. The header's `completeBtn` completes or reopens without navigation; only `reviewPhoto` explicitly clears unresolved review flags.

The type dock and memo button are siblings of the drawable area, not floating targets inside the canvas. In portrait the controls scroll within a bounded region; the landscape rail scrolls independently. Secondary actions live in a disclosure on phones. Once a photo has a detection check for the active type, its live count and comparison survive edits and Undo/Redo. Comparison redraws the current view and numbered markers each time. The specific run's summary and Undo still require the original project, category, source and unmodified history. A new edit retires that receipt, not the comparison. The disclosure and current review owner are transient; no project fields were added.

### Detection setup and readiness (dev.17)

`renderQuickDetection()` updates inspector controls and `workspaceDetect` together, including import start/finally refreshes that do not render the whole shell. Missing saved examples changes the current-photo action into an explicit setup action; once saved, it runs detection. All/list remain unavailable until a reference exists, and only list requires matching photos. Loading, running and no-photo states still disable unavailable actions with a reason.

The example dialog opens new boxes or immediately loads a saved-reference draft. Save & close commits a valid reference; Save & detect first validates/commits, rechecks its captured owner, closes, then invokes the common current-photo run. A failed/empty/stale save cannot close or continue. A valid unchanged save can continue without history. Starting over on the current photo stages replacement and leaves the old saved reference intact until Save. Close and stale image decoding cannot commit a pending draft.

On desktop the active workspace and header share a centered width of 92%, capped at 1200 px; the toolbar action group aligns to the photo frame's right edge. The Detection inspector groups saved-example status/editing, detection actions, sensitivity/region/rerun choices and review guidance. Model/backend/precision details are absent. Mobile keeps wrapping and reachable setup/editor actions.

## Reusable component layer

`components/` contains dependency-free source snippets for common UI patterns. These files are not loaded at runtime and are not a separate bundle layer. An app copies or adapts the needed CSS, HTML, and JavaScript into `src/index.template.html`, preserving the one-file runtime model.

The starter includes the canonical confirmation and toast APIs in the default source, while `components/` also carries the mobile bottom bar, compact popover, preset/custom setting field, and async source-state guard. Reversible operations should normally use Toast + Undo; irreversible/high-risk operations use `AppConfirm`. See `docs/COMPONENTS.md`.

## Build pipeline

1. Read `app.config.json` and `dependencies.json`.
2. Resolve each exact npm version through the npm registry.
3. Cache and extract each tarball.
4. Validate the package's own version.
5. Read only the explicitly listed asset files.
6. Calculate SHA-256 hashes for the package tarball and every original embedded asset.
7. Optionally gzip each declared asset (`gzip` / `auto`), then Base64-encode the stored bytes exactly once.
8. Embed the asset bundle JSON directly, avoiding a second Base64 wrapper around the whole bundle.
9. Replace the three source placeholders exactly once.
10. Write and verify `dist/index.html`.
11. Gzip that HTML, embed it into a small ASCII-only native `DecompressionStream` loader, inherit the readable HTML favicon, and write `dist/index.self-extract.html`.
12. Verify that the loader stays ASCII-only and embedded-only, the favicon matches the readable HTML, and the gzip payload restores byte-for-byte.
13. Write manifests, `build-size-report.json`, and `dist/.nojekyll`; emit warning-only size-budget messages when configured thresholds are exceeded.
14. Reject the declared unresolved build placeholders and common external runtime resource references.

### Startup visibility

The readable HTML places a startup notice before the embedded bundle and clears it when application initialization completes. The self-extract shell distinguishes loading the application file from local unpacking and starting the app. Its Base64 decoder processes bounded chunks and yields to let the browser update the status before expanding gzip with `DecompressionStream`. The loader remains ASCII-only, inherits the favicon and must restore the readable HTML byte-for-byte.

Both variants still transfer their complete embedded model/runtime bundle as part of the initial HTML. ORT/model asset decoding remains lazy on Detect. Cooperative loader decoding and status text improve visibility of the wait; Node timings and file sizes do not establish browser or Android startup latency. See `docs/QUICK_DETECTION_VALIDATION.md` for the baseline evidence and pending browser checks.

## Build placeholders

The source template contains exactly one of each:

- `__APP_CONFIG_JSON__`
- `__BUILD_MANIFEST_JSON__`
- `__EMBEDDED_ASSET_BUNDLE_JSON__`

Do not rename or duplicate them without changing the builder and verifier. Other runtime identifiers that happen to use a `__NAME__` convention are allowed and must not be rejected as build placeholders.

## Embedded asset API

The generated page exposes `window.StandaloneAssets`:

```js
StandaloneAssets.list();
StandaloneAssets.has('library-id', 'asset-key');
StandaloneAssets.bytes('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.bytesAsync('library-id', 'asset-key'); // compressed or uncompressed
StandaloneAssets.text('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.textAsync('library-id', 'asset-key');
StandaloneAssets.blobUrl('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.blobUrlAsync('library-id', 'asset-key');
await StandaloneAssets.loadClassicScript('library-id', 'main', 'ExpectedGlobal');
const module = await StandaloneAssets.importModule('library-id', 'main');
```

Blob URLs are revoked after script/module loading and on page exit. Gzip assets are expanded with native `DecompressionStream` and cached in memory after first use.

### Important limitation

`importModule` does not rewrite relative imports inside a module. Choose a self-contained browser bundle, list every required file and implement a package-specific loader, or bundle the library before embedding.

## Runtime security boundary

The default Content Security Policy blocks all network connections with `connect-src 'none'`. It also blocks frames, objects, forms, and external base URLs. Inline CSS and JavaScript are allowed because the release is intentionally one HTML document. Embedded scripts and workers may be loaded through `blob:` URLs.

Static scanning is a guardrail, not a proof. Browser developer tools should still be used to verify that the generated app makes no unexpected request.

## Large applications

Keep source in one HTML while it remains understandable. When an app grows substantially, development files may be split under `src/` and assembled by the build script. Preserve these properties:

- Two generated one-file release variants.
- Pinned and auditable dependencies.
- No runtime external resource.
- Clear state ownership.
- A build that fails on missing input.

## Restore-offer ownership

The startup draft offer stores only summary metadata. `showWorkspace()` retires that offer and advances its generation after a project is accepted. Startup reads, restore reads/decodes, discard confirmations, and viewer imports check that ownership before committing. **Open work** normalizes the schema-4 viewer data and decodes its initial image before replacing `P`. An import-specific request generation and captured project identity guard both decoding and replacement confirmation. Active work requires confirmation after validation; cancellation, failed imports and stale callbacks keep the current project and restore offer. `addFiles()` captures its project, checks ownership after each decode/display await, and rechecks the image limit immediately before insertion; same-project concurrent imports remain supported. Language changes re-render the summary and declarative accessible attributes without rebuilding editable type inputs.

### Selected-image normalization

`fileToRecord()` is shared by file selection, drop and clipboard image input. After browser decoding, it validates positive safe intrinsic dimensions and uses `embeddedRasterBytes()` to preserve permitted raster payloads byte-for-byte. A decodable but unsupported format such as SVG is rendered to a PNG before it enters the project, with a 20-megapixel / 16,384-pixel-per-axis allocation guard and encoded-payload validation. The original filename, source MIME and source byte size remain metadata; the working MIME, byte size and data URL describe the stored raster. A failed conversion does not create a record.

`addFiles()` validates the candidate image and full image-plus-metadata project budget immediately before insertion. This aligns direct image input with reference saves, autosave and saved-work validation rather than allowing an image that only fails later. Project import remains a separate trust boundary: raw SVG in legacy drafts/viewer HTML is still rejected, without execution or automatic migration. `test-image-import.cjs` covers direct-input normalization with the real project validator, unchanged raster bytes, canvas failures, size limits and stale import ownership.

Within one `addFiles()` request, a photo-object keyed cache reuses an already validated payload's byte count only while its exact data URL is unchanged. Using the photo as the key avoids expensive comparisons between large similar strings. Changed payloads and later requests are revalidated; all project metadata, references and markers are checked on every admission. Public `validateProject()` always uses the uncached raster validator.

### Autosave ownership

Draft preparation captures the project snapshot and compression settings instead of looking up later photos through live `P`. Save generation and project ownership guard preparation and compression-cache updates; stale prepared results are not sent to IndexedDB. Recheck the same owner/generation after awaiting the database connection and before starting its write transaction; a stale connection is closed without writing. A write already in progress is not cancelled or rolled back, but its late completion or failure cannot change the new work's saved-size report or save status. Old image decodes cannot overwrite the replacement project's compression cache, including when image IDs and payload lengths match. Successful current saves retain compression caching; genuine current failures still show the save error. `test-counting-correctness.cjs` exercises these interleavings with the production save functions.

### Portable work save

Save opens a two-destination dialog. A work HTML download captures the project and entered filename. The separate results page uses the same filename and offers CSV only or CSV with numbered JPEGs in a ZIP. The start screen and work data settings accept existing work HTML. The header reflects the current IndexedDB transaction status. Language changes translate its current state.

`saveViewer()` captures a cloned project and sanitized filename before awaiting preparation, blocks duplicate saves, and restores the button on failure or success. `compressProjectForViewer()` reads photos and quality settings from its own copy without consulting or updating the live project image cache; a project switch cannot mix photo data into a pending save. Compression changes only photo data, leaving pinned PNG references intact. Existing format/schema, import limits and offline constraints are unchanged.

`exportZip()` likewise captures project data, optional visibility and filename before asynchronous JPEG rendering. Its CSV and JPEG entries use one snapshot. Export image decoding is isolated from the active editor cache, so edits or a replacement project with reused image IDs cannot alter an in-flight ZIP or receive a stale decoded image from it.

`test-language-restore.cjs` covers validation-before-confirmation, accepted/cancelled replacement, newer-work ownership and out-of-order import requests. `test-export-zip.cjs` covers captured HTML/ZIP content and filename, duplicate HTML requests, failure recovery, isolated compression and ZIP rendering across work replacement.

## Help and header interaction

Help starts with three quick-start steps and four short cautions: review AI results including zero detections, save important work as HTML because browser autosave can be lost, keep processing local/offline, and expect initial HTML loading/detection preparation to take time. A native details section holds optional practical controls and saving tips, closed initially. About this app groups the configured version, the license name and the UTC build time. The builder embeds the full license in the disclosure before any detection assets are decoded. Copy version info includes the source revision when available. The readable build sets the packaging label to `readable`. After writing the unchanged payload, the self-extracting loader sets the live document’s label to `self-extract`. This works after renaming the file and keeps paths out of the clipboard.

The header reserves non-shrinking space for language/Help actions, while the app title can truncate at narrow widths. Only modal Help locks document scrolling through `html:has(#helpDlg:modal)` and `body:has(#helpDlg:modal)`; closing it releases the lock without saved scroll state. The Help shell alone uses a flex-column layout when open: its header does not shrink and its body has min-height: 0 and owns the remaining scroll area. This avoids separate viewport-height calculations clipping the body. Native focus/Escape behavior is unchanged. The footer is hidden at 820 CSS px and below. About this app remains available at every width. Shared backdrop handlers ignore descendant targets before checking the dialog rectangle, including zero-coordinate keyboard clicks from the About this app summary.

`node --test scripts/test-help-header.cjs` exercises the actual binding code and CSS contracts without a browser. The repository aggregate applies it to source, readable, root-alias, and unpacked self-extract variants. The Pages workflow runs `python scripts/test-browser-smoke.py --help-only` before deploying. The full release suite includes the same offline Chromium checks for both HTML variants, including keyboard focus, license scrolling, copy and fallback text, and the 820/821 px boundary.

## Type-dialog focus

Name commits normalize the same input; visibility changes refresh the same eye button's label and icon. Neither operation rebuilds `catList` or schedules a focus repair. `renderAll()` continues to refresh counts, overlays, and summaries outside the dialog. This preserves the browser's Tab destination and existing focus ownership. Adding and deleting types retain their existing rebuilding behavior.

`node --test scripts/test-type-dialog-focus.cjs` runs the production handlers, history, and render dispatcher with a small DOM/focus model. It covers both name rows, forward/reverse Tab candidates around blur/change, repeated bilingual Hide/Show, newer focus/modal ownership, and unchanged count/data/history semantics. Native event ordering and viewport/scroll reachability still require browser verification.

## Paired dialog return focus

Only Types and Export use `showPairedDialog` around native `showModal()`. The close handler records the actual desktop/mobile launcher and checks the current viewport at close time. If that launcher is non-rendered or wholly offscreen, its visible, enabled peer may receive normal focus, allowing the browser to reveal it. The fallback runs only if focus is still on that launcher, BODY, or a descendant of the now-closed dialog. It skips reopened dialogs, another modal, meaningful unrelated focus, non-paired Types launchers, and visible original launchers. There is no focus trap, resize handler, delayed focus callback, or change to Display/history/export data behavior.

`node --test scripts/test-dialog-return-focus.cjs` exercises the production Types/Export opening and shared dismissal bindings with modeled native close restoration. It covers both breakpoint directions, closed-dialog/BODY ownership, ordinary returns, unavailable peers, newer focus/modals, reopen ordering, and unchanged export setup. Both focus suites join the source/readable/root-alias/self-extract check matrix; actual browser event/viewport behavior remains a separate gate.

## Counting state correctness

Lightweight history restoration schedules autosave after restoring project fields. Correction reset records history before clearing completion and restoring default adjustments. Exported viewer navigation separates requested and committed indices: a generation token guards decode success, failure, and deferred thumbnail scrolling. Image, marker ownership, and metadata commit together. Failed navigation retains the previous committed state and exposes a localized status; initial failure leaves current-JPEG download disabled.

`node --test scripts/test-counting-correctness.cjs` executes actual history/reset functions and generated-viewer navigation with controlled decode promises, including out-of-order success, stale failure, latest failure, and recovery. The repository check includes all four artifact variants.

Pinned references are optional category metadata in schema 4. Normalization validates and preserves them, and draft/viewer serialization includes them unchanged. History shallow-copies categories while sharing immutable references to avoid duplicating image data on each marker edit. Saving new or changed examples replaces the entire field in one undoable transaction. Closing the example editor preserves the saved field; detection runs capture source/reference identities before asynchronous work.

### Example photo manager

The workspace gallery groups examples by existing category ID. Browsing, crop mode, the expanded view, file selections and the editor’s current page are transient. A picker request checks the dialog, project, target, category and reference after each asynchronous load. Device photos pass through `fileToRecord()` sequentially and become reduced snapshots without joining the target list. A new category is admitted only with its first valid batch.

A single schema-4 `detectionReference` remains the input to inference. A single saved photo is its own prompt. With multiple photos, `sources` contains the flat ordered source records and their own boxes, while the top-level PNG and boxes describe a composed sheet. Both use normalized coordinates in 640 × 640 snapshots. Optional `frame` describes the photo area without padding for preview. Old references are treated as one source, including legacy sheets. Recomposition always samples the retained sources, avoiding repeated resizing of earlier sheets. If every source has the same PNG data URL, combine the original boxes on that snapshot. Otherwise the stored grid and exclusions include up to half the box dimensions of context on each side. For positive inference on a two-column grid (2–4 boxes), use up to 75% per side. Clip at the snapshot edges. Keep the scale at or below 1 and mark only the transformed object rectangle. The first request of each run rebuilds the image and matching masks together for multi-source work, including older combined prompts, without rewriting project data.

The editor retains a box draft for each page. A save validates the resulting reference and candidate project before recording one history entry and scheduling autosave. Removing the last box on a page drops that source. One remaining source doubles as the prompt again. Removing the last example in the gallery removes only the category’s reference.

### Temporary example alignment

The reference pass predicts 8,400 rectangles independently of the class prompt. The Worker uses those rectangles only for positive examples. It ignores scores from the empty prompt. For each example at least 24 model pixels on both axes, clip proposals to the known image frame, limit each edge displacement to 23.5% of the corresponding side, and require IoU ≥ 0.55. Only 4–256 qualifying proposals enter the pairwise search.

Support sums the excess IoU above 0.8 with neighboring proposals. Keep the original box if a competing peak has at least 90% of the best support and IoU below 0.7 with that peak. Take median edges among neighbors with IoU ≥ 0.81 to the peak, requiring four votes and at least a quarter of the candidates. Ignore adjustments whose IoU with the original exceeds 0.88. These thresholds are heuristics.

For exactly four positive examples, a second geometric search uses the same proposals. It considers only boxes left unchanged by the first search and at least 48 model pixels wide and tall. Four proposals at IoU ≥ 0.79 with the drawn box prevent a smaller part such as the hole in a nut from taking its place. Inner candidates must be at least 24 pixels on both axes, 42–93% of the drawn dimensions and at most 74% of its area. Require at least 98% containment and a center offset of at most 11% per axis.

Use 5–200 candidates and the same median method with a support threshold of 0.78. Reject a rival with at least 80% of peak support at IoU below 0.65. Require at least five votes and one third of the candidates at IoU ≥ 0.80 to the peak. Clip the median rectangle to the example and frame. At least two boxes must have inner rectangles covering at least 27% of the original area and at most 83% of each original dimension. Adjust those boxes alone unless all four have supported inner rectangles, in which case use all four. Otherwise preserve ordinary alignment.

Run the normal mask rasterizer on the result. A different 80 × 80 mask triggers one extra reference pass on the same pixels. Cache only the final embedding after success. Exclusions and temporary missed-item prompts bypass alignment. No derived geometry enters the editor or saved work. See [accuracy measurements](DETECTION_ACCURACY.md) for the trade-offs.

### Main-screen sequential detection

`QUICK:CORE` owns captured project/category/reference/model/source identities, append/replace mode and a single lazy history transaction. `QUICK:RUNNER` owns one transient `run.inferenceRuntime` per main-screen run. Its first valid photo transfers the model/WASM bytes and pinned-reference bitmap, creates a Worker/session, and computes the reference prompt once. Later photos transfer only their target bitmap and use that prompt with the captured settings. Request IDs pair responses with the pending photo; old responses cannot commit to the next one. Bad target decodes can be skipped, while runtime/output errors stop the run. Finish, cancellation, stale ownership and page navigation terminate the Worker, reject pending work, close untransferred bitmaps, revoke module URLs and drop runtime state. The next run starts fresh. `QUICK:UI` exposes progress/cancellation outside the inert editor, mobile bar and toast, and reports total elapsed duration including preparation when the run ends. Automatic detections create `needsReview:false, autoReplaceable:true` rectangles on the main photo. Pending `addFiles` calls block starts so a delayed import cannot erase a run’s Undo history. Cancellation synchronously invalidates the run, rejects pending inference and guards late asset/bitmap/result callbacks.

Replacement retains every marker except the captured category's explicitly eligible `autoReplaceable === true && needsReview === false` markers whose centers lie inside the photo's detection region (or full image when unset). Inference and complete-output validation precede removal; duplicate filtering uses the retained markers. Each photo commits marker changes and its detection record atomically. A change to its markers reopens completion. Valid zero results still commit; malformed/failed/cancelled results do not. Truncated replacement results are rejected. The first committed photo opens the run's only history entry; Stop preserves earlier commits and one Undo restores them all.

Optional schema-4 `image.detectionChecks` stores one `{categoryId, detectedAt, reviewed}` record per category. Every successful quick result refreshes its record with `reviewed:true` (no pending review), including zero or duplicate-only output. Normalization migrates old automatic flags with explicit `autoPending:true` provenance to unflagged, replaceable rectangles. It clears legacy photo-level review checks while keeping their timestamps and preserves user-set marker flags. History copies the mutable checks; draft and viewer serialization preserve them. Category deletion removes matching checks and protects reassigned markers. Reports, elapsed duration, reference embeddings and selected rerun mode remain transient; model/runtime assets, schema 4 and storage identifiers are unchanged.

`photoStatus(image)` gives manually flagged markers priority over completion. Other photos with markers or detection history are in progress. The header, thumbnails, filters and summary share these rules.

`markImageReviewed()` clears the flagged markers on the current photo and marks its checks reviewed in one `pushHistory()` transaction. It preserves completion and other photos. The review strip's `reviewNext` uses `toggleComplete()`, which refuses unresolved reviews and protects automatic markers from replacement. It follows the same filtered neighbor as the right arrow, with no wraparound. The last match stays selected. Pending navigation rechecks the filter generation, project, completion and history entry after decoding. Undoing completion, another edit or a newer photo switch invalidates the pending jump. Completion and review clearing autosave through `touch()` and are blocked during inference; no-op review does not discard redo. Committed marker moves/resizes/type changes/review toggles delete eligibility, whereas cancelled pointer edits preserve it. Reference saves call the full render path to synchronize the editor, detection actions and history controls.

Pinned-reference editing uses `autoState.referenceEdit` as a transient owner/reference/image record and copies example boxes into the existing drawing buffer. The saved reference remains immutable until Save; snapshot coordinates use rotation zero, separate from the target. Closing/cancelling clears the edit identity so late image decoding cannot reopen it. Save reuses each original snapshot, recomposes multi-photo prompts, validates the reference/project and makes one history entry. Starting a fresh source on the current photo is a separate pending replacement, committed only after validation; close/cancel keeps the previous reference. Save helpers return success, including unchanged valid drafts, so their caller can safely close and optionally continue to detection.

Example selection and manipulation are transient dialog state shared by unpinned examples and pinned-reference drafts. Add resolves a release within three CSS pixels as a tap. Tapping inside a box selects it and enters Edit. A longer drag can create an overlapping box. Only Edit enables corner hit targets. The local box count controls the tools, while the draft count across sources controls saving. The saved count in append mode contributes to the limit without making an empty draft savable. A selected box exposes four corner handles and displayed-image percentage bounds; the existing display/original coordinate transforms also apply to moves, resizes and numeric updates. Pinned drafts use the saved snapshot at rotation zero. Unchanged numeric fields recover the exact stored bounds instead of reusing their six-decimal percentage display. Position edits preserve dimensions within the display-rounding tolerance (1e-8 normalized), with the same small edge correction to remain in bounds; the minimum-size rule is not relaxed. Selection alone does not invalidate example geometry or change count data.

Pointer edits stage geometry until a valid release. Cancellation, lost capture or another pointer abandons the staged edit, and late events cannot commit it. Committed example gestures update only the draft while keeping the saved reference immutable. Save validates the complete draft, replaces the reference once and creates one history entry; unchanged saves, discard and close do not create history. Local examples, mode, selection and gesture state are not serialized. The model/runtime assets, dependencies, schema-4 reference representation and storage identifiers remain unchanged.

The example preview has a transient 1–8× viewport transform shared by image/overlay rendering and pointer-to-source mapping. Pinch zoom anchors the image under the moving gesture center, two-finger translation pans, and the hand button toggles one-pointer panning while zoomed. The adjacent −/+ controls step by a factor of 1.5. Activating the percentage or pressing 0 on the canvas restores 1× with the current tool preserved. Corner handles use CSS dimensions independent of zoom. Box geometry and numeric bounds remain normalized source-image values, including rotated targets and rotation-zero reference snapshots.

When a second pointer arrives, the pending box edit is discarded while selection survives. The view gesture owns the participating pointers, and remaining/late releases cannot become an edit commit. Source and modal transitions, entering/saving/discarding reference editing, saving or replacing examples reset zoom/pan. Choosing Add or Edit exits pan mode and preserves the viewport. View changes create no history, do not invalidate the saved PNG or inference geometry, and are absent from draft/viewer serialization.

## Review mode and selected-marker deletion

Detection preserves the current counting tool. Tapping a visible number opens that marker's editing controls, including the entry to bulk selection. In bulk selection, Multiple distinguishes taps from one-pointer panning. Range stages an additive selection rectangle and tests each visible marker's displayed center through the image/view transform. Both hide the individual marker popover and highlight the selection without resize handles.

Review submode, selected IDs, project/photo ownership and unfinished gestures are transient UI state. Selection changes create no history or autosave. Pointer cancellation, lost capture and pinch abandon a pending range without committing its preview; late events cannot select or edit markers. Project/photo and mode transitions clear selection, visibility/removal prunes it, and history restoration and detection boundaries invalidate it. Every selection/delete action rechecks ownership and visibility so hidden, removed or other-photo IDs cannot be acted on.

Bulk deletion resolves the eligible selected markers in the current photo before opening one history transaction. It removes only those IDs, sets that photo incomplete and schedules autosave; other markers, other photos and detection checks are preserved. A toast offers Undo for the whole deletion. Empty/stale selection is a no-op. History restores the deleted markers and prior completion together, but does not restore transient selection.

Main-screen detection keeps the selected tool and reveals the mobile photo after a successful or partially successful run. Owner checks prevent a finished or cancelled old run from changing a replacement project's mode. No selection fields enter project serialization, schema 4, drafts, viewer HTML or CSV; model assets and inference behavior are unchanged.

## Photo-status filtering

The editor's photo filter is transient UI state associated with the live project, separate from its serialized fields and lightweight history. New/opened/restored projects start at All. Same-project edits, Undo/Redo, photo additions/removals and language changes retain the selection while deriving fresh matches. Filter changes do not call history or autosave and do not alter project timestamps or counts. Schema 4, draft/viewer data, model assets and storage identifiers are unchanged.

The native select sits directly above the thumbnail strip. Its option counts and matching/total display derive from the full image list through `photoStatus(image)`, using the same review-before-completion precedence as the current-photo bar and summary. The thumbnail renderer includes only matching images in project order. The canvas retains its current photo when it is excluded and displays a notice; zero matches display an empty state with a reset-to-All action.

Previous/Next and Left/Right resolve matching neighbors relative to the current photo's position in the full list. They do not wrap; an excluded current photo uses the nearest match on the requested side. Native form-control keyboard handling takes precedence over photo shortcuts. Filter changes and project replacement invalidate pending filtered navigation, and asynchronous decode completion rechecks current ownership before committing. Decode failures retain the previous displayed photo. Filtering or a status refresh never initiates an automatic photo switch.

Filtering controls the editor thumbnails, ordinary navigation and Detect list. Summary totals, saved work, export, Detect all photos and Next incomplete use the whole project. A filter does not enter saved work or the viewer.


### Editor and report polish (dev.22)

Finished detection reports move into Detection; active progress and Stop remain outside the inert workspace. Project display/storage disclosures share padding and SVG chevrons.
