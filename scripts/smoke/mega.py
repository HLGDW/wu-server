"""HLGDW 5.0 read-only Playwright checks, with a fresh context per flow and viewport.

    python -B scripts/smoke/mega.py --output ../mega.json
    python -B scripts/smoke/mega.py --widths 390,1440 --only race,studio,passport

Only starts the disposable loopback server from routes.py. Reuses journeys.case
to isolate the clipboard, downloads, storage and network. No production URL,
external navigation, WebSockets or HTTP writes are allowed.
"""
import argparse
import json
from pathlib import Path
import sys
from urllib.parse import urlsplit

if __name__ == "__main__":
    sys.dont_write_bytecode = True
if __package__:
    from .journeys import case, download, png, require
    from .routes import HEIGHTS, ROOT, local_site
else:
    from journeys import case, download, png, require
    from routes import HEIGHTS, ROOT, local_site


def ready(page, selector):
    page.locator(selector).first.wait_for()
    page.locator('html[data-ready="true"]').wait_for(state="attached")
    require(not page.locator("#page .error-state").count(), "route error " + page.url)
    require(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "overflow " + page.url)


def visit(page, route, selector):
    page.goto("/#/" + route, wait_until="domcontentloaded")
    ready(page, selector)


def settled(page):
    # The desktop route enters with a short transform. Measure after it ends.
    page.locator("#page").evaluate("""async el => {
      await Promise.allSettled(el.getAnimations().filter(a => a.animationName === 'page-enter')
        .map(a => a.finished));
    }""")


def race(page):
    page.emulate_media(reduced_motion="reduce")
    visit(page, "race-lab", "#rl-time")
    field = page.locator("#rl-time")
    initial = page.url
    field.fill("60.01")
    field.press("Enter")
    page.locator('#rl-time[aria-invalid=true]').wait_for()
    require(page.url == initial and page.locator("#rl-error").inner_text(), "invalid input accepted")
    field.fill("12.00")
    field.press("Enter")
    summary = page.locator("#rl-result").inner_text()
    require(all(v in summary for v in ("76.7", "23.3", "0.150", "模拟")), "incorrect race " + summary)
    require(page.locator("#rl-clock").inner_text() == "9.580", "reduced motion did not freeze")
    page.locator('#rl-seek').press('End')
    require(page.locator("#rl-clock").inner_text() == "12.000", "playback truncated")
    page.locator('[data-view=analysis]').click()
    page.locator('#rl-analysis').wait_for()
    require(page.locator('#rl-table tbody tr').count() >= 10, "missing race segments")
    page.locator("#rl-copy").click()
    url = page.evaluate("window.testClipboard")
    require(url and urlsplit(url).fragment == urlsplit(page.url).fragment, "race link differs")
    page.reload()
    ready(page, "#rl-result")
    require("76.7" in page.locator(".rl-score").inner_text(), "race reload drift")
    page.locator("#rl-save").click()
    page.locator("#rl-save").filter(has_text="已保存").wait_for()
    page.locator("#rl-studio").click()
    ready(page, "#st-canvas")
    require("76.7" in page.locator('[data-field=value]').input_value(), "duel card drift")
    visit(page, "race-lab?time=12.00&vs=ghost&ghost=12.50", "#rl-result")
    require("0.50" in page.locator(".rl-score").inner_text(), "ghost run lead")
    page.locator(".rl-optional summary").click()
    page.locator('[name=s30]').fill("4.50")
    page.locator('[name=s60]').fill("7.30")
    page.locator('[name=s60]').press("Enter")
    require("7.300" in page.locator("#rl-table").text_content() and "s60=7.300" in page.url,
            "actual split not preserved")
    visit(page, "race-lab?time=9.58&vs=bolt", "#rl-result")
    require("同时冲线" in page.locator(".rl-score").inner_text(), "tie handling")


def studio(page):
    visit(page, "studio", "[data-template]")
    require(page.locator("[data-template]").count() == 15, "template count")
    visit(page, "studio/pb", "#st-canvas")
    title = page.locator("[data-field=title]")
    original = title.input_value()
    title.fill("我的第九道")
    page.locator("#st-undo").click()
    require(title.input_value() == original, "undo")
    page.locator("#st-redo").click()
    require(title.input_value() == "我的第九道", "redo")
    page.locator("#st-theme").select_option("editorial")
    page.locator("#st-size").select_option("og")
    page.locator("#st-save").click()
    page.locator("#st-notice").filter(has_text="已存入").wait_for()
    require(png(download(page, "#st-export")) == (1200, 630), "wrong exported PNG size")
    page.locator("#st-format").select_option("json")
    backup = download(page, "#st-export")
    require("我的第九道" in json.dumps(json.loads(backup), ensure_ascii=False), "title absent in JSON")
    require(b"data:image" not in backup and b"blob:" not in backup, "JSON contains image")
    visit(page, "studio?tab=drafts", "[data-remove]")
    require("我的第九道" in page.locator("#page").inner_text(), "missing saved draft")


def passport(page):
    visit(page, "region/berlin?tab=passport", "[data-city-stamp]")
    page.locator("[data-city-stamp]").click()
    page.locator("[data-city-stamp][aria-pressed=true]").wait_for()
    page.reload()
    ready(page, "[data-city-stamp][aria-pressed=true]")
    page.locator('.city-passport a[href="#/space?tab=passport"]').click()
    ready(page, "#spaceCity-berlin")
    page.locator(".space-quick [data-section=data]").click()
    backup = download(page, "#spaceExportV3")
    data = json.loads(backup)
    require(data["version"] == 3 and any(item["slug"] == "berlin" for item in
            data["data"]["passport"]["cities"]), "v3 passport")
    legacy = json.loads(download(page, "#spaceExport"))
    require(legacy["version"] == 2 and "passport" not in legacy["data"], "v2 shape")
    page.locator("#spacePassportClear").click()
    page.locator("#spaceConfirm").click()
    page.locator("[data-stamp=berlin][aria-pressed=false]").wait_for(state="attached")
    page.locator("#spaceImportFile").set_input_files({
        "name": "backup.json", "mimeType": "application/json", "buffer": backup,
    })
    page.locator("#spaceConfirm").click()
    page.locator(".space-quick [data-section=passport]").click()
    page.locator("[data-stamp=berlin][aria-pressed=true]").wait_for()
    visit(page, "region/berlin?tab=passport", "[data-city-stamp][aria-pressed=true]")
    page.locator("[data-city-stamp]").click()
    page.locator("[data-city-stamp][aria-pressed=false]").wait_for()


def city(page):
    visit(page, "region", "#city-card-berlin")
    settled(page)
    card = page.locator("#city-card-berlin")
    card.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
    y = page.evaluate("scrollY")
    require(y > 0, "city return test must scroll")
    card.click()
    ready(page, ".city-tabs")
    require(page.locator(".city-tabs a").count() == 7, "city tabs")
    page.go_back()
    ready(page, "#city-card-berlin:focus")
    delta = abs(page.evaluate("scrollY") - y)
    require(delta <= 8, f"city scroll drift {delta}px")
    visit(page, "region/berlin?tab=works", "[data-work]")
    require(page.locator("[data-work]").count() == 4, "city works")
    page.locator("[data-work=wallpaper]").click()
    ready(page, "#st-canvas")
    require(page.locator("#st-city").input_value() == "berlin", "wrong city")
    require(png(download(page, "#st-export")) == (1080, 1920), "city wallpaper size")


def ai(page):
    visit(page, "ai/real-test", "[data-domain]")
    page.locator('[data-domain="Verilog"]').click()
    require("domain=" in page.url, "missing task filter state")
    page.reload()
    ready(page, '[data-domain="Verilog"][aria-pressed=true]')
    page.locator('a[href="#/ai/real-test/rt-verilog-01"]').first.click()
    ready(page, "#rt-answer")
    box = page.locator("#rt-answer")
    box.fill("1,1,4,7")
    box.press("Enter")
    page.locator("#rt-graded.rt-warn").wait_for()
    box.fill("14,14,1,4")
    box.press("Enter")
    page.locator("#rt-graded.rt-good").wait_for()
    page.locator('.rt-root a[href*="/blind?"]').first.click()
    ready(page, "[data-pick]")
    require(page.locator("[data-pick]").count() == 2, "blind answer pair")
    first = page.locator(".rt-root h1").inner_text()
    page.locator("[data-pick]").first.press("Enter")
    page.locator("#rt-reveal [data-next]").click()
    require(page.locator(".rt-root h1").inner_text() != first, "blind round stuck")


def sports(page):
    visit(page, "athletes/usain-bolt", ".sp-athlete")
    require("9.58" in page.locator(".sp-athlete").inner_text(), "athlete performance")
    visit(page, "meets/london-diamond-league-2027", ".sp-meet")
    clock = page.locator("[data-zone-output]")
    before = clock.text_content()
    page.locator("[data-zone-time]").fill("21:30")
    require("北京" in clock.text_content() and clock.text_content() != before, "local time conversion")
    ics = download(page, ".td-ics-btn").decode("utf-8-sig")
    require(ics.count("BEGIN:VEVENT") == 1 and "END:VCALENDAR" in ics, "event calendar")
    visit(page, "track/event/london-diamond-league-2027", ".sp-meet")
    require(page.locator(".sp-meet").get_attribute("data-event") == "london-diamond-league-2027",
            "legacy event route")


def features(page):
    visit(page, "features", ".fo-tile")
    require(page.locator(".fo-tile").count() >= 6, "originals count")
    page.locator('.fo-tile[href="#/features/bolt-958"]').click()
    ready(page, "[data-feature-lab]")
    page.locator('[data-feature-step="1"]').click()
    page.locator('[data-feature-step="1"][aria-pressed=true]').wait_for()
    page.locator('[data-copy-section]').nth(1).click()
    require(page.evaluate("window.testClipboard?.endsWith('?chapter=2')"), "chapter link")
    visit(page, "features/photo-finish", "[data-choice]")
    page.locator('[data-choice="0"]').click()
    page.locator("[data-feature-lab] [data-next]").wait_for()


def store(page):
    visit(page, "store", "#storeSearch")
    page.locator('[data-all]').click()
    require(page.locator("#storeShelf .store-entry").count() >= 50, "collection count")
    page.locator("#storeSearch").fill("柏林")
    card = page.locator('#storeShelf a[href="#/store/city-berlin"]').first
    card.click()
    ready(page, ".selected-product")
    page.locator('.selected-product a[href*="#/studio/city?city=berlin"]').first.wait_for()
    page.go_back()
    ready(page, "#storeSearch")
    require(page.locator("#storeSearch").input_value() == "柏林", "shop lost search")


def search(page):
    # A deep link must work before the command palette has ever been opened.
    visit(page, "search", "#searchRows ol a")
    require(page.locator("#searchRows li").count() == 20, "cold search incomplete")
    visit(page, "region", ".city-atlas")
    page.keyboard.press("Control+k")
    page.locator("#paletteInput").fill("柏林")
    page.locator(".palette-all").filter(has_text="全部结果").click()
    berlin = '#searchRows ol a[href="#/region/berlin"]'
    ready(page, berlin)
    page.locator("#palette.open").wait_for(state="detached")
    field = page.locator('.find-page [name=term]')
    require("#/search?q=" in page.url and field.input_value() == "柏林", "palette query lost")
    page.locator('.find-types a[href$="type=city"]').click()
    ready(page, '.find-types [href$="type=city"][aria-current=page]')
    require(page.locator(berlin).count() == page.locator("#searchRows li").count() == 1, "city filter")
    field.fill("")
    field.press("Enter")
    ready(page, '#searchRows ol a[href="#/region/hefei"]')
    require(page.url.endswith("#/search?type=city"), "clearing query lost type")
    cities = page.evaluate("async () => (await import('/js/city/index.js')).cities.length")
    require(page.locator('#searchRows ol a[href^="#/region/"]').count() == cities, "city results incomplete")
    page.locator('.find-types [href="#/search?type=product"]').click()
    next_link = '.find-pager [href="#/search?type=product&page=2"]'
    ready(page, next_link)
    page.locator(next_link).click()
    ready(page, '.find-pager [href="#/search?type=product"]')
    require(page.url.endswith("#/search?type=product&page=2"), "filter lost on page 2")
    require(page.locator("#searchRows ol small").first.inner_text().startswith("21 /"), "wrong page offset")
    settled(page)
    card = page.locator('#searchRows ol a[href^="#/store/"]').nth(10)
    href = card.get_attribute("href")
    card.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
    y = page.evaluate("scrollY")
    require(y > 0, "search return test must scroll")
    card.click()
    ready(page, ".selected-product")
    page.go_back()
    ready(page, f'#searchRows ol a[href="{href}"]:focus')
    require(page.url.endswith("#/search?type=product&page=2"), "search page lost on return")
    require(abs(page.evaluate("scrollY") - y) <= 8, "search scroll drift")
    page.locator('.find-pager [href="#/search?type=product"]').click()
    ready(page, next_link)
    require(page.locator("#searchRows ol small").first.inner_text().startswith("01 /"), "previous page")


def track_mode(page):
    entry = '#page a[href="#/track-mode"]'
    visit(page, "training", entry)
    page.locator(entry).first.click()
    ready(page, "#tm-form")
    settled(page)
    require(not page.locator("#pocketNav").is_visible(), "track mode bottom bar")
    heights = page.locator(".tm button:visible, .tm input:visible, .tm select:visible, .tm a:visible")
    require(heights.evaluate_all("els => els.every(e => e.getBoundingClientRect().height >= 56)"),
            "small controls in track mode")
    field = page.locator('#tm-form [name=seconds]')
    save = page.locator('#tm-form [type=submit]')
    field.fill("1.2")
    save.click()
    require(field.get_attribute("aria-invalid") == "true", "invalid sprint accepted")
    clock = page.locator("#tm-clock")
    page.locator("#tm-start").click()
    clock.filter(has_text="01:29").wait_for()
    page.locator("#tm-start").click()
    page.locator("#tm-reset").click()
    require(clock.inner_text() == "01:30", "rest timer reset")
    # Only exercise offline logging in an already-loaded document.
    page.context.set_offline(True)
    try:
        for count in (1, 2):
            field.fill("12.48")
            save.click()
            require(f"{count} 组" in page.locator("#tm-today").inner_text(), "repeat log lost")
        page.locator("#tm-undo").click()
        require("1 组" in page.locator("#tm-today").inner_text(), "undo failed")
    finally:
        page.context.set_offline(False)
    page.locator('[data-tm=calendar]').click()
    page.locator("#tm-events .tm-entry").first.wait_for()
    require(page.locator("#tm-events .tm-entry").count() >= 6, "missing meets")
    page.locator('[data-tm=results]').click()
    page.locator('.tm-entry[href="#/athletes/su-bingtian"]').first.wait_for()
    page.locator('[data-tm=log]').click()
    page.locator('.tm-head a[href="#/training"]').click()
    ready(page, "#trainingRows [data-training-id]")
    require("12.48" in page.locator("#trainingRows").inner_text(), "training log not shared")
    require(page.locator("#pocketNav").is_visible() == (page.viewport_size["width"] < 768),
            "navigation not restored")
    visit(page, "track-mode?view=calendar&meet=london-diamond-league-2027",
          '.tm-entry[href="#/meets/london-diamond-league-2027"]')
    require(page.locator(".tm-entry").count() == 1, "meet parameter ignored")
    page.locator('[data-tm=results]').click()
    page.locator("#tm-events h2").filter(has_text="本站赛果").wait_for()
    require("尚未收录" in page.locator("#tm-events").inner_text(), "unconfirmed result")


def labs(page):
    selected = '.store-tabs [href="#/labs"][aria-current="page"]'
    visit(page, "labs", selected)
    cards = page.locator("[data-lab]")
    names = cards.evaluate_all("els => els.map(e => e.dataset.lab)")
    require(names, "empty laboratory")
    page.locator('.store-back [href="#/studio"]').click()
    ready(page, '.st-tabs [href="#/studio/labs"]')
    page.locator('.st-tabs [href="#/studio/labs"]').click()
    ready(page, selected)
    require(page.url.endswith("#/studio/labs"), "studio laboratory URL")
    require(cards.evaluate_all("els => els.map(e => e.dataset.lab)") == names, "laboratory alias drift")
    page.locator('.store-track [href="#/race-lab"]').click()
    ready(page, "#rl-time")


# Exercise the deployed public data, not fixture names or a separately maintained
# route list. Page changes wait for the old view to detach before checking ready.
INDEX = """async () => {
  const [{cities}, {athletes, meets}, {FEATURES}, {templates}, {tasks}, {getCatalogue}] =
    await Promise.all(['/js/city/index.js', '/js/data/sports.js', '/js/data/features.js',
      '/js/studio/registry.js', '/js/data/real-test-tasks.js', '/js/catalogue.js'].map(url => import(url)));
  const paths = {
    'race-lab': '#rl-time', 'race-lab?vs=su': '#rl-time', 'race-lab?vs=bolt': '#rl-time',
    'studio': '#st-panel', 'studio?tab=drafts': '#st-panel',
    'labs': '.store-tabs [href="#/labs"][aria-current="page"]',
    'studio/labs': '.store-tabs [href="#/labs"][aria-current="page"]',
    'search?q=berlin': '#searchRows ol a[href="#/region/berlin"]',
    'search?type=city': '#searchRows ol a[href="#/region/hefei"]',
    'track-mode': '#tm-form', 'track-mode?view=calendar': '#tm-events .tm-entry',
    'track-mode?view=results': '#tm-events .tm-entry',
    'studio?tab=tools': '#st-panel', 'ai/real-test': '#rt-list', 'ai/real-test/blind': '[data-pick]',
    'ai/real-test?view=method': '.rt-root h1', 'ai/real-test?view=versions': '.rt-root h1',
    'features': '.fo-index', 'track?tab=athletes': '.track-athletes', 'track?tab=calendar': '.track-calendar',
    'space?tab=passport': '#spacePassport', 'space?tab=studio': '#spaceDrafts',
    'space?tab=data': '#spaceExportV3', 'store': '#storeSearch', 'region': '.city-atlas'
  };
  for (const row of cities) {
    const path = 'region/' + row.slug;
    paths[path] = '.city-cover h1';
    for (const tab of ['story','venues','officials','events','works','passport']) {
      paths[path + '?tab=' + tab] = '.city-tabs [aria-current=page][href$="tab=' + tab + '"]';
    }
  }
  for (const item of athletes) paths['athletes/' + item.slug] = '.sp-athlete';
  for (const item of meets) paths['meets/' + item.slug] = '.sp-meet';
  for (const item of FEATURES) paths[item.href.slice(2)] = '.fo-story';
  for (const item of templates) paths['studio/' + item.id] = '#st-canvas';
  for (const item of tasks) paths['ai/real-test/' + item.id] = '#rt-answer';
  for (const item of await getCatalogue()) if (item.art) paths[item.href.slice(2)] = '.selected-product';
  return paths;
}"""

CHECK = """async selector => {
  const errors = [];
  const doc = document.documentElement, root = document.querySelector('#page');
  const visible = node => node?.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  const imgs = Array.from(document.images).filter(img => img.getAttribute('src') || img.srcset);
  await Promise.all(imgs.map(async img => {
    const url = img.currentSrc || img.src;
    let probe = img;
    if (!img.complete && img.loading === 'lazy') {
      if (visible(img)) img.loading = 'eager';
      else {probe = new Image(); probe.src = url;}
    }
    try { await probe.decode(); } catch {}
    if (!probe.complete || !probe.naturalWidth || img.hasAttribute('data-fallback'))
      errors.push('image ' + url.slice(0, 140));
  }));
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!visible(root.querySelector(selector))) errors.push('missing ' + selector);
  if (!visible(root.querySelector('h1'))) errors.push('missing visible h1');
  if (root.querySelector('.error-state')) errors.push('route error');
  if (document.querySelectorAll('footer').length !== 1 || !visible(document.querySelector('footer#gfoot')))
    errors.push('footer count ' + document.querySelectorAll('footer').length + ', main ' + visible(document.querySelector('footer#gfoot')));
  if (doc.scrollWidth > innerWidth) errors.push('scrollWidth ' + doc.scrollWidth + ' > ' + innerWidth);
  if (selector === '#st-canvas' && root.querySelector('#st-export')?.disabled) errors.push('export unavailable');
  if (selector.includes('tab=works') && root.querySelectorAll('[data-work]').length !== 4)
    errors.push('expected four works');
  return {images: imgs.length, errors};
}"""


def matrix(page, details):
    visit(page, "region", ".city-atlas")
    paths = page.evaluate(INDEX)
    require(all(any(route.startswith(prefix) for route in paths) for prefix in
                ("region/", "athletes/", "meets/", "features/", "studio/", "ai/real-test/rt-", "store/")),
            "empty route catalogue")
    for route, selector in paths.items():
        try:
            view = page.locator("#page").element_handle()
            page.evaluate("route => { location.hash = '#/' + route; }", route)
            view.wait_for_element_state("hidden")
            view.dispose()
            page.locator('html[data-ready="true"]').wait_for(state="attached")
            result = page.evaluate(CHECK, selector)
        except Exception as exc:
            result = {"errors": [str(exc)[:200]]}
        details[route] = result
        if result["errors"]:
            print(f"FAIL {page.viewport_size['width']} {route}: {result['errors']}", file=sys.stderr, flush=True)
    failures = [path for path, data in details.items() if data["errors"]]
    require(not failures, f"{len(failures)}/{len(paths)} routes failed: {failures[:8]}")


def main():
    tests = {t.__name__: t for t in (race, studio, passport, city, ai, sports, features, store,
                                    search, track_mode, labs, matrix)}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--widths", default="390,768,1024,1440")
    parser.add_argument("--only", help="Comma-separated: " + ", ".join(tests))
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        widths = list(dict.fromkeys(int(w) for w in args.widths.split(",")))
        if not set(widths).issubset(HEIGHTS):
            raise ValueError
        if args.only:
            tests = {k: tests[k] for k in args.only.split(",")}
    except (KeyError, ValueError):
        parser.error("invalid width or case")
    if args.output and args.output.resolve().is_relative_to(ROOT.resolve()):
        parser.error("write smoke reports outside the repository")
    from playwright.sync_api import sync_playwright

    rows = []
    with local_site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True)
        try:
            for width in widths:
                for name, test in tests.items():
                    if test is matrix:
                        details = {}
                        def scan(page):
                            matrix(page, details)
                        row = case(browser, base, width, scan)
                        row.update(case="matrix", routes=details, total=len(details))
                    else:
                        row = case(browser, base, width, test)
                    rows.append(row)
                    print(width, name, "OK" if row["passed"] else "FAIL", file=sys.stderr, flush=True)
        finally:
            browser.close()
    passed = sum(row["passed"] for row in rows)
    report = {"passed": passed, "total": len(rows), "cases": rows}
    print(f"{passed}/{len(rows)} mega cases passed", file=sys.stderr)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    return int(passed != len(rows))


if __name__ == "__main__":
    raise SystemExit(main())
