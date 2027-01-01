"""Read-only smoke for the Pages preview or production site. Requires Chrome and Playwright."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="https://hlgdw.pages.dev")
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
base = args.url.rstrip("/")
if not re.fullmatch(r"https://(?:[a-z0-9-]+\.)?hlgdw\.pages\.dev", base):
    parser.error("Expected HLGDW Pages")
out = args.out
out.mkdir(exist_ok=True, parents=True)
meta = json.loads((Path(__file__).resolve().parents[2] / "downloads/android.json").read_text(encoding="utf-8"))
url = base + "/downloads/hlgdw-x.apk"
probe = {"User-Agent": "HLGDW-X-release-check", "Cache-Control": "no-cache"}
with urlopen(Request(base + "/downloads/android.json", headers=probe), timeout=35) as res:
    assert json.load(res) == meta
with urlopen(Request(url, headers=probe, method="HEAD"), timeout=35) as res:
    assert res.status == 200 and res.headers.get_content_type() == "application/vnd.android.package-archive"
    assert int(res.headers["Content-Length"]) == meta["bytes"] and res.headers.get_filename() == meta["fileName"]
    assert "no-store" in res.headers["Cache-Control"]
    assert res.headers["ETag"] == '"' + meta["sha256"] + '"'
    assert res.headers["Accept-Ranges"] == "bytes"
    print("HEAD and live metadata match", meta["fileName"], flush=True)

stats = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    for width, height in ((390, 844), (768, 1024), (1024, 768), (1440, 900)):
        context = browser.new_context(viewport=dict(width=width, height=height), locale="zh-CN",
            has_touch=width <= 1024, is_mobile=width <= 768, reduced_motion="reduce", accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text[:120]) if msg.type == "error" else None)
        page.on("response", lambda res: errors.append([res.status, res.url]) if res.status >= 400 else None)
        page.set_default_timeout(45000)
        if width in (390, 1024):
            page.goto(base + "/", wait_until="domcontentloaded")
            entry = page.locator("#gnav .nav-download")
            entry.wait_for()
            assert entry.is_visible() and entry.get_attribute("href") == "#/download"
            page.locator('html[data-ready="true"]').wait_for(state="attached")
            page.screenshot(path=out / f"home-{width}.png")
            entry.click()
        else:
            page.goto(base + "/download", wait_until="domcontentloaded")
        link = page.locator("[data-apk]")
        link.wait_for()
        assert page.url == base + "/#/download" and link.evaluate("e => e.href") == url
        assert link.get_attribute("download") == meta["fileName"]
        assert meta["version"] in page.locator("[data-release]").inner_text()
        assert page.locator("footer").count() == 1
        page.wait_for_function("document.querySelector('[data-qr]').naturalWidth > 0")
        page.evaluate("document.fonts.ready")
        page.screenshot(path=out / f"download-{width}.png", full_page=True)
        page.locator("[data-verify] summary").click()
        assert page.locator('[data-value="sha256"]').inner_text() == meta["sha256"]
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width == 390:
            with page.expect_download(timeout=60000) as downloading:
                link.click()
            download = downloading.value
            assert download.suggested_filename == meta["fileName"] and not download.failure()
            body = download.path().read_bytes()
            assert len(body) == meta["bytes"] and sha256(body).hexdigest() == meta["sha256"]
            mid = min(len(body)//2, 16*1024*1024)
            if len(body) > 16*1024*1024 + 128:
                mid = 16*1024*1024
            for a, b in [(mid-64, mid+63), (len(body)-32, len(body)-1)]:
                with urlopen(Request(url, headers={**probe, "Range": f"bytes={a}-{b}"}), timeout=45) as res:
                    assert res.status == 206 and res.read() == body[a:b+1]
            print("Browser GET and resumed bytes verified", len(body), meta["sha256"], flush=True)
            download.delete()
        assert not errors, errors
        stats.append({"width": width, "errors": errors, "ok": True})
        print("PASS", width, flush=True)
        context.close()
    browser.close()
(out / "result.json").write_text(json.dumps({"base": base, "file": meta, "viewports": stats}, indent=2), encoding="utf-8")
