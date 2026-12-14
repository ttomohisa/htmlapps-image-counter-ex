# Detection accuracy

## High accuracy at section boundaries

The comparison below isolates the change to boxes cut short at internal section boundaries. Both runs use High accuracy, High exclusion strength with the existing color and size check, and sensitivity 50. They use the two nut-and-washer photos, example variations and lighting conditions described below. A trial passes only when it has **zero false positives and zero misses**. Equal counts can hide a miss paired with a false positive.

| Inputs | Trials | Passed before → after | False positives | Misses |
|---|---:|---:|---:|---:|
| Original photos | 108 | 98 → 108 | 6 → 0 | 10 → 0 |
| Six simulated lighting changes | 648 | 520 → 618 | 170 → 51 | 91 → 54 |

The same photos recur across trials. Matching across sections cannot help when no section sees the full object. With partial desaturation, only 15 of 432 trials passed both before and after.

At sensitivity 50 the false positive and miss counts stayed unchanged on 1,932 trials with 164 Open Images photos and 1,280 additional vehicle trials with 80 photos. Without exclusions, five of 2,912 trials across 208 photos changed their match counts, all on one photo. These checks provide little evidence of gains on unrelated subjects.

## High exclusion strength for repeated parts

Compare the same High setting before and after the color and size check, at sensitivity 50. The two target photos contain 16 and 14 nuts mixed with washers. Take one or four examples from a separate nine-nut photo. For each of nine starting points and three variations of the example boxes, use a detected washer on one target as the exclusion on the other. Count a nut once when a detection center lands inside its label. Exact count compares totals only, so misses and false positives are listed separately.

| High accuracy enabled | Trials | Exact count before → after | False positives | Misses |
|---|---:|---:|---:|---:|
| Original inputs | 108 | 65 → 98 | 36 → 6 | 95 → 10 |
| Six simulated lighting changes | 648 | 279 → 523 | 307 → 170 | 856 → 91 |
| Some nuts desaturated | 432 | 9 → 15 | 174 → 9 | 1397 → 1224 |
| Same desaturation and 20% enlargement | 432 | 6 → 9 | 228 → 17 | 1553 → 1374 |

Lighting gains applied only to target pixels were 0.70, 1.20, (1.05, 1, 0.95), (0.95, 1, 1.05), (1.12, 1, 0.84) and (0.84, 1, 1.13). The material tests change the warm pixels of one quarter of the labelled nuts at a time. These are sensitivity tests on repeated inputs, not independent photos. High can miss many valid objects when sizes and colors vary. Medium remains the default.

A separate regression check used 164 Open Images validation photos with different subjects (80), flower colors (36), and cars with truck exclusions (48). Across 1,932 combinations of examples, exclusion targets, photos and accuracy modes, the two High versions produced the same totals, 634 false positives and 3,712 misses, using one-to-one matching at IoU ≥ 0.5. Annotations may be incomplete. This check shows no broader improvement. No outside photos, new weights or extra inference passes are included in the app.

## Four examples with wide margins

The offline Chromium test draws four boxes on the brass-nut practice photo, one at each corner of the grid. Each covers 22% of the photo width and 32% of its height. The previous build returned seven boxes. Both updated releases found all nine nuts at their expected positions. Export and draft restore retained the four drawn boxes.

We compared ordinary alignment with the additional four-example rule on 16 Open Images categories. Each used two examples from each of two reference photos. The 64 distinct target photos supplied 96 category–photo pairs, including 32 annotation-negative controls. Three simulated drawings per pair gave 288 trials per row. These repeated trials share photos. Real drawing habits, missing annotations and possible pretraining overlap limit generalization.

| Drawing pattern | Exact count before → after | Mean absolute count error | Misses | False positives |
|---|---:|---:|---:|---:|
| Ordinary variation | 129 → 129 | 1.399 → 1.399 | 366 → 366 | 219 → 219 |
| Four wide boxes | 98 → 128 | 1.823 → 1.542 | 580 → 432 | 279 → 236 |
| Two wide and two closer boxes | 116 → 128 | 1.549 → 1.420 | 447 → 403 | 211 → 216 |

The table uses High accuracy, sensitivity 50, no exclusion examples and one-to-one matching at IoU ≥ 0.5. Ordinary draws scaled width and height independently by 0.9–1.2. Wide draws used a scale of 1.35–1.75, with independent changes of up to 0.08 on each axis. Mixed draws alternated scales of 1.4–1.7 and 1.0–1.15 with the same changes. All three shifted centers by up to 10% per axis and clipped boxes to image bounds. On wide draws the absolute count error fell in 80 trials, stayed equal in 166 and rose in 42. Standard scanning also improved exact counts on wide draws from 110 to 123.

We used the existing 26n model with Chromium input preparation and native ONNX Runtime CPU for the comparison. The production code gave the same 80 × 80 masks as the experiment on 1,041 four-example inputs and 1,041 single-example controls across the test collections. This compares input masks. The full browser checks use the practice photos. No change applies to other example counts or exclusion prompts.

## Temporary box alignment and surrounding context

The offline Chromium smoke test draws a loose box around the middle-right brass nut. The previous version found eight nuts. The new check requires all nine positions and verifies that the exported example retains its drawn coordinates. A second, more offset box still misses the bottom-left nut and exercises manual correction, sensitivity and feedback.

### Development comparison

We used 48 reference photos and 144 separate target photos from COCO validation and Open Images validation. Each of 24 groups used two boxes on each of two reference photos. Each run covered 168 category–photo pairs (120 positive, 48 annotation-negative), with 525 annotated objects. Open Images controls reuse other groups’ target photos. Absence of an annotation can include labeling errors. The photos may overlap pretraining data.

The table reports micro F1 × 100 at Standard sensitivity (0.05) with one-to-one IoU ≥ 0.5 matching. The baseline uses half a box of context per side. Wider context uses 75%. Alignment runs on the combined sheet. We kept the same targets, thresholds, postprocessing and full-image scans without exclusions across methods.

| Reference boxes | 26n baseline | 26n wider context only | 26n wider + alignment | 26s 8-bit storage, wider + alignment |
|---|---:|---:|---:|---:|
| Original annotations | 42.75 | 48.50 | 48.45 | 49.23 |
| Width and height × 1.20 | 26.65 | 32.16 | 48.11 | 50.53 |
| Width and height × 0.90 | 41.35 | 46.77 | 48.69 | 49.03 |
| Center moved 10% right and down | 30.66 | 40.27 | 47.47 | 48.41 |
| Mixed sizes and offsets, three repeats | 38.39 | 42.50 | 48.46 | 49.07 |

Mixed trials independently scale each side by 0.9–1.2 and shift the center up to 10% per axis with a fixed seed (99672), clipping at image edges. These are simulated drawing differences. The three repeats use the same photos. For 26n, mean absolute count error fell from 2.359 to 2.075 per query, misses from 1,128 to 961 and false positives rose from 307 to 345. Exact count matches went from 167 to 164 out of 504. Without the strawberry group the F1 gain drops from 10.07 points to 3.93. Verify results for the intended objects.

At sensitivity 44 the adjusted 26n produced 994 misses and 306 false positives on the same mixed trials (F1 47.20, count error 2.131). This post-hoc comparison illustrates the trade-off. The default remains 50.

With a single box from the first reference photo there is no grid change. Across the same three mixed draws, alignment raised 26n F1 from 18.42 to 26.13. With two boxes (one per photo), F1 on the original annotations went from 41.25 to 41.73 and on loose boxes from 25.46 to 42.95. No quantitative comparison was made for three boxes or for grids with more than four boxes.

The 26s experiment used 8-bit stored weights with FP32 computation. Its mixed count error was 1.938. The mixed F1 difference versus the adjusted 26n was 0.61 points. A paired bootstrap of groups within each dataset (12,000 draws) gave a broad 95% interval of −4.93 to +5.15 points. A single example showed a larger difference, with 26s at 33.06 F1 versus 26.13 for 26n, but also 238 false positives versus 188 across the mixed trials. Keep the embedded 26n for this change. No additional model ships.

Exploratory runs used Chromium to prepare inputs and native ONNX Runtime CPU to reuse target features. We cross-checked the first positive and last control from each group on the first mixed draw using the 26n offline Chromium Worker. Miss and false-positive counts matched native results for all 48 queries before and after adjustment. Median Worker inference time on this shared CPU went from 1.47 to 2.13 seconds for the first photo and stayed near 0.76 seconds for the next. Physical phones and real user box variations remain unmeasured.

## Example composition and small objects

The Chromium smoke test (`scripts/test-browser-smoke.py`) uses the built-in
brass-nut photo, the embedded CPU model and Standard sensitivity. It registers
three boxes separately, then repeats the photo in a 2 × 2 grid to reduce the
apparent object size. It runs against both release formats.

| Input and scope | Observed result |
|---|---|
| Original photo, three separate registrations, standard scan | 9 of 9 (previous prompt composition found 1) |
| Repeated photo, full frame, standard scan | 0 of 36 |
| Repeated photo, lower-right quarter, standard scan | 9 of 9 |
| Repeated photo, full frame, High accuracy | 36 of 36 |
| Offset 5 × 5 grid, objects centered on the seams, High accuracy | 25 of 25 |

The first two rows are manual comparisons using the production model Worker.
The smoke test checks the last three through the UI, including the exported
marker positions, cancellation with prior markers in place, and Undo/Redo.
The offset grid puts a row and column directly on the seams. Overlap proportional
to each axis missed the middle row (20 of 25). Using the longer dimension for
both overlap margins recovered all five. Both synthetic fixtures reuse the
example photo. Results on unrelated scenes and physical phones still need
separate evaluation.

## Detection investigation — 2026-10-23

This is development-set evidence, not a general accuracy guarantee. The original
12 apple photos and six countable use-case inputs were held fixed, with the
original first exemplar or all three exemplars. A seventh full steel photo has
no reliable reference count and is excluded from scored aggregates; its crop is
already one of the six use cases. No evaluation photos are published in this repo.

### Findings

1. **Threshold calibration is the largest actionable cause.** Visual-prompt
   YOLOE26n scores are often below the former 25% cutoff even on clearly repeated
   objects. The default becomes 5%, with 1% available for more recall. Users still
   review and explicitly apply candidates; score percentages are not accuracy.
2. **No evidence of a broken ONNX conversion.** On the six initial steel/cans/
   screws probes, identical tensors and prompts yielded VPE error below 4e-7,
   score error below 5e-6 and box-coordinate error below 0.008 model pixels between
   the FP32 wrapper and native ONNX. This comparison does not test browser resize.
3. **RGB, 0–1 normalization, 640px letterboxing, 114 padding, xyxy decoding and
   same-class OR prompt masks agree with the intended pipeline.** PIL vs OpenCV
   interpolation changed few counts and did not explain the main deficit.
   Official float32 mask rasterization and our double-coordinate rasterization
   match on all scored inputs; the full steel image differs in 3/6400 boundary
   cells. No production preprocessing change was justified by these results.
4. **The branch choice is deliberate, not equivalent to official defaults.** The
   wrapper retains one2many + NMS while official YOLOE26 defaults to one2one.
   Both branches were compared. Switching to one2one did not consistently improve
   this task. The current branch remains.
5. **A bigger model does not automatically fix counting.** YOLOE26s, loaded with
   the official architecture/checkpoint, was tested using both branches and four
   thresholds. At 5%, three exemplars, its use-case MAE is 4.83 vs 1.00 for 26n.
   At 1% it improves to 0.50 but apples still have MAE 17.08. Its FP32 exported
   graph is 44.21 MiB (compact storage 22.28 MiB), compared with 26n at 12.54 MiB
   (compact 6.44 MiB). Retain 26n for the small browser target.

### Controlled native comparison

CPU PyTorch, PIL bilinear preprocessing, one2many, identical fixed three examples.
Candidate counts follow the app's NMS .5, containment .8 and minimum box .003.

| Group | 26n @25% MAE | @10% MAE | @5% MAE | @1% MAE |
|---|---:|---:|---:|---:|
| Six use-case inputs | 15.33 | 2.50 | 1.00 | 2.17 |
| Twelve apple photos | 33.42 | 28.83 | 25.25 | 18.33 |

MAE is mean absolute error in **number of objects per image**. Count agreement
can hide both misses and false positives. A secondary localization proxy uses
maximum one-to-one matching, allowing a match only when an annotated object point
is inside a predicted box. On six use cases at 5%, three exemplars, 181/186
predictions match points and 181/184 points are covered. At 25%, the corresponding
values are 91/92 and 91/184. These are **point-containment proxies**, not audited
detection precision/recall or box-IoU AP; loose or partial boxes can still match.
The local HTML report supplies overlays for visual inspection.

Thresholds were selected after observing these photos. Independent user-domain
photos and negative/control scenes are still needed to assess generalization.
Dense apples remain undercounted. Consider crop/tiling and counting-specialized
models next, with independent evaluation rather than fitting this subset.

### Compact CPU model

In-app Chromium, actual app CPU inference at 5% with compact weights produced
the following counts for three fixed examples: steel crop 29/27, logs 17/18,
cans 12/10, crates 17/17, bricks 11/12, screws 100/100. The prior browser 25%
baseline counts were 11, 11, 9, 7, 6, 46 respectively. Browser MAE improves from
15.67 to 1.00. With one example it improves from 26.67 to 3.00. These before/after
browser figures change threshold and weight storage together; the controlled
native comparisons above isolate their effects.

`scripts/model_lab/compact.py` stores eligible weights as FP16 and restores FP32
before computation. This works with the existing CPU/FP32 UI and avoids requiring
GPU FP16 support. File size: 13,151,186 → 6,756,087 bytes (48.6% reduction).
SHA-256: `d33ebb16c8cb03ef4b5e1888e759b96b4e0366769287f003798c3c1c75db41ba`.

Both passes were run for all 38 exemplar/input combinations. At 5%, counts changed
in 2/38 runs by one object (apples); all six use-case counts were unchanged.
Maximum raw differences across all anchors: VPE 0.00120, score 0.01570, box 38.34
model pixels. The box maximum includes weak unused anchors; this is a lossy model,
not numerical identity. On-disk savings do not imply equivalent runtime-memory
savings: the runtime can expand/fold weights back to FP32.

The generated HTML still loads an external model. A single HTML with the compact
model appears practical by file size, but its mobile peak memory, startup behavior
and distribution/source packaging are not yet validated. No new embedded-model
or Android-device compatibility claim is made by this investigation.

### Reproduction and licensing

- `scripts/model_lab/README.md`: pinned export/compaction environment and commands.
- Local report bundle: fixed manifests, image hashes/exemplars, native comparison
  JSON (1,216 combinations), compact validation JSON (38 two-pass comparisons),
  browser candidate results/screenshots, source package and generated HTML.
- Native/PIL counts and browser/canvas counts are reported separately.
- Ultralytics 8.4.131, torch 2.10.0 CPU, torchvision 0.25.0, ONNX 1.22.0,
  native ORT 1.29.0; browser CPU ORT 1.29.0.
- The user accepts AGPL-compliant source publication. AGPL permits commercial
  use subject to its obligations; proprietary embedding is a separate licensing
  decision. Official terms: https://www.ultralytics.com/license.
- Model-lab tools and exported YOLOE weights are AGPL-3.0-only. Historical app
  sources retain their MIT notice. A future combined distribution requires
  compatible terms, corresponding source and notices. Loading the model as a
  separate file does not automatically resolve these obligations.
- Official architecture/visual prompting docs: https://docs.ultralytics.com/models/yoloe/.

Repository checks passed; readable and self-extracting HTML both ran compact
CPU inference over loopback HTTP. A 100-marker batch, Undo/Redo, saved-draft
restoration and Japanese/English controls were verified. No console errors were
observed. Direct file opening was blocked by the browser automation URL policy.
The requested 360px viewport override did not actually apply (DOM remained
1265/1280px wide), so those captures are desktop evidence, not mobile validation.
Android hardware and direct-file execution remain unverified for this build.

The local source package includes build and export code. No evaluation photos or
new model files have been pushed to GitHub Pages as part of this investigation.
