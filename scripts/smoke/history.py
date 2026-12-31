"""HLGDW 5.0 return navigation and brand intro. Python 3.10+, Playwright, Chrome.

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


def check_home(page, count=0):
    rendered(page, "main #home")
    require(page.evaluate("window.intros") == count, f"expected {count} intro(s)")
    require(page.locator(".studio-intro").count() == 0, "intro still mounted")


def check_color(image, *, logo=True):
    # The feature photo and mark are lazy-loaded. Inspect CSS and the declared
    # source without scrolling or requiring those images to have decoded.
    path, filters = image.evaluate("""img =>
      [new URL(img.src).pathname, getComputedStyle(img).filter]""")
    if logo:
        require(path == "/assets/hlgdw-logo.svg", f"unexpected brand asset {path}")
    monochrome = ("grayscale(1)", "saturate(0)", "brightness(0)")
    require(not any(rule in filters for rule in monochrome), f"{path} loses color: {filters}")


def first_visit(page):
    open_page(page)
    intro = page.locator(".studio-intro")
    logo = intro.locator("img")
    logo.wait_for()
    check_color(logo)
    logo.evaluate("img => img.decode()")
    require(intro.evaluate("""el => {
      const box = el.getBoundingClientRect();
      return getComputedStyle(el).backgroundColor === 'rgb(0, 0, 0)' &&
        box.width >= innerWidth && box.height >= innerHeight;
    }"""), "expected a full-screen black intro")
    page.keyboard.press("Escape")
    intro.wait_for(state="detached", timeout=450)
    check_home(page, 1)
    check_color(page.locator("#gnav .brand img"))
    check_color(page.locator(".case-visual img + img"))
    check_color(page.locator(".case-visual img").first, logo=False)
    page.reload()
    check_home(page)


def reduced_motion(page):
    open_page(page, "/#/home", motion="reduce")
    check_home(page)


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
    rendered(page, "main #home")
    page.locator(".studio-intro").wait_for(state="detached")
    check_home(page, 1)
    link = page.locator('.home-lane-links a[href="#/notes"]')
    y = position(page, link)
    for method in ("browser", "return", "brand", "reload"):
        link.click()
        rendered(page, '#page[data-route="notes"] h1')
        if method == "reload":
            page.reload()
            rendered(page, '#page[data-route="notes"] h1')
            page.go_back()
        elif method == "brand":
            page.locator("#gnav .brand").click()
        elif method == "return":
            page.locator("[data-route-back]").click()
        else:
            page.go_back()
        check_home(page, 0 if method == "reload" else 1)
        check_position(page, link, y, focus=method != "reload")


def rapid_history(page):
    open_page(page, motion="reduce")
    check_home(page)
    link = page.locator('.home-lane-links a[href="#/notes"]')
    y = position(page, link)
    link.focus()
    page.keyboard.press("Enter")
    rendered(page, '#page[data-route="notes"] h1')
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


def main():
    from playwright.sync_api import sync_playwright

    tests = (first_visit, reduced_motion, share_entry, home_history, rapid_history, filtered_shop,
             city_history, feature_history, expanded_shop)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--widths", default="390,768,1024,1440")
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        widths = list(dict.fromkeys(map(int, args.widths.split(","))))
        if not set(widths).issubset(HEIGHTS):
            raise ValueError
    except ValueError:
        parser.error(f"select widths from {list(HEIGHTS)}")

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
