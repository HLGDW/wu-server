"""HLGDW X navigation, brand carousel, Delta and V2 imports. Requires Python 3.10+, Playwright, Chrome.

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
      const launch = document.querySelector('.x-launch').getBoundingClientRect();
      return getComputedStyle(el).backgroundColor === 'rgb(3, 3, 3)' &&
        box.width >= innerWidth && box.height + launch.height + dock.height >= innerHeight - 1 &&
        launch.top >= box.bottom - 1 && launch.bottom <= innerHeight - dock.height + 1 &&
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
    link = page.locator('.xf-shelf a[href="#/world/cities"]')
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
    link = page.locator('.xf-shelf a[href="#/world/cities"]')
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


def posters(page):
    open_page(page, "/#/studio/templates/duel?draft=local-only", motion="reduce")
    rendered(page, '#page[data-route="goods"] h1')
    require(page.url.endswith("#/goods"), "retired editor did not drop its private input")
    page.locator('#page a[href="#/studio/posters"]').first.click()
    rendered(page, ".pg-grid a.pg-card")
    for count in (12,24):
        require(page.locator(".pg-card").count() == count, "wrong poster batch")
        page.locator(".pg-more").press("Enter")
        require(page.locator(".pg-card").nth(count).evaluate("a=>document.activeElement===a"), "poster focus lost")
    require(page.locator(".pg-card").count() == 30, "poster collection incomplete")
    check_returns(page,".pg-card",".pg-detail [data-return-list]")
    page.locator('.pg-tabs a[href*="type=ai"]').click()
    rendered(page, ".pg-grid a.pg-card")
    check_returns(page,".pg-card",".pg-detail [data-return-list]")


def collection(page):
    step = 8 if page.viewport_size["width"] < 768 else 12
    selector = ".cl-preview"
    open_page(page, "/#/studio/collection", motion="reduce")
    paths = check_batches(page, selector, "data-cl-more", step, 16)
    check_returns(page,selector,".cl-back [data-return-list]")
    check_search(page, selector, step, "[data-cl-query]", "[data-cl-clear]",
                 paths[-1].split("/")[-1], paths[-1])
    page.locator('[data-cl-mode="download"]').click()
    require(page.locator(selector).count() == min(step,9), "wrong download batch")
    if step < 9:
        page.locator("[data-cl-more]").press("Space")
    require(page.locator(selector).count() == 9, "failed to expand downloads")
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
    if page.locator(".iq nav details summary").count():
        page.locator(".iq nav details summary").press("Enter")
        require(page.locator(".iq nav details a:visible").count(), "empty intelligence submenu")
    require(not page.locator('.iq nav a[href*="benchmark"], .iq nav a[href*="workflows"]').count(),
            "retired menu still appears")


def city_guides(page):
    selector = ".world-index a"
    open_page(page, "/#/world/cities", motion="reduce")
    rendered(page, selector)
    page.locator('.world-filters [name=tier]').select_option("guides")
    require(page.locator(selector).count() == 16, "wrong guide count")
    check_returns(page, selector, ".world-nav [data-return-list]")
    require(page.locator('.world-filters [name=tier]').input_value() == "guides", "lost guide filter")


def signal_track(page):
    open_page(page,"/#/ai/latest",motion="reduce")
    for path, selector in [
        ("ai/latest", '.sig-items a.sig-title[href^="#/ai/item/"]'),
        ("ai/companies", '#page a.sig-deep[href^="#/ai/companies?company="]'),
        ("ai/primer", '#page a[href^="#/ai/primer?term="]'),
        ("track/calendar", '#page [data-mt-item][href^="#/track/calendar?meet="]')
    ]:
        if not page.url.endswith("#/"+path):
            page.goto("/#/"+path)
        rendered(page,selector)
        check_returns(page,selector,"#page [data-route-back]")


def trace_history(page):
    open_page(page, motion="reduce")
    check_home(page)
    link = page.locator("#xLaunchOpen")
    for subject in ("paris","deepseek"):
        if subject == "deepseek":
            page.locator("#xLaunchSwitch").click()
        require(link.get_attribute("href").startswith("#/trace/" + subject), "wrong TRACE subject")
        before = page.evaluate("scrollY")
        page.locator("#xLaunchRange").press("Enter")
        rendered(page, "#xt-slider")
        require("#/trace/"+subject in page.url, "wrong TRACE landing position")
        require(not page.locator("#pocketNav").is_visible(), "double fixed nav in TRACE")
        page.locator("#xt-slider").press("End")
        page.locator("[data-pin]").click()
        page.locator('[data-pin][aria-pressed="true"]').wait_for()
        back = page.locator(".xt-exit")
        (back if back.is_visible() else page.locator("#gnav [data-route-back]")).click()
        check_home(page)
        check_position(page, link, before)
        require(link.get_attribute("href").startswith("#/trace/" + subject), "lost TRACE selection")
    page.goto("/#/my?tab=updates")
    rendered(page,'[data-my="unpin"]')
    require(page.locator('[data-my="unpin"]').count() == 2,"pin count")
    pin = page.locator('.my-list a[href^="#/trace/paris?at=100m"]')
    before = page.evaluate("el=>{el.scrollIntoView({block:'center',behavior:'instant'});return scrollY}",pin.element_handle())
    pin.click()
    rendered(page,"#xt-slider")
    require(page.locator("#xt-slider").input_value() == "100","lost pin position")
    page.go_back()
    rendered(page,'[data-my="unpin"]')
    check_position(page,pin,before)


def delta_history(page):
    open_page(page,"/#/my?tab=updates",motion="reduce")
    rendered(page, "[data-delta]")
    page.wait_for_function("JSON.parse(localStorage.getItem('hlgdw_x_delta'))?.checked>0")
    require(not page.locator("#xDelta").is_visible(),"fabricated first-visit notices")
    # Use an earlier local revision, never write to editorial files or public feeds.
    page.evaluate("""() => {
        const state=JSON.parse(localStorage.getItem('hlgdw_x_delta'));
        state.sources.trace.rows[0][1]=0;
        state.sources.calendar.rows[0][1]='older';
        localStorage.setItem('hlgdw_x_delta',JSON.stringify(state));
    }""")
    page.reload()
    rendered(page,'[data-my="seen"]')
    require(page.locator('[data-my="seen"]').count() == 2,"expected two genuine changes")
    require(page.locator("#xDelta").text_content().startswith("+2"),"wrong header count")
    page.locator('[data-my="seen"]').first.press("Enter")
    require(page.locator('[data-my="seen"]').count() == 1,"mark seen removed wrong number")
    page.reload()
    rendered(page,'[data-my="seen-all"]')
    require(page.locator('[data-my="seen"]').count() == 1,"reload lost pending changes")
    page.locator('[data-my="seen-all"]').click()
    require(not page.locator("#xDelta").is_visible(),"header not cleared")
    require(not page.locator('[data-my="seen"]').count(),"pending notices not cleared")
    page.evaluate("""() => {
      window.actualFetch=window.fetch;
      window.fetch=(url,...opts)=>url==='/data/x/traces/index.json'
        ? Promise.reject(new TypeError('offline')) : window.actualFetch(url,...opts);
    }""")
    page.locator('[data-my="delta-check"]').click()
    page.locator('[data-delta] [role="status"]',has_text="专题 暂时不可用").wait_for()
    require(page.evaluate("JSON.parse(localStorage.getItem('hlgdw_x_delta')).sources.trace.rows.length") == 2,
            "source failure erased baseline")
    page.evaluate("() => { window.fetch=window.actualFetch; }")
    page.locator('[data-my="delta-check"]').click()
    page.locator('[data-delta] [role="status"]').wait_for(state="detached")
    require(not page.locator('[data-my="seen"]').count(),"recovery fabricated changes")


def legacy_backups(page):
    # The v4 and hlgdw-current-1 serializers are retained unchanged from V2.
    # The restored data includes retired records. Local data must survive even
    # though its entries are excluded from all front-end activity lists.
    open_page(page,"/#/my?tab=data",motion="reduce")
    rendered(page,'[data-my-form="import"]')
    fixtures=page.evaluate("""async () => {
      const {backupV4,readSpace}=await import('/js/my/backup.js');
      const {readingBackup}=await import('/js/v2/personal.js');
      const {toggleFrame}=await import('/js/x/delta.js');
      const state=await readSpace();
      state.data.saved=[
        {kind:'城市',href:'#/region/hefei',title:'合肥'},
        {kind:'模板',href:'#/studio/templates/duel',title:'模板创作台'}
      ];
      state.data.pb=[{id:'sample-race',cs:1300,distance:100,timing:'auto',date:'2026-10-01',
        venue:'合肥',wind:null,kind:'race'}];
      state.data.lab={v:1,items:[{id:'lab-1',tool:'adc',title:'ADC',summary:'12 bit',
        href:'#/lab/tools/adc?bits=12',note:'',at:1798588800000}]};
      state.data.search=['合肥','示波与信号'];
      localStorage.setItem('hlgdw25:current:topics','["DeepSeek"]');
      localStorage.setItem('hlgdw25:current:read','["ai-v2-fixture"]');
      const ai=readingBackup();
      localStorage.setItem('hlgdw25:current:topics','["AI"]');
      localStorage.setItem('hlgdw25:current:read','["ai-existing"]');
      toggleFrame('#/trace/deepseek?at=paper','DeepSeek');
      return {v4:await backupV4(state),ai};
    }""")
    def file(name):
        return {"name": name+".json", "mimeType":"application/json",
                "buffer":json.dumps(fixtures[name],ensure_ascii=False).encode("utf-8")}
    page.locator('[name="backup"]').set_input_files(file("v4"))
    page.locator('[data-my-form="import"] button').click()
    page.once('dialog',lambda d:d.accept())
    page.locator('[data-my="apply"]').click()
    page.wait_for_function("document.querySelector('[data-my-status]')?.textContent.includes('已导入')")
    restored=page.evaluate("""async () => {
      const {backupV4,readSpace}=await import('/js/my/backup.js');
      return (await backupV4(await readSpace())).data;
    }""")
    require(len(restored)==21 and restored==fixtures["v4"]["data"],"v4 data mismatch after import")
    page.goto('/#/my?tab=saved')
    rendered(page,'.my-list a[href="#/region/hefei"]')
    require('模板创作台' not in page.locator('#page').inner_text(),"retired bookmark resurfaced")
    page.goto('/#/my/following')
    rendered(page,'.cur-backup')
    page.locator('.cur-backup input[type=file]').set_input_files(file("ai"))
    page.wait_for_function("localStorage.getItem('hlgdw25:current:read').includes('ai-v2-fixture')")
    after=page.evaluate("""async () => {
      const {readingBackup}=await import('/js/v2/personal.js');
      const {backupX}=await import('/js/x/delta.js');
      return {ai:readingBackup(), x:backupX(), saved:JSON.parse(localStorage.getItem('hlgdw25:saved'))};
    }""")
    require(after['ai']==dict(format='hlgdw-current-1',topics=['AI','DeepSeek'],read=['ai-existing','ai-v2-fixture']),
            "V2 follow/read merge changed existing records")
    require(after['saved']==fixtures['v4']['data']['saved'],"old saves lost")
    require(after['x']['frames']==[dict(url='#/trace/deepseek?at=paper',title='DeepSeek')],"old backups changed X pins")


def main():
    from playwright.sync_api import sync_playwright

    tests = (first_visit, reduced_motion, share_entry, home_history, rapid_history, filtered_shop,
             city_history, feature_history, expanded_shop, posters, collection, intelligence, city_guides,
             trace_history, delta_history, legacy_backups, signal_track)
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
