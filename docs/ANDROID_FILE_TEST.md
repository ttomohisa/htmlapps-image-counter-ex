# Android Chrome and direct-file checks for Image Counter EX

Record the device, Android and Chrome versions, app version, orientation and launch context for each run. Record the readable and self-extracting files separately. Physical Android camera capture and local-document launch are pending.

## Open both distributions

1. Download `index.html` and `index.self-extract.html` from the release. Open each downloaded file in Chrome using the device's file picker. If Android opens a system preview or does not offer Chrome, record the result.
2. Open **使い方と注意事項 → アプリ情報** (**How to use & notes → About this app**). Verify the version matches the tested release, and expand the full license.
3. Disable networking and run the counting and saving checks below. For a separate HTTPS run, use the PR preview before release or GitHub Pages after deployment. Record the two launch contexts separately.

## Count, compare and reuse examples

1. Open the brass-nut sample. Choose **見本を囲んで数える** (**Box an example to count**), draw a tight box around a nut, then choose **検出する** (**Detect**). Verify the added count and total. Add a missed nut by tapping it, then try Undo and Redo.
2. Hide markers in the workspace before another run. Open **元写真と比較** (**Compare with original**) after detection. Move the slider to both ends. Confirm the original has no numbers and the counted side shows every marker. Close comparison and confirm the workspace visibility setting is preserved.
3. Select a second photo and the same type. Choose **この写真から見本を追加** (**Add examples from this photo**), draw a box and save. Open the gallery and verify that both the original and the new crop are present. Switch types and back. Reuse the saved examples on another photo.
4. Try manual points, rectangles, zoom and pan. Rotate the phone during editing. In portrait, verify the sheet and bottom actions. In landscape, keep the photo visible on the left while scrolling the right panel. Check that a cancelled gesture leaves counts unchanged.
5. After a manual correction, confirm the photo stays at the same position and zoom, and comparison still opens. In short landscape, the comparison slider should be reachable without first scrolling. Choose **完了して次へ** (**Done & next**), go back, and verify the corrected count and completed status.
6. Use the camera on the device. Check retake, accept and cancel. Open the photo list, switch photos and confirm the selected image and count. If the browser offers a file-picker fallback, record which capture path was exercised.

## Save, reopen and export

1. Reload and resume the browser's autosaved work. Save a work HTML and import it from a fresh session. Check photo order, counts, marker positions, review flags and example crops.
2. Export results as a CSV-only ZIP and as a ZIP with numbered photos. Check filenames, count totals and that each numbered photo matches the correct source.
3. Repeat in Japanese and English. Test portrait and landscape, scrolling, the virtual keyboard and placing a box near the photo edges. Repeat the basic offline detection path in both HTML variants.

## Additional regression checks

Exercise reference box selection, movement and resizing, multi-photo detection and cancellation, per-photo detection regions, review and undoable bulk deletion, photo filters, and restoring saved work. The [earlier detailed test cases](https://github.com/ttomohisa/htmlapps-image-counter-ex/blob/v2.0.1/docs/ANDROID_FILE_TEST.md) record the workflow used for previous builds.

| Physical Android test | Readable HTML | Self-extracting HTML |
| --- | --- | --- |
| Local launch, inference and touch | Pending | Pending |
| Camera capture, cancel and retake | Pending | Pending |
| Restore, export and import | Pending | Pending |
