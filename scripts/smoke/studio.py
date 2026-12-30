"""HLGDW 4.0 browser checks. Python 3.10+, Playwright and Chrome.

    python -B scripts/smoke/studio.py --output ../studio.json
    python -B scripts/smoke/studio.py --only training,pace --widths 390,1440

Only local_site() is supported. journeys.case isolates browser state per test,
blocks writes and external traffic, and checks HTTP, console and overflow.
Imports use in-memory files. Downloads disappear with the browser context.
"""
import argparse
import csv
from io import BytesIO, StringIO
import json
from pathlib import Path
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

if __name__ == "__main__":
    sys.dont_write_bytecode = True

if __package__:
    from .downloads import require
    from .journeys import case, download, png, rendered, visit
    from .routes import HEIGHTS, local_site
else:
    from downloads import require
    from journeys import case, download, png, rendered, visit
    from routes import HEIGHTS, local_site


# Include punctuation that must survive CSV quoting, DOM text and JSON backup.
NOTE = '本机测试, "A" <B> & C'
SESSION = {"sets": 3, "distance": 100, "cs": 1234, "timing": "hand"}


def add_session(page):
    visit(page, "training", "#trainingForm")
    form = page.locator("#trainingForm")
    for key, value in (("sets", "3"), ("seconds", "12.34"), ("wind", "-0.5"), ("note", NOTE)):
        form.locator(f'[name="{key}"]').fill(value)
    form.locator('[type="submit"]').click()
    page.locator("#trainingRows li").filter(has_text=NOTE).wait_for()
    require(page.locator("#trainingWeekly").inner_text() == "300", "expected three 100 m reps")


def training(page):
    add_session(page)
    page.reload()
    rendered(page, "#trainingRows li")
    require(page.locator("#trainingBest").filter(has_text="12.34").count(), "best rep lost after refresh")
    data = download(page, "#trainingCSV")
    rows = list(csv.reader(StringIO(data.decode("utf-8-sig"))))
    require(len(rows) == 2 and rows[1][2:5] == ["100", "3", "12.34"] and rows[1][-1] == NOTE,
            "CSV values or escaping")
    with ZipFile(BytesIO(download(page, "#trainingXLSX"))) as book:
        sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
        records = sheet.findall(".//{*}row")
        require(len(records) == 2 and NOTE in "".join(records[-1].itertext()), "Excel row mismatch")

    page.once("dialog", lambda dialog: dialog.accept())
    page.locator('[data-tr-op="remove"]').click()
    page.locator("#trainingEmpty").wait_for()
    upload = page.locator("#trainingImport")
    sample = {"name": "session.csv", "mimeType": "text/csv", "buffer": data}
    upload.set_input_files(sample)
    page.locator("#trainingRows li").filter(has_text=NOTE).wait_for()
    upload.set_input_files(sample)
    page.locator("#trainingStatus").filter(has_text="跳过 1 条").wait_for()
    require(page.locator("#trainingRows li").count() == 1, "duplicate CSV import")
    # A valid new rep followed by a broken row must leave the existing log intact.
    upload.set_input_files({**sample, "buffer": data.replace(b"12.34", b"13.46") + b"invalid\r\n"})
    page.locator("#trainingStatus").filter(has_text="未导入").wait_for()
    require(page.locator("#trainingRows li").count() == 1, "partial CSV import")
    page.locator("[data-training-pb]").click()
    rendered(page, "#pbForm")
    require(page.locator('#pbForm [name="seconds"]').input_value() == "12.34", "incorrect PB prefill")
    require(not page.locator("#pbRows li").count(), "training saved as PB without confirmation")


def space(page):
    add_session(page)
    visit(page, "space", "#spaceWeekly")
    totals = page.locator("#spaceWeekly dd")
    require(totals.all_inner_texts() == ["300", "1", "3"], "weekly distance, days or sets")
    backup = json.loads(download(page, "#spaceExport"))
    require(backup["type"] == "HLGDW-space" and backup["version"] == 2, "space backup version")
    records = backup["data"]["training"]
    require(len(records) == 1 and records[0]["note"] == NOTE and SESSION.items() <= records[0].items(),
            "training missing from backup")

    def restore(content):
        page.locator("#spaceImportFile").set_input_files({
            "name": "backup.json", "mimeType": "application/json",
            "buffer": json.dumps(content, ensure_ascii=False).encode(),
        })
        page.locator("#spaceConfirm").click()
        page.locator("#spaceReview").wait_for(state="hidden")

    legacy = {key: value for key, value in backup["data"].items() if key != "training"}
    restore({**backup, "version": 1, "data": legacy})
    require(json.loads(download(page, "#spaceExport"))["data"]["training"] == records,
            "version 1 import discarded newer training history")
    page.locator("#spaceClear").click()
    page.locator("#spaceConfirm").click()
    require(page.locator("#spaceMeters").inner_text() == "0", "clear missed training data")
    restore(backup)
    page.locator('#spaceTraining[href="#/training"]').click()
    rendered(page, "#trainingRows li")
    require(page.locator("#trainingRows li .tr-note").inner_text() == NOTE, "backup restore failed")


def pace(page):
    add_session(page)
    visit(page, "pace", "#pacePreview")
    fields = page.locator('[name="paceInclude"]')
    require({item.get_attribute("value") for item in fields.all()} >= {"pb", "training", "saved", "models"},
            "missing private options")
    require(not page.locator('[name="paceInclude"]:checked').count(), "included personal data by default")
    blank = json.loads(download(page, "#paceJSON"))
    require(blank["items"] == {} and NOTE not in str(blank), "default JSON disclosed personal data")
    page.locator('label[for="pace-training"]').click()
    page.locator("#paceQuote").fill("把节奏留在跑道上")
    for theme, layout, size in (("track", "portrait", (1080, 1440)), ("city", "wide", (1200, 630))):
        if layout == "wide":
            page.locator('[name="paceTheme"][value="city"]').check()
            page.locator('[name="paceFormat"][value="wide"]').check()
        require(png(download(page, "#paceDownload")) == size, f"incorrect {layout} PNG size")
        card = json.loads(download(page, "#paceJSON"))
        require(card == {"theme": theme, "format": layout, "quote": "把节奏留在跑道上",
                         "items": {"training": SESSION}}, f"incorrect or excessive {layout} JSON data")
    page.locator('[name="paceTheme"][value="black"]').check()
    require(json.loads(download(page, "#paceJSON"))["theme"] == "black", "black theme unavailable")
    picker = page.locator("#pacePhoto")
    picker.set_input_files({"name": "bad.txt", "mimeType": "text/plain", "buffer": b"invalid"})
    require("20 MB" in page.locator("#paceFileStatus").inner_text(), "invalid image type accepted")
    source = (Path(__file__).resolve().parents[2] / "hero-finish.jpg").read_bytes()
    picker.set_input_files({"name": "private-name.jpg", "mimeType": "image/jpeg", "buffer": source})
    page.locator("#paceReframe").wait_for()
    snapshot = download(page, "#paceDownload")
    require(png(snapshot) == (1200, 630), "local cover size")
    page.locator("#paceCrop").press("Home")
    require(snapshot != download(page, "#paceDownload"), "photo crop unchanged")
    private = json.loads(download(page, "#paceJSON"))
    require(private == {**card, "theme": "local"}, "photo data in JSON")
    page.locator("#paceForget").click()
    require(page.locator("#paceLocal").is_hidden(), "local cover retained")
    page.reload()
    rendered(page, "#pacePreview")
    require(not page.locator('[name="paceInclude"]:checked').count(), "retained sharing consent")


def assistant(page):
    visit(page, "ai-assistant", "#decisionRows [data-measure]")
    page.locator("#assistTest summary").click()
    page.locator("#assistSeconds").fill("1.234")
    page.locator("#assistCost").fill("0.0125")
    page.locator('#assistTiming button[type="submit"]').click()
    page.locator("#assistRuns").fill("123")
    page.locator("#decisionChoice").select_option(index=1)
    row = page.locator("#decisionRows [data-measure]").first
    require(row.locator("dd").all_inner_texts() == ["1.234", "0.0125", "1.5375"], "cost or time mismatch")
    text = download(page, "#decisionMarkdown").decode("utf-8-sig")
    require(all(part in text for part in ("我的选择", "1.234", "0.0125", "1.5375", "配套工作流"))
            and "尚未选定" not in text, "decision Markdown missing choice, measurements or workflows")
    require(png(download(page, "#decisionPng")) == (1080, 1440), "decision card PNG size")
    require(page.locator("#assistWorkflows a.as-flow-open").count(), "missing follow-up workflows")
    page.reload()
    rendered(page, "#decisionRows [data-measure]")
    require(all(value == "—" for value in page.locator("#decisionRows dd").all_inner_texts()),
            "private measurements persisted")


def credits(page):
    visit(page, "credits", ".credits")
    require(page.locator('.credits a[href="/anton-OFL.txt"]').count(), "missing font license")
    correction = page.locator(".credit-photos button[data-credit]").first
    title = correction.get_attribute("data-credit")
    correction.click()
    rendered(page, "#cform textarea")
    require(title and title in page.locator("#cform textarea").input_value(), "missing correction context")


def hefei(page):
    visit(page, "region/hefei", "[data-region-area]")
    venues = page.locator(".region-venue:visible")
    count = venues.count()
    page.locator("[data-region-area]").select_option(label="肥西县")
    page.locator("[data-region-search]").fill("肥西")
    require(count > 1 and venues.count() == 1 and "肥西" in venues.first.inner_text(), "venue filters")
    page.locator("[data-region-reset]").click()
    require(venues.count() == count, "venue reset")
    # A past meet moves into a collapsed archive. Keep checking the same
    # published event even after more dates become available.
    calendar = '[data-region-ics="2027-indoor-athletics-gp-1-pole-vault-hefei"]'
    archive = page.locator(".region-archive:not([open])").filter(has=page.locator(calendar))
    if archive.count():
        archive.locator("summary").click()
    event = download(page, calendar).decode("utf-8-sig")
    require(event.count("BEGIN:VEVENT") == 1 and "DTSTART;VALUE=DATE:20270304" in event
            and "DTEND;VALUE=DATE:20270306" in event, "Hefei all-day calendar dates")


def reaction(page):
    visit(page, "reaction", "#reaction")
    pad = page.locator("#reactionPad")

    def state(value):
        page.locator(f'#reactionPad[data-state="{value}"]').wait_for()

    state("idle")
    pad.click()
    state("waiting")
    pad.click()
    state("early")
    require(page.locator("#reactionCount").inner_text() == "0", "false start counted")
    page.locator("#reactionReset").click()
    state("idle")
    pad.press("Enter")
    state("go")
    pad.press("Enter")
    state("result")
    value = page.locator("#reactionTime").inner_text()
    require(value.isdecimal() and page.locator("#reactionCount").inner_text() == "1", "reaction result")
    for stat in ("Best", "Median"):
        require(page.locator("#reaction" + stat).inner_text() == value + " ms", f"incorrect {stat}")
    page.locator("#reactionReset").click()
    state("idle")
    require(page.locator("#reactionCount").inner_text() == "0", "reset did not clear stats")
    pad.press("Space")
    state("waiting")
    page.keyboard.press("Escape")
    state("idle")


def main():
    tests = (training, space, pace, assistant, credits, hefei, reaction)
    names = {test.__name__: test for test in tests}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--widths", default="390,768,1024,1440")
    parser.add_argument("--only", help="Comma-separated: " + ", ".join(names))
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        widths = list(dict.fromkeys(int(w) for w in args.widths.split(",")))
        if not set(widths).issubset(HEIGHTS):
            raise ValueError
        if args.only is not None:
            tests = [names[key] for key in args.only.split(",")]
    except (KeyError, ValueError):
        parser.error(f"select widths from {list(HEIGHTS)} and tests from {list(names)}")

    from playwright.sync_api import sync_playwright

    with local_site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True)
        try:
            rows = [case(browser, base, width, test) for width in widths for test in tests]
        finally:
            browser.close()
    passed = sum(row["passed"] for row in rows)
    report = {"passed": passed, "total": len(rows), "cases": rows}
    print(f"{passed}/{len(rows)} studio cases passed", file=sys.stderr)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    return int(passed != len(rows))


if __name__ == "__main__":
    raise SystemExit(main())
