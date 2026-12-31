# APP_SPEC.md — Image Counter EX / 画像カウンター EX

Users can append examples from the current photo to a selected type directly beside Count automatically. Save combines the examples into one 640 × 640 visual prompt (up to 20 boxes) with a single undo step. Use the original snapshot and all its boxes when the saved pixels match across registrations. For different photos retain context around each marked object, keep that context outside the prompt mask and avoid enlarging the crops. Rebuild prompts from retained sources at inference even for previously saved work.

For positive detection, keep up to 75% of the drawn width and height as surrounding context on each side of a two-column sheet (2–4 examples). Keep half on denser sheets. Use local agreement between predicted rectangles on the reference image to refine the temporary mask. Skip tiny boxes, ambiguous matches and minor changes. Repeat reference encoding at most once, only for a changed grid mask, and reuse the resulting embedding across tiles and photos. The same rule applies to previews, accuracy checks and proposed positive examples. Do not modify saved boxes, thumbnails, example sets, history, exclusion prompts or temporary missed-item boxes. Add no new settings or detection effects.

With exactly four positive examples, also check for excess margin inside boxes left unchanged by ordinary alignment. Require a single supported inner object in at least two boxes with clear evidence of excess space. Keep a box with a well-supported original outline. When all four have inner candidates, the two clear matches can support adjusting the other two as well. Keep the existing pass budget and all other example counts unchanged.

In phone portrait, counting modes sit below the canvas. Keep the entire fitted photo tappable. Type and note controls reserve space outside it. A read-only comparison after detection shows all numbered markers regardless of workspace visibility. Its slider supports keyboard input. On manual addition, deletion, Undo and Redo, retain the photo position, zoom and live comparison for the current photo and detected type. Invalidate the run-specific Undo after a later change, not the whole review area. On phones, group secondary detection and example controls in a disclosure and keep them reachable without scrolling the photo.

The photo counting button reads “Box an example to count” for a type without saved examples and “Count automatically” once examples are saved.

The workspace shows saved example crops for the active type. View all opens the project’s example manager even before the first registration. Show thumbnails, totals and an Add action for each counting type, a source preview with the selected box, crop and expanded views, previous/next, edit and delete. Reuse the project’s type management. Browsing must not change counts or the active counting type.

- Add examples from a project photo or multiple local images to a chosen or new type. Local example files do not become counting targets. Start with adjustable boxes and retain draft edits while switching photos. Validate and save the whole batch including any new type in a single history step. Cancel, invalid input, over-limit batches and stale decoding leave the project unchanged. Keep the existing quick on-photo workflow.
- Each type accepts up to 20 boxes in total. Keep a single 640 × 640 PNG prompt for inference and preserve each contributing 640 × 640 source snapshot and its boxes when combining photos. Rebuild from these sources on edit, append or deletion. Existing schema-4 references without separate sources display their saved snapshot, including any previously composed sheet. Source names and full reduced snapshots, including areas outside the boxes, stay in drafts and saved HTML.
- Removing the last example clears only the reference. Keep the type, markers and counts. Verify Undo/Redo, restored work, per-source edits, multi-file cancellation, both languages and narrow-screen and keyboard access.

On short landscape phone screens, counting controls scroll independently to the right of the canvas; opening the inspector uses that same side.

## 1. Product identity

- **Name:** Image Counter EX / 画像カウンター EX
- **Version:** 2.2.0
- **Repository:** `ttomohisa/htmlapps-image-counter-ex`
- **Distribution:** `dist/index.html`, `dist/index.self-extract.html`, and the tracked readable alias `image-counter.html`
- **Purpose:** Count objects in photos manually or with local automatic detection, without uploads.
- **Primary users:** People doing inventory, part counting, inspection, field surveys, photo-based checks, and any task where double-counting or losing the current position is a problem.

## 2. Product principles

1. **Manual counting first.** Automatic detections enter the count immediately. Users can flag individual markers for later review.
2. **Local-first.** Images, markers, notes, drafts, and exports stay in the browser. Runtime network access is blocked with `connect-src 'none'`.
3. **Fast repetitive work.** Undo/Redo, category switching, current-category emphasis, and mobile controls must remain reachable while counting.
4. **Editable source data, read-only sharing.** The main app edits projects. Exported viewer HTML is read-only, but can be imported back into the main app to resume editing.
5. **Single HTML.** The normal and self-extracting builds must work as self-contained browser apps.

## 3. Core workflow

1. Add one or more images, or open the camera.
2. Tap an unmarked object to count it, or choose the box counting method.
3. Choose the marker type currently being counted.
4. Place point markers by tapping/clicking, or rectangle markers by dragging around an object.
5. Tap a number to select its marker. Enter multiple or range selection from the selected marker.
6. Move the marker, resize its box, change type, delete it or flag it for later review.
7. Correct image visibility if needed with brightness, contrast, grayscale, and 90° rotation. The original image data remains unchanged.
8. Navigate with the photo arrows and thumbnail list. Set or clear completion independently using the control in the photo header.
9. Review project-wide totals and per-type totals in **Project**.
10. Save work HTML to continue editing, or export a result ZIP with CSV and optional numbered JPEGs. Open work from the start screen or the project’s work data settings.

## 4. Functional requirements

### Images and camera

- Accept one or multiple image files. Preserve recognized embedded raster formats unchanged. For a browser-decodable format such as SVG that is not permitted in saved projects, convert the selected image locally to PNG before adding it; preserve the original filename, format and byte-size metadata.
- Validate positive safe intrinsic dimensions and the converted payload. New rasterization is limited to 20 megapixels and 16,384 pixels per axis; reject failed or oversized conversions without adding a partial image record. Validate the candidate project against the same image-plus-metadata budget used for saved work before inserting each photo.
- Maximum 30 images per project.
- Maximum 35 MiB per input/stored image and 220 MiB per in-memory project, including embedded images and metadata.
- Support drag-and-drop and clipboard image paste on desktop.
- Support live camera capture through `getUserMedia()` when available.
- Closing the camera dialog or leaving the page invalidates pending camera starts and stops tracks; late results cannot restart capture. Playback errors also release the acquired stream.
- Show a post-capture review with **Retake**, **Use this photo**, and **Use & capture next** before adding a camera image.
- Fall back to the device camera/file input when live camera access is unavailable.

### Marker modes

- **Point:** one tap/click creates one count.
- **Rectangle:** one drag creates one count and stores normalized `x`, `y`, `w`, and `h`.
- **Review:** selects existing visible markers without adding counts or changing their geometry. In single/multiple selection, dragging pans the image; range selection uses a drag to select markers.
- **Move:** pans the image without adding counts.
- New markers must not immediately open editing controls.
- Selecting one existing marker in a Point/Rectangle editing mode shows type-change, needs-review, and delete controls. Review's **Single** selection shows **Edit** and the needs-review toggle; type-change and single-marker delete controls stay hidden. **Multiple** and **Range** hide the whole popover, even with one selected marker.
- Needs-review is an independent boolean flag on a marker; it must not alter marker type, numbering, or count.
- Flagged point and rectangle markers show a small amber `!` badge and can be unflagged from the same contextual control.
- Existing point and rectangle markers can be moved in Point/Rectangle editing modes. Review requires the explicit **Edit** action, which keeps the selected marker and chooses Point or Rectangle to match its shape.
- Selected rectangles show four resize handles in an editing mode; Review does not expose geometry handles.
- A cancelled pointer action discards a pending point/rectangle or restores the moved/resized marker geometry and prior completion state. It must not add history, clear redo, update the project timestamp, or schedule an autosave. Starting a two-pointer pinch abandons an in-progress marker edit in the same way; extra pointers and late cancelled-pointer events cannot commit it.
- The most recently added marker is visually emphasized briefly.
- Marker numbering is **per marker type**, while project/image totals remain independent.

### Review selection and bulk deletion

- Select an existing marker directly in the counting workspace. From its actions, start Multiple or Range selection. Blank taps during multiple selection do not add counts.
- Range selection adds visible markers whose displayed center lies within the dragged rectangle, including point markers and rectangle centers. Reuse the canvas view transform so selection follows rotation, zoom and pan. Hidden markers and hidden types cannot enter the selection.
- Show individual marker controls for movement, type, review flag and deletion. Show selection count, Clear and Delete in multiple selection. Disable bulk deletion for an empty selection.
- Range selection is pending until release. Pointer cancellation, lost capture or a second pointer abandons the unfinished selection without changing the prior selection, marker data, completion, history, redo or autosave. Pinch/two-finger pan remains available; surviving and late events cannot commit an abandoned selection.
- Selection is temporary UI state, scoped to the current project and photo. Clear or prune it on project/photo replacement, mode changes, marker/type hiding or removal, history restoration and detection transitions. Never let a selected ID from another photo, a hidden marker or a stale gesture be deleted.
- Delete only the selected eligible markers in the current photo, in one history transaction and one autosave request. Set that photo's completion to false; preserve every other marker, photo and detection check. Provide immediate Undo without a confirmation dialog. Undo/Redo restores the entire deletion and completion change together. An empty or stale selection does not add history or discard redo.
- Keep the selected counting tool after detection. On phones reveal the photo when at least one result was committed. Failed or cancelled work with no successful photo must not cause a stale transition in another project.
- Review mode, submode, selected IDs and range geometry are not stored in projects, drafts, viewer HTML or CSV. Schema, model assets, thresholds and detection algorithms remain unchanged.

### Types and visibility

- The first type uses `#d15c52` by default.
- Types are switchable directly from the dock below the canvas.
- Desktop numeric keys `1`–`9` select the corresponding type.
- Users can add, rename, recolor, hide/show, and delete types.
- Committing a type name normalizes the existing input without replacing dialog controls, preserving forward/reverse Tab navigation. Hide/Show updates its existing button and translated label/icon without taking focus from another control or dialog.
- Each type has its own marker visibility toggle.
- A global marker visibility toggle hides/shows all marker overlays without deleting data.
- Marker numbers can be shown/hidden.
- Marker size and opacity are configurable.

### Image correction

- Brightness.
- Contrast.
- Grayscale amount.
- 90° left/right rotation.
- Reset corrections. Resetting reopens a completed image; Undo/Redo restores corrections and completion together.
- Corrections are non-destructive and must be preserved in drafts, viewer HTML, JPEG export, and CSV metadata.

### Multi-image project

- Show image thumbnails with per-image count, review-marker count and derived photo status: Not started, In progress, Needs review or Complete.
- Preserve capture-time metadata: prefer JPEG EXIF DateTimeOriginal/DateTimeDigitized, fall back to the source file timestamp, and use the actual capture time for in-app camera photos.
- Allow Left/Right arrow keys to move to the previous/next matching image when focus is outside form controls, editable fields and modal dialogs. Preserve native keyboard behavior in the photo filter select.
- Navigate previous/next through the filtered image list and jump directly to a visible thumbnail.
- Complete or reopen the current photo independently in its header. User-set review flags must be resolved first. Navigation and completion have separate controls.
- Provide **Next incomplete** navigation.
- Editing a completed image makes it in-progress again when count data or image correction changes.
- Show project-wide total marker count, completed image count, needs-review marker count, per-type totals and the number of photos in each status.
- Manual review flags block ordinary photo completion until cleared. Detection alone does not create a flag or block completion.

### Photo-status filter

- Place a native select labelled **写真の絞り込み / Filter photos** immediately above the thumbnail strip in the **Photos** inspector, with **All**, **Not started**, **In progress**, **Needs review** and **Complete** choices. Each option shows its photo count from the full project using the existing `photoStatus(image)` rules, including review flags on hidden markers and other types.
- Show the matching-photo count against the total and **すべて表示 / Show all** to reset to All. When no photos match, show **条件に合う写真がありません / No photos match** while keeping the filter and reset reachable.
- Filtering changes the thumbnail list only; keep the current photo on the canvas even when it no longer matches, with an explicit notice. Filter changes, review/completion changes, edits and Undo/Redo must not automatically navigate away from that photo.
- Previous/Next and Left/Right move only through matching photos in project order without wrapping. If the current photo is excluded, use the nearest matching photo before/after its project position. Disable a direction when no match exists there; both directions are unavailable for an empty result.
- Keep the selected filter as temporary UI state for the live project. Preserve it across same-project edits, status changes, photo additions/removals, Undo/Redo and language changes. Reset to All when a new project, opened work or restored draft is accepted, and after page reload. Failed or cancelled replacement leaves the active filter intact.
- Changing or resetting the filter must not edit project data, counts, completion, history, redo, timestamps or autosave. Do not serialize it in schema 4, drafts, saved work/viewer HTML or CSV.
- Summaries, exports, Detect all photos and Next incomplete retain their full-project scope.
- Guard pending filtered navigation against filter changes, project replacement and stale image decoding. Only a still-current request may commit the photo and its data; a failed decode keeps the previously displayed photo and allows retry.

### Sensitivity preview for the current photo

- Keep direct counting available. Once the active type has examples, offer a separate preview from the photo and the Detection panel. Choose any registered type in the preview. Keep the photo, controls and Add/Cancel actions together on phones.
- Use the existing offline model, saved area and optional High accuracy. Filter scores immediately as the slider moves from 0 to 100. Show static outlines and text only, with no scan, flash, fade or entrance animation. Provide zoom, pan, pinch, fit and a visibility toggle.
- Separate matches already counted from available boxes and manual exclusions. A tap toggles exclusion and Restore excluded clears it. Keep choices while filtering. Exclude hidden types and manual points from duplicate additions too.
- Add applies only the selected type's eligible boxes and saves its integer `detectionSensitivity` for subsequent direct runs in the same work. Preserve existing markers even in quick Replace mode. Treat the update as one undoable action. Disable Add at zero. Dismissal or an outdated source discards pending changes.
- Preserve this optional 0–100 setting in drafts and saved work HTML. Reject malformed levels. Keep candidates, exclusions, embeddings and High accuracy transient.

### Find missed items on the current photo

- Open from a detection result or the Detection panel for the active type, including a type without saved examples. Keep the workflow local to this photo. Show existing marks, the saved detection area and the count for this type.
- Support one to three temporary examples with drag, tap or keyboard. Allow removal and clearing. Reject invalid boxes, centers outside the saved region and duplicates of existing marks or other examples. Keep the photo and actions accessible on narrow screens.
- Use these temporary examples for the positive scan. Apply the current accuracy mode and any saved exclusions for the type. Review new matches as static boxes and thumbnails. Allow exclusion, restoration and immediate sensitivity filtering starting at 50. Editing the examples invalidates old scores. Cancelling or changing the source must leave the work unchanged.
- Add counts each marked example once as a manual rectangle plus the selected new matches. Allow the examples alone when there are no new matches. Preserve every existing mark even in Replace mode. Keep the type’s saved examples and sensitivity unchanged and support one-step Undo/Redo for the entire addition.

### Reusable example sets

- Open Example sets from Saved examples. Capture the displayed type and its active sensitivity, exclusion examples, strength and Off state. Include only reduced example sources, filenames and settings. Explain that entire reduced photos are included. Do not copy work photos, notes, counts, per-photo regions, completion status or history.
- Save named copies in this browser independently of the project draft. Offer local file export and import, including when browser storage is unavailable. Confirm deletion of a browser copy. Never delete applied examples with a library record.
- Before applying, show the examples and destination. Allow a new type or confirm replacement of existing detection settings. Validate all sources and the resulting project. One Undo restores the prior state. No implicit detection. Never commit cancelled or stale reads.
- Cloudflare hosts one self-contained CPU editor in `cloudflare-dist/`. Enforce a hard site limit of 25,000,000 bytes before transport compression. Keep both standard release variants. Retain the existing AGPL source and license disclosures. Exclude paid-only and research-only models and runtimes.

### Correct results and reuse examples by type

- Open from the result, the Detection panel or the reviewed missed-item draft. Carry over the draft and its selected suggestions. Keep the original Add action temporary.
- Permit up to three new manual boxes and three exclusions per correction. Accept only current-type, in-region, unedited, unflagged automatic rectangles or pending suggestions. Apply the missed-item geometry, keyboard, gesture, duplicate and cancellation rules. Preserve all other markers.
- Allow independent reuse of additions and exclusions, both selected initially. With neither selected, allow a local correction without comparison or settings changes. Require a positive example to register exclusions. Cap each set at 20 examples per type, including previous ones.
- Before saving examples, compare the existing and proposed prompts with the built-in model on the next photo in project order, falling back to the same photo. Use its area and the same sensitivity and accuracy in both runs. Compare candidate matches independently of existing marks. Show static Before, After and Changes views with counts and crops. Warn when exclusions remove every positive candidate.
- Allow Low, Medium and High strength. Reuse inference results when toggling examples, strength and view. Apply saved exclusions to this type in single, list, all-photo, sensitivity and missed-item detection. Expose saved exclusion examples, strength and Clear all in Detection.
- At High exclusion strength only, compare colors and relative size when at least three confident matches form a consistent group and all exclusion colors differ clearly from the positive examples. Protect similar items within the Medium result and remove only distinct, lower-confidence outliers. Fall back to the original score rule without enough evidence. Use identical decisions across direct counting, comparison, preview and accuracy checks. Never persist color profiles or add model runs. Verify sensitivity prefixes, tile and region coordinates, example reuse, and ambiguous colors.

- Save the corrected source photo and checked example sets in one undoable edit. Never write comparison results to other photos. Leave data untouched on cancel, failure, invalid data or stale work. Preserve settings in drafts and work HTML. Support older projects without exclusions.
- Test both release variants with real offline inference, mobile touch, keyboard input, interrupted comparison, subsequent scans, undo/redo and work export. Reject malformed imported strength values and example records.

### Accuracy check and suggested settings

- Show one entry in Detection when the active type has saved examples. Keep the counting canvas unchanged. Select complete photos without pending reviews, initially up to three with marks of this type, preferring the active photo. Allow negative photos alongside at least one in-area mark. Explain how to start if no photos qualify.
- Wait for Check. Run the built-in model locally with the saved examples, each photo’s detection area and the current high accuracy mode. Treat selected marks as labels. Ignore existing marks during proposal suppression. Require complete, valid results for every selection. Cancel or close without changes.
- Compare fresh predictions to in-area labels of the active type one-to-one. A point must lie inside a predicted rectangle. A rectangle requires intersection over union of at least 0.5. Maximize matches. Count unmatched labels as misses and unmatched predictions as false positives.
- Minimize total misses plus false positives across sensitivity 0–100 and, only with exclusion examples, Off, Low, Medium and High. Prefer fewer misses, then closer sensitivity, then closer strength. Use the current quick threshold for comparison.
- Show static errors by default. Support photo selection, zoom, overlay visibility, inspecting a location, before/after counts, manual tuning and restoring the suggestion without new inference. Explain the selection-specific estimate and preserve phone access to the photo and Apply.
- Apply alone persists the active type’s settings as one undoable action. Preserve marks, review status, completion, examples and other types. Off bypasses exclusion while keeping examples in drafts and work HTML. Reject non-boolean disabled flags. Never save temporary results.

### Scoped detection (introduced in 1.1.0-dev.14)

- **Detect list (N)** beside the photo filter captures the ordered `matchingPhotos()` snapshot at start. Status changes during detection must not shrink or extend that run. Disable it without matching photos or a pinned reference, and during processing/import. **Detect all photos** still covers every project photo. Both retain the same Worker, Stop, review semantics and single run-level Undo transaction as Detect this photo.
- Each photo optionally stores one normalized `detectionRegion:{x,y,w,h}` rectangle in original-image coordinates; absence means full image. A target-photo editor supports drawing and numeric bounds, clearing to full image, Save and Cancel, with rotated display coordinates mapped through the existing view transform. Outside-region dimming must not change image pixels. Keyboard and touch cancellation must leave unfinished geometry uncommitted.
- Save or clear a changed region in one undoable, autosaved transaction and reopen completion without changing existing markers. Cancel, abandoned gestures and unchanged saves must not add history or discard redo. Guard editor ownership across photo/project replacement.
- Crop the original decoded pixels to each saved region before resizing for inference. Without a region use the full frame. Validate each raw output and remap boxes into normalized original-photo coordinates. Accept only centers inside the exact region, including its boundary. Pinned examples keep their separate saved-source coordinates.
- Offer **High accuracy** in the Detection panel, off by default and transient. Capture it once for any run. Scan the whole target area plus four overlapping quadrants sequentially with one model session and prompt. Skip subdivision for areas at most two pixels wide or tall. Show pass progress. Reject boxes touching internal cuts. Correct a short box near a cut only when a matching intact box is available across that cut. Preserve its score and apply the same correction to both prompts and previews. Merge overlapping predictions in the original frame, then apply the existing marker protections. Commit only complete photos. Reject replacement if any pass or the merged result was truncated.
- Replace unedited detections removes only otherwise eligible markers whose centers are inside the region. Preserve eligible markers outside it and all existing protections for manual, reviewed, edited, other-type and legacy markers. Invalid, cancelled or incomplete results must not remove markers.
- Persist and strictly validate optional finite, positive-size, in-bounds regions in drafts and saved work HTML, including compressed image round trips. Reject malformed regions before replacing work. Older projects default to full-image detection. Keep schema 4, model and runtime dependencies unchanged. Project totals and CSV/JPEG exports include every marker, irrespective of filter or region.

### Undo / Redo

Undo and redo must cover detection-region changes, marker creation, single/bulk deletion, movement, rectangle resize, type changes, visibility/display changes where appropriate, image completion, and supported image correction changes. Review selection alone does not create history.

Undo/Redo must schedule autosave of the restored state, just like direct edits. Empty history stacks do not schedule a save.

### Local draft and storage

- Auto-save project state in IndexedDB. Label this as storage in the current browser/page, separate from a portable HTML work file. Explain that browser-data removal or changing devices can lose access to this copy.
- The previous-work offer belongs to the start screen. Accepting photos, a sample, viewer HTML, or a restored draft retires it; cancelled selection, malformed imports, and initial-image decode failures leave the previous work available.
- Open work HTML from the start screen or the project’s work data settings. Validate and decode the incoming work, and confirm before replacing the current project.
- Re-render previous-work image/marker counts and timestamps in the selected language.
- Show current project data size, saved draft size, and available browser storage when available.
- Default to compressing the **draft copy only** to WebP to reduce local storage usage.
- Allow draft WebP quality adjustment.
- Capture the project and compression settings for each autosave. A project replacement or newer save invalidates older preparation, cache updates and status/error reporting; an old photo decode must never borrow images from the new project or overwrite its save state.
- Restoring a compressed draft must preserve logical image dimensions, markers, categories, notes, completion state, adjustments and optional detection checks/replacement eligibility.

## 5. Export requirements

### Saved work HTML / read-only viewer

- **Save work (HTML)** is the primary save card. Preserve photos, pinned examples, markers, notes, corrections and review/completion state in the existing schema-4 HTML format. Opening the file directly remains read-only; editing resumes through **Open work** in the app. No model or detection runtime is included in the work file.
- Capture project data and the edited filename at Save, before asynchronous image preparation. Disable duplicate Save requests until completion, and re-enable after success/failure. Compression must use that captured copy and must not consume or modify a newer project’s image cache.
- One self-contained HTML file.
- Optional WebP compression for embedded viewer photos with adjustable quality. Pinned reference snapshots remain unchanged. Explain that turning compression off preserves photo detail.
- Read-only presentation optimized for reviewing results, not editing.
- Project total, image count, completed image count, needs-review count, and per-type totals at the top.
- Image thumbnails and image navigation. Rapid navigation commits only the latest decoded image together with its markers and metadata. Decode failures keep the previously displayed image/state, report a localized error, and allow retry or another selection; current JPEG download stays disabled until an image has loaded.
- Structured current-image information: filename, captured time and its source, image dimensions, original format/size, completion status, count, and needs-review count.
- A visually separate Comment card with a comment icon and the image note.
- Previous/Next controls, thumbnails, and Left/Right arrow-key navigation without unexpected vertical page jumps.
- Global marker and number visibility controls.
- Per-type visibility controls.
- Marker numbering remains per type.
- Display image corrections and point/rectangle markers, including needs-review badges.
- Download the current annotated image as JPEG. Show a confirmation dialog before the download starts.
- Download `markers.csv`, `summary.csv`, and all annotated JPEG images as one ZIP. Show a confirmation dialog before the download starts.
- Embed sufficient project JSON so the viewer HTML can be imported by the main app to continue editing.

### CSV + optional JPEG ZIP

- After choosing Export results, native radio buttons offer CSV only or CSV with numbered JPEGs (default). Keep the choice for this page session, independently of saved work.
- Checked preserves the existing ZIP layout, JPEG names and rendering. Unchecked emits exactly `markers.csv` and `summary.csv`, without image decoding, canvas work, JPEG encoding, or viewer compression.
- Both modes use the same CSV serializers, UTF-8 BOM, CRLF rows, escaping, column order, original-image coordinates, and counts, including hidden markers/types. The editable output filename and sanitization are shared.
- Capture the project, display visibility and output filename when ZIP export starts. CSV and annotated JPEGs must use that same snapshot even if the user edits or opens another work while encoding. Export image decoding must not read or overwrite another project's live image cache.
- Exported viewer HTML keeps its existing CSV + JPEG ZIP behavior.

Default ZIP layout (omit the entire `images/` directory for CSV-only):

```text
result.zip
├─ markers.csv
├─ summary.csv
└─ images/
   ├─ 01-counted-....jpg
   ├─ 02-counted-....jpg
   └─ ...
```

`markers.csv` includes at least:

- image index / id / name / completion / note
- captured timestamp and capture-time source (`image_captured_at`, `capture_time_source`)
- original image width / height
- brightness / contrast / grayscale / rotation
- marker id
- marker shape (`point` / `rect`)
- needs-review boolean (`needs_review`)
- global number within the image
- number within the marker type
- category name / id
- normalized x/y and normalized rectangle width/height
- pixel x/y and rectangle width/height

`summary.csv` contains per-image, per-type, and project-level counts plus `review_count`.

## 6. UI / UX requirements

- Keep the photo editor centered, up to 1200 px wide. Show Photos, Detection and Summary in a side panel on desktop and landscape phones, and a bottom sheet in phone portrait.
- The photo-position button opens thumbnails. Photos owns filters and management, Detection owns advanced examples and run settings, and Summary owns totals, work data and display settings.
- Show the photo total, position and independent completion together. Counting starts on the canvas. Select point or box with the method selector and tap an existing number to edit it. Place automatic counting with the photo controls.
- Photos places list detection and removal in **List actions**. Detection places sensitivity, rerun behavior and target region under **Detection settings**. Both disclosures start closed.
- Inspector open/selected-panel state is temporary and scoped to the active project. Reset it on accepted project replacement, preserve it across same-project edits and language changes, and omit it from drafts, saved work and exports. Cancel unfinished marker gestures before layout/panel transitions or responsive changes; never recreate the cached canvas/stage or duplicate IDs.
- Keep quick-detection progress and Stop outside inert workspace roots. New controls obey existing processing/import/modal guards. Repair focus only if its previous owner becomes hidden, without taking it from another modal or control; dialog launchers remain reachable after resize. Escape may close the inspector only when a native dialog, editor or input does not own it. Support normal keyboard navigation and panel-selector keys.
- Smartphone usage is a first-class workflow, not a reduced desktop layout.
- Mobile must avoid horizontal page scrolling at 390 px and remain usable from 320 px upward. Type names, including unbroken names up to 40 characters, must wrap within summary rows instead of widening the page.
- Keep mobile Undo and Redo in fixed slots in every mode and panel. Ensure all actions remain reachable at 320 px.
- Keep the photo filter, matching/total count, reset and empty state beside the thumbnail strip in Photos. Keep the excluded-current notice visible in the photo workspace too. Controls and navigation must fit Japanese at 390 px and English at 320 px without page-level horizontal overflow, with visible focus and an accessible select label.
- Keep a collapsible type-switching dock outside the canvas. Show type color/name/count and allow one-tap switching without obscuring the image.
- On smartphone widths, the old duplicate type-switching area below the canvas is hidden; type management remains available from the canvas `+` button and Project, with a bottom-bar shortcut outside Review.
- Type switching is one tap.
- Mobile Undo and Redo keep their first two slots across tools and panels. Photo movement stays in the photo header. The bottom Save control opens the same dialog as desktop Save.
- In phone portrait the inspector is a bottom sheet, and in landscape it occupies the side panel, with Photos / Detection / Summary tabs. Return to photo closes it. Selecting another thumbnail also dismisses it and restores the photo.
- Project groups the current photo name and review actions, totals, work name, collapsed **Display & correction**, and storage. Type totals are expandable. Project text controls have explicit content-sized widths and at least 44 px touch height on phones; do not apply obsolete icon-only widths to them.
- Undo/Redo must be easy to reach on both desktop and mobile.
- Complete or reopen the photo independently in its header. After detection, offer **Done & next** to complete the current photo and move to the next matching photo without wrapping. If none follows, offer **Complete** only. Neither action may clear pending reviews. Both keep the existing history and replacement protections.
- Needs-review state must be visible in the marker, image list/current-image status, and project summary without turning it into a separate marker type.
- Advanced display settings remain discoverable but do not dominate the counting workflow.
- Destructive actions use confirmation where data loss is meaningful; single-marker and selected-marker deletion are immediately undoable.
- Keyboard focus is visible and motion respects `prefers-reduced-motion`.
- Header language and Help controls remain visible and reachable from 320 px upward; the title can truncate while the action controls retain space.
- Help is titled **使い方と注意事項 / How to use & notes**. Initially show three quick-start steps and four short notes covering AI errors/misses and manual review, browser-autosave loss risk and HTML saving, local/offline privacy, and initial loading/preparation time. Practical controls and saving tips stay in a default-collapsed details section. Group version, license and UTC build time in About this app, with an expandable full license and source link. A non-shrinking header and flexible, scrollable body share the dialog height. Native Escape, Close button, backdrop dismissal, and the modal background-scroll lock remain available. Do not restore redundant navigation or implementation-audit prose.
- About this app stays accessible at every width. The footer shows the app version, GNU AGPL v3 and the GitHub repository above 820 CSS px. Keyboard activation of the disclosure keeps Help open.
- The start screen shows a single file panel with photo selection and camera capture, followed by saved-work import. The bottom row shows a small thumbnail of the brass nuts beside the sample button label. Selecting the row opens the pictured photo with zero markers and a second practice image in the photo list. Show the resume offer above the panel when a local draft exists.
- After Types or Export closes across a desktop/mobile layout change, a hidden or wholly offscreen paired opener can yield focus to its visible desktop/mobile counterpart. This applies only while focus remains on the recorded opener, BODY, or inside that now-closed dialog; a reopened dialog, another modal, or unrelated focused control keeps ownership. Other launchers and ordinary native Tab/BODY stops remain unchanged.
- Japanese/English switching updates accessible labels, tooltips, camera preview alternative text, confirmation buttons, and dynamic type controls without changing project values or unfinished type-name input.
- Show an early, readable startup notice while the bundled application is loading and remove it when the app is ready. Explain in Help that the initial single-HTML download includes the model/runtime assets and can take time on slower connections or devices; asset decoding for detection remains lazy.
- The self-extract loader reports **Loading application file → Unpacking locally → Starting** at the corresponding stages. Decode its Base64 payload in chunks with opportunities for the browser to update the loading UI before native gzip expansion. Do not present local unpacking as a model download or claim a measured startup speedup.

## 7. Privacy and network

- No upload server.
- No account.
- No analytics or telemetry.
- No runtime CDN or remote font.
- CSP includes `connect-src 'none'`.
- Camera input is handled locally by browser media APIs.

## 8. Browser target

Current stable desktop and mobile Chromium, Safari, and Firefox where the used browser APIs are available. Live camera behavior depends on browser permission and secure-context requirements; device camera/file fallback remains available.

## 9. Non-goals for v1.0.0

- Automatically marking a photo complete after detection.
- OCR-based counting.
- Cloud collaboration or shared server projects.
- XLSX export (planned for a later version).
- Merging existing markers automatically. Replacement is limited to explicitly eligible, untouched automatic results.

## 10. Acceptance criteria

- Above 900 px, center the workspace and align the header with its edges. The photo and tools together use 92% of the available width up to 1200 px. Apply the same width to the saved viewer. Keep setup reachable at 320 px.
- Closing the inspector with × or an eligible Escape leaves the photo-header **Photos & tools** action reachable. Reopening retains the selected panel in the same project and updates its visible/accessible state. Verify Japanese and English, keyboard focus, busy/import guards, and header readability at 320 px without horizontally overflowing the page.
- Outside Review, no empty review-context row or canvas completion overlay remains. Review still exposes selection controls, and standalone completion/reopening and review-only clearing remain available in Project with their original guards and Undo behavior.
- Verify repeated saves from one example photo and the multi-photo context mask, a portrait crop and a 2 × 2 grid of the practice photo. Check original-frame positions, boundary duplicates, Stop during a tile, late-pass failure, one-step Undo/Redo, and the saved marker coordinates.
- Detection controls and their toolbar replica refresh together at photo-import start and completion (including errors), selected-type/reference changes and history restoration. Without a saved reference, the current-photo action opens example setup with an explicit setup label. All/list detection still requires saved examples. Explain loading/running/no-photo/empty-filter restrictions; an empty filter does not disable current/all-photo detection. Keep real disabled controls for unavailable operations and descriptive accessible text.
- No model upload, model restore, backend or precision controls are exposed. Use the unchanged built-in compact model with WASM / FP32. Keep user-meaningful sensitivity, per-photo region and rerun choices in the Detection inspector.
- Save & detect validates and commits examples before closing the editor and invoking the shared current-photo detection path. Failed/empty/stale saves neither close nor start detection. A valid unchanged save can continue without a history entry. Cancel/close during saved-reference loading or replacement leaves the saved reference intact; a late load cannot reopen or overwrite a newer editor.
- Add a mixed SVG/raster project, register and edit examples, detect all photos, review, save with and without photo compression, and reopen the saved work. Newly selected SVGs must enter the project as validated PNGs; raw SVG in legacy drafts/work files remains rejected. Verify unsupported dimensions, canvas failure and aggregate overflow leave the active project valid.

- At 1360 × 900, verify the ordinary photo workspace starts its canvas within approximately the top 220 CSS px, gives it at least 55% of viewport height, and requires no document-level vertical scroll for normal counting; the inspector may scroll.
- At Japanese 390 × 844 and English 320 × 740, keep the canvas within approximately the top 260 CSS px with no document-level horizontal overflow. The mobile sheet leaves part of the photo visible and scrolls independently. Short or landscape screens may scroll to preserve usable controls.
- Verify all four modes, inspector panels, close/return controls, keyboard focus and panel keys, native dialogs across resize, gestures interrupted by layout changes, language changes, project replacement and same-project edits around the 900 px breakpoint. Record physical touch checks separately from viewport checks.
- Verify Help's three steps, four notes and default-collapsed practical tips in both languages, including expandable app and license information. Check Help scrolling and verify the footer is hidden at 640 and 820 CSS px and visible at 821 CSS px. Run the offline Help checks before deploying to Pages. A preview must include the header actions, About section and footer.
- Detect list processes exactly the matching-photo snapshot captured at start, including status changes, empty lists, Stop and one-step Undo; Detect all, totals and exports remain project-wide.
- Check region drawing/numeric bounds and center inclusion at 0°, 90°, 180° and 270°, outside-marker preservation in Replace, Save/Cancel, interrupted gestures, exact Undo/Redo, stale ownership, strict import validation and compressed draft/work round trips. Old projects use the full image.

- `src/index.template.html` contains each build placeholder exactly once.
- `build-standalone.bat` / `build-standalone.ps1` can generate the normal and self-extracting builds on the template's supported Windows environment.
- `dist/index.html` contains no unresolved build placeholders or external runtime URLs.
- CSP blocks runtime network access.
- Self-extract payload restores `dist/index.html` byte-for-byte.
- Default builds synchronize `image-counter.html` with the readable output; custom output builds do not change the alias.
- The tracked alias must identify the clean source commit it was built from and link to that revision. Its commit can precede the commit that adds the generated file. A local build without Git metadata or with uncommitted build inputs must link to the repository without claiming a revision.
- Repository checks compare the tracked alias with a fresh readable build. Allow build times, validated source revision links and equivalent gzip encodings to differ. Verify compressed lengths, decoded lengths and SHA-256 before comparison. Source, configuration, decoded asset bytes and all other metadata must match.
- Point marker add/select/move/delete works.
- Rectangle add/select/move/resize/delete works.
- A new marker does not show editing controls until selected later.
- Review taps and single/multiple-mode drags leave counts and geometry unchanged; Edit preserves the selected marker and opens the matching Point/Rectangle mode.
- Multiple toggles and additive range selection use only visible markers in the current photo at 0/90/180/270 degrees, including zoomed/panned views. Cancelled or interrupted range gestures leave prior selection and project/history state intact.
- Bulk deletion removes only the visible selected markers in the current photo, preserves detection checks and other photos, clears completion and supports one-step Undo/Redo and autosave. Empty/stale selections are no-ops; hidden markers, mode/photo changes and restored history cannot leave actionable stale selection.
- Successful quick detection, including a zero result or a stopped run with a committed photo, preserves the current tool. Selection UI is temporary and absent from draft/viewer/CSV data.
- Per-type numbering and category switching work.
- Multi-image totals, needs-review totals, and completion state work.
- Photo filtering uses the shared status precedence and full-project option counts, including flagged photos and zero-result photos with detection history. Empty results and a current photo outside the filter are clearly explained without an automatic photo switch.
- Filtered Previous/Next and Left/Right skip nonmatching photos in project order, choose the nearest match from an excluded current photo, stop at each end and preserve native select keyboard behavior. Filter/project changes and decode failures cannot commit stale navigation.
- Same-project edits and Undo/Redo update filter counts while preserving the filter; accepted new/open/restored work and reload reset it to All. Filtering alone changes no saved data, history, redo or autosave; summaries, exports and full-project detection/completion navigation remain complete.
- Needs-review can be toggled on both point and rectangle markers; ordinary completion is available once manually flagged items have been cleared.
- Camera capture presents a review before image acceptance.
- Draft size/compression controls work when IndexedDB storage is available.
- Image corrections persist into viewer/export data.
- Default app ZIP and viewer ZIP contain CSV + JPEG images with needs-review flags preserved in CSV and annotated images; unchecking the editor image option produces a two-CSV ZIP with identical CSV bytes.
- ZIP output retains its starting filename, markers, image data and visibility across edits or work replacement during asynchronous rendering. A late old-image decode cannot replace the active work's cache, including when image IDs are reused.
- Cancelled point, rectangle, move, and corner-resize actions leave counts, geometry, completion, history, redo, and autosave unchanged at 0/90/180/270 degrees in portrait and landscape. Normal release remains undoable.
- Repository checks run camera, pointer/cancellation, ZIP, language, restore-ownership, Help/header, type-dialog focus, and paired-dialog return regressions against source, readable, root-alias, and self-extract payload variants.
- Viewer can download current JPEG and ZIP.
- Viewer HTML can be imported back into the main app with images and marker data intact.
- Check the brass-nut sample at 320×568, 360×720, 390×844, 568×320, 640×360 and 844×390. All nine centers must hit the canvas, including the missed lower-left nut in the offset-example test. A tap selecting a marker must never activate the popup it just opened. No horizontal page overflow or overlap of photo navigation and completion; review, dock and bottom-bar controls stay reachable in Japanese and English. Physical touch results are recorded separately from viewport checks.
- Both release variants retain their startup notice until ready; the self-extract stages describe the work actually in progress. Verify stage visibility under throttled loading separately from Node decoding measurements.


## UI / UX layout notes

- The single inspector switches Photos / Detection / Summary; its panels do not stack above the photo. Project groups photo-review actions, the title, combined current image/project summary, marker display and collapsed work-data controls. Reduce repeated status and nested cards while retaining readable text and usable touch targets.
- Completion remains visible in the photo header and thumbnails. Use the photo header for standalone completion/reopening, the review strip for completion and filtered advance, and Summary to clear review flags explicitly. Image correction remains in Project. Detection progress and Stop remain outside the inert editing surface.
- Image notes open without shifting the page layout and auto-save while typing. The memo icon sits at the end of the type dock below the canvas. On desktop the memo floats at the lower-right of the canvas and its header can be dragged to reposition it within the canvas area; on mobile it opens directly below the canvas. A note indicator remains visible when content exists.
- Image deletion is available with photo management in Photos, is disabled for the last remaining image, and always uses the existing confirmation dialog.

- Persistent canvas instruction bubbles are not shown during normal counting.

## Brand icon consistency

- Brand backgrounds use #16624f with corner radii equal to exactly 25% of each background axis. Preserve foreground artwork, placement, and existing canvas padding across SVG assets, app headers, and embedded favicons.

## Import validation and spreadsheet safety

Viewer imports accept the native app identifier and schema version 4 only; local unversioned drafts retain compatible optional defaults. Validate types, unique IDs, category references, finite geometry/settings/dates, embedded raster signatures, 30-image count, 35 MiB actual bytes per image, and 220 MiB aggregate image-plus-metadata budget before committing. Reject external image URLs and SVG. Pre-read HTML ceiling is 661 MiB to accommodate JSON/base64 expansion and the viewer shell. Failed validation must preserve active work and the restore offer. Logical image dimensions remain independent of compressed dimensions. Previously oversized or SVG-based exports/drafts are not accepted under the stricter policy.

Editor and viewer CSV use the same serializer: formula-like text receives a leading apostrophe before CSV escaping; actual numbers keep numeric meaning, and project text remains unchanged. The apostrophe may be visible in spreadsheet programs. Repository checks exercise these boundaries and normal native roundtrips in all four source/release variants.

Compatibility exception: the former native resize handler could create an exact 0.003-wide/high rectangle extending past the right/bottom image edge by at most 0.003. Import/restore moves only that affected origin inward, retaining its minimum size. Out-of-range origins and other oversized rectangles still fail validation. New resizes keep the minimum rectangle fully inside the image.

## Local visual detection — unified workflow (1.1.0-dev.17)

### Example setup and editing

- The dialog edits examples only; it contains no inference, candidate-selection or model-settings workflow. One to twenty valid examples are required. Examples never create counts.
- Without an existing reference the workspace action starts on-photo example selection. Draw at least one example and detect in place. Later runs use the saved example directly. Keep numeric editing and Save & detect in the advanced example editor.
- Each type stores an independent, immutable 640 × 640 letterboxed PNG snapshot with normalized example boxes. It survives source-photo removal, lightweight history and draft/saved-work round trips. CSV contains counts and markers only. Preserve the native app identifier, schema 4 and storage slug `image-counter`.
- Opening saved examples immediately enters a draft editor over the saved source snapshot, at rotation zero and independent of the current target. Save reuses each source PNG and recomposes the prompt for multiple sources. **Use this photo** stages a fresh source and boxes from the current target without deleting the previous saved reference; only a valid save replaces it.
- Save validates snapshot/reference geometry, a nonempty prompt mask and project limits before committing one history/autosave transaction. A valid unchanged save creates no history but can continue to detection. Failed, empty or stale saves remain in the editor and cannot start inference. Distinguish image decoding, invalid project/size limits and invalid example errors; do not label every failure as storage trouble. Validation failures retain the pending boxes and previous saved reference. After successful Save & detect, recheck the captured project/photo/type owner, close the editor, then start the shared detection path.
- Every valid positive-size example must contribute to the model prompt, including small boxes, image-edge boxes and boxes on very wide or tall photos. Keep the existing 80 × 80 mask intervals where nonempty; if an axis collapses during quantization, cover the cell containing that box's center on that axis. Keep the saved box geometry unchanged. This prevents save failures and omitted prompts, without promising better detection accuracy for tiny objects.
- Cancel, Escape, close and stale loading discard pending example changes and retain the saved reference and all counts. Clearing all boxes requires adding at least one valid box before saving. Late image decoding cannot reopen a closed editor or change newer work.
- Imports validate PNG magic/header dimensions, version, 2 MiB per snapshot, one to twenty finite in-bounds boxes and aggregate project budget. Optional flat sources must have the same total box count as the prompt. Existing schema-4 projects without references remain supported.

### Selecting and adjusting examples

- Put the photo directly below the editor title, source and count. In **Add examples from this photo**, show the saved count until the first new box, then the combined total out of 20. Without a draft box, show a brief drawing hint and keep numeric entry available. Show save actions only for a nonempty draft. Keep reset, replacement and bulk removal in the overflow menu when applicable.
- In **Add**, dragging creates a box even over another box. Tapping a box switches to **Edit** without creating one. The current photo's boxes enable the Add/Edit controls. Keep the photo stationary when switching tools. Use a numbered list and a distinct outline with handles for selection. Deletion affects only the selection. Removing the last local box returns to Add.
- Drag inside a selected box to move it or use any of its four corner handles to resize it. Keep positive-size geometry inside the image at every supported rotation. Percentage bounds describe displayed-image coordinates; map them through the existing display/original transform. Saved snapshots use rotation zero.
- Selection fills left/top/right/bottom bounds. In Edit the numeric action updates the selected example. In Add it adds a new example. Validate finite 0–100% values, ordered edges and valid size before committing. Invalid values leave geometry unchanged. Keep keyboard-accessible selection, deletion and numeric controls.
- Pointer cancellation, lost capture or the start of multitouch abandons the unfinished add/move/resize. Preserve selection and reject surviving/late events from that gesture. Selection and unfinished geometry are temporary and never serialized.
- Support 1–8× zoom with anchored pinch and two-finger pan. While zoomed, the hand button toggles one-pointer panning. Keep it available until the user exits pan mode. The −/+ buttons step by a factor of 1.5. Pressing the percentage or the 0 key on the canvas fits the whole image. Corner handles retain a fixed CSS size.
- Image, overlays and pointer mapping share one viewport transform. Zoom/pan changes no boxes, saved pixels, counts, inference input or history. Reset the view on dialog/source/reference transitions; switching between Add and Edit keeps the view and exits pan mode.

### Detection and lifecycle

- Use the embedded 6.44 MiB YOLOE-26n automatically with CPU/WASM FP32 computation. Stored FP16 weights do not change compute precision. Remove user-facing model-file, backend and precision settings. Ship only the CPU/WASM runtime used by the editor.
- ORT assets and model weights decode lazily. Blob module Workers, `wasmBinary`, one WASM thread and `wasm-unsafe-eval` retain `connect-src 'none'`; no external runtime request occurs. Each run receives fresh transferable model bytes.
- **Detect this photo**, **Detect list (N)** and **Detect all photos**, including Save & detect, use the same captured selected-type reference and detection settings. Pending imports or processing block starts. All/list require saved examples, and list also requires matching photos. All includes completed photos; list captures its matching-photo snapshot at start.
- Run phases are ready → loading-runtime → processing → result or error. Reuse one Worker, model session and computed visual prompt within a run; prepare the saved reference once and then process targets sequentially with guarded request IDs. A later run starts fresh.
- The reference pass uses saved-source pixels and the detection pass uses original target pixels, without display brightness/contrast corrections. Preprocessing and candidates retain original-image normalized coordinates, including compressed drafts and all 0/90/180/270-degree displays.
- Sensitivity presets are **Find more** (0.01), **Standard** (0.05, default) and **More selective** (0.25). The labels describe the missed-object/extra-result tradeoff instead of presenting scores as accuracy percentages. NMS IoU > 0.5 suppresses lower-score boxes. Cap results at 1000 and report truncation; reject truncated replacement results.
- Validate complete output, then apply the photo's inclusive center-inside detection region. Existing rectangle overlaps are duplicates at IoU ≥ 0.5 or intersection/smaller-area ≥ 0.8; a point inside a candidate also excludes it. Include hidden/other-type markers and accepted new candidates when checking duplicates.
- New automatic rectangles carry `needsReview:false` and `autoReplaceable:true`. Successfully processed photos retain a detection timestamp, including zero or duplicate-only results. Only a changed set of markers reopens a completed photo.
- One lazy history transaction covers the entire run's additions, removals, checks and completion changes. **Stop** preserves earlier committed photos and one Undo restores them all. Target decode failures are reported and skipped; runtime/output failures stop the run. Failure or cancellation cannot partially commit the current photo.
- Lock editing, navigation, imports and hidden toast actions while running. Check project/photo/type/model/reference identities before committing. Stop, finish, stale ownership and page navigation terminate the Worker, reject pending work, close untransferred bitmaps and revoke URLs. Returning to a cached page allows another run.
- Show progress, target filename, added/removed counts, per-photo results and Stop outside inert editing roots. Report total elapsed time including preparation. Runtime assets, computed prompts, progress reports, selected rerun mode and temporary example edits never enter project/draft/viewer/CSV data.
- The integrated release remains AGPL v3 with offline license text and public corresponding source. Prompt caching across runs remains deferred. See `docs/YOLOE_VALIDATION.md` for measured results and explicitly untested environments; HTTP success does not establish direct file-origin detection.

### Review, status and safe reruns

- A manual flag gives a photo **Needs review** status. Otherwise show **Complete** for completed photos, **In progress** for photos with markers or a detection record, and **Not started** for untouched photos. On import, remove flags attributable to legacy `autoPending:true` rectangles and clear legacy photo-level pending checks. Preserve other flags.
- Offer Review for optional edits. Detection never selects a different tool. Failed/cancelled work with no success must not trigger a stale transition in another project.
- **Clear review flags** clears manual flags, including flags on hidden types, in one undoable transaction. Untouched automatic markers remain eligible for replacement until the photo is completed.
- Changing photo never alters completion, review flags or detection replacement eligibility. Users explicitly complete or reopen the current photo and can undo the change.
- **Add detections** preserves existing markers. **Replace unedited detections** updates eligible, unflagged rectangles of the selected type within the region. Manual edits, flag changes and photo completion protect those rectangles from subsequent replacement.
- Committed moves, resizes, type changes and review toggles remove eligibility; reflagging never recreates it. Cancelled edits preserve eligibility. Undo restores prior eligibility with prior geometry/state.
- Complete inference and validate the full output before atomically replacing/adding for each photo. Duplicate filtering uses retained markers. A valid zero-result replacement may remove eligible old results; failed, malformed, cancelled or truncated results cannot remove them.
- Optional schema-4 `image.detectionChecks` stores at most one `{categoryId, detectedAt, reviewed}` per category. Every successful detection refreshes its timestamp with `reviewed:true`, indicating that no review is pending. Validate categories/timestamps/booleans on import; preserve checks and eligibility in history, drafts and saved work. Type deletion removes its checks and protects reassigned markers.

### Detection acceptance checks

- Cover first-time setup, existing-reference edit, save-only and save-and-detect, valid unchanged save, validation failure, close/cancel, staged source replacement, stale asynchronous loading, type switching, Undo/Redo and draft/saved-work round trips. Include small/edge boxes, mixed small and large examples, wide/tall source images and unchanged saved geometry. Check that stale autosave preparation, compression and failure callbacks cannot affect replacement work.
- Cover local/saved examples, canvas/list selection, selected-only deletion, all resize handles, numeric bounds, rotations, anchored pinch/pan, limits/Fit and interrupted/late gestures without changing saved data.
- Cover zero/duplicate-only review, all statuses, hidden/other types, both rerun modes, protected markers, errors/truncation/cancellation, one-step run Undo/Redo, keyboard and bilingual layouts. Record physical Android, browser-width and direct-file checks separately; automated checks alone establish none of them.


### Editor and report polish (dev.22)

Finished detection reports move into Detection; active progress and Stop remain outside the inert workspace. Project display/storage disclosures share padding and SVG chevrons.


### v2.0.1 reliability acceptance criteria

- Validate the complete serialized project against the import rules; preserve valid originals when optional compression fails or grows the payload. Validate all photo decodes before replacing an existing project or draft.
- Start a pending debounced autosave on page hide without promising completion during shutdown.
- Keep the original opposite corner fixed across rectangle handle crossings; permit only one pending highlight-animation redraw callback. Compute category numbers in a single pass over sorted markers and release non-current decoded-image references.
- Make new manual markers visible, reopen photos affected by type deletion, and include keyboard-driven visibility/range edits in Undo and autosave.
- Show manual flags and their count in the saved viewer. Preserve the existing CSV columns and schema.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, packaging format (`readable` or `self-extract`) and source revision when available. The self-extracting loader identifies the format independently of the filename and preserves the exact readable payload. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.
- Keep the viewer license and credits in recipient HTML. Check the exported file in another offline browser context. Do not apply the software license to the user’s content.
