"""HLGDW V2 return navigation and brand carousel. Python 3.10+, Playwright, Chrome.

    python -B scripts/smoke/history.py
    python -B scripts/smoke/history.py --widths 390,1440 --output ../history.json

Reuses journeys.case for fresh contexts, blocked writes, external requests and
WebSockets, plus console, HTTP and overflow checks. Only runs on local_site().
"""
import argparse
import json
from pathlib import Path
import sys

if __name__ == "__main__":
    sys.dont_write_bytecode = True

if __package__:
    from .downloads import require
    from .journeys import case, rendered
    from .routes import HEIGHTS, local_site
else:
    from downloads import require
    from journeys import case, rendered
    from routes import HEIGHTS, local_site


def open_page(page, path="/", motion="no-preference"):
    page.emulate_media(reduced_motion=motion)
    # A transient flash can disappear before a route or its images are ready.
    # Count insertions from document start, including on subsequent reloads.
    page.add_init_script("""
      window.intros = 0;
      new MutationObserver(records => {
        for (const change of records) for (const node of change.addedNodes) {
          if (node.matches?.('.studio-intro')) window.intros++;
        }
      }).observe(document, {childList: true, subtree: true});
    """)
    page.goto(path, wait_until="commit")


def check_home(page):
    rendered(page, "main #home")
    require(page.evaluate("window.intros") == 0, "legacy intro flashed")
    require(page.locator(".studio-intro").count() == 0, "intro still mounted")
    require(page.locator("#home .cr-toggle").is_visible(), "missing carousel controls")
    check_color(page.locator("#home .cr-brand .cr-logo"))


def check_color(image, expected="/assets/hlgdw-logo.svg"):
    # Check the actual responsive image source whenever Chrome has selected one.
    path, filters = image.evaluate("""img =>
      [new URL(img.currentSrc || img.src).pathname, getComputedStyle(img).filter]""")
    require(path == expected, f"expected {expected}, got {path}")
    monochrome = ("grayscale(1)", "saturate(0)", "brightness(0)")
    require(not any(rule in filters for rule in monochrome), f"{path} loses color: {filters}")


def first_visit(page):
    open_page(page)
    check_home(page)
    rail = page.locator("#home")
    logo = rail.locator(".cr-brand .cr-logo")
    logo.evaluate("img => img.decode()")
    require(logo.evaluate("""img => {
      const el = img.closest('.cr-brand'), box = el.getBoundingClientRect();
      const mark = img.getBoundingClientRect();
      const dock = document.querySelector('#pocketNav').getBoundingClientRect();
      return getComputedStyle(el).backgroundColor === 'rgb(3, 3, 3)' &&
        box.width >= innerWidth && box.height + dock.height >= innerHeight &&
        mark.width > 0 && mark.top >= 0 && mark.bottom <= innerHeight;
    }"""), "expected a full-screen dark poster with visible brand")
    check_color(page.locator("#gnav .brand img"))
    check_color(page.locator("#gfoot img[src='/assets/hlgdw-logo.svg']"))
    toggle = rail.locator(".cr-toggle")
    require(toggle.get_attribute("aria-label") == "暂停轮播", "autoplay not available")
    toggle.press("Space")
    require(toggle.get_attribute("aria-label") == "继续轮播", "pause failed")

    # Photography varies by week. Check the scheduled source even if the app
    # removed an undecodable image before the test saw it.
    catalog = page.evaluate("""async () => (await (await fetch('/data/v2/posters/posters.json')).json()).items""")
    photos = {row["slug"]: row.get("photo") for row in catalog}
    for index, desk in enumerate(("ai", "track", "editorial", "studio"), start=1):
        rail.press("ArrowRight")
        slide = rail.locator(".cr-stage .cr-" + desk)
        slide.wait_for()
        require(rail.locator('[aria-current="true"]').get_attribute("data-slide") == str(index),
                f"wrong slide indicator for {desk}")
        expected = photos[slide.get_attribute("data-slug")]
        if expected:
            photo = slide.locator(".cr-photo")
            photo.evaluate("img => img.decode()")
            check_color(photo, f"/assets/cities/{expected}-md.webp")
    rail.press("Home")
    check_color(logo)
    page.keyboard.press("Control+k")
    page.locator("#paletteInput:focus").wait_for()
    page.keyboard.press("Escape")
    page.locator("#palette.open").wait_for(state="detached")
    page.locator("#home:focus").wait_for()
    toggle.press("Enter")
    require(toggle.get_attribute("aria-label") == "暂停轮播", "resume failed")
    rail.locator('.cr-cta[href="#now"]').click()
    page.locator("#now .cur-mast").wait_for()
    page.wait_for_url("**/#/now")
    page.locator("#now .cur-mast a:focus").wait_for()
    page.reload()
    check_home(page)


def reduced_motion(page):
    open_page(page, "/#/home", motion="reduce")
    check_home(page)
    rail = page.locator("#home")
    require(rail.locator(".cr-toggle").get_attribute("aria-label") == "继续轮播",
            "reduced motion should stop autoplay")
    rail.press("ArrowRight")
    rail.locator(".cr-stage .cr-ai").wait_for()
    rail.press("ArrowLeft")
    check_color(rail.locator(".cr-brand .cr-logo"))


def share_entry(page):
    open_page(page, "/share/store-training.html")
    rendered(page, "#storeZoom")
    page.locator("#gnav .brand").click()
    check_home(page)


def position(page, link):
    link.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
    y = page.evaluate("scrollY")
    require(y > 100, "route link must be below the fold")
    return y


def check_position(page, link, before, focus=True):
    after = page.evaluate("scrollY")
    require(abs(before - after) < 25, f"scroll changed from {before} to {after}")
    if focus:
        require(link.evaluate("el => el === document.activeElement"), "link lost focus")


def home_history(page):
    open_page(page)
    check_home(page)
    link = page.locator('.cur-explore a[href="#/world"]')
    y = position(page, link)
    for method in ("browser", "return", "brand", "reload"):
        link.click()
        rendered(page, '#page[data-route="world"] h1')
        if method == "reload":
            page.reload()
            rendered(page, '#page[data-route="world"] h1')
            page.go_back()
        elif method == "brand":
            page.locator("#gnav .brand").click()
        elif method == "return":
            page.locator("[data-route-back]").click()
        else:
            page.go_back()
        check_home(page)
        check_position(page, link, y, focus=method != "reload")


def rapid_history(page):
    open_page(page, motion="reduce")
    check_home(page)
    link = page.locator('.cur-explore a[href="#/world"]')
    y = position(page, link)
    link.focus()
    page.keyboard.press("Enter")
    rendered(page, '#page[data-route="world"] h1')
    # Trigger the next traversal on popstate, before stale hashchange events run.
    page.evaluate("""() => {
      let steps = 0;
      function traverse() {
        if (++steps === 5) {
          removeEventListener('popstate', traverse);
          document.documentElement.dataset.traversed = 'true';
        } else history.go(steps % 2 ? 1 : -1);
      }
      addEventListener('popstate', traverse);
      history.back();
    }""")
    page.locator('html[data-traversed="true"]').wait_for(state="attached")
    check_home(page)
    check_position(page, link, y)


def filtered_shop(page):
    open_page(page, "/#/store")
    rendered(page, "#storeSearch")
    page.locator("#storeSearch").fill("训练表")
    page.locator("#storeSort").select_option("name")
    page.locator("#storeMode").select_option("download")
    compare = page.locator('[data-compare="training"]')
    compare.click()
    link = page.locator('a.store-more[href="#/store/training"]')
    y = position(page, link)
    link.click()
    rendered(page, "#storeZoom")
    page.locator("[data-return-list]").click()
    rendered(page, "#storeSearch")
    for field, value in (("Search", "训练表"), ("Sort", "name"), ("Mode", "download")):
        require(page.locator("#store" + field).input_value() == value, f"lost {field}")
    require(compare.get_attribute("aria-pressed") == "true", "lost comparison selection")
    check_position(page, link, y)
    page.locator("#gnav .brand").click()
    check_home(page)


def city_history(page):
    open_page(page, "/#/region")
    link = page.locator('#city-card-eugene')
    rendered(page, "#city-card-eugene")
    y = position(page, link)
    link.click()
    rendered(page, ".city-detail")
    page.locator('.city-toolbar [data-return-list]').click()
    rendered(page, "#city-card-eugene")
    check_position(page, link, y)


def feature_history(page):
    open_page(page, "/#/features")
    selector = '.fo-tile[href="#/features/two-tracks"]'
    rendered(page, selector)
    link = page.locator(selector)
    y = position(page, link)
    link.click()
    rendered(page, ".fo-story")
    page.go_back()
    rendered(page, selector)
    check_position(page, link, y)


def expanded_shop(page):
    open_page(page, "/#/store")
    rendered(page, ".store-pager [data-all]")
    page.locator(".store-pager [data-all]").click()
    items = page.locator("#storeShelf a.store-more")
    quantity = items.count()
    require(quantity > 24, "catalogue did not expand")
    link = items.last
    href = link.get_attribute("href")
    y = position(page, link)
    link.click()
    rendered(page, ".selected-product")
    page.locator("[data-return-list]").click()
    rendered(page, "#storeSearch")
    require(items.count() == quantity and link.get_attribute("href") == href, "lost expanded items")
    check_position(page, link, y)


def check_returns(page, selector, back):
    """Back, Forward and the explicit parent link must restore the same visit."""
    links = page.locator(selector)
    hrefs = "els => els.map(a => a.hash)"
    expected = links.evaluate_all(hrefs)
    parent = page.url
    link = links.last
    y = position(page, link)
    link.focus()
    page.keyboard.press("Enter")
    rendered(page, back)
    for method in ("browser", "parent"):
        if method == "browser":
            page.go_back()
        else:
            page.locator(back).click()
        rendered(page, selector)
        require(page.url == parent, f"{method}: lost filter URL {parent} -> {page.url}")
        require(links.evaluate_all(hrefs) == expected, f"{method}: changed visible items")
        check_position(page, link, y)
        if method == "browser":
            page.go_forward()
            rendered(page, back)


def check_batches(page, selector, more, step, total):
    links, button = page.locator(selector), page.locator(f"button[{more}]")
    rendered(page, selector)
    button.scroll_into_view_if_needed()
    require(links.count() == step, f"{more}: wrong first batch")
    for shown in range(step, total, step):
        require(button.is_visible() and str(total - shown) in button.inner_text().split(),
                f"{more}: missing remaining count {total - shown}")
        require(button.get_attribute("aria-expanded") == str(shown > step).lower(), f"{more}: aria")
        button.press("Enter")
        require(links.count() == min(shown + step, total), f"{more}: wrong batch after {shown}")
        require(links.nth(shown).evaluate("a => a === document.activeElement"),
                f"{more}: keyboard focus skipped first new item")
    require(not button.is_visible(), f"{more}: stale control at end of list")
    paths = links.evaluate_all("els => els.map(a => a.hash)")
    require(len(set(paths)) == total and all(paths), f"{more}: repeated or missing links")
    require(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{more}: overflow")
    return paths


def check_search(page, selector, step, search, clear, query, target):
    """Search beyond the initial batch and clear the empty state."""
    links, field = page.locator(selector), page.locator(search)
    field.fill(query)
    require(target in links.evaluate_all("els => els.map(a => a.hash)"), "missing search result " + target)
    field.fill("zz-no-such-entry-9999")
    require(links.count() == 0, "empty search still shows rows")
    page.locator(clear).click()
    require(field.input_value() == "" and links.count() == step, "clear did not restore first batch")


def templates(page):
    step = 6 if page.viewport_size["width"] < 768 else 12
    selector = ".pr-card a"
    open_page(page, "/#/studio/templates", motion="reduce")
    paths = check_batches(page, selector, "data-pr-more", step, 40)
    check_returns(page, selector, ".pr-nav [data-return-list]")
    check_search(page, selector, step, ".pr-tools input[type=search]", ".pr-empty [data-reset]",
                 paths[-1].split("/")[-1], paths[-1])
    page.locator('[data-series="W"]').click()
    require(page.locator(selector).count() == min(step, 8), "wrong template series")
    if step < 8:
        page.locator("[data-pr-more]").click()
    check_returns(page, selector, ".pr-nav [data-return-list]")
    require(page.locator('[data-series="W"]').get_attribute("aria-pressed") == "true", "lost W series")


def collection(page):
    step = 8 if page.viewport_size["width"] < 768 else 12
    selector = ".cl-preview"
    open_page(page, "/#/studio/collection", motion="reduce")
    paths = check_batches(page, selector, "data-cl-more", step, 102)
    check_search(page, selector, step, "[data-cl-query]", "[data-cl-clear]",
                 paths[-1].split("/")[-1], paths[-1])
    page.locator('[data-cl-mode="download"]').click()
    require(page.locator(selector).count() == step, "wrong download batch")
    page.locator("[data-cl-more]").press("Space")
    require(page.locator(selector).count() == 2 * step, "failed to expand downloads")
    check_returns(page, selector, ".cl-back [data-return-list]")
    require(page.locator('[data-cl-mode="download"]').get_attribute("aria-pressed") == "true",
            "lost download filter")
    page.locator("[data-cl-filter]").click()
    page.locator("dialog[open] [data-cl-format]").wait_for()
    page.keyboard.press("Escape")
    page.locator("[data-cl-filter]:focus").wait_for()
    page.locator("[data-cl-filter]").click()
    page.locator("[data-cl-format]").select_option(index=1)
    page.locator("[data-cl-apply]").click()
    require(0 < page.locator(selector).count() <= step, "format did not reset batches")
    page.locator("[data-cl-filter]").click()
    page.locator("[data-cl-reset]").click()
    require(page.locator(selector).count() == step and page.url.endswith("#/studio/collection"),
            "clearing format did not restore the full collection")


def intelligence(page):
    selector = ".iq-list .iq-row"
    open_page(page, "/#/lab/intelligence", motion="reduce")
    rendered(page, selector)
    # The Monday update changes names and overlap, so compare stable IDs from
    # both source boards rather than baking this week's model count into CI.
    expected = page.evaluate("""async () => {
        const {modelId} = await import('/js/ranks.js');
        const {boards} = await (await fetch('/data/llm-top20.json')).json();
        return [...new Set([ ...boards.aa.models, ...boards.arena.models ].map(modelId))]
          .map(id => '#/lab/intelligence/models/' + encodeURIComponent(id));
    }""")
    paths = check_batches(page, selector, "data-iq-more", 10, len(expected))
    require(set(paths) == set(expected), "models differ from merged boards")
    check_returns(page, selector, ".iq [data-return-list]")
    name = page.locator(selector).last.locator("b").text_content().replace("↗", "").strip()
    check_search(page, selector, 10, ".iq-view input[type=search]", ".iq-view [data-clear]", name, paths[-1])
    page.locator(".iq nav details summary").press("Enter")
    require(page.locator(".iq nav details a:visible").count() == 3, "missing secondary intelligence tabs")


def city_guides(page):
    selector = ".world-index a"
    open_page(page, "/#/world/cities", motion="reduce")
    rendered(page, selector)
    page.locator('.world-filters [name=tier]').select_option("guides")
    require(page.locator(selector).count() == 16, "wrong guide count")
    check_returns(page, selector, ".world-nav [data-return-list]")
    require(page.locator('.world-filters [name=tier]').input_value() == "guides", "lost guide filter")


def main():
    from playwright.sync_api import sync_playwright

    tests = (first_visit, reduced_motion, share_entry, home_history, rapid_history, filtered_shop,
             city_history, feature_history, expanded_shop, templates, collection, intelligence, city_guides)
    names = {test.__name__: test for test in tests}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--widths", default="390,768,1024,1440")
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--only", help="Comma-separated: " + ", ".join(names))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        widths = list(dict.fromkeys(map(int, args.widths.split(","))))
        if not set(widths).issubset(HEIGHTS):
            raise ValueError
    except ValueError:
        parser.error(f"select widths from {list(HEIGHTS)}")

    if args.only is not None:
        try:
            tests = [names[key] for key in args.only.split(",")]
        except KeyError as exc:
            parser.error(f"unknown case {exc}")

    with local_site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True)
        try:
            rows = [case(browser, base, width, test) for width in widths for test in tests]
        finally:
            browser.close()
    passed = sum(row["passed"] for row in rows)
    report = {"passed": passed, "total": len(rows), "cases": rows}
    print(f"{passed}/{len(rows)} history cases passed", file=sys.stderr)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    return int(passed != len(rows))


if __name__ == "__main__":
    raise SystemExit(main())
