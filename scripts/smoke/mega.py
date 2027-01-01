"""HLGDW X read-only Playwright checks, with a fresh context per flow and viewport.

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
    page.locator("#posterModal.open #posterDl[href]").wait_for()
    require(png(download(page, "#posterDl")) == (1080, 1440), "duel poster size")
    page.keyboard.press("Escape")
    page.locator("#posterModal.open").wait_for(state="detached")
    require("76.7" in page.locator(".rl-score").inner_text(), "duel result lost")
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
    for path in ("studio", "studio/pb?title=hidden-123", "studio/templates/w-city-card",
                 "studio?tab=drafts", "studio/works", "studio/duel?time=13.78", "press"):
        visit(page, path, ".xg-head")
        page.wait_for_url("**/#/goods")
        require(not page.locator("#st-canvas, [data-template]").count(), "retired studio")
    for link in ["studio/collection", "world/cities", "studio/posters", "today",
                 "today/archive", "journal", "weekly", "ledger"]:
        require(page.locator(f'.xg a[href="#/{link}"]').count() == 1, "missing " + link)
    require(page.locator('.xg a[href="/rss.xml"]').count(), "missing RSS")
    page.locator('.xg a[href="#/studio/collection"]').click()
    ready(page, ".cl-entry")
    page.locator("[data-cl-more]").click()
    ids = page.locator(".cl-preview").evaluate_all("rows => rows.map(a=>a.hash.split('/').pop())")
    expected = json.loads((ROOT / "data/x/goods/catalogue.json").read_text(encoding="utf-8"))
    require(ids == [row["id"] for row in expected["items"]], "curation mismatch")
    require(len(ids) == len(set(ids)) == 16, "curation count")
    require(page.locator('.cl-tabs button').count() == 3, "extra collection tabs")
    page.locator('[data-cl-mode="interest"]').click()
    require(page.locator(".cl-entry").count() == 7, "concepts only")
    page.locator('.cl-preview[href="#/studio/collection/cap"]').click()
    ready(page, ".cl-focus")
    require("不售卖" in page.locator(".cl-focus").inner_text(), "concept status")
    page.go_back()
    ready(page, '.cl-preview[href="#/studio/collection/cap"]:focus')
    require(page.locator('[data-cl-mode="interest"][aria-pressed=true]').count(), "filter lost")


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
    require(page.locator(".city-tabs a").count() == 6, "city tabs")
    page.go_back()
    ready(page, "#city-card-berlin:focus")
    delta = abs(page.evaluate("scrollY") - y)
    require(delta <= 8, f"city scroll drift {delta}px")
    visit(page, "region/berlin?tab=works", ".city-actions")
    require(not page.locator('[data-work], [href*="studio/templates"]').count(), "archived city design entry")
    page.locator('.city-actions [href="#/world/cities/berlin"]').click()
    ready(page, ".world-cover")
    visit(page, "world/cities?tier=hosts", ".world-index")
    require(page.locator(".world-index a").count() == 15, "calendar city filter")
    for slug, path in [
        ("paris", "track/calendar?meet=paris-diamond-league-2027"),
        ("beijing", "meets/world-athletics-championships-beijing-2027"),
        ("doha", "meets/doha-diamond-league-2027")
    ]:
        visit(page, "track/calendar", ".mt-world")
        page.locator(f'.mt-world a[href="#/world/cities/{slug}"]').click()
        ready(page, ".world-cover")
        if slug == "paris":
            require(page.locator('.world a[href="#/trace/paris"]').count(), "Paris replay missing")
        page.locator(f'.world-meets a[href="#/{path}"]').click()
        ready(page, f'#page a[href="#/world/cities/{slug}"]')
        require(page.url.endswith("#/" + path), "wrong hosting city")
    visit(page, "world/cities/hefei", ".world-cover")
    page.locator('.world a[href="#/region/hefei?tab=venues"]').click()
    ready(page, "[data-region-area]")


def ai(page):
    for path in ("ai/real-test", "ai/real-test/rt-verilog-01", "ai/real-test/blind"):
        visit(page, path + "?domain=Verilog", ".signal h1")
        page.wait_for_url("**/#/ai")
        require(not page.locator("[data-domain], #rt-list, #rt-answer").count(), "retired tasks")
    require(page.locator('.signal a[href="#/ai/models"]').count(), "model ranking unavailable")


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


def discussions(page):
    visit(page, "track/discussions", ".mt-topic")
    count = page.locator(".mt-topic").count()
    require(count >= 6 and page.locator(".mt-byline .mt-source").count() == count
            and page.locator(".mt-byline time[datetime]").count() == count, "incomplete attribution")
    page.locator(".mt-controls select").select_option("装备科技")
    page.locator(".mt-topic h2 a").first.press("Enter")
    ready(page, ".mt-topic-full aside")
    page.go_back()
    ready(page, ".mt-topic h2 a:focus")
    require(page.locator(".mt-controls select").input_value() == "装备科技", "discussion filter lost")
    visit(page, "track/discussions?topic=paris-100m&note=private-123", ".mt-topic-full")
    page.locator("[data-copy-discussion]").click()
    href = page.evaluate("window.testClipboard")
    require(href and "private-123" not in href and "topic=paris-100m" in href, "unsafe topic URL")
    require(page.locator('.mt-topic a[href="#/trace/paris"]').count(), "missing Paris replay")


def fallback(page):
    # Simulate a damaged static snapshot without touching files or writing HTTP data.
    def malformed(route):
        route.fulfill(status=200, content_type="application/json", body="invalid-json")

    path = "**/data/x/goods/catalogue.json"
    page.route(path, malformed)
    visit(page, "studio/collection", ".cl-offline")
    require(page.locator(".cl-entry").count() >= 8, "offline goods unavailable")
    page.unroute(path, malformed)
    page.locator(".cl-offline button").click()
    ready(page, ".cl-entry")
    require(not page.locator(".cl-offline").count(), "catalogue retry failed")
    path = "**/data/x/track/discussions.json"
    page.route(path, malformed)
    visit(page, "track/discussions", ".mt-empty button")
    page.unroute(path, malformed)
    page.locator(".mt-empty button").press("Enter")
    ready(page, ".mt-topic .mt-source")
    require(page.locator(".mt-topic").count() >= 6, "discussion retry failed")


def features(page):
    visit(page, "features", ".fo-tile")
    require(page.locator(".fo-tile").count() >= 5, "originals count")
    require(not page.locator('.fo-tile[href="#/features/verilog-carry"]').count(), "retired feature")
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
    shop = page.locator("#storeSearch")
    shop.fill("运动帽")
    card = page.locator('#storeShelf a[href="#/store/cap"]').first
    card.click()
    ready(page, ".selected-product")
    require("运动帽" in page.locator(".selected-product").inner_text(), "wrong product")
    page.go_back()
    ready(page, "#storeSearch")
    require(shop.input_value() == "运动帽", "shop lost search")
    visit(page, "store/city-hefei", ".selected-product")
    require(page.locator('.selected-product [href="#/world/cities/hefei"]').count(), "city record entry")
    require(not page.locator('.selected-product [href^="#/studio/city"]').count(), "retired design link")
    visit(page, "studio/collection/tool-adc?value=secret-123", ".cl-entry")
    page.wait_for_url("**/#/studio/collection")
    require(not page.locator(".cl-instrument, [data-cl-poster]").count(), "retired equipment")


def search(page):
    # A deep link must work before the command palette has ever been opened.
    visit(page, "search", "#searchRows ol a")
    require(page.locator("#searchRows li").count() == 20, "cold search incomplete")
    require(not page.locator('.find-page [href*="type=template"], .find-page [href*="type=lab"]').count(),
            "archived search facets")
    require(not page.locator('.find-page [href^="#/studio/templates"], .find-page [href="#/lab"]').count(),
            "archived shortcuts")
    for term in ("计时链路", "示波与信号", "数字逻辑与电路", "工程题库", "模板创作台"):
        page.locator('.find-page [name=term]').fill(term)
        page.locator('.find-page [name=term]').press("Enter")
        page.locator(".find-page h1").filter(has_text=term).wait_for()
        page.locator('html[data-ready=true]').wait_for(state="attached")
        require(not page.locator("#searchRows ol a").count(), "retired search match " + term)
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
    page.locator('.find-types [href="#/search?type=world"]').click()
    next_link = '.find-pager [href="#/search?type=world&page=2"]'
    ready(page, next_link)
    page.locator(next_link).click()
    ready(page, '.find-pager [href="#/search?type=world"]')
    require(page.url.endswith("#/search?type=world&page=2"), "filter lost on page 2")
    require(page.locator("#searchRows ol small").first.inner_text().startswith("21 /"), "wrong page offset")
    settled(page)
    card = page.locator('#searchRows ol a[href^="#/world/cities/"]').nth(10)
    href = card.get_attribute("href")
    card.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
    y = page.evaluate("scrollY")
    require(y > 0, "search return test must scroll")
    card.click()
    ready(page, ".world-cover")
    page.go_back()
    ready(page, f'#searchRows ol a[href="{href}"]:focus')
    require(page.url.endswith("#/search?type=world&page=2"), "search page lost on return")
    require(abs(page.evaluate("scrollY") - y) <= 8, "search scroll drift")
    page.locator('.find-pager [href="#/search?type=world"]').click()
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
    for alias in ("labs", "studio/labs", "lab/labs"):
        visit(page, alias, ".xg-head")
        page.wait_for_url("**/#/goods")
    for path in ("lab", "lab/chrono", "lab/scope", "lab/logic", "lab/circuit", "lab/tools/uart"):
        visit(page, path + "?q=hidden-123", ".mt-front")
        page.wait_for_url("**/#/track")
    for slug in ("arena", "race-lab", "reaction", "track-lab"):
        require(page.locator(f'.mt-world [href="#/{slug}"]').count(), "lost " + slug)
    page.locator('.mt-world [href="#/race-lab"]').click()
    ready(page, "#rl-time")


# Exercise the deployed public data, not fixture names or a separately maintained
# route list. Page changes wait for the old view to detach before checking ready.
INDEX = """async () => {
  const [{cities}, {athletes, meets}, {FEATURES}, {templates}, {tasks}, {getCatalogue}] =
    await Promise.all(['/js/city/index.js', '/js/data/sports.js', '/js/data/features.js',
      '/js/studio/registry.js', '/js/data/real-test-tasks.js', '/js/catalogue.js'].map(url => import(url)));
  const paths = {
    'race-lab': '#rl-time', 'race-lab?vs=su': '#rl-time', 'race-lab?vs=bolt': '#rl-time',
    'goods': '.xg-archive', 'studio': '.xg-head', 'studio?tab=drafts': '.xg-head',
    'labs': '.xg-head', 'studio/labs': '.xg-head',
    'track': '.mt-front', 'track/calendar': '.mt-event', 'track/discussions': '.mt-topic',
    'studio/collection': '.cl-entry', 'world/cities': '.world-index',
    'search?q=berlin': '#searchRows ol a[href="#/region/berlin"]',
    'search?type=city': '#searchRows ol a[href="#/region/hefei"]',
    'track-mode': '#tm-form', 'track-mode?view=calendar': '#tm-events .tm-entry',
    'track-mode?view=results': '#tm-events .tm-entry',
    'studio?tab=tools': '.xg-head', 'ai/real-test': '.signal h1', 'ai/real-test/blind': '.signal h1',
    'ai/real-test?view=method': '.signal h1', 'ai/real-test?view=versions': '.signal h1',
    'features': '.fo-index', 'track?tab=athletes': '.track-athletes', 'track?tab=calendar': '.track-calendar',
    'space?tab=passport': '#spacePassport', 'space?tab=studio': '#spaceDrafts',
    'space?tab=data': '#spaceExportV3', 'store': '#storeSearch', 'region': '.city-atlas'
  };
  for (const row of cities) {
    const path = 'region/' + row.slug;
    paths[path] = '.city-cover h1';
    paths[path + '?tab=works'] = '.city-actions';
    for (const tab of ['story','venues','officials','events','passport']) {
      paths[path + '?tab=' + tab] = '.city-tabs [aria-current=page][href$="tab=' + tab + '"]';
    }
  }
  for (const item of athletes) paths['athletes/' + item.slug] = '.sp-athlete';
  for (const item of meets) paths['meets/' + item.slug] = '.sp-meet';
  for (const item of FEATURES) paths[item.href.slice(2)] = item.slug === 'verilog-carry' ? '.fo-index' : '.fo-story';
  for (const item of templates) paths['studio/' + item.id] = '.xg-head';
  for (const item of tasks) paths['ai/real-test/' + item.id] = '.signal h1';
  const [{nodes}, {essentials,isGood}, {season}, topics] = await Promise.all([
    import('/js/world/nodes.js'), import('/js/x/catalog.js'), import('/js/v2/motion/season.js'),
    fetch('/data/x/track/discussions.json').then(r => r.json())
  ]);
  for (const item of topics.items) paths[item.href.slice(2)] = '.mt-topic-full';
  for (const item of nodes) paths['world/cities/' + item.slug] = '.world-cover h1';
  for (const item of season) paths['track/calendar?meet=' + item.slug] = '.mt-detail';
  for (const id of essentials) paths['studio/collection/' + id] = '.cl-focus';
  for (const item of await getCatalogue()) paths[item.href.slice(2)] = isGood(item.id) ? '.selected-product' : '#storeSearch';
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
  if (root.querySelector('[data-work], #st-canvas, [href^="#/studio/templates"], [href^="#/studio/city"], [href^="#/lab/chrono"], [href^="#/lab/scope"]'))
    errors.push('retired entry');
  if (root.querySelector('.xg-head') && location.hash !== '#/goods') errors.push('stale studio URL');
  if (root.querySelector('.signal') && location.hash.includes('real-test')) errors.push('stale test URL');
  return {images: imgs.length, errors};
}"""


def matrix(page, details):
    visit(page, "region", ".city-atlas")
    paths = page.evaluate(INDEX)
    require(all(any(route.startswith(prefix) for route in paths) for prefix in
                ("region/", "athletes/", "meets/", "features/", "studio/", "ai/real-test/rt-", "store/", "world/cities/", "track/calendar?meet=", "track/discussions?topic=")),
            "empty route catalogue")
    for route, selector in paths.items():
        try:
            # A legacy alias may already have landed on the next canonical route.
            if page.evaluate("route => location.hash === '#/' + route", route):
                page.reload(wait_until="domcontentloaded")
            else:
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
                                    search, track_mode, labs, discussions, fallback, matrix)}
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
