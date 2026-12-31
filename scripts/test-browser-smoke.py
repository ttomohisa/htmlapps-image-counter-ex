"""Headless Chromium smoke checks of the actual release HTML, not mocked app logic.

No HTTP server: open file:// with networking disabled. Browser viewport emulation
does not establish Android hardware, camera permission, pinch or Safari support.
"""
import argparse
import base64
import json
import re
import zipfile
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "browser-smoke-results"
OUT.mkdir(exist_ok=True)
VERSION = json.loads((ROOT / "app.config.json").read_text(encoding="utf-8"))["version"]


def project_from_html(path):
    text = path.read_text(encoding="utf-8")
    match = re.search(r'<script id="imageCounterProject"[^>]*>(.*?)</script>', text, re.S)
    assert match, "Missing exported project data"
    return json.loads(match.group(1))


def session(browser, path, label, *, width=1280, height=900, mobile=False):
    context = browser.new_context(
        viewport={"width": width, "height": height}, device_scale_factor=1,
        is_mobile=mobile, has_touch=mobile, locale="en-US", offline=True,
        accept_downloads=True, service_workers="block"
    )
    errors, requests = [], []
    context.on("request", lambda req: requests.append(req.url)
               if req.url.startswith(("http://", "https://", "ws://", "wss://")) else None)
    context.add_init_script("""window.__smokeCsp = [];
    addEventListener('securitypolicyviolation', e => {
      window.__smokeCsp.push({uri:e.blockedURI,directive:e.effectiveDirective});
    });""")
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: print(f"[{label}] console {msg.type}: {msg.text}", flush=True)
            if msg.type in ("error", "warning") or msg.text.startswith("[worker-smoke]") else None)
    context.add_init_script("""(() => {
      // Observe existing worker messages, never change their contents or timing.
      const OriginalWorker = window.Worker;
      window.Worker = new Proxy(OriginalWorker, {
        construct(target, args, newTarget) {
          const worker = Reflect.construct(target, args, newTarget);
          worker.addEventListener('message', e => {
            if (e.data?.phase === 'error') console.error('[worker-smoke]', e.data.code, e.data.detail);
            else if (e.data?.phase) console.log('[worker-smoke]', e.data.phase);
          });
          worker.addEventListener('error', e => console.error('[worker-smoke] error', e.message));
          return worker;
        }
      });
    })()""")
    page.set_default_timeout(30000)
    try:
        page.goto(path.resolve().as_uri(), wait_until="load", timeout=90000)
        expect(page.locator("#startScreen")).to_be_visible(timeout=90000)
        expect(page.locator("header #versionBadge")).to_have_count(0)
        expect(page.locator("#footerVersion")).to_have_text("v" + VERSION)
        expect(page.locator("#buildVersion")).to_have_text(VERSION)
        if page.locator("html").get_attribute("lang") != "en":
            page.locator("#langBtn").click()
        expect(page.locator("html")).to_have_attribute("lang", "en")
        footer = page.locator("body > footer[data-bk-footer]")
        expect(footer).to_have_count(1)
        if width > 820:
            expect(footer).to_be_visible()
        else:
            expect(footer).to_be_hidden()
        expect(footer.get_by_role("link", include_hidden=True)).to_have_attribute("href", "https://github.com/ttomohisa/htmlapps-image-counter-ex")
        return context, page, errors, requests
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-startup-failure.png")))
        context.close()
        raise


def verify_browser(page, errors, requests):
    assert not errors, f"Unhandled page errors: {errors}"
    assert not requests, f"Unexpected runtime network requests: {requests}"
    violations = page.evaluate("window.__smokeCsp || []")
    assert not violations, f"CSP violations: {violations}"


def no_horizontal_overflow(page):
    widths = page.evaluate("({scroll:document.documentElement.scrollWidth,view:document.documentElement.clientWidth})")
    assert widths["scroll"] <= widths["view"] + 1, widths


def offline_help(browser, path, label, variant, width, height):
    label = f"{label}-{width}x{height}-help"
    context, page, errors, requests = session(browser, path, label, width=width, height=height, mobile=width <= 640)
    try:
        help_button = page.locator("#helpBtn")
        about = page.locator("#helpDlg [data-bk-about]")
        info = about.locator("[data-bk-info]")
        license_text = about.locator("#appLicenseText")
        # The complete license must be available before opening Help or starting detection.
        assert license_text.text_content().strip() == (ROOT / "LICENSE").read_text(encoding="utf-8-sig").strip()
        # Capture writes without touching the system clipboard. Deny the second write.
        page.evaluate("""() => {
            window.__smokeCopyWrites = [];
            Object.defineProperty(navigator, 'clipboard', {value: {async writeText(text) {
                window.__smokeCopyWrites.push(text);
                if (window.__smokeCopyWrites.length > 1) throw new DOMException('Denied', 'NotAllowedError');
            }}});
        }""")
        for lang, title in (("en", "About this app"), ("ja", "アプリ情報")):
            if lang == "ja":
                page.locator("#langBtn").press("Enter")
            expect(page.locator("html")).to_have_attribute("lang", lang)
            help_button.press("Enter")
            summary = about.locator(":scope > summary")
            expect(summary).to_have_text(title)
            expect(info).to_be_hidden()
            summary.press("Enter")
            expect(about.locator("#buildVersion")).to_be_visible()
            built = about.locator("#builtAt")
            expect(built).to_have_text(re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$"))
            expected = f"Image Counter EX / v{VERSION} / {built.inner_text()} / {variant}"
            revision = info.get_attribute("data-revision")
            if revision:
                expected += " / " + revision
            info.locator("[data-bk-copy]").press("Enter")
            copied = page.evaluate("window.__smokeCopyWrites.at(-1)")
            assert copied == expected, f"Unexpected version info in {label} ({lang})"
            if lang == "ja":
                expect(info.locator("[data-bk-select]")).to_be_visible()
                expect(info.locator("[data-bk-select]")).to_have_value(expected)
            else:
                expect(info.locator("[role=status]")).to_have_text("Copied")
            about.locator("#appLicenseDetails > summary").press("Enter")
            expect(license_text).to_be_visible()
            assert license_text.evaluate("""node => {
                node.scrollIntoView({block:'end'});
                const body = node.closest('.dlg-body').getBoundingClientRect();
                const end = node.getBoundingClientRect().bottom;
                return end > body.top && end <= body.bottom + 1 && end <= innerHeight + 1;
            }"""), "Last license line is unreachable"
            no_horizontal_overflow(page)
            page.keyboard.press("Escape")
            expect(page.locator("#helpDlg")).to_be_hidden()
            expect(help_button).to_be_focused()
        verify_browser(page, errors, requests)
        print(f"[PASS] {label}: offline Help, JA/EN, copy and fallback, license, focus", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-failure.png")))
        raise
    finally:
        context.close()


def export_project(page, path, *, check_results=False):
    page.locator("#exportBtn:visible, #mobExport:visible").first.click()
    expect(page.locator("#exportDlg")).to_be_visible()
    expect(page.locator("#saveZip")).to_be_hidden()
    if check_results:
        page.locator("#exportName").fill("Inventory count")
        page.locator("#chooseResults").click()
        expect(page.locator("#exportExt")).to_have_text(".zip")
        for option, include_images in (("#zipCsvOnly", False), ("#zipIncludeImages", True)):
            page.locator(option).check()
            with page.expect_download(timeout=90000) as event:
                page.locator("#saveZip").click()
            download = event.value
            assert download.suggested_filename == "Inventory count.zip"
            with zipfile.ZipFile(download.path()) as archive:
                entries = archive.namelist()
                assert entries[:2] == ["markers.csv", "summary.csv"], entries
                assert len(entries) == (4 if include_images else 2), entries
                assert all(entry.endswith(".jpg") for entry in entries[2:])
        page.locator("#saveBack").click()
        expect(page.locator("#chooseResults")).to_be_focused()
        expect(page.locator("#exportExt")).to_have_text(".html")
        expect(page.locator("#exportName")).to_have_value("Inventory count")
    with page.expect_download(timeout=90000) as event:
        page.locator("#saveViewer").click()
    event.value.save_as(str(path))
    page.locator("#exportDlg .dlg-close").click()
    return project_from_html(path)


def sample_photo_point(page, u, v):
    # The viewer fits the unrotated brass-nut sample inside 96% of the canvas.
    # Re-read its frame after tools/results open because the canvas can resize.
    frame = page.locator("#canvas").bounding_box()
    width, height = page.locator("#practicePhoto").evaluate("(p) => [p.naturalWidth, p.naturalHeight]")
    scale = min(frame["width"] / width, frame["height"] / height) * .96
    return (frame["x"] + frame["width"]/2 + (u-.5)*width*scale,
            frame["y"] + frame["height"]/2 + (v-.5)*height*scale)


def draw_partial_example(page):
    # Offset the middle-right box enough to exercise a real miss. The old
    # slightly loose fixture now finds all nine and is checked separately.
    page.mouse.move(*sample_photo_point(page, .73125, .32344))
    page.mouse.down()
    page.mouse.move(*sample_photo_point(page, .86875, .58594), steps=5)
    page.mouse.up()


def check_nine_nuts(markers):
    assert len(markers) == 9
    for x in (.207, .5, .79):
        for y in (.19, .49, .796):
            assert sum(m["x"] <= x <= m["x"] + m["w"] and
                       m["y"] <= y <= m["y"] + m["h"] for m in markers) == 1


def refined_example(browser, path, label):
    context, page, errors, requests = session(browser, path, label)
    try:
        page.locator("#sampleBtn").click()
        page.locator("#workspaceDetect").click()
        page.mouse.move(*sample_photo_point(page, .728, .346))
        page.mouse.down()
        page.mouse.move(*sample_photo_point(page, .864, .621), steps=5)
        page.mouse.up()
        page.locator("#workspaceDetect").click()
        expect(page.locator("#photoDetectionUndo")).to_be_visible(timeout=180000)
        project = export_project(page, OUT / (label + "-refined.html"))
        check_nine_nuts(project["images"][0]["markers"])
        saved, = project["categories"][0]["detectionReference"]["examples"]
        assert abs(saved["x"] - .728) < .005
        assert abs(saved["y"] - (.346 * 2/3 + 106/640)) < .005
        assert abs(saved["w"] - .136) < .005 and abs(saved["h"] - .275 * 2/3) < .005
        verify_browser(page, errors, requests)
        print(f"[{label}] loose example 9/9, original box preserved", flush=True)
    finally:
        context.close()


def four_loose_examples(browser, path, label):
    """Four loose corners on the practice photo used to produce seven detections."""
    context, page, errors, requests = session(browser, path, label)
    try:
        page.locator("#sampleBtn").click()
        page.locator("#workspaceDetect").click()
        corners = [(x, y) for x in (.207, .79) for y in (.19, .79)]
        for x, y in corners:
            page.mouse.move(*sample_photo_point(page, x - .11, y - .16))
            page.mouse.down()
            page.mouse.move(*sample_photo_point(page, x + .11, y + .16), steps=4)
            page.mouse.up()
        page.locator("#workspaceDetect").click()
        expect(page.locator("#photoDetectionUndo")).to_be_visible(timeout=180000)
        project = export_project(page, OUT / (label + "-four-loose.html"))
        check_nine_nuts(project["images"][0]["markers"])
        reference = project["categories"][0]["detectionReference"]
        assert len(reference["examples"]) == 4
        for saved, (x, y) in zip(reference["examples"], corners):
            assert abs(saved["x"] - (x - .11)) < .005
            assert abs(saved["y"] - ((y - .16) * 2/3 + 106/640)) < .005
            assert abs(saved["w"] - .22) < .005 and abs(saved["h"] - .32 * 2/3) < .005
        expect(page.locator("#saveState")).to_have_text("Saved in this browser", timeout=90000)
        verify_browser(page, errors, requests)
        page.reload(timeout=90000)
        page.locator("#restoreDraft").click()
        expect(page.locator("#summaryTotal")).to_have_text("9")
        restored = export_project(page, OUT / (label + "-four-restored.html"))
        assert restored["categories"][0]["detectionReference"] == reference
        verify_browser(page, errors, requests)
        print(f"[{label}] four loose examples, 9/9, original boxes preserved after restore", flush=True)
    finally:
        context.close()


def desktop(browser, path, label):
    context, page, errors, requests = session(browser, path, label)
    try:
        page.locator("#sampleBtn").click()
        expect(page.locator("#workspace")).to_be_visible()
        expect(page.locator("#currentImageName")).to_have_text("sample-1.jpg")
        expect(page.locator("#countingMethod")).to_have_value("point")
        page.locator("#canvas").click()
        expect(page.locator("#summaryTotal")).to_have_text("1")
        page.locator("#undoBtn").click()
        expect(page.locator("#summaryTotal")).to_have_text("0")
        page.locator("#redoBtn").click()
        expect(page.locator("#summaryTotal")).to_have_text("1")
        page.locator("#canvas").click()
        expect(page.locator("#markerPop")).to_be_visible()
        page.locator("#reviewMarker").click()
        expect(page.locator("#reviewMarker")).to_have_attribute("aria-pressed", "true")
        page.locator("#reviewMarker").click()
        page.locator("#moveMarker").click()
        canvas = page.locator("#canvas")
        box = canvas.bounding_box()
        canvas.click(position={"x": box["width"] * .60, "y": box["height"] * .55})
        expect(page.locator("#markerPop")).to_be_visible()
        expect(page.locator("#reviewMarker")).to_have_attribute("aria-pressed", "false")
        page.locator("#selectMoreMarkers").click()
        expect(page.locator("#reviewSelectionCount")).to_have_text("1 selected")
        page.locator("#reviewRange").click()
        expect(page.locator("#reviewRange")).to_have_attribute("aria-pressed", "true")
        page.locator("#reviewDelete").click()
        expect(page.locator("#summaryTotal")).to_have_text("0")
        page.locator("#undoBtn").click()
        expect(page.locator("#summaryTotal")).to_have_text("1")
        page.locator("#finishSelection").click()
        page.locator("#countingMethod").select_option("rect")
        expect(page.locator("#canvasWrap")).to_have_attribute("data-mode", "rect")
        page.locator("#panMode").click()
        expect(page.locator("#panMode")).to_have_attribute("aria-pressed", "true")
        page.locator("#panMode").click()
        expect(page.locator("#canvasWrap")).to_have_attribute("data-mode", "rect")
        page.locator("#countingMethod").select_option("point")
        canvas.click(position={"x": box["width"] * .60, "y": box["height"] * .55})
        page.locator("#deleteMarker").click()
        expect(page.locator("#summaryTotal")).to_have_text("0")
        if not page.locator("#inspectorTabProject").is_visible():
            page.locator("#mobileReviewToggle").click()
        page.locator("#inspectorTabProject").click()
        if not page.locator("#quickMarkers").is_visible():
            page.locator("#workspaceDisplay > summary").click()
        page.locator("#quickMarkers").click()
        # At the standard sensitivity this middle-right example finds eight
        # nuts, leaving the bottom-left nut for a manual correction.
        page.locator("#workspaceDetect").click()
        layer = page.locator("#photoExampleLayer")
        expect(layer).to_be_visible()
        expect(page.locator("#workspaceDetect")).to_be_disabled()
        draw_partial_example(page)
        expect(page.locator("#summaryTotal")).to_have_text("0")
        expect(page.locator("#workspaceDetect")).to_be_enabled()
        page.locator("#workspaceDetect").click()
        expect(layer).to_be_hidden()
        expect(page.locator("#photoDetectionSummary")).to_have_text("8 added · 8 total", timeout=180000)
        expect(page.locator("#photoDetectionUndo")).to_be_visible()
        expect(page.locator("#quickProgressText")).to_contain_text(
            re.compile(r"Finished|Stopped on error|Cancelled|Work changed"), timeout=180000
        )
        status = page.locator("#quickProgressText").inner_text()
        page.locator("#comparePhoto").click()
        assert page.evaluate("""() => {
            const original = document.querySelector('#compareBase').toDataURL();
            return original !== document.querySelector('#compareMarked').toDataURL();
        }"""), "Hidden workspace markers must remain visible in the counted comparison."
        page.locator("#compareDlg .dlg-close").click()
        expect(page.locator("#quickMarkers")).not_to_have_class(re.compile(r"\bactive\b"))
        rows = page.locator("#quickResults").text_content()
        print(f"[{label}] detection: {status} | {rows}", flush=True)
        assert "Finished" in status, f"Detection failed: {status}; rows: {rows}"
        expect(page.locator("#countingMethod")).to_have_value("point")
        before = page.locator("#canvas").bounding_box()
        page.mouse.click(*sample_photo_point(page, .206, .795))
        expect(page.locator("#mobileCount")).to_have_text("9")
        expect(page.locator("#comparePhoto")).to_be_visible()
        assert page.locator("#canvas").bounding_box() == before
        expect(page.locator("#photoDetectionResult")).to_be_hidden()
        work = OUT / (label + "-work.html")
        project = export_project(page, work, check_results=True)
        assert len(project["images"]) == 2
        markers = project["images"][0]["markers"]
        assert len(markers) == 9 and sum(m["shape"] == "rect" for m in markers) == 8
        point = next(m for m in markers if m["shape"] == "point")
        assert abs(point["x"] - .206) < .01 and abs(point["y"] - .795) < .01
        assert project["images"][0]["detectionChecks"], "No successful detection check"
        assert all(check["reviewed"] for check in project["images"][0]["detectionChecks"])
        assert not any(m.get("needsReview") for m in project["images"][0]["markers"])
        expect(page.locator("#photoReviewCount")).to_have_text("In progress")
        expect(page.locator("#countingMethod")).to_have_value("point")
        assert any(cat.get("detectionReference") for cat in project["categories"])
        expect(page.locator("#saveState")).to_have_text("Saved in this browser", timeout=90000)
        verify_browser(page, errors, requests)
        page.screenshot(path=str(OUT / (label + "-desktop.png")))
        # IndexedDB restore is a separate test from explicit HTML import.
        page.reload(wait_until="load", timeout=90000)
        expect(page.locator("#restoreDraft")).to_be_visible(timeout=90000)
        page.locator("#restoreDraft").click()
        expect(page.locator("#currentImageName")).to_have_text("sample-1.jpg")
        expect(page.locator("#summaryTotal")).to_have_text(str(sum(len(im["markers"]) for im in project["images"])))
        verify_browser(page, errors, requests)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-desktop-failure.png")))
        raise
    finally:
        context.close()

    # Reopen exported work in an independent browser context.
    context, page, errors, requests = session(browser, path, label + "-import")
    try:
        page.locator("#viewerInput").set_input_files(str(work))
        expect(page.locator("#currentImageName")).to_have_text("sample-1.jpg", timeout=90000)
        restored = export_project(page, OUT / (label + "-roundtrip.html"))
        assert [im["id"] for im in restored["images"]] == [im["id"] for im in project["images"]]
        for old, new in zip(project["images"], restored["images"]):
            assert old["markers"] == new["markers"]
            assert old.get("detectionChecks", []) == new.get("detectionChecks", [])
        assert [cat.get("detectionReference") for cat in restored["categories"]] == [
            cat.get("detectionReference") for cat in project["categories"]
        ]
        verify_browser(page, errors, requests)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-import-failure.png")))
        raise
    finally:
        context.close()
    return project


def review_in_place(browser, path, label, width, height):
    """A fresh touch viewport, real detection, then the missed lower-left nut."""
    label = f"{label}-{width}x{height}-review"
    ctx, page, errors, requests = session(browser, path, label, width=width, height=height, mobile=True)
    el = page.locator
    try:
        if width not in (320, 640):
            el("#langBtn").click()
        el("#sampleBtn").tap()
        el("#workspaceDetect").tap()
        expect(el("#photoExampleLayer")).to_be_visible()
        draw_partial_example(page)
        el("#workspaceDetect").tap()
        expect(el("#photoDetectionUndo")).to_be_visible(timeout=180000)
        expect(el("#mobileCount")).to_have_text("8")
        no_horizontal_overflow(page)
        assert el("#nextImage").evaluate("""btn => {
          const r=btn.getBoundingClientRect();
          return btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }"""), "Next photo is obscured"
        # Check hit ownership, not just visual boxes: an overlay can intercept taps.
        for u in (.207, .5, .79):
            for v in (.19, .49, .796):
                point = sample_photo_point(page, u, v)
                assert page.evaluate("([x,y]) => document.elementFromPoint(x,y)?.id", point) == "canvas", point

        def comparison():
            el("#comparePhoto").tap()
            expect(el("#compareDlg")).to_be_visible()
            # A focus or press would auto-scroll and mask an offscreen touch slider.
            assert el("#compareRange").evaluate("""slider => {
              const r=slider.getBoundingClientRect(), d=slider.closest('dialog').getBoundingClientRect();
              return r.top >= d.top && r.bottom <= d.bottom &&
                document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === slider;
            }"""), "Comparison slider must fit before scrolling"
            el("#compareRange").press("ArrowRight")
            expect(el("#compareRange")).to_have_value("51")
            # Verify both the exact photo framing and that the live overlay changed.
            pixels = page.evaluate("""async () => Promise.all(['compareBase','compareMarked'].map(async id => {
              const c=document.getElementById(id),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
              return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
            }))""")
            el("#compareDlg .dlg-close").tap()
            return pixels

        frame = el("#canvas").bounding_box()
        before = comparison()
        point = sample_photo_point(page, .206, .795)
        page.touchscreen.tap(*point)
        expect(el("#mobileCount")).to_have_text("9")
        expect(el("#photoDetectionUndo")).to_be_hidden()
        assert el("#canvas").bounding_box() == frame
        after = comparison()
        assert after[0] == before[0] and after[1] != before[1]
        # On small canvases a new popover can appear underneath the same finger.
        # A tap must select, never click Delete / Flag / Select more in that popover.
        for u, v in ((.79, .49), (.5, .796)):
            page.touchscreen.tap(*sample_photo_point(page, u, v))
            expect(el("#markerPop")).to_be_visible()
            expect(el("#reviewMarker")).to_have_attribute("aria-pressed", "false")
            expect(el("#mobileCount")).to_have_text("9")
            expect(el("#reviewToolbar")).to_be_hidden()
            el("#canvasWrap").press("Escape")
            expect(el("#markerPop")).to_be_hidden()
        page.touchscreen.tap(*point)
        el("#deleteMarker").tap()
        expect(el("#mobileCount")).to_have_text("8")
        assert el("#canvas").bounding_box() == frame
        assert comparison() == before
        el("#mobUndo").tap()
        assert comparison() == after
        el("#mobRedo").tap()
        expect(el("#mobileCount")).to_have_text("8")
        # Zoom off-center and confirm that a correction does not refit or recenter it.
        page.mouse.move(*point)
        page.mouse.wheel(0, -120)
        zoomed = comparison()
        assert zoomed[0] != before[0]
        page.touchscreen.tap(*point)
        expect(el("#mobileCount")).to_have_text("9")
        assert comparison()[0] == zoomed[0]
        el("#reviewMore").tap()
        expect(el("#fbPhoto")).to_be_visible()
        el("#reviewMore").tap()
        assert el("#canvas").bounding_box() == frame
        el("#reviewNext").tap()
        expect(el("#currentImageName")).to_have_text("sample-2.jpg")
        expect(el("#comparePhoto")).to_be_hidden()
        el("#prevImage").tap()
        expect(el("#completeBtn")).to_have_attribute("aria-pressed", "true")
        expect(el("#mobileCount")).to_have_text("9")
        expect(el("#comparePhoto")).to_be_visible()
        verify_browser(page, errors, requests)
        print(f"[{label}] nine targets, 8 to 9, delete, history, zoom, compare and advance", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-failure.png")))
        raise
    finally:
        ctx.close()


def narrow(browser, path, label, project, width):
    label = f"{label}-{width}"
    context, page, errors, requests = session(browser, path, label, width=width, height=844, mobile=True)
    try:
        no_horizontal_overflow(page)
        page.locator("#langBtn").click()
        expect(page.locator("html")).to_have_attribute("lang", "ja")
        no_horizontal_overflow(page)
        # Exercise actual file-input path using a sample raster and long filename.
        im = project["images"][0]
        data = base64.b64decode(im["dataUrl"].split(",", 1)[1])
        suffix = "webp" if im["dataUrl"].startswith("data:image/webp") else "jpg"
        photo_name = "long-sample-photo-" * 7 + "." + suffix
        second_name = "second." + suffix
        page.locator("#filesInput").set_input_files([
            {"name": name, "mimeType": im["dataUrl"].split(";", 1)[0][5:], "buffer": data}
            for name in (photo_name, second_name)
        ])
        expect(page.locator("#workspace")).to_be_visible()
        expect(page.locator("#currentImageName")).to_have_text(photo_name)
        page.locator("#workspaceDetect").tap()
        layer = page.locator("#photoExampleLayer")
        expect(layer).to_be_visible()
        frame = layer.bounding_box()
        touch = context.new_cdp_session(page)
        for kind, u, v in (("touchStart", .45, .45), ("touchMove", .55, .55), ("touchEnd", 0, 0)):
            points = [] if kind == "touchEnd" else [{"x": frame["x"]+frame["width"]*u, "y": frame["y"]+frame["height"]*v}]
            touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        touch.detach()
        expect(page.locator("#workspaceDetect")).to_be_enabled()
        expect(page.locator("#mobileCount")).to_have_text("0")
        no_horizontal_overflow(page)
        # The numeric editor is the keyboard-accessible path for this same draft.
        page.locator("#photoExampleEdit").focus()
        page.keyboard.press("Enter")
        expect(page.locator("#autoDlg")).to_be_visible()
        expect(page.locator("#autoSaveDetect")).to_be_enabled()
        page.locator("#autoCloseEditor").tap()
        expect(page.locator("#autoDlg")).to_be_hidden()
        complete = page.locator("#completeBtn")
        position = page.locator("#photoPosition")
        expect(position).to_have_text("1 / 2枚")
        complete.click()
        expect(complete).to_have_attribute("aria-pressed", "true")
        expect(position).to_have_text("1 / 2枚")
        page.locator("#nextImage").click()
        expect(complete).to_have_attribute("aria-pressed", "false")
        expect(position).to_have_text("2 / 2枚")
        history_buttons = [page.locator(selector) for selector in ("#mobUndo", "#mobRedo")]
        history_positions = [button.bounding_box() for button in history_buttons]
        position.click()
        sheet = page.locator('#workspaceInspector[role="dialog"]')
        expect(sheet).to_be_visible()
        expect(page.locator("#inspectorTabPhotos")).to_be_focused()
        preview = page.locator("#canvasWrap").bounding_box()
        assert preview["height"] > 40 and preview["y"] + preview["height"] <= sheet.bounding_box()["y"] + 2
        assert [button.bounding_box() for button in history_buttons] == history_positions
        page.locator("#inspectorTabProject").click()
        position.click()
        expect(page.locator("#inspectorPhotos")).to_be_visible()
        page.keyboard.press("Escape")
        expect(sheet).to_be_hidden()
        expect(position).to_be_focused()
        position.click()
        page.locator("#imageStrip .thumb").first.click()
        expect(sheet).to_be_hidden()
        expect(page.locator("#canvasWrap")).to_be_focused()
        expect(complete).to_have_attribute("aria-pressed", "true")
        no_horizontal_overflow(page)
        page.locator("#langBtn").click()
        expect(page.locator("html")).to_have_attribute("lang", "en")
        no_horizontal_overflow(page)
        page.locator("#helpBtn").click()
        expect(page.locator("#helpDlg")).to_be_visible()
        assert page.locator("#helpDlg").evaluate("(d) => d.getBoundingClientRect().width <= innerWidth + 1")
        page.locator("#helpDlg .dlg-close").click()
        verify_browser(page, errors, requests)
        page.screenshot(path=str(OUT / (label + "-mobile.png")))
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-failure.png")))
        raise
    finally:
        context.close()



def example_manager(browser, path, label):
    """Exercise the real photo picker, multi-source editor and persisted model prompt."""
    context, page, errors, requests = session(browser, path, label)
    element = page.locator
    try:
        element("#sampleBtn").click()
        element("#canvas").click()
        element("#showReferences").press("Enter")
        expect(element("#refEmpty")).to_be_visible()
        element("#refAdd").click()
        element("#refDestination").select_option("new")
        element("#refName").fill("Nuts & bolts")
        payload = page.evaluate("document.querySelector('#practicePhoto').src.split(',')[1]")
        files = [{"name": name, "mimeType": "image/jpeg", "buffer": base64.b64decode(payload)}
                 for name in ("front.jpg", "side.jpg")]
        element("#refFiles").set_input_files([files[0]] * 21)
        expect(element("#refPickerStatus")).to_contain_text("20")
        element("#refFiles").set_input_files([files[0], dict(files[1], buffer=b"")])
        expect(element("#refPickerStatus")).to_have_text(re.compile("image", re.I))
        expect(element("#referenceGrid section")).to_have_count(2)
        element("#refFiles").set_input_files(files)
        expect(element("#autoSources button")).to_have_count(2)
        page.keyboard.press("Escape")
        expect(element("#refEmpty")).to_be_visible()
        expect(element("#referenceGrid section")).to_have_count(2)
        element("#refAdd").click()
        element("#refDestination").select_option("new")
        element("#refName").fill("Nuts & bolts")
        element("#refFiles").set_input_files(files)
        expect(element("#autoCanvas")).to_be_visible()
        element("#autoCanvas").press("ArrowRight")
        element("#autoSources button").last.press("Enter")
        element("#autoCanvas").press("Shift+ArrowRight")
        element("#autoSave").press("Enter")
        expect(element("#refFilename")).to_have_text("side.jpg")
        expect(element("#refIndex")).to_have_text("2 / 2")
        element("#refCrop").press("Enter")
        expect(element("#refCrop")).to_have_attribute("aria-pressed", "true")
        element("#refOriginal").click()
        element("#refExpand").click()
        expect(element("#referenceGrid")).to_be_hidden()
        element("#refExpand").click()
        element("#refPrev").click()
        expect(element("#refFilename")).to_have_text("front.jpg")
        element("#refEdit").click()
        expect(element("#autoCanvas")).to_be_visible()
        element("#autoCanvas").press("ArrowRight")
        element("#autoSave").click()
        element("#refDelete").click()
        element("#confirmOk").click()
        expect(element("#refFilename")).to_have_text("side.jpg")
        expect(element("#refIndex")).to_have_text("1 / 1")
        page.keyboard.press("Escape")
        element("#undoBtn").click()
        element("#redoBtn").click()
        element("#undoBtn").click()
        expect(element("#summaryTotal")).to_have_text("1")
        work = OUT / (label + "-examples.html")
        project = export_project(page, work)
        assert len(project["images"]) == 2, "Example-only files became targets"
        assert len(project["categories"]) == 3
        ref = project["categories"][-1]["detectionReference"]
        assert len(ref["examples"]) == 2
        front, side = ref["sources"]
        assert abs(front["examples"][0]["x"] - .32) < 1e-8
        assert abs(side["examples"][0]["w"] - .41) < 1e-8
        expect(element("#saveState")).to_have_text("Saved in this browser", timeout=90000)
        page.reload()
        element("#restoreDraft").click()
        element("#showReferences").click()
        expect(element("#refFilename")).to_have_text("front.jpg")
        element("#refNext").click()
        expect(element("#refFilename")).to_have_text("side.jpg")
        page.keyboard.press("Escape")
        element("#canvasCategoryRow .fast-cat").last.click()
        element("#workspaceDetect").click()
        expect(element("#quickProgressText")).to_contain_text("Finished", timeout=180000)
        verify_browser(page, errors, requests)
    finally:
        context.close()

    context, page, errors, requests = session(browser, path, label, width=320, height=740, mobile=True)
    element = page.locator
    try:
        element("#viewerInput").set_input_files(work)
        element("#langBtn").click()
        element("#showReferences").tap()
        expect(element("#refIndex")).to_have_text("1 / 2")
        expect(element("#refType")).to_have_text("Nuts & bolts")
        element("#refNext").tap()
        expect(element("#refFilename")).to_have_text("side.jpg")
        element("#refEdit").tap()
        expect(element("#autoSources button").last).to_have_attribute("aria-pressed", "true")
        for selector in ("#referenceDlg", "#autoDlg", "#autoDlg .dlg-body"):
            assert element(selector).evaluate("e => e.scrollWidth <= e.clientWidth + 1"), selector
        element("#autoCloseEditor").tap()
        for _ in range(2):
            element("#refDelete").tap()
            element("#confirmOk").tap()
            expect(element("#refMessage")).to_contain_text("削除しました")
        expect(element("#refEmpty")).to_be_visible()
        expect(element("#referenceGrid section")).to_have_count(3)
        element("#referenceGrid .ref-plus").first.tap()
        element("#refProject button").first.tap()
        element("#autoSave").tap()
        expect(element("#refFilename")).to_have_text("sample-1.jpg")
        no_horizontal_overflow(page)
        verify_browser(page, errors, requests)
    finally:
        context.close()


def append_example(browser, path, label):
    """Reopen the current photo with one saved example and no new boxes."""
    context, page, errors, requests = session(browser, path, label, width=390, height=760, mobile=True)
    el = page.locator
    try:
        el("#langBtn").tap()
        el("#sampleBtn").tap()
        el("#showReferences").tap()
        el("#refAdd").tap()
        el("#refProject button").first.tap()
        el("#autoSave").tap()
        expect(el("#autoDlg")).to_be_hidden()
        page.keyboard.press("Escape")
        el("#photoAppendExample").tap()
        expect(el("#autoTitle")).to_have_text("見本を追加")
        expect(el("#autoExampleCount")).to_have_text("登録済み 1 / 20")
        expect(el("#autoGuide")).to_be_visible()
        for selector in ("#autoExampleToolbar", "#autoMore", "#autoSaveActions", "#autoPanMode"):
            expect(el(selector)).to_be_hidden()
        canvas = el("#autoCanvas")
        frame = canvas.bounding_box()
        el("#autoZoomIn").tap()
        expect(el("#autoPanMode")).to_be_visible()
        el("#autoZoomLabel").tap()
        expect(el("#autoZoomLabel")).to_have_text("100%")
        touch = context.new_cdp_session(page)
        for kind, u, v in (("touchStart", .42, .38), ("touchMove", .58, .62), ("touchEnd", 0, 0)):
            points = [] if kind == "touchEnd" else [{"x": frame["x"]+frame["width"]*u, "y": frame["y"]+frame["height"]*v}]
            touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        touch.detach()
        expect(el("#autoExampleCount")).to_have_text("合計 2 / 20")
        expect(el("#autoSaveDetect")).to_be_in_viewport()
        expect(el("#autoRemoveExample")).to_be_visible()
        assert canvas.bounding_box() == frame
        canvas.tap()
        expect(el("#autoSelectMode")).to_have_attribute("aria-pressed", "true")
        assert canvas.bounding_box() == frame
        el("#autoDeleteExample").tap()
        expect(el("#autoGuide")).to_be_visible()
        expect(el("#autoExampleCount")).to_have_text("登録済み 1 / 20")
        expect(el("#autoSaveActions")).to_be_hidden()
        el("#autoBoundsDetails summary").press("Enter")
        el("#autoAddBounds").press("Enter")
        expect(el("#autoSaveDetect")).to_be_enabled()
        el("#autoAddBounds").press("Enter")
        el("#autoMore summary").press("Enter")
        expect(el("#autoClearExamples")).to_have_text("この写真の枠を消す")
        page.keyboard.press("Escape")
        expect(el("#autoMore summary")).to_be_focused()
        el("#autoMore summary").press("Enter")
        el("#autoClearExamples").press("Enter")
        expect(canvas).to_be_focused()
        expect(el("#autoExampleCount")).to_have_text("登録済み 1 / 20")
        page.keyboard.press("Escape")
        expect(el("#autoDlg")).to_be_hidden()
        verify_browser(page, errors, requests)
    finally:
        context.close()


def sensitivity_preview(browser, path, label):
    """Exercise score filtering on real worker output, including a cancelled second run."""
    context, page, errors, requests = session(browser, path, label)
    el = page.locator
    try:
        el("#sampleBtn").click()
        el("#workspaceDetect").click()
        draw_partial_example(page)
        el("#workspaceDetect").click()
        expect(el("#photoDetectionUndo")).to_be_visible(timeout=180000)
        expect(el("#summaryTotal")).to_have_text("8")
        el("#inspectorTabDetection").click()
        el(".detect-options summary").click()
        el("#quickMode").select_option("replace")
        el("#previewOpen").click()
        expect(el("#pvDuplicates")).to_have_text("−8", timeout=180000)
        expect(el("#pvAdd")).to_be_disabled()
        el("#pvRange").fill("100")
        expect(el("#pvAdd")).to_have_text("＋ Add 1")
        expect(el("#summaryTotal")).to_have_text("8")
        page.keyboard.press("Escape")
        expect(el("#previewOpen")).to_be_focused()
        expect(el("#autoThreshold")).to_have_value("0.05")
        el("#photoDetectionUndo").click()
        expect(el("#summaryTotal")).to_have_text("0")
        el("#workspacePreview").click()
        expect(el("#pvRange")).to_have_value("50")
        expect(el("#pvFound")).to_have_text("8", timeout=180000)
        boxes = el("#pvChoices button:visible")
        expect(boxes).to_have_count(8)
        boxes.first.press("Space")
        expect(el("#pvExcluded")).to_have_text("−1")
        el("#pvRange").fill("0")
        el("#pvRange").fill("75")
        expect(el("#pvFound")).to_have_text("9")
        expect(el("#pvExcluded")).to_have_text("−1")
        expect(el("#pvAdd")).to_have_text("＋ Add 8")
        assert el("#sensitivityDlg").evaluate("e => !e.getAnimations({subtree:true}).length")
        el("#pvRestore").click()
        expect(el("#pvAdd")).to_have_text("＋ Add 9")
        el("#pvVisibility").click()
        expect(boxes).to_have_count(0)
        el("#pvVisibility").click()
        el("#pvZoomIn").click()
        expect(el("#pvFit")).to_have_text("150%")
        el("#pvFit").click()
        boxes.first.click()
        el("#pvAdd").click()
        expect(el("#summaryTotal")).to_have_text("8")
        assert abs(float(el("#autoThreshold").input_value()) - .05 / 5**.5) < 1e-10
        saved = export_project(page, OUT / (label + "-preview.html"))
        assert saved["categories"][0]["detectionSensitivity"] == 75
        assert len(saved["images"][0]["markers"]) == 8
        el("#undoBtn").click()
        expect(el("#summaryTotal")).to_have_text("0")
        expect(el("#autoThreshold")).to_have_value("0.05")
        el("#redoBtn").click()
        el("#workspacePreview").click()
        expect(el("#pvRange")).to_have_value("75")
        el("#pvCancel").click()
        expect(el("#summaryTotal")).to_have_text("8")
        el("#workspaceDetect").click()
        expect(el("#summaryTotal")).to_have_text("9", timeout=180000)
        verify_browser(page, errors, requests)
        print(f"[{label}] preview 8 to 9, exclusions, cancel, saved level, Undo/Redo and direct count", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-preview-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


def missed_items(browser, path, label):
    """Real photo prompts, touch selection, review and additive commit on both builds."""
    context, page, errors, requests = session(browser, path, label, mobile=True)
    el = page.locator

    def point(u, v):
        frame = el("#pvStage").bounding_box()
        return frame["x"] + u*frame["width"], frame["y"] + v*frame["height"]

    try:
        el("#sampleBtn").click()
        el("#inspectorTabDetection").click()
        el("#missOpen").click()
        expect(el("#pvAdd")).to_be_disabled()
        el("#pvViewport").press("ArrowRight")
        el("#pvViewport").press("Enter")
        expect(el("#missPicked")).to_have_text("1 / 3")
        el("#missClear").click()
        page.mouse.move(*point(.14, .08))
        page.mouse.down()
        page.mouse.move(*point(.28, .30), steps=5)
        page.mouse.up()
        expect(el("#missPicked")).to_have_text("1 / 3")
        el("#pvAdd").click()
        expect(el("#pvAdd")).to_have_text("＋ Add 9", timeout=180000)
        expect(el("#missCandidates button:visible")).to_have_count(8)
        el("#missCandidates button:visible").first.tap()
        expect(el("#pvAdd")).to_have_text("＋ Add 8")
        el("#pvRange").fill("75")
        expect(el("#pvExcluded")).to_have_text("1")
        el("#pvRestore").click()
        expect(el("#pvExcluded")).to_have_text("0")
        el("#pvCancel").click()
        expect(el("#missPicked")).to_have_text("1 / 3")
        page.keyboard.press("Escape")
        expect(el("#summaryTotal")).to_have_text("0")
        expect(el("#missOpen")).to_be_focused()

        # Hand off the reviewed suggestions and prompt together. A local
        # correction must keep a rejected suggestion out of the count.
        el("#missOpen").click()
        page.mouse.move(*point(.14, .08))
        page.mouse.down()
        page.mouse.move(*point(.28, .30), steps=5)
        page.mouse.up()
        el("#pvAdd").click()
        expect(el("#pvAdd")).to_have_text("＋ Add 9", timeout=180000)
        el("#fbFromMiss").click()
        expect(el("#fbPlus button")).to_have_count(1)
        expect(el("#pvChoices .fb-mark")).to_have_count(8)
        el("#pvChoices .fb-mark").first.tap()
        el("#fbSavePlus").uncheck()
        el("#fbSaveMinus").uncheck()
        el("#pvAdd").click()
        expect(el("#summaryTotal")).to_have_text("8")
        el("#photoDetectionUndo").click()
        expect(el("#summaryTotal")).to_have_text("0")

        # The usual quick count misses the lower left nut. A single tap on it
        # should add only the manual box, leaving every saved example intact.
        el("#workspaceDetect").click()
        draw_partial_example(page)
        el("#workspaceDetect").click()
        expect(el("#photoDetectionUndo")).to_be_visible(timeout=180000)
        expect(el("#summaryTotal")).to_have_text("8")
        before = export_project(page, OUT / (label + "-before-recheck.html"))
        page.set_viewport_size({"width": 390, "height": 844})
        el("#mobReturnPhoto").tap()
        el("#reviewMore").tap()
        el("#missPhoto").tap()
        page.touchscreen.tap(*point(.207, .19))
        expect(el("#missPicked")).to_have_text("0 / 3")
        page.touchscreen.tap(*point(.207, .796))
        expect(el("#missPicked")).to_have_text("1 / 3")
        el("#pvAdd").tap()
        expect(el("#pvAdd")).to_have_text("＋ Add 1", timeout=180000)
        expect(el("#pvAmount")).to_have_text("9")
        expect(el("#missCandidates button:visible")).to_have_count(0)
        no_horizontal_overflow(page)
        el("#pvAdd").tap()
        expect(el("#summaryTotal")).to_have_text("9")
        page.set_viewport_size({"width": 1280, "height": 900})
        after = export_project(page, OUT / (label + "-recheck.html"))
        assert before["categories"] == after["categories"]
        marks = after["images"][0]["markers"]
        assert marks[:-1] == before["images"][0]["markers"]
        assert not marks[-1].get("autoReplaceable")
        el("#photoDetectionUndo").click()
        expect(el("#summaryTotal")).to_have_text("8")
        el("#redoBtn").click()
        expect(el("#summaryTotal")).to_have_text("9")
        verify_browser(page, errors, requests)
        print(f"[{label}] missed items, 1 + 8, cancel, touch 8 to 9, saved examples and Undo/Redo", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-recheck-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


def detection_feedback(browser, path, label):
    """Compare real inference on the next photo, with both kinds of corrections."""
    context, page, errors, requests = session(browser, path, label, mobile=True)
    el = page.locator

    def propose():
        if not el("#fbPhoto").is_visible():
            el("#reviewMore").tap()
        el("#fbPhoto").tap()
        expect(el("#pvChoices .fb-mark")).to_have_count(8)
        r = el("#pvStage").bounding_box()
        page.touchscreen.tap(r["x"] + .207*r["width"], r["y"] + .796*r["height"])
        expect(el("#fbPlus button")).to_have_count(1)
        el("#pvChoices .fb-mark").first.press("Space")
        expect(el("#fbMinus button")).to_have_count(1)
        expect(el("#pvAdd")).to_have_text("Compare on next photo")

    try:
        photo = (ROOT / "assets" / "practice-nuts.jpg").read_bytes()
        el("#filesInput").set_input_files([
            {"name": name, "mimeType": "image/jpeg", "buffer": photo}
            for name in ("a.jpg", "b.jpg")
        ])
        el("#workspaceDetect").click()
        draw_partial_example(page)
        el("#workspaceDetect").click()
        expect(el("#photoDetectionUndo")).to_be_visible(timeout=180000)
        before = export_project(page, OUT / (label + "-before-feedback.html"))
        assert len(before["images"][0]["markers"]) == 8

        page.set_viewport_size({"width": 390, "height": 844})
        el("#mobReturnPhoto").tap()
        propose()
        el("#pvAdd").tap()
        expect(el("#pvName")).to_have_text("b.jpg")
        el("#pvCancel").tap()
        expect(el("#pvName")).to_have_text("a.jpg")
        expect(el("#fbMinus button")).to_have_count(1)
        el("#fbSaveMinus").uncheck()
        el("#fbSavePlus").uncheck()
        expect(el("#pvAdd")).to_have_text("Correct this photo only")
        page.keyboard.press("Escape")
        expect(el("#summaryTotal")).to_have_text("8")
        propose()
        el("#pvAdd").tap()
        expect(el("#fbViews")).to_be_visible(timeout=180000)
        expect(el("[data-view=before]")).to_have_text("Before 8")
        el("[data-view=before]").tap()
        expect(el("#pvChoices .pv-box")).to_have_count(8)
        el("#fbSaveMinus").uncheck()
        expect(el("[data-view=after]")).to_have_text("After 9")
        el("[data-view=after]").tap()
        expect(el("#pvChoices .pv-box")).to_have_count(9)
        el("#fbSaveMinus").check()
        el("[data-strength='2']").tap()
        # Here the deliberately rejected item is also a real nut. Confirm
        # that the comparison warns about losing ALL of the valid matches.
        expect(el("[data-view=after]")).to_have_text("After 0")
        expect(el("#pvStatus")).to_contain_text("All matches")
        expect(el("#pvChoices .pv-skip")).to_have_count(8)
        page.set_viewport_size({"width": 320, "height": 640})
        no_horizontal_overflow(page)
        el("#pvAdd").tap()
        expect(el("#sensitivityDlg")).to_be_hidden()
        page.set_viewport_size({"width": 1280, "height": 900})
        saved = export_project(page, OUT / (label + "-feedback.html"))
        cat = saved["categories"][0]
        assert len(cat["detectionReference"]["examples"]) == 2
        assert len(cat["detectionExclusion"]["reference"]["examples"]) == 1
        assert cat["detectionExclusion"]["strength"] == 2
        marks = saved["images"][0]["markers"]
        assert marks[:-1] == before["images"][0]["markers"][1:]
        assert not marks[-1].get("autoReplaceable")
        assert saved["images"][1] == before["images"][1]

        el("#photoDetectionUndo").click()
        restored = export_project(page, OUT / (label + "-feedback-undo.html"))
        assert restored["images"] == before["images"]
        assert restored["categories"] == before["categories"]
        el("#redoBtn").click()
        el("#photoPosition").click()
        el("#inspectorTabDetection").click()
        expect(el("#fbSavedStrength")).to_have_value("2")
        el("#workspacePreview").click()
        expect(el("#pvFound")).to_have_text("0", timeout=180000)
        page.keyboard.press("Escape")
        el("#fbSavedStrength").select_option("0")
        el("#fbReset").click()
        expect(el("#fbSaved")).to_be_hidden()
        el("#undoBtn").click()
        expect(el("#fbSavedStrength")).to_have_value("0")
        verify_browser(page, errors, requests)
        print(f"[{label}] corrections, comparison, exclusions, saved work and undo/redo", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-feedback-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


def accuracy_check(browser, path, label):
    """Use real saved examples from the correction test, including a strong exclusion."""
    context, page, errors, requests = session(browser, path, label, mobile=True)
    el = page.locator
    try:
        el("#viewerInput").set_input_files(OUT / (label + "-feedback.html"))
        el("#inspectorTabDetection").click()
        el("#acOpen").click()
        expect(el("#acIntro")).to_contain_text("mark it complete")
        expect(el("#acRun")).to_be_hidden()
        el("#acCancel").click()
        el("#completeBtn").click()
        expect(el("#completeBtn")).to_have_attribute("aria-pressed", "true")
        el("#acOpen").click()
        expect(el("#acList input")).to_have_count(1)
        el("#acAll").click()
        expect(el("#acRun")).to_be_disabled()
        el("#acAll").click()
        el("#acRun").click()
        el("#acCancel").click()
        expect(el("#acRun")).to_be_enabled()
        el("#acRun").click()
        expect(el("#acPanel")).to_be_visible(timeout=180000)
        expect(el("#acOldTotal")).to_have_text("8")
        assert int(el("#acOldFix").inner_text()) > int(el("#acNewFix").inner_text())
        expect(el("#acOnly")).to_be_checked()
        expect(el("#pvChoices .ac-good")).to_have_count(0)
        el("#pvChoices button").first.press("Enter")
        expect(el("#acInspect")).to_be_visible()
        page.keyboard.press("Escape")
        el("#acProposed").tap()
        el("#acOnly").uncheck()
        expect(el("#pvChoices .ac-good")).to_have_count(int(el("#acNewGood").inner_text()))
        el("#acChoose").click()
        el("#acRun").click()
        expect(el("#acPanel")).to_be_visible(timeout=5000)
        for width, height in [(844, 390), (320, 640), (390, 844)]:
            page.set_viewport_size({"width": width, "height": height})
            no_horizontal_overflow(page)
            for selector in ["#acLegend", "#acBody", ".pv-bar"]:
                assert el(selector).evaluate("e => e.scrollWidth <= e.clientWidth + 1"), selector
            expect(el("#acApply")).to_be_in_viewport()
            el("#acExpand").tap()
            expect(el("#acPanel")).to_be_hidden()
            el("#acExpand").tap()
        el("#acAdjust").tap()
        el("#acRange").fill("82")
        el("#acStrength").select_option("-1")
        expect(el("#acNewTitle")).to_have_text("Custom")
        el("#acRestore").tap()
        expect(el("#acNewTitle")).to_have_text("Suggested")
        el("#acRange").fill("82")
        el("#acStrength").select_option("-1")
        el("#acApply").tap()
        expect(el("#sensitivityDlg")).to_be_hidden()
        page.set_viewport_size({"width": 1280, "height": 900})
        expect(el("#summaryTotal")).to_have_text("8")
        expect(el("#completeBtn")).to_have_attribute("aria-pressed", "true")
        saved = export_project(page, OUT / (label + "-accuracy.html"))
        cat = saved["categories"][0]
        assert cat["detectionSensitivity"] == 82
        assert cat["detectionExclusion"]["disabled"] is True
        assert len(cat["detectionExclusion"]["reference"]["examples"]) == 1
        el("#undoBtn").click()
        restored = export_project(page, OUT / (label + "-accuracy-undo.html"))
        assert restored["images"] == saved["images"]
        assert not restored["categories"][0]["detectionExclusion"].get("disabled")
        assert "detectionSensitivity" not in restored["categories"][0]
        el("#redoBtn").click()
        el("#inspectorTabDetection").click()
        expect(el("#fbSavedStrength")).to_have_value("-1")
        el("#fbSavedStrength").select_option("2")
        expect(el("#fbSavedStrength")).to_have_value("2")
        verify_browser(page, errors, requests)
        print(f"[{label}] accuracy, cancellation, photo comparison, settings and undo/redo", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-accuracy-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


def example_sets(browser, path, label):
    """Reuse actual multi-photo examples in a new project, independently of its draft."""
    context, page, errors, requests = session(browser, path, label, mobile=True)
    el = page.locator
    work = OUT / (label + "-accuracy.html")
    packed = OUT / (label + "-examples.json")

    def library():
        el("#showReferences").click()
        el("#setOpen").click()
        expect(el("#setImport")).to_be_enabled()

    try:
        el("#viewerInput").set_input_files(work)
        expect(el("#summaryTotal")).to_have_text("8")
        library()
        expect(el("#setEmpty")).to_be_visible()
        el("#setCreate").click()
        expect(el("#setTiles canvas")).to_have_count(3)
        el("#setName").fill("Brass nuts")
        with page.expect_download() as event:
            el("#setDownload").click()
        event.value.save_as(packed)
        raw = json.loads(packed.read_text(encoding="utf-8"))
        assert set(raw) == {"format", "version", "name", "positive", "sensitivity", "exclusion"}
        assert len(raw["positive"]) == 2 and raw["sensitivity"] == 82
        assert raw["exclusion"]["disabled"] is True
        el("#setSave").click()
        expect(el("#setItems button")).to_have_count(1)
        el("#setItems button").click()
        expect(el("#setDestination")).to_have_value("new")
        el("#setDestination").select_option("0")
        el("#setApply").click()
        el("#confirmCancel").click()
        expect(el("#setUseForm")).to_be_visible()
        expect(el("#summaryTotal")).to_have_text("8")
        page.keyboard.press("Escape")
        page.keyboard.press("Escape")

        page.reload()
        el("#sampleBtn").click()
        library()
        expect(el("#setCreate")).to_be_hidden()
        el("#setItems button").click()
        expect(el("#setLabel")).to_have_text("Brass nuts")
        for width, height in [(320, 640), (844, 390), (390, 844)]:
            page.set_viewport_size({"width": width, "height": height})
            for selector in ["#exampleSetDlg", "#setBody"]:
                assert el(selector).evaluate("e => e.scrollWidth <= e.clientWidth + 1"), selector
            expect(el("#setApply")).to_be_in_viewport()
        el("#setApply").tap()
        expect(el("#referenceDlg")).to_be_hidden()
        expect(el("#summaryTotal")).to_have_text("0")
        page.set_viewport_size({"width": 1280, "height": 900})
        expect(el("#fbSavedStrength")).to_have_value("-1")
        expect(el("#autoThreshold option:checked")).to_contain_text("82")
        el("#undoBtn").click()
        expect(el("#workspacePreview")).to_be_hidden()
        library()
        el("#setFile").set_input_files({"name": "invalid.json", "mimeType": "application/json", "buffer": b"{}"})
        expect(el("#setStatus")).to_contain_text("Cannot read")
        clipped = json.loads(packed.read_text(encoding="utf-8"))
        clipped["positive"][0]["dataUrl"] = clipped["positive"][0]["dataUrl"][:94]
        el("#setFile").set_input_files({"name": "truncated.json", "mimeType": "application/json",
                                          "buffer": json.dumps(clipped).encode()})
        expect(el("#setStatus")).to_contain_text("Cannot read")
        expect(el("#setPreview")).to_be_hidden()
        el("#setFile").set_input_files(packed)
        el("#setDestination").select_option("new")
        el("#setApply").click()
        expect(el("#referenceDlg")).to_be_hidden()
        el("#workspaceDetect").click()
        expect(el("#photoDetectionUndo")).to_be_visible(timeout=180000)
        expect(el("#summaryTotal")).to_have_text("9")
        saved = export_project(page, OUT / (label + "-reused.html"))
        category = saved["categories"][-1]
        assert category["name"] == "Brass nuts"
        assert len(category["detectionReference"]["sources"]) == 2
        assert category["detectionExclusion"]["disabled"] is True
        assert category["detectionSensitivity"] == 82
        library()
        el("#setItems button").click()
        el("#setDelete").click()
        el("#confirmOk").click()
        expect(el("#setEmpty")).to_be_visible()
        page.keyboard.press("Escape")
        expect(el("#refIndex")).to_have_text("1 / 2")
        expect(el("#summaryTotal")).to_have_text("9")
        verify_browser(page, errors, requests)
        print(f"[{label}] example library, portable sets, replacement cancellation, undo and deletion", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-sets-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


def detailed_detection(browser, path, label):
    """The embedded photo repeated four times is a scale/coordinate regression fixture."""
    context, page, errors, requests = session(browser, path, label)
    el = page.locator
    try:
        def add_grid(name, width, height, dx=0, dy=0):
            grid = page.evaluate("""async ([width,height,dx,dy]) => {
                const photo=document.querySelector('#practicePhoto');
                await photo.decode();
                const canvas=document.createElement('canvas');
                canvas.width=width;canvas.height=height;
                const ctx=canvas.getContext('2d');
                for(let x=dx;x<width;x+=960)for(let y=dy;y<height;y+=640)ctx.drawImage(photo,x,y);
                return canvas.toDataURL().split(',')[1];
            }""", [width, height, dx, dy])
            el("#filesInput").set_input_files({"name": name, "mimeType": "image/png",
                                              "buffer": base64.b64decode(grid)})

        def check_positions(markers, xs, ys, width, height):
            assert len(markers) == len(xs) * len(ys)
            for x in xs:
                for y in ys:
                    assert sum(m["x"] <= x/width <= m["x"] + m["w"] and
                               m["y"] <= y/height <= m["y"] + m["h"] for m in markers) == 1, (x, y)

        add_grid("grid.png", 1920, 1280)
        expect(el("#currentImageName")).to_have_text("grid.png")
        el("#showReferences").click()
        sample = (ROOT / "assets" / "practice-nuts.jpg").read_bytes()
        # Register the same photo separately. Each box is on a 640px padded snapshot.
        for i, bounds in enumerate(((410, 250, 549, 384), (130, 52, 269, 193), (681, 436, 823, 575))):
            el("#refAdd").click()
            el("#refFiles").set_input_files({"name": f"nut-{i}.jpg", "mimeType": "image/jpeg", "buffer": sample})
            expect(el("#autoCanvas")).to_be_visible()
            if not el("#autoBoundsDetails").evaluate("e => e.open"):
                el("#autoBoundsDetails summary").click()
            for key, px, offset in zip(("Left", "Top", "Right", "Bottom"), bounds, (0, 106, 0, 106)):
                el("#auto" + key).fill(str(round((px * 640 / 960 + offset) / 6.4, 4)))
            el("#autoUpdateBounds").click()
            el("#autoSave").click()
            expect(el("#refIndex")).to_have_text(f"{i+1} / {i+1}")
        page.keyboard.press("Escape")
        el("#inspectorTabDetection").click()
        expect(el("#highDetail")).not_to_be_checked()
        el(".detect-options summary").click()
        el("#detectionRegionOpen").click()
        el("#detectionRegionLeft").fill("50")
        el("#detectionRegionTop").fill("50")
        el("#detectionRegionSave").click()
        el("#quickCurrent").click()
        expect(el("#quickProgressText")).to_contain_text("Finished", timeout=180000)
        expect(el("#summaryTotal")).to_have_text("9")
        cropped = export_project(page, OUT / (label + "-crop.html"))["images"][0]
        assert cropped["detectionRegion"] == {"x": .5, "y": .5, "w": .5, "h": .5}
        assert all(m["x"] >= .5 and m["y"] >= .5 for m in cropped["markers"])
        el("#detectionRegionOpen").click()
        el("#detectionRegionClear").click()
        el("#detectionRegionSave").click()
        el("#quickMode").select_option("replace")
        el("#highDetail").press("Space")
        expect(el("#highDetail")).to_be_checked()
        el("#quickCurrent").click()
        expect(el("#quickProgressText")).to_contain_text(re.compile(r"High accuracy [234] / 5"), timeout=180000)
        el("#quickCancel").click()
        expect(el("#summaryTotal")).to_have_text("9")
        el("#workspaceDetect").click()
        expect(el("#quickProgressText")).to_contain_text("Finished", timeout=180000)
        expect(el("#summaryTotal")).to_have_text("36")
        work = export_project(page, OUT / (label + "-grid.html"))
        check_positions(work["images"][0]["markers"], [200, 480, 750, 1160, 1440, 1710],
                        [120, 315, 507, 760, 955, 1147], 1920, 1280)
        el("#undoBtn").click()
        expect(el("#summaryTotal")).to_have_text("9")
        el("#redoBtn").click()
        expect(el("#summaryTotal")).to_have_text("36")
        # The middle row and column now cross the four tile boundaries.
        add_grid("seams.png", 1600, 1068, -640, -426)
        expect(el("#currentImageName")).to_have_text("seams.png")
        el("#workspaceDetect").click()
        expect(el("#summaryTotal")).to_have_text("61", timeout=180000)
        work = export_project(page, OUT / (label + "-seams.html"))
        check_positions(work["images"][1]["markers"], [110, 520, 800, 1070, 1480],
                        [81, 334, 529, 721, 974], 1600, 1068)
        no_horizontal_overflow(page)
        verify_browser(page, errors, requests)
        print(f"[{label}] separate saves, crop 9/9, Stop, high accuracy 36/36 and 25/25, Undo/Redo", flush=True)
    except BaseException:
        page.screenshot(path=str(OUT / (label + "-detail-failure.png")))
        print(errors, requests)
        raise
    finally:
        context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--help-only", action="store_true",
                        help="Check offline Help and the footer without running detection")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for filename, variant in (("index.html", "readable"), ("index.self-extract.html", "self-extract")):
                path = ROOT / "dist" / filename
                label = path.stem
                for w, h in ((320, 568), (390, 844), (640, 360), (820, 600), (821, 600), (1360, 900)):
                    offline_help(browser, path, label, variant, w, h)
                if args.help_only:
                    continue
                for w, h in ((320, 568), (360, 720), (390, 844), (568, 320), (640, 360), (844, 390)):
                    review_in_place(browser, path, label, w, h)
                append_example(browser, path, label)
                refined_example(browser, path, label)
                four_loose_examples(browser, path, label)
                sensitivity_preview(browser, path, label)
                missed_items(browser, path, label)
                detection_feedback(browser, path, label)
                accuracy_check(browser, path, label)
                example_sets(browser, path, label)
                detailed_detection(browser, path, label)
                example_manager(browser, path, label)
                project = desktop(browser, path, label)
                for width in (320, 390):
                    narrow(browser, path, label, project, width)
                print(f"[PASS] {filename}: offline direct file, AI, autosave, export/import, 320/390px JA/EN", flush=True)
        finally:
            browser.close()
