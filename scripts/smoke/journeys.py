"""Playwright interaction checks for HLGDW X, V2 storage and legacy URLs. Always uses a disposable loopback origin.

    python -B scripts/smoke/journeys.py --output ../journeys.json
    python -B scripts/smoke/journeys.py --widths 390,768,1024,1440 --only shop,space

Fresh browser per run and fresh context per case. Writes, third-party requests
and WebSockets are blocked. Downloads live in Playwright temporary storage.
"""
import argparse
from io import BytesIO
import json
from pathlib import Path
import re
import struct
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile

if __name__ == "__main__":
    sys.dont_write_bytecode = True

if __package__:
    from .downloads import CITIES, DOWNLOADS, require
    from .routes import HEIGHTS, ROOT, local_site
else:
    from downloads import CITIES, DOWNLOADS, require
    from routes import HEIGHTS, ROOT, local_site


# Independent release contract: the full V2 catalogue is still available to old backups
# and file URLs. The storefront exposes only the X selection plus the city editions.
X_DOWNLOADS = ("calendar", "training", "scores", "rules-card", "training-pro",
               "mark-8k", "wallpaper", "wallpaper-2", "wallpaper-3")
X_MERCH = ("tee", "badge", "cap", "towel", "bottle", "bib-pocket", "brass-bookmark")
X_CITIES = tuple("city-" + slug for slug in CITIES)
X_PRODUCTS = (*X_DOWNLOADS, *X_MERCH, *X_CITIES)


def rendered(page, selector):
    page.locator(selector).first.wait_for()
    page.locator('html[data-ready="true"]').wait_for(state="attached")
    page.wait_for_load_state("networkidle")
    require(page.locator("#page .error-state").count() == 0, "route error")
    require(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow")


def visit(page, route, selector):
    page.goto("/#/" + route, wait_until="domcontentloaded")
    rendered(page, selector)


def archive(page, path, canonical, selector):
    visit(page, path, selector)
    actual = urlsplit(page.url).fragment
    require(actual == "/" + canonical, f"{path}: expected an archive redirect to {canonical}, got {actual}")
    require(page.locator('#page :is(#le-time, #wf-search, #assistMatches, [data-sum], .store-kit)').count() == 0,
            "retired UI rendered for " + path)


def download(page, selector):
    with page.expect_download() as task:
        page.locator(selector).first.click()
    file = task.value
    require(file.failure() is None, "download failed")
    return file.path().read_bytes()


def png(data):
    require(data.startswith(b"\x89PNG\r\n\x1a\n") and data[-8:-4] == b"IEND", "invalid PNG")
    return struct.unpack(">II", data[16:24])


def check_links(links, expected, description):
    actual = links.evaluate_all("els => els.map(a => a.getAttribute('href'))")
    expected = sorted(expected)
    require(sorted(actual) == expected, f"{description}: got {actual}, expected {expected}")


def shop(page):
    visit(page, "store", "#storeSearch")
    cards = page.locator("#page .store-entry:visible")

    def shelf(group, products):
        total = len(products)
        require(cards.count() == min(total, 12), f"{group}: wrong first page")
        if total > 12:
            page.locator(".store-pager [data-more]").click()
            require(cards.count() == min(total, 24), f"{group}: wrong second page")
        if total > 24:
            action = "all" if total > 36 else "more"
            page.locator(f".store-pager [data-{action}]").click()
        require(not page.locator(".store-pager").is_visible(), f"{group}: pager still visible")
        check_links(cards.locator("a.store-more"), ("#/store/" + key for key in products), group)

    shelf("all", X_PRODUCTS)
    require(not page.locator('[data-group="tools"]').count(), "engineering tools remain on the shelf")
    for path in ("training", "pace", "ai", "studio/collection", "studio/posters"):
        page.locator(f'.store-online a[href="#/{path}"]').wait_for()
    for group, products in (
        ("merch", X_MERCH), ("digital", set(X_PRODUCTS) - set(X_MERCH)), ("free", X_DOWNLOADS),
        ("city", X_CITIES),
    ):
        page.locator(f'[data-group="{group}"]').click()
        shelf(group, products)
    page.locator('[data-group="all"]').click()
    page.locator("#storeScene").select_option("桌面与壁纸")
    require(cards.count() == 4, "missing wallpaper collections")
    page.locator('[data-preview="mark-8k"]').click()
    preview = page.locator('dialog[open] img[src="/assets/product-mark-8k.webp"]')
    preview.wait_for()
    require(preview.evaluate("async img => {await img.decode(); return [img.naturalWidth, img.naturalHeight]}") ==
            [1200, 750], "wrong 8K preview")
    page.keyboard.press("Escape")
    page.locator('[data-preview="mark-8k"]:focus').wait_for()
    page.locator("#storeScene").select_option("")
    shelf("all", X_PRODUCTS)
    page.locator('[data-compare="training"]').click()
    page.locator('[data-compare="scores"]').click()
    page.locator("[data-review]").click()
    page.locator("dialog[open] .store-matrix").wait_for()
    require(page.locator("dialog[open] th[scope=col]").count() == 2, "comparison columns")
    page.keyboard.press("Escape")
    page.locator("dialog[open]").wait_for(state="hidden")
    page.locator("[data-clear]").click()
    page.locator("#storeSearch").fill("运动帽")
    card = cards.locator('[href="#/store/cap"]').first
    card.wait_for()
    require(cards.count() == 1, "cap filter")
    card.click()
    rendered(page, ".selected-product #storeZoom")
    page.locator('[data-spot="1"]').click()
    page.locator("#storeZoom").click()
    page.locator('dialog[open] img[src="/assets/detail-cap.webp"]').first.wait_for()
    page.keyboard.press("Escape")
    page.locator("dialog[open]").wait_for(state="hidden")
    page.locator("#storeZoom:focus").wait_for()
    page.locator("#storeShare").click()
    require(page.evaluate("window.testClipboard?.endsWith('#/store/cap')"), "invalid product share")
    page.locator('[data-intent="cap"]').first.click()
    rendered(page, "#cform")
    require("运动帽" in page.locator("#cform textarea").input_value(), "intent missing product")
    visit(page, "store", "#storeSearch")
    page.locator("#storeSearch").fill("训练表")
    training = page.locator("#page .store-entry:visible").locator('[href="#/store/training"]').first
    training.wait_for()
    require(page.locator("#page .store-entry:visible").count() >= 1, "training search returned nothing")
    city = '.selected-product a.primary[href="#/world/cities/hefei"]'
    visit(page, "store/city-hefei", city)
    require("创作台" not in page.locator(".selected-product").inner_text(), "retired city template copy")
    require(not page.locator('.selected-product a[href^="#/studio/templates"]').count(), "retired city template link")
    page.locator(city).first.click()
    rendered(page, '#page [data-stamp="hefei"]')
    require("合肥" in page.locator("#page h1").inner_text(), "city product opened the wrong destination")


def files(page):
    sizes = None
    # Keep the V2 byte-level checks even for archived items, without reopening a shop entry.
    for name in (*X_DOWNLOADS, *(name for name in DOWNLOADS if name not in X_DOWNLOADS)):
        filename = DOWNLOADS[name]
        if name not in X_DOWNLOADS:
            response = page.request.get("/downloads/" + filename)
            require(response.status == 200 and response.body() == (ROOT / "downloads" / filename).read_bytes(),
                    "archived download missing or changed: " + filename)
            require(len(response.body()) == sizes[name], "archived byte size mismatch: " + filename)
            continue
        link = f'.selected-product a[download][href="/downloads/{filename}"]'
        visit(page, "store/" + name, link)
        if sizes is None:
            sizes = page.evaluate("""async () => {
              const {getCatalogue} = await import('/js/catalogue.js')
              return Object.fromEntries((await getCatalogue())
                .filter(item => item.download).map(item => [item.id, item.bytes]))
            }""")
            require(sizes.keys() == DOWNLOADS.keys(), "catalogue downloads mismatch")
        data = download(page, link)
        require(data == (ROOT / "downloads" / filename).read_bytes(), "wrong download " + filename)
        require(len(data) == sizes[name], f"catalogue {filename}: {sizes[name]} vs {len(data)} bytes")
        image = "product-" + name
        require(page.locator(f'#storeZoom img[src="/assets/{image}.webp"]').evaluate(
            "async img => { await img.decode(); return img.complete && img.naturalWidth > 0 }"),
            "product image not loaded " + name)
        if name == "mark-8k":
            require(png(data) == (7680, 4800) and len(data) == 1078831, "wrong 8K wallpaper download")
        if name in ("rules-card", "training-pro", "wallpaper-3"):
            require(page.locator("[data-spot]").count() >= 3, "missing preview controls " + name)
            page.locator('[data-spot="1"]').click()
            page.locator(f'#storeZoom img[src="/assets/preview-{name}-1.webp"]').wait_for()
            require(page.locator("[data-spot]").nth(1).get_attribute("aria-pressed") == "true", "preview not selected")

    for slug in ("handbook", "slides", "posters", "lab-notes", "adc-steps", "shot-list", "ai-budget"):
        archive(page, "store/" + slug, "store", "#storeSearch")
        require(not page.locator(".selected-product").count(), "retired file still featured: " + slug)


def space(page):
    visit(page, "store/cap", ".selected-product .save-item")
    page.locator('.selected-product .save-item[data-save="#/store/cap"]').click()
    page.locator('.selected-product .save-item[aria-pressed="true"]').wait_for()
    visit(page, "news/0", "#detailPage.open .article-rail .save-item")
    page.locator(".article-rail .save-item").click()
    page.locator("#articleReadToggle").click()
    page.locator('#articleReadToggle[aria-pressed="true"]').wait_for()
    visit(page, "space", "#spaceSaved")
    page.reload()
    saved = page.locator('#spaceSaved .save-item[aria-pressed="true"]')
    rendered(page, '#spaceSaved a[href="#/store/cap"]')
    require(saved.count() == 2, "expected saved product and article")
    backup = download(page, "#spaceExport")
    envelope = json.loads(backup)
    require(envelope["type"] == "HLGDW-space" and envelope["version"] == 2, "wrong backup schema")
    content = envelope["data"]
    require(content["training"] == [], "unexpected training records in fresh space")
    require(len(content["saved"]) == 2 and content["reading"][0]["done"], "backup contents")
    full = json.loads(download(page, "#spaceExportV3"))
    require(full["type"] == "HLGDW-space" and full["version"] == 3, "wrong full backup schema")
    data = full["data"]
    require(data["saved"] == content["saved"] and data["reading"] == content["reading"], "v3 missing legacy data")
    require(data["passport"]["cities"] == data["studio"] == data["duels"] == [], "unexpected 5.0 data")
    page.locator("#spaceClear").click()
    page.locator("#spaceConfirm").click()
    saved.first.wait_for(state="detached")
    page.locator("#spaceImportFile").set_input_files({
        "name": "space.json", "mimeType": "application/json", "buffer": backup,
    })
    page.locator("#spaceConfirm").click()
    saved.nth(1).wait_for()
    require(saved.count() == 2, "restore failed")
    page.locator("#spaceImportFile").set_input_files({
        "name": "damaged.json", "mimeType": "application/json", "buffer": b"{",
    })
    page.locator("#spaceStatus").filter(has_text="未能导入").wait_for()
    require(saved.count() == 2, "failed restore damaged the library")


def training(page):
    # Carry an electronically timed session through the shop, PB review, backup and pace card.
    visit(page, "store", ".store-online")
    page.locator('.store-online a[href="#/training"]').click()
    rendered(page, "#trainingForm")
    note = '计时, "第三组" <100m>'
    form = page.locator("#trainingForm")
    for field, value in (("distance", "100"), ("sets", "3"), ("seconds", "11.92"), ("wind", "-0.4"), ("note", note)):
        form.locator(f'[name="{field}"]').fill(value)
    form.locator('[name="timing"]').select_option("auto")
    form.locator('[type="submit"]').click()
    record = page.locator("#trainingRows [data-training-id]")
    key = record.get_attribute("data-training-id")
    record.locator('[data-tr-op="edit"]').click()
    form.locator('[name="seconds"]').fill("11.82")
    form.locator('[type="submit"]').click()
    require(key and record.get_attribute("data-training-id") == key, "edit lost training ID")
    record.locator('[data-tr-op="replay"]').click()
    record.locator('.tr-replay input').press("End")
    record.locator('.tr-replay output').filter(has_text="11.82 秒 · 100.0 米").wait_for()
    link = record.locator('[data-training-pb]')
    require(link.get_attribute("href") == "#/pb?distance=100&training=" + key, "training deep link")
    link.click()
    rendered(page, "#pbForm")
    values = [page.locator(f'#pbForm [name="{name}"]').input_value() for name in ("seconds", "timing", "kind", "wind")]
    require(values == ["11.82", "auto", "training", "-0.4"], "incorrect PB prefill " + str(values))
    require(page.locator("#pbRows li").count() == 0, "training accidentally saved as PB")
    visit(page, "space", "#spaceWeekly")
    backup = json.loads(download(page, "#spaceExport"))
    records = backup["data"]["training"]
    require(backup["version"] == 2 and len(records) == 1 and records[0]["note"] == note, "missing v2 training")

    def upload(payload):
        page.locator("#spaceImportFile").set_input_files({
            "name": "space.json", "mimeType": "application/json", "buffer": json.dumps(payload).encode(),
        })

    upload({**backup, "data": {**backup["data"], "training": []}})
    page.locator("#spacePrompt").filter(has_text="清空本机训练记录").wait_for()
    page.locator("#spaceCancel").click()
    require(json.loads(download(page, "#spaceExport"))["data"]["training"] == records, "cancelled restore lost data")
    legacy = {key: value for key, value in backup["data"].items() if key != "training"}
    legacy["search"] = ["训练日"]
    upload({**backup, "version": 1, "data": legacy})
    page.locator("#spacePrompt").filter(has_text="保留本机训练记录").wait_for()
    page.locator("#spaceConfirm").click()
    restored = json.loads(download(page, "#spaceExport"))["data"]
    require(restored["training"] == records and restored["search"] == ["训练日"], "v1 migration lost data")
    upload({**backup, "data": {**backup["data"], "training": [{**records[0], "sets": 0}]}})
    page.locator("#spaceStatus").filter(has_text="未能导入").wait_for()
    require(json.loads(download(page, "#spaceExport"))["data"] == restored, "invalid training damaged storage")

    page.locator("#spacePace").click()
    rendered(page, "#pacePreview")
    require(json.loads(download(page, "#paceJSON"))["items"] == {}, "personal data selected without opt-in")
    page.locator("#pace-training").check()
    page.locator("#paceQuote").fill("SET THE PACE.")
    card = json.loads(download(page, "#paceJSON"))
    require(card["items"] == {"training": {"cs": 1182, "timing": "auto", "distance": 100, "sets": 3}}
            and card["quote"] == "SET THE PACE.", "pace export lost data or exposed private notes")
    page.locator("#paceZoom").click()
    page.locator("dialog.pace-enlarged[open] img").wait_for()
    page.keyboard.press("Escape")
    page.locator("#paceZoom:focus").wait_for()


def reading(page):
    visit(page, "news/0", "#detailPage.open")
    dialog = page.locator("#detailPage")
    position = dialog.evaluate("""node => {
      node.scrollTop = Math.round((node.scrollHeight - node.clientHeight) * 0.4)
      return node.scrollTop
    }""")
    require(position > 50, "expected a scrollable article")
    visit(page, "space", ".space-lead")
    page.locator(".space-lead").click()
    rendered(page, "#detailPage.open")
    require(abs(dialog.evaluate("node => node.scrollTop") - position) <= 2, "lost reading position")
    require("/news/" in page.url and not page.url.endswith("/0"), "resume must use a stable article ID")


def records(page):
    visit(page, "pb", "#pbForm")
    for count, (time, date) in enumerate([("12.63", "2024-03-25"), ("11.98", "2025-03-25")], 1):
        page.locator('#pbForm [name="seconds"]').fill(time)
        page.locator('#pbForm [name="date"]').fill(date)
        page.locator('#pbForm [type="submit"]').click()
        page.locator("#pbRows li").nth(count - 1).wait_for()
    page.reload()
    rendered(page, "#pbDelta")
    require("0.65" in page.locator("#pbDelta").inner_text(), "incorrect time difference")
    require("5.15%" in page.locator("#pbGap").inner_text(), "incorrect PB improvement")
    page.locator("#pbPlay").click()
    page.locator("#pbPlay").filter(has_text="暂停").wait_for()
    page.locator("#pbClock").filter(has_text=re.compile(r"^\d\.[0-9]{2} 秒")).wait_for()
    page.locator("#pbPlay").click()
    page.locator("#pbPoster").click()
    page.locator("#posterModal.open #posterImg").wait_for()
    require(png(download(page, "#posterDl")) == (1080, 1440), "wrong poster dimensions")
    page.keyboard.press("Escape")
    with ZipFile(BytesIO(download(page, "#pbExport"))) as book:
        root = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
        require(len(root.findall(".//{*}row")) == 3, "missing PB export rows")


def models(page):
    archive(page, "ai-assistant", "ai", ".sig-lead")
    visit(page, "ai/models", '.sig-catalog .save-item[data-kind="模型"]')
    search = page.locator('.sig-filters input[name=q]')
    first = page.locator('.sig-catalog .save-item[data-kind="模型"]').first
    name = first.get_attribute("data-title")
    search.fill(name)
    require(first.get_attribute("data-title") == name, "model search lost the selected model")
    first.click()
    page.locator('.sig-catalog .save-item[aria-pressed="true"]').first.wait_for()
    visit(page, "ai/following", '.sx-following a[href^="#/ai?model="]')
    require(name in page.locator(".sx-following").inner_text(), "V2 watch list missing from X")
    visit(page, "ai", '.sig-lead .sig-primary[href^="#/ai/item/"]')
    page.locator('.sig-mast a[href="#/ai/radar"]').first.wait_for()
    visit(page, "ai/aa", "#modelRows .ai-row")
    page.locator("#bArena").click()
    page.locator('#bArena[aria-pressed="true"]').wait_for()
    page.locator("#bAA").click()
    page.locator('#bAA[aria-pressed="true"]').wait_for()
    page.reload()
    rendered(page, "#modelRows .ai-row")
    history = page.evaluate("JSON.parse(localStorage.getItem('hlgdw25:ranks'))")
    require(len(history) == 1, "expected one dated, non-duplicated snapshot")
    for key in ("aa", "arena"):
        require(len(set(history[0][key])) == 20, "invalid leaderboard " + key)
    # Emulate a prior visit in this isolated context. Swap the top two
    # positions on one leaderboard only, and check both independent deltas.
    page.evaluate("""() => {
        const ranks = JSON.parse(localStorage.getItem('hlgdw25:ranks'))[0]
        ranks.date = '2000-01-01'
        ;[ranks.aa[0], ranks.aa[1]] = [ranks.aa[1], ranks.aa[0]]
        localStorage.setItem('hlgdw25:ranks', JSON.stringify([ranks]))
    }""")
    page.reload()
    rendered(page, "#modelRows .ai-row")
    page.locator('#modelRows [data-rank="1"] .ai-up').first.wait_for(state="attached")
    page.locator('#modelRows [data-rank="2"] .ai-down').first.wait_for(state="attached")
    page.locator("#bArena").click()
    page.locator('#bArena[aria-pressed="true"]').wait_for()
    page.locator('#modelRows [data-rank="1"] .ai-same').first.wait_for(state="attached")
    visit(page, "space", '#spaceSaved .save-item[data-kind="模型"]')
    page.locator('#spaceSaved a[href^="#/ai?model="]').first.click()
    rendered(page, "#modelRows .ai-row details[open] .save-item")
    require(page.locator('#modelRows details[open] .save-item[aria-pressed="true"]').count(), "model focus")


def palette(page):
    visit(page, "home", "main #home")
    destinations = (
        "home", "ai", "track", "trace", "goods", "my",
        "ai/latest", "ai/pulse", "ai/people", "ai/companies", "ai/models", "ai/aa", "ai/history",
        "ai/primer", "ai/calendar", "ai/insights", "ai/following",
        "track/calendar", "track/records", "track/athletes", "track/discussions", "arena", "race-lab",
        "reaction", "track-lab", "training", "pb", "tools", "trace/paris", "trace/deepseek",
        "studio/collection", "world/cities", "world/cities/hefei", "region", "studio/posters", "journal", "weekly",
        "today", "today/overnight", "today/plate", "today/archive", "today/recap", "ledger",
        "my/following", "contact", "sponsor", "changelog", "standards", "credits", "privacy",
    )
    mobile = page.viewport_size["width"] <= 1024
    button, menu = ("#burger", "#drawer.open") if mobile else ("#gTools", "#gToolList")
    if not mobile:
        page.locator("#gK").click()
        page.locator("#paletteInput:focus").wait_for()
    page.locator(button).click()
    page.locator(menu).wait_for()
    check_links(page.locator(menu + " .nav-directory a:visible"), ("#/" + d for d in destinations), menu)
    page.keyboard.press("Escape")
    page.locator(button + ":focus").wait_for()
    if not mobile:
        page.keyboard.press("Escape")
        page.locator("#gK:focus").wait_for()
    page.keyboard.press("Control+k")
    page.locator("#paletteInput").fill("合肥")
    page.locator("#paletteList [role=option]").filter(has_text="合肥").first.wait_for()
    for term in ("计时链路", "示波与信号", "工程题库", "模板创作台", "数字逻辑与电路"):
        page.locator("#paletteInput").fill(term)
        page.locator('#palette [role=status]').filter(has_text=re.compile(r"^\d+ 项结果$")).first.wait_for(state="attached")
        require(not page.locator("#paletteList [role=option]").filter(has_text=term).count(), "retired result " + term)
    page.locator("#paletteInput").fill("号码布")
    page.locator("#paletteList [role=option]").filter(has_text="号码布").first.wait_for()
    page.keyboard.press("Escape")
    page.locator("#palette.open").wait_for(state="detached")
    page.keyboard.press("Control+k")
    page.locator("#paletteInput").fill("运动帽")
    page.locator('.palette-filters button[data-filter="好物"]').click()
    page.locator('.palette-filters [data-filter="好物"][aria-pressed="true"]').wait_for()
    page.locator("#paletteList .p-item.sel mark").first.wait_for()
    page.locator("#paletteList [role=option]").filter(has_text="运动帽").first.click()
    rendered(page, '.selected-product [data-intent="cap"]')
    page.keyboard.press("Control+k")
    page.locator('.palette-history [data-query="运动帽"]').wait_for()
    page.locator('.palette-history [data-clear]').click()
    page.locator('.palette-history [data-query]').first.wait_for(state="detached")
    page.keyboard.press("Escape")


def brand_story(page):
    visit(page, "story", ".matrix [data-surname]")
    for key, word in zip("何刘郭戴吴", ("Horizon", "Logic", "Growth", "Drive", "World")):
        button = page.locator(f'.matrix [data-surname="{key}"]')
        button.press("Enter")
        require(button.get_attribute("aria-pressed") == "true" and
                word in page.locator("#matrixNote").inner_text(), f"wrong story for {key}")
    page.locator(".v-tour [data-release]").click()
    require(page.evaluate("window.testClipboard?.endsWith('#/v1')"), "wrong release link")


def chrono_race(page):
    for path in ("lab/chrono", "lab/scope", "lab/logic", "lab/circuit", "lab/tools"):
        archive(page, path, "track", ".mt-aside")
    visit(page, "arena/race?time=12.34", ".ar-form input[name=time]")
    field = page.locator(".ar-form input[name=time]")
    require(field.input_value() == "12.34", "legacy race deep link lost original time")
    field.fill("12.00")
    page.locator(".ar-form .ar-primary").click()
    page.locator(".ar-finish").filter(has_text="模拟结果").wait_for()
    require("time=12.00" in page.url and "示例" not in page.locator(".ar-finish small").first.inner_text(),
            "race did not replace the demo")
    page.locator('[data-angle="photo"]').press("Enter")
    page.locator('[data-angle="photo"][aria-pressed="true"]').wait_for()
    page.locator(".ar-playback summary").press("Enter")
    page.locator(".ar-speed").select_option("0.25")
    page.locator(".ar-replay").click()
    page.locator(".ar-play").filter(has_text="暂停").wait_for()
    page.locator(".ar-freeze").click()
    page.locator(".ar-play").filter(has_text="播放").wait_for()
    page.locator('.ar-related [href="#/reaction"]').click()
    rendered(page, '#reactionPad[data-state="idle"]:focus')


def bib(page):
    visit(page, "bib", "#bibName")
    for field, value in (("Name", "夏山"), ("Number", "0035"), ("City", "合肥"), ("PB", "12.63")):
        page.locator("#bib" + field).fill(value)
    require(png(download(page, "#bibExport")) == (1080, 1440), "wrong bib dimensions")
    require(png(download(page, "#bibWallpaper")) == (1080, 1920), "wrong wallpaper dimensions")
    page.locator("#bibShare").click()
    require(page.evaluate("window.testClipboard?.includes('#/bib?')"), "invalid bib share")
    share = urlsplit(page.evaluate("window.testClipboard"))
    require(share.hostname == "hlgdw.pages.dev", "wrong share origin")
    visit(page, share.fragment[1:], "#bibName")
    require(page.locator("#bibName").input_value() == "夏山", "lost nickname")
    require(page.locator("#bibNumber").input_value() == "0035", "lost leading zeroes")


def workflows(page):
    archive(page, "store/workflows", "store", "#storeSearch")
    for path in ("workflows", "workflows?id=exam-plan", "lab/intelligence/workflows"):
        archive(page, path, "ai", ".sig-lead")
    for path in ("studio/templates", "studio/training", "studio/duel"):
        archive(page, path, "goods", ".xg")
    visit(page, "ai/primer", ".sx-index")
    require(page.locator(".sx-index strong").count() >= 16, "missing Primer concepts")
    page.locator('.sx-index a[href="#/ai/primer?term=pre-training"]').click()
    rendered(page, ".sx-def")
    page.locator(".sx-def [data-sig-copy]").click()
    require(page.evaluate("window.testClipboard?.endsWith('#/ai/primer?term=pre-training')"), "wrong Primer link")
    page.locator('.sx-def a[href="#/trace/deepseek"]').wait_for()
    visit(page, "ai/companies?company=deepseek", '.sig-actions [data-sx-follow="company:deepseek"]')
    page.locator('.sig-actions [data-sx-follow="company:deepseek"]').click()
    visit(page, "ai/following", '.sx-active a[href="#/ai/companies?company=deepseek"]')
    page.locator('.sx-release a[href="#/ai/models?model=deepseek-r1"]').wait_for()
    for slug in ("paris", "deepseek"):
        page.locator(f'.sx-trace [data-sx-follow="trace:{slug}"]').click()
        page.locator(f'.sx-active a[href="#/trace/{slug}"]').wait_for()
    page.reload()
    rendered(page, '.sx-active a[href="#/trace/paris"]')
    require(page.locator('.sx-active a[href^="#/trace/"]').count() == 2, "missing TRACE follows after reload")
    for slug in ("paris", "deepseek"):
        page.locator(f'.sx-active [data-sx-follow="trace:{slug}"]').click()
    require(not page.locator('.sx-active a[href^="#/trace/"]').count(), "could not unsubscribe from TRACE")


def pb_bib(page):
    visit(page, "pb", "#pbForm")
    page.locator('#pbForm [name="seconds"]').fill("11.98")
    page.locator('#pbForm [name="date"]').fill("2025-03-25")
    page.locator('#pbForm [type="submit"]').click()
    page.locator("#pbRows li").first.wait_for()
    link = page.locator(".pb-bib").first
    link.wait_for()
    href = link.get_attribute("href")
    require(href == "#/bib?event=100&pb=11.98&from=pb", "unexpected PB to bib link " + str(href))
    link.click()
    rendered(page, "#bibName")
    require(page.locator("#bibName").input_value() == "", "PB link prefilled a sample nickname")
    require(page.locator("#bibNumber").input_value() == "", "PB link prefilled a sample number")
    require(page.locator("#bibCity").input_value() == "", "PB link shows a sample city")
    require(page.locator("#bibPB").input_value() == "11.98", "PB link lost the mark")
    page.locator("#bibNotice").filter(has_text="11.98").wait_for()
    require(page.locator("#bibExport").is_disabled(), "empty nickname must disable export")
    page.locator("#bibName").fill("夏山")
    require(page.locator("#bibExport").is_disabled(), "empty number must disable export")
    page.locator("#bibNumber").fill("0035")
    page.locator("#bibExport:not([disabled])").wait_for()
    page.locator("#bibCity").fill("合肥")
    require(png(download(page, "#bibExport")) == (1080, 1440), "wrong PB bib dimensions")


def assistant(page):
    for path in ("ai-assistant", "ai/real-test", "ai/real-test/blind", "lab/intelligence/benchmark"):
        archive(page, path, "ai", ".sig-lead")
    page.locator('.sig-mast a[href="#/ai/people"]').click()
    rendered(page, ".sx-voice")
    page.locator('.sx-pills a[href$="person=demis-hassabis"]').click()
    rendered(page, '.sx-pills a[aria-current][href$="person=demis-hassabis"]')
    page.locator('.sx-voice .sx-lookup').first.press("Enter")
    page.locator('.sx-dictionary[open] .sx-def').wait_for()
    page.keyboard.press("Escape")
    page.locator('.sx-voice .sx-lookup:focus').wait_for()
    page.locator('.sx-voice [data-sx-follow="person:demis-hassabis"]').first.click()
    visit(page, "ai/following", '.sx-active [data-sx-follow="person:demis-hassabis"]')
    page.locator('.sx-voice a[href="#/ai/companies?company=google"]').first.click()
    rendered(page, '.sig-actions [data-sx-follow="company:google"]')


def content_pages(page):
    visit(page, "track-desk", ".td-page")
    require(page.locator(".td-rule-card").count() >= 8, "expected at least eight track rules")
    require(page.locator(".td-event-card").count() >= 6, "expected at least six track events")
    require(page.locator(".td-news-item").count() >= 8, "expected at least eight track news items")
    require(page.locator(".td-auth-item").count() >= 10, "expected at least ten official links")
    require(page.locator('.td-ext[target="_blank"]').count() > 0, "missing external source links")
    require(page.locator('a[target="_blank"]:not([rel~="noopener"]), a[target="_blank"]:not([rel~="noreferrer"])').count() == 0,
            "external links need noopener noreferrer")
    visit(page, "track-desk/wind-legal", ".td-detail")
    event_slug = page.evaluate("async () => (await import('/js/track-desk.js')).TRACK_EVENTS[0].slug")
    for prefix in ("track/event/", "meets/"):
        visit(page, prefix + event_slug, f'.td-detail.sp-meet[data-event="{event_slug}"]')
    news_id = page.evaluate("async () => (await import('/js/track-desk.js')).TRACK_NEWS[0].id")
    visit(page, "track-desk/news/" + news_id, ".td-detail")
    # Three-segment detail routes must be remembered by js/library.js.
    visit(page, "space", "#spaceRecent")
    page.locator(f'#spaceRecent a[href="#/track-desk/news/{news_id}"]').first.wait_for()
    visit(page, "privacy", ".trust")
    require("隐私" in page.locator(".trust h1").inner_text(), "privacy heading")
    visit(page, "standards", ".trust")
    visit(page, "notes", ".trust-notes")
    visit(page, "notes/pb-to-bib", ".trust-note")
    visit(page, "notes/zero-build-release", ".trust-note")
    visit(page, "region", ".region-page")
    check_links(page.locator(".region-city-card[data-row] a"), ("#/region/" + key for key in CITIES), "city index")
    region_slug = page.evaluate("async () => (await import('/js/regions.js')).REGIONS[0].slug")
    require(region_slug == "hefei", "region slug must be hefei")
    page.locator('.region-city-card a[href="#/region/hefei"]').first.click()
    rendered(page, ".city-detail")
    require("合肥" in page.locator("#page h1").inner_text(), "region heading")
    require(page.locator(".region-org").count() > 0, "missing region official entries")
    require(page.locator(".region-venue").count() > 0, "missing region venues")
    require(page.locator(".region-event").count() > 0, "missing region events")
    require(page.locator('a[target="_blank"]:not([rel~="noopener"]), a[target="_blank"]:not([rel~="noreferrer"])').count() == 0,
            "region external links need noopener noreferrer")
    for key, selector in (("venues", ".region-venue"), ("officials", ".region-org"), ("events", ".region-event")):
        tab = f'.city-tabs a[href="#/region/hefei?tab={key}"]'
        page.locator(tab).click()
        rendered(page, tab + '[aria-current="page"]')
        page.locator(selector).first.wait_for()
    page.locator('.city-tabs a[href="#/region/hefei?tab=passport"]').click()
    rendered(page, '[data-city-stamp][aria-pressed="false"]')
    page.locator("[data-city-stamp]").click()
    page.locator('[data-city-stamp][aria-pressed="true"]').wait_for()
    page.locator('.city-passport a[href="#/space?tab=passport"]').click()
    rendered(page, '#spaceStamps [data-stamp="hefei"]')
    visit(page, "space", "#spaceExportV3")
    data = json.loads(download(page, "#spaceExportV3"))["data"]
    require([row["slug"] for row in data["passport"]["cities"]] == ["hefei"], "missing passport stamp")
    visit(page, "ai-desk", ".ai-desk")
    require(page.locator(".aid-card").count() >= 12, "expected at least twelve AI news items")
    require(page.locator(".aid-model").count() >= 6, "expected at least six AI models")
    require(page.locator(".aid-bundle").count() == 8, "expected eight AI bundles")
    page.locator("#aid-search").fill("开")
    page.locator("#aid-search").fill("")
    ai_news_id = page.evaluate("async () => (await import('/js/ai-desk.js')).AI_NEWS[0].id")
    visit(page, "ai-desk/" + ai_news_id, ".ai-desk")
    ai_model_id = page.evaluate("async () => (await import('/js/ai-desk.js')).AI_MODELS[0].id")
    visit(page, "ai-desk/model/" + ai_model_id, ".ai-desk")


def features(page):
    entry = '.wk-shortcuts a[href="#/features"]'
    visit(page, "weekly", entry)
    page.locator(entry).click()
    rendered(page, ".fo-tile")
    slugs = ("bolt-958", "photo-finish", "su-60", "record-gap", "two-tracks")
    check_links(page.locator(".fo-tile"), ("#/features/" + slug for slug in slugs), "features")
    page.locator('.fo-tile[href="#/features/bolt-958"]').click()
    rendered(page, '[data-feature-lab="bolt"]')
    page.locator('[data-feature-step="1"]').click()
    page.locator(".fo-lab output").filter(has_text="4.64 秒").wait_for()
    page.locator('.fo-story .save-item').click()
    page.locator('[data-copy-section="1"]').click()
    chapter = page.evaluate("window.testClipboard")
    require(chapter.endswith("/share/features-bolt-958.html#/features/bolt-958?chapter=2"), "chapter URL")
    page.goto(chapter, wait_until="domcontentloaded")
    rendered(page, '[data-part="1"] h2:focus')
    page.locator("[data-done]").click()
    page.locator('[data-done][aria-pressed="true"]').wait_for()
    visit(page, "space", '#spaceSaved a[href="#/features/bolt-958"]')
    data = json.loads(download(page, "#spaceExportV3"))["data"]
    require(any(row["href"] == "#/features/bolt-958" and row["done"] for row in data["reading"]), "unread feature")
    visit(page, "features/photo-finish", '[data-choice="2"]')
    page.locator('[data-choice="2"]').click()
    page.locator(".fo-lab output").filter(has_text="判读正确").wait_for()
    visit(page, "features/su-60", '[data-feature-lab="su"]')
    page.locator('[data-feature-step="2"]').click()
    page.locator(".fo-lab output").filter(has_text="3.674 秒").wait_for()
    visit(page, "features/record-gap", "#foSpeed")
    page.locator("#foSpeed").press("End")
    page.locator(".fo-lab output").filter(has_text="1.43 米").wait_for()
    archive(page, "features/verilog-carry", "features", ".fo-tile")
    visit(page, "features/two-tracks", ".fo-sources")


def tools(page):
    page.goto("/#/missing-page", wait_until="domcontentloaded")
    page.locator("#page .lost h1").filter(has_text="跑错赛道了").wait_for()
    page.locator('#page .lost a[href="#/tools"]').click()
    rendered(page, "#pace-distance")
    page.locator("#pace-distance").fill("5000")
    page.locator("#pace-time").fill("25:00")
    page.locator("#pace-result").filter(has_text="5:00").filter(has_text="12.00").wait_for()
    page.locator('.tools-nav a[href="#/tools?tool=split"]').click()
    last_row = page.locator("#split-result tbody tr").nth(3)
    last_row.filter(has_text="1500 m").filter(has_text="1:00.00").filter(has_text="5:00.00").wait_for()
    page.locator('.tools-nav a[href="#/tools?tool=gap"]').click()
    page.locator("#gap-result").filter(has_text="0.50").filter(has_text="4.00 米").wait_for()
    page.locator('.tools-nav a[href="#/tools?tool=relay"]').click()
    page.locator("#relay-result").filter(has_text="48.30").wait_for()
    page.locator('.tools-nav a[href="#/tools?tool=timer"]').click()
    page.locator("#timer-time").fill("0:01")
    page.locator("#timer-start").click()
    page.locator("#timer-result").filter(has_text="训练时长已到").wait_for()
    page.locator('.tools-nav a[href="#/tools?tool=calendar"]').click()
    page.locator("#calendar-event").select_option("5")
    page.locator('#calendar-result a[href="#/track?event=5"]').wait_for()
    visit(page, "track?tab=athletes", '#track-athlete-title:focus')
    require(page.locator('.track-athletes a[href^="#/athletes/"]').count() >= 5, "legacy athlete index")
    visit(page, "track", '.mt-aside a[href="#/track/calendar"]')
    page.locator('.mt-aside a[href="#/track/calendar"]').click()
    rendered(page, '[data-mt-calendar="all"]')
    current = download(page, '[data-mt-calendar="all"]').decode("utf-8-sig").splitlines()
    ids = [line for line in current if line.startswith("UID:")]
    require(len(ids) == len(set(ids)) == 22, "incomplete or duplicate V2 calendar events")
    page.locator('.mt-controls [name="month"]').select_option("2027-06")
    page.locator('.mt-controls [name="series"]').select_option("asia")
    page.locator('[data-mt-day="2027-06-01"]').click()
    require(page.locator(".mt-event").count() == 1, "cross-month event missing")
    page.locator('.mt-event a[href="#/track/calendar?meet=xiamen-asia-2027"]').click()
    rendered(page, ".mt-detail")
    page.locator(".mt-detail [data-route-back]").click()
    rendered(page, '[data-mt-day="2027-06-01"][aria-pressed="true"]')
    page.locator(".mt-event > a:focus").first.wait_for()
    visit(page, "track", '.mt-end a[href="#/track/classic"]')
    page.locator('.mt-end a[href="#/track/classic"]').click()
    rendered(page, '[data-ics="0"]')
    # Compare each individually downloaded event to the public 6-event file.
    def fields(data):
        return {line for line in data.decode("utf-8-sig").splitlines()
                if line.startswith(("UID:", "DTSTART;", "DTEND;"))}
    dates = set()
    for index in range(6):
        event = fields(download(page, f'[data-ics="{index}"]'))
        require(len(event) == 3, f"missing event date or UID {index}")
        dates.update(event)
    require(dates == fields((ROOT / "downloads/calendar.ics").read_bytes()), "calendar mismatch")
    require(dates.issubset(set(current)), "V2 lost classic event dates or UIDs")
    page.locator('.save-item[data-save="#/track?event=0"]').first.click()
    visit(page, "space", '#spaceSaved a[href="#/track?event=0"]')


def case(browser, base, width, test):
    issues = []
    host = urlsplit(base).netloc

    def read_only(route):
        request = route.request
        url = urlsplit(request.url)
        if request.method in ("GET", "HEAD") and url.scheme == "http" and url.netloc == host:
            return route.continue_()
        issues.append("blocked " + request.method + " " + url.path[:100])
        route.abort()

    def no_socket(socket):
        issues.append("unexpected WebSocket")
        socket.close()

    context = browser.new_context(
        base_url=base, viewport={"width": width, "height": HEIGHTS[width]},
        is_mobile=width <= 768, has_touch=width <= 1024, locale="zh-CN",
        reduced_motion="reduce" if width <= 768 else "no-preference",
        service_workers="block", accept_downloads=True,
    )
    try:
        context.set_default_timeout(10000)
        context.route("**/*", read_only)
        context.route_web_socket("**/*", no_socket)
        # Keep the host clipboard untouched, even on developer machines.
        context.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
          value: {writeText: async text => {window.testClipboard = text}}
        })""")
        page = context.new_page()
        page.on("pageerror", lambda error: issues.append(str(error)[:250]))
        page.on("console", lambda msg: issues.append(msg.text[:250]) if msg.type == "error" else None)
        page.on("response", lambda r: issues.append(f"HTTP {r.status} {urlsplit(r.url).path}")
                if r.status >= 400 else None)
        test(page)
        require(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "final overflow")
    except Exception as exc:
        issues.append(f"{type(exc).__name__}: {str(exc)[:600]}")
    finally:
        context.close()
    if issues:
        print(f"FAIL {width} {test.__name__}: {issues}", file=sys.stderr, flush=True)
    return {"case": test.__name__, "width": width, "issues": issues, "passed": not issues}


def main():
    tests = (shop, files, space, training, reading, records, models, palette, bib, workflows,
             pb_bib, assistant, content_pages, features, tools, brand_story, chrono_race)
    names = {test.__name__: test for test in tests}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--widths", default="390,1440")
    parser.add_argument("--only", help="Comma-separated: " + ", ".join(names))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        widths = list(dict.fromkeys(int(w) for w in args.widths.split(",")))
        if not set(widths).issubset(HEIGHTS):
            parser.error("widths must be selected from " + str(list(HEIGHTS)))
        if args.only is not None:
            tests = [names[key] for key in args.only.split(",")]
    except (KeyError, ValueError) as exc:
        parser.error("Unknown case or width " + str(exc))
    from playwright.sync_api import sync_playwright

    with local_site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True)
        try:
            rows = [case(browser, base, width, test) for width in widths for test in tests]
        finally:
            browser.close()
    passed = sum(row["passed"] for row in rows)
    report = {"passed": passed, "total": len(rows), "cases": rows}
    print(f"{passed}/{len(rows)} journeys passed", file=sys.stderr)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    return int(passed != len(rows))


if __name__ == "__main__":
    raise SystemExit(main())
