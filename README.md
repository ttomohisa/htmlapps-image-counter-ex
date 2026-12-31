# Image Counter EX

Open a photo and tap each object to leave a numbered marker. Choose **Try sample** on the start screen to practice counting brass nuts in a photo.

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-image-counter-ex/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-image-counter-ex/actions/workflows/deploy-pages.yml)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-image-counter-ex/)

[日本語版 README](README.ja.md)

> **Embedded-model build — 2.2.0.** The single HTML includes the 6.44 MiB YOLOE-26n model. No separate model selection is needed. The user reported successful Android Chrome operation with 1.1.0-dev.3; the newer photo workspace, detection, review, photo-filtering, bulk-delete, example-editing and pinch workflows still need physical-device confirmation.


A privacy-focused, single-HTML app for **counting objects in photos manually or with local automatic detection**. Place point or rectangle markers yourself, keep track of what has already been counted, flag uncertain items for review, and export the result without uploading your images to a server.

Tap an unmarked object to count it. Tap an existing number to change its type, flag it, move it or delete it.

Choose **Box an example to count**, draw a box around one example on the photo, then run detection. On later photos, choose **Count automatically** to reuse the saved example for that type. The detection summary shows how many objects were added and the new total. Tap any missed objects to add them.

The photo position indicator opens thumbnails. In portrait the list and tools open below the photo. In phone landscape they open on the right. Undo and Redo keep their places while you count, edit or browse photos. [Phone workspace](assets/screenshot-mobile-en.png).

To add another view of the same object, select the same type on another photo and choose **Add examples from this photo**. Box the object and choose **Save & detect** to use all saved examples.

**Review and correct a count**

1. Open **Compare with original** and drag the divider to check every number, even if some markers are hidden in the workspace.
2. Return to the photo. In **Point** mode, tap a missed object to add it. Tap an extra number to delete it. You can compare again at the same position and zoom after adding, deleting, undoing or redoing.
3. **Done & next** completes this photo and opens the next one matching the current filter. If there is no next match, choose **Complete**. Resolve any review flags first. To just browse photos, use the arrows above the photo.

On a phone, open **Detection** after counting to rerun, adjust sensitivity, manage examples or correct results. You can scroll the controls independently on small screens.

Choose **View all** beside the counting controls to manage examples across types. Check the green box on the source photo, switch to **Crop** or edit an individual example.

In landscape on a phone, the photo stays on the left. Counting controls and the photo list use the right side.

## 🚀 Live demo

### [Open Image Counter on GitHub Pages](https://ttomohisa.github.io/htmlapps-image-counter-ex/)

The demo follows `main` and can include changes made after the latest [GitHub Release](https://github.com/ttomohisa/htmlapps-image-counter-ex/releases/latest). Builds with the same version number can have different source revisions. Check **Help → About this app** to identify the build.

GitHub Pages delivers the initial HTML. After it loads, image decoding, counting, marker editing, camera handling, autosave, image correction, and export are processed locally on your device. Images selected in the app are not uploaded by the app.

The initial HTML includes the model and detection runtimes, so opening it can take time on a slower connection or device. A startup notice remains until the app is ready. The self-extract variant shows **Loading application file**, **Unpacking locally**, then **Starting**. Detection assets are decoded when you run Detect; they are already included in the initial file. These notices explain the wait; they do not promise faster loading.

[![Image Counter screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-image-counter-ex/)

The screenshots use a crop of Satthepbienhoa’s steel pipe photograph with counting markers added. [Original photo](https://commons.wikimedia.org/wiki/File:Seamless_Steel_Pipes.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Undo / Redo results also auto-save. Resetting image corrections returns the image to in-progress. During rapid viewer navigation, images and counts switch together; a decoding failure keeps the previous image and lets you retry or select another.


## Features

- **Count manually, without losing your place** — Tap to place point markers or drag rectangles around objects. Each marker is one count.
- **Correct mistakes after counting** — Move point markers, move or resize rectangles, change the marker type, delete a marker, and use Undo / Redo. Interrupted pointer actions discard pending counts and restore moved/resized geometry without clearing redo. Starting a pinch also discards an unfinished marker edit.
- **Correct several markers at once** — Select a number, extend the selection by tapping or drawing a range, and remove the selected markers in one undoable step.
- **Switch counting types** — The type and note buttons sit below the photo, away from the objects being counted. On desktop, you can also use keys `1`–`9`.
- **Flag uncertain items for later review** — Add an independent **Needs review** flag without changing the marker type or count. Images with unresolved review markers cannot be marked complete.
- **Work through multiple photos** — Move between photos with the arrows or open the thumbnail list. Set completion separately when a photo is finished.
- **Adjust hard-to-see photos without changing the original** — Brightness, contrast, grayscale, and 90° rotation are non-destructive and are preserved in exports.
- **Capture photos from the camera** — Review a capture before adding it, retake it, or accept it and continue shooting.
- **Resume your work** — Local autosave records progress in this browser. Choose **Save to keep editing** for a portable HTML copy, then open it from the start screen or work data settings.
- **Export results in practical formats** — Saved work HTML opens directly as a read-only viewer. You can also export a ZIP containing `markers.csv` and `summary.csv`, with optional annotated JPEG images.
- **Share a viewer without giving up the data** — The exported viewer can switch images, toggle marker visibility, show image information and comments, and re-export JPEG / CSV+JPEG ZIP. Import it back into Image Counter to resume editing.
- **Private local runtime** — No account, analytics, remote font, runtime CDN, or image upload. Runtime networking is blocked by CSP with `connect-src 'none'`.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-image-counter-ex/). No installation or account is required.

### Use the standalone HTML

1. Download `index.html` or `index.self-extract.html` from [GitHub Releases](https://github.com/ttomohisa/htmlapps-image-counter-ex/releases/latest).
2. Open it in a current Chromium-based browser, Firefox, or Safari.
3. Add photos and start counting. No local web server is required for normal file-based use.

### Rebuild the single HTML (advanced)

1. Download or clone this repository.
2. On Windows 10/11, double-click `build-standalone.bat`.
3. Use the generated `dist/index.html` as the normal standalone app.
4. `dist/index.self-extract.html` is also generated as a gzip self-extracting variant.

The first build downloads pinned ONNX Runtime JS/WASM packages. Generated HTML embeds them; no runtime library download is needed. The compact YOLOE-26n model is also embedded; there is no additional runtime download.

## Try automatic detection

1. Select a counting type and choose **Box an example to count**.
2. Draw a box around an example on the photo, then start detection. Use the Detection panel for numeric bounds or advanced example editing.
3. Check the added count and total in the detection summary. Tap missed objects to add them, or tap a numbered marker to correct it.

After examples are saved, **Detect this photo**, **Detect all photos**, and the filtered **Detect list (N)** action use them directly. Flag individual markers when you want to revisit them. Detection runs use the built-in compact model automatically; there is no model upload, processor or precision setting.

### Add examples from other photos

![Example manager with three counting types and the selected nut on its source photo](assets/example-manager-en.jpg)

1. Open **View all → Add examples**. Choose an existing type or enter a new type name.
2. Select a project photo or choose one or more photos from your device. Device files selected here serve as examples only. They do not increase the number of photos to count.
3. Switch photos with the thumbnails. Adjust each box around one object. With the canvas focused, arrow keys move the selected box and Shift + arrows resize it. Save up to 20 boxes per type. Closing before saving discards the batch.

Draw each box around one object. Detection can temporarily adjust a loose or off-center box when several nearby predictions agree. With four examples, the app also looks for smaller objects inside the boxes if at least two have wide margins. The boxes you edit and export stay as drawn. Examples from the same snapshot keep their original layout. When combining different photos, the app also keeps some of the surroundings. The first scan can take a little longer. Check for missed objects and extra matches.

Deleting the last example keeps the counting type and existing markers. Undo and Redo are available after closing the list. To rename or delete a type, choose **Manage types**.

**Before sharing work HTML**, remember that it includes reduced copies of the entire example photos and their filenames, even after you remove a counting photo. Old work that stored only a combined sheet shows that sheet as the source.

### Edit saved examples

<p>
  <img src="assets/example-start-mobile-en.jpg" width="260" alt="Starting with one saved example">
  <img src="assets/example-editor-mobile-en.jpg" width="260" alt="Editing the second new box with three examples in total">
</p>

Open **Edit examples** in the **Detection** panel. You can adjust the saved examples even if their original photo has been removed.

- Tap a box to enter **Edit**. Drag inside the box to move it or drag a corner to resize it. You can also select small boxes by number. The trash button deletes the selected box.
- In **Add**, drag around one item at a time. **Undo last** removes the last box. When you open **Add examples from this photo**, the save actions appear after you draw the first box.
- Open **Bounds** to enter the four edges as percentages of the displayed image.

Pinch or use **− / +** to zoom from 1× to 8×. Pan with two fingers, or tap the hand button while zoomed to drag with one finger. Tap the percentage to fit the whole photo. Zoom leaves saved coordinates and detection inputs unchanged.

Choose **… → Use this photo for new examples** to draw a fresh set on the currently selected photo. Your previous saved examples remain unchanged until a valid save. Closing the editor discards unsaved edits; a changed save is reversible with one Undo. Interrupted gestures and a second finger discard unfinished box edits. At least one valid example is required to save. Small valid boxes remain usable when saving and editing, including near image edges; their saved positions and sizes stay unchanged. Very small objects can still be difficult to detect, so check the results. Editing examples alone never changes counts.

### Run and review

Detection starts at **Standard**. Try **Find more** for missed objects or **More selective** for fewer unwanted results, then review the boxes. The built-in model uses **FP32** computation: its stored weights are FP16, but computation remains FP32. See the [diagnosis and validation](docs/DETECTION_ACCURACY.md).

After saving examples, choose **Sensitivity** below the photo or **Detection → Adjust sensitivity and preview**.

1. Choose a type and move the slider. The three presets correspond to 0 (More selective), 50 (Standard) and 100 (Find more). The slider filters the current results immediately.
2. Tap a green box to exclude it or tap again to restore it. White dashed outlines show existing markers. Zoom and pan to check small details or hide the boxes to see the photo.
3. **Add** commits the displayed additions for the selected type. Preview keeps existing markers even when the separate quick rerun mode is set to Replace. The saved sensitivity travels with this type in your work and applies to future quick counts. **Cancel** discards adjustments. **Undo** reverses an addition.

If the count missed anything, choose **Add missed items** in the result or **Detection → Find missed items**.

1. Draw a box around each missed item of the current type, or tap its center. Select up to three. Tap a yellow box to remove it.
2. Choose **Detect with examples**. Green boxes show new matches. Adjust sensitivity and tap any unwanted match on the photo or in the thumbnail strip to exclude it.
3. **Add** counts the yellow boxes and the remaining matches together. You can add just the items you marked if there are no new matches. Saved examples and sensitivity stay unchanged. One Undo removes the entire addition.

### Reuse an example set across projects

1. In **Detection → Saved examples**, select the type to keep and open **Example sets**.
2. Choose **Save “type” as a set** and give it a name. Choose **Save in this browser** to reuse it on this site, or **Save to file** for a portable `.examples.json` file.
3. Open a photo in another project. Under **Example sets**, choose a saved set or **Open set file**. Select an existing or new type, then **Use this set**. Replacing existing settings requires confirmation. Undo restores the previous configuration.

Sets contain complete reduced source photos, including areas outside the boxes, filenames, example and exclusion boxes, sensitivity and exclusion strength. Check the content before sharing. Counts, notes and detection areas stay with the project. Deleting a set leaves applied examples intact. The browser library is separate from the draft. Export files before changing sites or clearing browser data.

### Use corrections on future photos

Choose **Correct results** after counting (**Detection → Correct results** on a phone), or **Detection → Correct detections** from the tools panel. After finding missed items you can also choose **Use these examples next time** to carry over the items and selected matches.

1. Box or tap missed items. Tap unwanted white boxes to exclude them. Choose up to three of each per correction. Manual, edited and flagged marks and other types stay intact.
2. Choose separately whether to reuse missed items and exclusions. Uncheck both to correct this photo only.
3. Choose **Compare on next photo** to see the model's matches before and after the change. The last photo uses itself. Check **Changes** for lost matches. Lower the strength or uncheck exclusions if valid objects disappear.
4. **Save changes** corrects the original photo and saves the checked examples for the active type. Other photos keep their counts. One **Undo** restores both marks and settings.

**High** also compares example colors and relative sizes when similar parts appear together. If you count items of different colors or sizes, start with **Medium** and check **Changes** for missing items.

Each type can store up to 20 examples to count and 20 to exclude. Drafts and work HTML retain reduced copies of the entire photos and filenames, including areas outside the boxes. Exclusions take extra processing time. Use **Detection** to adjust their strength or **Clear all** to remove the exclusion examples.

### Check accuracy on completed photos

1. Save examples, correct the marks and mark the photo complete. Open **Detection → Accuracy check**. Select complete photos with at least one mark of the active type inside a detection area across the selection. You can include photos with no such objects too.
2. Choose **Check**. Initially the photo shows only misses (+) and false positives (×). Switch between **Current** and **Suggested**, or tap a box to compare that location. Clear **Fixes only** to see matches.
3. The suggestion minimizes misses plus false positives across your selection. Choose **Adjust** to try other sensitivities. With saved exclusion examples you can also try different strengths. **Off** keeps those examples.
4. **Apply suggestion** or **Apply settings** changes future detections for the active type. Existing counts and completion flags stay intact. **Undo** restores the previous settings.

The check treats your marks as correct. Each detection can match one mark with at least 50% intersection over union for boxes, or a point inside the detection. Test the settings on other photos as results can vary.

### Small objects and detection areas

For small objects, try these options in **Detection**. Both use the original pixels before display corrections.

- To zoom in on part of a photo, open **Detection settings → Detection area**, outline the area and save. Leave some space around objects near the edges.
- For a more thorough scan, check **High accuracy** before starting detection. It scans the photo or selected area once, then scans four overlapping sections. When a section cuts an object short, the app looks for a matching full box in a neighboring section before combining duplicates. This takes longer and is off by default. Check for misses and double counts.

High accuracy applies to the current photo, filtered list and all-photo runs. This choice stays out of saved work.

**Add detections** preserves existing markers. **Replace unedited detections** updates only eligible automatic markers of the selected type inside the detection region. Manual, flagged, edited and previously completed boxes stay intact, as do boxes of other types. A valid zero result can remove eligible old results; failed, cancelled or incomplete results cannot. Moving, resizing, changing type or toggling a marker's review flag removes its replacement eligibility.

**Detect all photos** includes completed photos. A run prepares the model and saved examples once for its captured target list and reports elapsed time including preparation. **Stop** keeps already processed photos; one **Undo** restores the entire run. No other work can be edited while detection is running. Leaving the page stops inference and releases its runtime.

Use the completion control above the photo when you finish checking it. Resolve any flags first. The arrows and thumbnail list switch photos independently. Clearing flags, completing and reopening a photo are undoable.

The user reported successful Android Chrome operation with dev.3. Physical Android verification of the newer editor and detection flow remains pending; successful HTTP tests do not establish direct-file support. See the [device checklist](docs/ANDROID_FILE_TEST.md).

## Detection area and filtered runs

Use **Detect list (N)** beside the filter in **Photos** to process only the matching photos. The list is captured when you start: photos remain in that run even if detection changes their status. **Detect all photos** still processes the whole project. Stop and one Undo work across the processed part of either run.

Set an optional detection rectangle for each target photo by drawing or entering numeric bounds, then save it. Cancel discards pending changes. To restore full-image detection, choose **Full photo** and then **Save area**. A saved change reopens photo completion, preserves all existing markers and supports Undo. Regions survive draft restoration and saved-work reopening, including compressed photos; older work uses the full image.

Detection scans a crop of the original photo and accepts boxes centered inside the saved rectangle, including its boundary. **Replace unedited detections** preserves eligible automatic markers outside the region, as well as its existing protected markers. Counts and CSV/JPEG exports include all markers.

## Photo-first workspace

Tap the photo to count, or select boxes in the counting method selector. Tap an existing marker to edit it. The total, completion control and photo position stay together above the image.

Tap the photo position to open thumbnails, or open tools for detection and project settings. In portrait the photo stays above the sheet. In landscape it stays to the left of the controls. Selecting a thumbnail returns directly to counting.

## Usage

1. Add one or more JPG / JPEG / PNG / WebP images, or use the camera. A readable SVG is converted locally to PNG when added, while keeping its original filename and format metadata.
2. Tap to count, or switch the counting method to boxes.
3. Select the active counting type from the type buttons along the lower edge of the photo. On desktop, keys `1`–`9` also switch types.
4. In Point mode, tap/click an object once. In Box mode, drag around one object.
5. Tap a marker to change its type, move it or delete it. For a box, use its corner handles to resize it.
6. Use the flag in a marker’s controls to set or clear **Needs review**.
7. Use the memo button at the upper-right of the photo to add an image note. On desktop the memo panel can be dragged within the canvas; on mobile it opens below the canvas.
8. Mark the photo complete when finished. Use the arrows or the photo position to choose another photo.
9. Choose **Save to keep editing** to download work HTML. **Export results** offers a ZIP with CSV only or CSV and numbered JPEGs.

The top-right EN / JA and Help controls remain available on narrow screens. **How to use & notes** starts with three steps and four short notes about AI review, saving, privacy and loading time. Open **About this app** on any screen size for the version, license and build time (UTC). **Full license text** also links to the source code.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `1`–`9` | Switch to the corresponding counting type |
| `←` / `→` | Move to the previous / next photo matching the filter |
| `Ctrl` / `⌘` + `Z` | Undo |
| `Ctrl` / `⌘` + `Shift` + `Z` | Redo |
| `Esc` during multiple selection | Clear selection |
| `Delete` / `Backspace` during multiple selection | Delete selected markers |

Use these shortcuts while the canvas has focus. They are inactive while a form control, button or editable field has focus, or while a dialog is open.

## Counting and review workflow

### Point and rectangle markers

Point markers are fast for ordinary counting. Rectangle markers are useful when the target is dense, small, or easier to identify by outlining it. Marker numbers restart from `1` for each counting type, while image and project totals are tracked separately.

### Review and delete a selection

Tap a number to open its editing controls. Choose multiple selection to work with several markers on this photo.

- Tap a single marker to open its controls.
- **Multiple** adds or removes each tapped visible marker from the selection.
- **Range** adds visible markers whose centers fall inside the dragged rectangle. Use two fingers to pan or zoom in this submode.

Check the selected count, use **Clear selection** to start again, or choose **Delete selected**. Deletion affects only those markers in the current photo, returns it to incomplete and supports one Undo for the entire deletion. Other photos keep their counts.

Hidden markers cannot be selected. Selection is temporary and is cleared or pruned when you change photos or modes, hide markers, use Undo/Redo or start detection. An interrupted range drag or pinch discards only the unfinished selection. Selection is not included in saved work; deletion and its Undo/Redo are autosaved.

### Needs review

**Needs review** is a flag layered on top of a normal marker. It does not create another marker type and does not change the count. Flagged markers show an amber `!` badge, and the remaining review count is visible in the image list and project summary.

A zero-result or duplicate-only run leaves the photo free of new flags. When you reopen an older draft or work HTML, the app clears identifiable automatic flags and keeps flags you set yourself.

Thumbnails and the current-photo bar show **Not started**, **In progress**, **Needs review** or **Complete**; the summary counts photos in each state. Needs review takes priority over completion. A manually counted photo is In progress, and an untouched old project is not treated as previously detected. Review state is retained in drafts and viewer HTML imports.

### Filter photos by status

Use **Filter photos** immediately above the thumbnails to choose **All**, **Not started**, **In progress**, **Needs review** or **Complete**. Its option counts always cover the whole project; the matching/total count shows how many thumbnails are included. Choose **Show all** to reset to All. Needs review lists photos with manually flagged markers.

The current photo stays on the canvas if it falls outside the filter, with **Current photo is outside this filter** explaining why its thumbnail is absent. Previous / Next and `←` / `→` visit only matching photos in project order and stop at either end. From an excluded photo, they choose the nearest match before or after it. If there are no matches, the list shows **No photos match** and both directions are unavailable.

The filter stays selected across edits, Undo/Redo and language changes. New work and restored work start at All. Summaries, exports, Detect all photos and Next incomplete use the whole project.

### Image display correction

Use **Display correction** when the source photo is dark or low-contrast. The correction panel stays out of the way so you can watch the image while adjusting:

- Brightness
- Contrast
- Grayscale amount
- 90° rotation

The original source image is not overwritten.

## Save and reopen work

Choose **Save → Save to keep editing** to download photos, examples, markers and progress in one HTML file. Opening the file directly displays a read-only result viewer. Import it into the app to resume editing.

It includes:

- project total, completion, and needs-review summary
- per-type totals
- thumbnails plus Previous / Next / `←` / `→` navigation
- annotated point / rectangle markers with per-type numbering
- marker, number, and per-type visibility controls
- structured image information: filename, captured time/source, dimensions, original format/size, completion state, count, and needs-review count
- a dedicated **Comment** card for the image note
- current annotated JPEG download
- CSV + all annotated JPEG images ZIP download

Viewer-side downloads show a confirmation dialog before the file is saved.

Open a work HTML file from the start screen or under work data in the project settings. The app validates the file before asking to replace an open project and its browser autosave.

## Export files

### CSV + optional annotated image ZIP

In **Export results**, choose CSV only for `markers.csv` and `summary.csv`, or include numbered JPEGs. The app remembers this choice until reload. Both options use the editable filename and capture the project at the start of the export.

Default contents:

```text
result.zip
├─ markers.csv
├─ summary.csv
└─ images/
   ├─ 01-counted-....jpg
   └─ 02-counted-....jpg
```

`markers.csv` contains image metadata, captured time (`image_captured_at`) and its source (`capture_time_source`), display corrections, point/rectangle shape, needs-review state, per-type numbering, category information, normalized coordinates, pixel coordinates, and rectangle dimensions.

`summary.csv` contains per-image, per-type, and project-level counts, including `review_count`.

### Saved HTML image compression

**Compress saved photos** converts photos to WebP to reduce file size. Turn it off to preserve fine detail for later inspection. Saved example snapshots stay unchanged. Annotated images in CSV + image ZIP exports remain JPEG.

## Camera and captured time

For image metadata, Image Counter uses:

1. JPEG EXIF capture time when available (`DateTimeOriginal` / related EXIF date fields)
2. the selected file timestamp when EXIF capture time is unavailable
3. the actual capture time for photos taken through the in-app camera

The captured time and its source are preserved in Viewer HTML and CSV exports.

## Local draft storage

The previous-work banner closes after you successfully open new photos, a sample, or viewer HTML. Cancelling file selection or a failed import keeps the saved work available to continue. Its summary, control names, and tooltips follow the selected Japanese/English language.

Projects are autosaved to IndexedDB on supported browsers. This copy belongs to this browser and page; it does not transfer to another device and can be lost when browser data is cleared. Save important work as HTML too. The app can show:

- current project data size
- saved draft size
- available browser storage when the browser exposes it

Draft image copies can be converted to WebP to reduce local storage usage. This compression applies to the autosaved copy; logical image dimensions and marker coordinates are preserved. If you switch work during compression, the previous save cannot mix photos into the new work or change its save status.

## Publish with GitHub Pages

The repository includes a workflow that builds the standalone HTML and deploys `dist/` to GitHub Pages.

1. Push the repository to GitHub as `htmlapps-image-counter-ex`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or manually run **Deploy standalone app to GitHub Pages** from the Actions tab.
4. After a successful deployment, the app is available at `https://ttomohisa.github.io/htmlapps-image-counter-ex/`.

Before publishing, the workflow runs the repository checks and opens both HTML files offline in Chromium to check Help and the footer. If Pages is not enabled yet, the build still runs and the workflow summary explains the one-time setup step.

## Hosting on Cloudflare

Publish **`cloudflare-dist/`** from the default build. It contains only the self-contained `index.html`. The build rejects extra entries or a site larger than 25,000,000 bytes before HTTP compression. Both downloadable variants stay in `dist/`. Preserve the AGPL v3 notices and provide access to the corresponding source for the version you serve.

## Development and build layout

To update the tracked `image-counter.html`, commit the source changes first. Run `./build-standalone.ps1` with clean build inputs, then commit the regenerated file separately. This lets the file link to the source commit. A custom `-OutputPath` leaves it unchanged.

With Node.js 24 installed, run `./scripts/check-repository.ps1` to verify the build and check the tracked file without overwriting it. With Playwright 1.56.0 and Chromium installed, run `python scripts/test-browser-smoke.py --help-only` for the offline Help checks or omit the flag for the complete browser suite.

Edit `src/index.template.html`, not the generated `dist/index.html`.

```text
.
├─ src/index.template.html       # Application source template
├─ app.config.json               # App identity and build settings
├─ dependencies.json             # Embedded runtime dependency list (pinned ORT assets)
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ scripts/                      # Verification and self-extract build scripts
├─ assets/                       # Favicon and README screenshots
├─ dist/index.html               # Generated standalone app
└─ .github/workflows/
   ├─ build-standalone.yml       # Pull request / manual validation
   └─ deploy-pages.yml           # GitHub Pages deployment
```

The build process verifies the generated single HTML, creates build manifests, and creates the optional self-extracting HTML variant.

## Privacy and runtime network protection

The generated HTML is designed to keep selected images on the device:

- Content Security Policy includes `connect-src 'none'`
- no runtime CDN or remote font
- no analytics or telemetry
- no account or backend
- image files and marker data are not uploaded by the app
- camera frames are handled by local browser media APIs

The GitHub Pages version still requires the initial HTML request. For use with the network completely disconnected, open `dist/index.html` locally.

## Limitations

- Local detection is experimental: false positives and missed objects require human review. Process one photo or all photos sequentially using saved examples.
- One project supports up to 30 images in the current UI.
- Individual image inputs and stored image payloads are limited to 35 MiB; the project limit is 220 MiB including image payloads and metadata.
- SVG and other formats the browser can decode outside the saved-work raster list are converted to PNG when added, limited to 20 megapixels and 16,384 pixels per axis. Conversion failure leaves the image unadded. Existing saved work containing raw SVG is still rejected; newly added SVGs save as raster images.
- Large or high-resolution multi-image projects can consume substantial device memory and browser storage.
- Live camera availability depends on browser permissions and secure-context behavior. Device camera / file-input fallback remains available.
- Capture-time EXIF extraction is focused on JPEG metadata; other formats generally use the source file timestamp.
- XLSX export is not included in v1.0.0.

## Dependencies

Image Counter EX embeds ONNX Runtime Web 1.29.0 (CPU/WASM) under MIT. Models have separate terms. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

The model-integrated release is published under [GNU AGPL v3](LICENSE), retaining the [historical MIT notice](LICENSE-MIT). The model, original public checkpoint and conversion source are supplied in this repository. See [third-party notices](THIRD_PARTY_NOTICES.md).

Camera capture stops when its dialog closes. Pending permission requests are discarded and their tracks stopped when they finish.

### Safe imports and spreadsheet text

Viewer HTML imports validate the native project format and embedded raster images before replacing your work. SVG/external images, invalid data, more than 30 images, payloads over 35 MiB per image or projects over the 220 MiB image-plus-metadata budget are rejected. The HTML file itself has a 661 MiB pre-read ceiling allowing encoding overhead. Large files may still exceed your browser’s available memory. Existing oversized or SVG-based exports need reducing/converting first.

CSV text that resembles a formula is prefixed with an apostrophe in both editor and viewer exports. Numbers remain numeric; your project text is unchanged. Some spreadsheet programs display the apostrophe. Do not strip this protection from untrusted text.

Tap an example box to edit it. Tap the zoom percentage to return to 100%. Finished detection details are available in the Detection panel.

Download the latest published version from [GitHub Releases](https://github.com/ttomohisa/htmlapps-image-counter-ex/releases/latest). See the [v2.2.0 release notes](docs/RELEASE_V2_2_0.md) and the [physical Android checks](docs/ANDROID_FILE_TEST.md).


### Work-file safety (v2.0.1)

The editor checks that every photo can be decoded before replacing an open project. Optional photo compression keeps the original when conversion fails or would increase the payload. The saved viewer shows your manual flags. When the page is hidden, any pending autosave is started; closing the browser can still interrupt the write. Save important projects as HTML.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** includes the app name, version, UTC build time, file format (`readable` or `self-extract`) and source revision when available. It excludes filenames and anything you entered. Review the separate credits and licenses for bundled software or assets. The exported HTML includes the license for the viewer code. The original rights holders retain their rights in the supplied content.
