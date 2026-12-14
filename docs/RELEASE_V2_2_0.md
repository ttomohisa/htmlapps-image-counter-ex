# Image Counter EX v2.2.0

## 日本語

- スマホで検出後も操作欄が写真に重ならず、見落としをその場で追加できます。修正や取り消しの後も写真の位置・倍率と「元写真と比較」を維持します。確認済みの写真は「完了して次へ」で、現在の絞り込み内の次の写真に進めます。
- 種類ごとに保存した見本を元の写真と切り抜きで確認・編集できます。複数の写真から見本を追加でき、見本セットは別の作業でも再利用できます。
- 検出をプレビューしながら感度を調整し、見逃しや誤検出を修正できます。完了した写真を使って設定の候補を比較できます。
- 小さい対象には、重なりのある区画を走査する「高精度検出」を選べます。区画の境目で切れた検出枠は、隣の区画で全体が見つかったときに補正します。

## English

- On phones, controls no longer cover the photo after detection. Fix the count without losing the photo position, zoom, or original-image comparison. **Done & next** advances within the current photo filter after review.
- Inspect and edit each type’s saved examples using both the source photo and the crop. Add examples from multiple photos and reuse named example sets across projects.
- Preview detections before adding them, tune sensitivity, and correct missed or false matches. Compare suggested settings using completed photos.
- Choose High accuracy to scan overlapping sections for small objects. Boxes cut at a section boundary can use a matching full box from a neighboring section.

## 配布ファイル / Downloads

- `index.html` — 通常版 / readable standalone
- `index.self-extract.html` — 自己展開版 / self-extracting standalone
- `SHA256SUMS.txt` — 両HTMLのSHA-256 / SHA-256 checksums for both files

どちらかのHTMLをダウンロードしてブラウザーで開いてください。既存の作業HTMLは開始画面から読み込めます。写真と検出はブラウザー内で処理されます。

Download either HTML and open it in a browser. Previously saved work HTML can be reopened from the start screen. Photos and detection are processed within the browser.

Android実機の確認項目 / Physical Android checks: [test checklist](ANDROID_FILE_TEST.md).
