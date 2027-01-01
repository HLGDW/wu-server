"""Read-only X front page, archive redirects and V1 route checks with Chrome. No forms, clicks, downloads or account state.

    python scripts/smoke/v1.py --output ../v1-smoke.json
    python scripts/smoke/v1.py --routes world,world/cities,lab/chrono --widths 390,1440
    python scripts/smoke/v1.py --url https://hlgdw.pages.dev --jobs 2

By default start the repository's loopback server with disposable state. Reuse
routes.run_case's fresh tab, request allowlist (same-origin GET/HEAD only),
WebSocket block, HTTP/MIME/console checks, ready wait and network-idle gate.
"""
import argparse
import asyncio
from contextlib import nullcontext
import json
from pathlib import Path
import sys
import time

if __name__ == "__main__":
    sys.dont_write_bytecode = True
if __package__:
    from .routes import local_site, origin, run_case
else:
    from routes import local_site, origin, run_case


# Former destinations must resolve to the intended public page, preserving the
# address of retained V1 content. The expectations are independent of the router.
REDIRECTS = {
    **{key: "track" for key in ("lab", "lab/tools", "lab/chrono", "lab/scope", "lab/logic", "lab/circuit", "lab/clock", "lab/embed")},
    **{key: "goods" for key in ("studio", "studio/templates", "studio/templates/w-city-card",
                                 "studio/works", "studio/duel", "studio/versions", "studio/resources", "explore", "v2")},
    **{key: "ai" for key in ("ai/real-test", "ai/real-test/blind", "lab/intelligence/benchmark")},
}
TARGETS = {
    "track": ("motion", ".mt-root a[href='#/track/calendar']", 1),
    "goods": ("goods", ".xg-layout a[href='#/world/cities']", 1),
    "ai": ("signal", "a[href='#/ai/people']", 1),
}

# route: (resolved page type, root marker, minimum entries)
ROUTES = {
    **TARGETS,
    **{key: TARGETS[target] for key, target in REDIRECTS.items()},
    "trace": ("trace", "a[href^='#/trace/']", 2),
    "trace/paris?at=90m": ("trace", ".xt-dock #xt-slider", 1),
    "trace/deepseek": ("trace", ".xt-dock #xt-slider", 1),
    "race-lab": ("race-lab", ".rl-board .rl-form", 1),
    "track-lab": ("track-lab", ".race-lab", 1),
    "home": ("home", "main #home", 1),
    "v1": ("v1", ".v-tour .v-index a", 5),
    "story": ("v1", ".v-tour .matrix [data-surname]", 5),
    "reaction": ("reaction", "#reactionPad[data-state=idle]", 1),
    "arena": ("arena", ".ar-form input[name=time]", 1),
    "arena/race?time=12.00": ("arena", ".ar-visual canvas", 1),
    "arena/baton": ("arena", ".ar-form input[name=nick]", 1),
    "lab/intelligence": ("intelligence", ".iq-list .iq-row", 10),
    "lab/intelligence/models": ("intelligence", ".iq-list .iq-row", 10),
    "world": ("world", ".world-stage canvas[width]", 1),
    "world?city=hefei&view=flat": ("world", ".world-stage.is-flat canvas[width]", 1),
    "world/cities": ("world", ".world-index a", 60),
    "world/cities?tier=guides": ("world", ".world-index a", 16),
    "world/cities/hefei": ("world", "[data-shift]", 1),
    "world/cities/paris?tab=stories": ("world", ".world-story", 1),
    "studio/posters": ("posters", ".pg-card", 12),
    "studio/posters?p=grid": ("posters", ".pg-links a[href='#/studio/posters']", 1),
    "studio/posters?p=workshop": ("posters", ".pg-links a[href='#/world/cities/hefei']", 1),
    "studio/collection": ("collection", ".cl-entry", 8),
    "journal": ("journal", ".jn-entry", 3),
    "journal/issues/001": ("journal", ".jn-entry", 3),
    "journal/features/bolt-958": ("journal", ".jn-article", 1),
    "journal/features/photo-finish": ("journal", ".jn-article", 1),
    "journal/features/human-limit": ("journal", ".jn-article", 1),
    "my": ("my", ".my-tabs a[aria-current]", 1),
    "my?tab=works": ("my", ".my-tabs a[aria-current='page'][href$='?tab=overview']", 1),
    **{f"my?tab={tab}": ("my", f".my-tabs a[aria-current='page'][href$='?tab={tab}']", 1)
       for tab in ("overview", "updates", "motion", "training", "passport", "saved", "history", "tape", "data")},
}

CHECK = r"""async ({route, width, type, selector, minimum, resolved}) => {
  const html = document.documentElement, errors = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  const delay = ms => new Promise(r => setTimeout(r, ms));
  const visible = el => el?.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const root = document.querySelector(type === 'home' ? 'main' : '#page.show');
  const heading = root?.querySelector('h1');
  const footers = document.querySelectorAll('footer');
  const matches = root?.querySelectorAll(selector).length || 0;
  check(html.dataset.ready === 'true', 'not ready');
  check(innerWidth === width, 'wrong viewport: ' + innerWidth);
  check(visible(root), 'missing page');
  check(!document.querySelector('#page .error-state'), 'route error');
  check(type === 'home' || root?.dataset.route === type, 'wrong route type');
  check(visible(heading) && heading.textContent.trim(), 'missing heading');
  check(matches >= minimum, 'expected ' + minimum + ' × ' + selector + ', got ' + matches);
  const count = selector => root?.querySelectorAll(selector).length || 0;
  check(count('h1') === 1, 'expected one page heading');
  if (type === 'home') {
    const logo = root?.querySelector('#home .cr-stage .cr-brand .cr-logo');
    check(visible(logo) && logo.getAttribute('src') === '/assets/hlgdw-logo.svg' &&
      !/grayscale\(1\)|saturate\(0\)|brightness\(0\)/.test(getComputedStyle(logo).filter),
      'missing full-color brand on first slide');
    check(count('#home .cr-art') === 1 && count('#home .cr-dots button') === 5 &&
      count('#home [data-slide="0"][aria-current="true"]') === 1 &&
      visible(root?.querySelector('#home .cr-toggle[aria-label="继续轮播"]')), 'reduced-motion carousel');
    check(count('#now .cur-mast a[href="#/ai"]') === 1 && count('#now .cur-jumps a[href="#/today"]') === 1 &&
      ['trace','trace/paris?at=90m','trace/deepseek','track','goods','studio/collection','world/cities','studio/posters','journal']
        .every(id => count('.cur-front a[href="#/' + id + '"]') === 1), 'missing X channel or feature');
    check(count('#xLaunchRange[type="range"]') === 1 && count('#xLaunchOpen[href="#/trace/paris?at=90m"]') === 1 &&
      count('#xLaunchSwitch') === 1, 'missing TRACE launch controls');
    for (const group of ['#gnav nav','#pocketNav']) {
      const nav = document.querySelectorAll(group + ' a[data-r]');
      check([...nav].map(link => link.hash).join() === '#/home,#/ai,#/track,#/trace,#/goods',
        'primary channels or order in ' + group);
    }
    check(heading?.textContent.trim().replace(/\s+/g, ' ') === 'BEYOND THE FINISH.' &&
      root?.textContent.includes('终点之外，世界才刚刚开始。'), 'brand copy changed');
  }
  if (type === 'v1') {
    check(count('.v-index a') === 5 && count('.matrix [data-surname]') === 5, 'incomplete tour');
  }
  if (type === 'my') {
    check(count('.my-groups a') === 6 && count('.my-groups a[aria-current]') === 1 &&
      count('.my-tabs a[aria-current="page"]') === 1, 'active group or subview');
  }
  if (type === 'goods') {
    check(['studio/collection','world/cities','studio/posters','journal'].every(id =>
      count('.xg a[href="#/' + id + '"]') === 1), 'missing collection, city, poster or journal');
  }
  if (type === 'track-lab') check(heading?.textContent.includes('百米模拟'), 'old sprint lab title');
  if (route === '#/trace/paris?at=90m') check(root?.querySelector('#xt-slider')?.value === '90', 'not at 90 m');
  const scene = type === 'trace' && route !== '#/trace';
  check(visible(document.querySelector('#pocketNav')) === (width < 768 && !scene), 'unexpected pocket navigation');
  check(Boolean(count('.xt-dock')) === scene, 'unexpected TRACE dock');
  const retired = document.querySelectorAll('a[href="#/lab"],a[href^="#/lab/"]:not([href^="#/lab/intelligence"]),a[href^="#/studio/templates"],a[href="#/studio"],a[href^="#/studio/duel"],a[href^="#/ai/real-test"]');
  check(!retired.length, 'retired links: ' + [...retired].map(a=>a.hash.split('?')[0]).join());
  if (route === '#/world') check(count('.world-guide-list a') === 6, 'featured city count');
  if (type === 'intelligence') {
    check(['models','compare','cost','hardware','news'].every(id =>
      count('.iq nav a[href="#/lab/intelligence/' + id + '"]') === 1), 'model tabs');
  }
  const firstBatch = {
    '#/studio/posters': 12,
    '#/studio/collection': width < 768 ? 8 : 12,
    '#/lab/intelligence': 10, '#/lab/intelligence/models': 10,
    '#/world/cities': 60, '#/world/cities?tier=guides': 16,
  }[route];
  if (firstBatch) check(matches === firstBatch, 'expected ' + firstBatch + ' entries, got ' + matches);
  check(footers.length === 1 && footers[0].id === 'gfoot' && visible(footers[0]), 'invalid footer');
  const images = Array.from(document.images);
  const loaded = i => i.complete && i.naturalWidth > 0;
  const hiddenSourcesChecked = [];
  let maxWidth = html.scrollWidth;
  await document.fonts.ready;
  for (const img of images) {
    if (!loaded(img) && visible(img) && img.loading === 'lazy') {
      img.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
      await delay(40);
      maxWidth = Math.max(maxWidth, html.scrollWidth);
    }
  }
  await Promise.all(images.map(async img => {
    const src = img.currentSrc || img.src;
    let probe = img;
    if (!visible(img) && !img.complete && img.loading === 'lazy' && src) {
      probe = new Image();
      probe.src = src;
      hiddenSourcesChecked.push(new URL(src).pathname);
    }
    if (!loaded(probe)) await Promise.race([probe.decode().catch(() => {}), delay(8000)]);
    check(loaded(probe) && !img.hasAttribute('data-fallback'),
      'broken or fallback image: ' + (src ? new URL(src).pathname.slice(0,150) : 'missing URL'));
  }));
  maxWidth = Math.max(maxWidth, html.scrollWidth, document.body.scrollWidth);
  check(maxWidth <= width, 'horizontal overflow: ' + maxWidth + ' > ' + width);
  check(location.hash === resolved, 'expected ' + resolved + ', got ' + location.hash);
  return { hash:location.hash, heading:heading?.textContent.trim(), ready:html.dataset.ready,
    maxWidth, footers:footers.length, matches, imageCount:images.length,
    loadedInDOM:images.filter(loaded).length, hiddenSourcesChecked, errors };
}"""


def arguments():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", type=origin, help="Bare origin, HTTP or HTTPS")
    parser.add_argument("--routes", default=",".join(ROUTES), help="Comma-separated V1 names or hashes")
    parser.add_argument("--widths", default="390,768,1024,1440")
    parser.add_argument("--jobs", type=int, choices=range(1, 5), default=2)
    parser.add_argument("--timeout", type=int, default=25, help="Page timeout in seconds")
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--output", type=Path, help="JSON report outside the deployed site")
    args = parser.parse_args()
    args.no_reload = True
    try:
        args.widths = list(dict.fromkeys(int(w) for w in args.widths.split(",")))
        if args.timeout < 1 or not all(240 <= w <= 4096 for w in args.widths):
            raise ValueError("Expected positive timeout and widths from 240 to 4096")
        args.routes = list(dict.fromkeys(r.strip().removeprefix("#/") for r in args.routes.split(",")))
        for name in args.routes:
            if name not in ROUTES:
                raise ValueError(f"Unknown V1 route {name!r}")
    except ValueError as exc:
        parser.error(str(exc))
    return args


async def suite(args, base):
    from playwright.async_api import async_playwright

    slots = asyncio.Semaphore(args.jobs)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel=args.channel, headless=True)

        async def limited(name, width):
            kind, selector, minimum = ROUTES[name]
            expected = {"type": kind, "selector": selector, "minimum": minimum,
                        "resolved": "#/" + REDIRECTS.get(name, name)}
            async with slots:
                try:
                    return await asyncio.wait_for(
                        run_case(browser, base, width, "#/" + name, expected, CHECK, args),
                        timeout=args.timeout * 4 + 20)
                except asyncio.TimeoutError:
                    print(f"TIMEOUT {width} {name}", file=sys.stderr)
                    return {"width": width, "route": "#/" + name, "passed": False,
                            "requests": 0, "issues": ["case timeout"], "snapshots": [], "warnings": []}

        try:
            cases = await asyncio.gather(*(limited(r, w) for r in args.routes for w in args.widths))
        finally:
            await browser.close()
    return {"base": base, "local": args.url is None, "widths": args.widths, "jobs": args.jobs,
            "passed": sum(c["passed"] for c in cases), "total": len(cases),
            "requests": sum(c["requests"] for c in cases), "cases": cases}


def main():
    args = arguments()
    started = time.monotonic()
    try:
        with (nullcontext(args.url) if args.url else local_site()) as base:
            report = asyncio.run(suite(args, base))
        print(f"{report['passed']}/{report['total']} X and V1 checks passed", file=sys.stderr)
        code = int(report["passed"] != report["total"])
    except Exception as exc:
        report = {"fatal": f"{type(exc).__name__}: {str(exc)[:500]}"}
        print(report["fatal"], file=sys.stderr)
        code = 2
    report["ms"] = round((time.monotonic() - started) * 1000)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
