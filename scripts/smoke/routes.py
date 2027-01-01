"""Read-only route checks for HLGDW. Python 3.10+, Playwright (route_web_socket) and Chrome.

    python scripts/smoke/routes.py --output ../smoke.json
    python scripts/smoke/routes.py --widths 390,768 --routes ai,news/0,labs
    python scripts/smoke/routes.py --url https://hlgdw.pages.dev --jobs 2

By default a loopback server uses disposable state. Every case gets an empty
Chrome context. GET and HEAD only, including in --url mode. JSON goes to stdout
or --output, diagnostics to stderr. Exit 1 indicates a failed browser check.
"""

import argparse
import asyncio
from contextlib import contextmanager, nullcontext
from http.server import ThreadingHTTPServer
import importlib.util
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import threading
import time
from urllib.parse import urlsplit

if __name__ == "__main__":
    sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HEIGHTS = {320: 640, 390: 844, 768: 1024, 1024: 768, 1440: 900}
RELOAD = {
    "#/ai", "#/sponsor", "#/field-notes", "#/news/0",
    "#/store/slides", "#/workflows", "#/space", "#/pb",
    "#/training", "#/pace", "#/credits", "#/reaction", "#/story", "#/store/mark-8k",
    "#/download", "#/trace/paris?at=90m", "#/trace/deepseek?at=paper", "#/goods",
    "#/world/cities/hefei", "#/ai/primer", "#/track/calendar", "#/studio/templates",
}
SECTIONS = (
    "home track ai weekly store contact sponsor field-notes changelog track-lab "
    "track-desk ai-desk region region/hefei notes privacy standards training pace credits reaction "
    "track-desk/wind-legal track-desk/news/digest-wind-rounding track/event/doha-diamond-league-2027 "
    "story join poll discuss labs ai/arena ai-ranking space pb tools bib workflows ai-assistant"
)
LEGACY = "home join track ai weekly story reaction contact discuss"
X_SECTIONS = (
    "download trace trace/paris trace/paris?at=40m&view=share trace/paris?at=90m trace/paris?at=100m "
    "trace/paris?at=92.5m&compare=kerley%2Cjacobs&view=share trace/deepseek trace/deepseek?at=paper "
    "trace/deepseek?at=open-r1&view=share goods studio/collection studio/collection/cap studio/posters studio/posters?n=30 "
    "ai/latest ai/people ai/companies ai/calendar ai/models ai/primer ai/history ai/pulse ai/insights "
    "ai/timeline ai/radar ai/following ai/aa track/calendar track/records track/athletes track/discussions "
    "track/data track/results arena race-lab world world/cities world/cities/hefei world/cities/beijing "
    "world/cities/doha world/cities/paris today today/archive ledger journal my my/following"
)
# Explicit compatibility targets, independent of the application's route resolver.
ARCHIVE = {
    "goods": "v2 explore labs studio studio/labs studio/templates studio/templates/city studio/works "
             "studio/versions studio/resources studio/city?city=hefei&work=poster",
    "ai": "ai-assistant workflows field-notes ai/real-test ai/real-test/blind lab/intelligence/benchmark",
    "track": "lab lab/chrono lab/scope lab/logic lab/circuit lab/clock lab/embed lab/tools lab/tools/adc-steps",
    "features": "features/verilog-carry",
    "studio/collection": "studio/collection/fft-bins",
}


def all_routes():
    """Check published titles against the source, not another view of the UI."""
    if __package__:
        from .downloads import DOWNLOADS, PRODUCTS
    else:
        from downloads import DOWNLOADS, PRODUCTS

    js = (ROOT / "js/content.js").read_text(encoding="utf-8-sig")

    def read(name):
        match = re.search(rf"^\s*(?:export\s+)?const\s+{name}\s*=\s*", js, re.M)
        if not match:
            raise ValueError(f"js/content.js missing {name}")
        return json.JSONDecoder().raw_decode(js, match.end())[0]

    routes = {"": {}, "/rss.html": {}}
    for name in (*SECTIONS.split(), *X_SECTIONS.split()):
        routes["#/" + name] = {}
    for name in LEGACY.split():
        routes["#" + name] = {}
    for target, aliases in ARCHIVE.items():
        for key in aliases.split():
            routes["#/" + key] = {"archived": "#/" + target}
    news, weekly = read("NEWS"), read("ARTICLES")
    products = json.loads((ROOT / "data/store.json").read_text(encoding="utf-8-sig"))["items"]
    if not (news and weekly and products):
        raise ValueError("Empty article or product data")
    for item in news:
        for key in (item["id"], item["legacyIndex"]):
            for section in ("news", "post"):
                routes[f"#/{section}/{key}"] = {"article": item["title"]}
    for key, item in weekly.items():
        for section in ("weekly", "post"):
            routes[f"#/{section}/{key}"] = {"article": item["title"]}
    # Keep exact titles for the original four. For new items, verify the slug,
    # public cover, detail headline, save target and real download or intent.
    original = {item["id"]: item["name"] for item in products}
    goods = json.loads((ROOT / "data/x/goods/catalogue.json").read_text(encoding="utf-8-sig"))["items"]
    active = {item["id"] for item in goods} | {slug for slug in PRODUCTS if slug.startswith("city-")}
    if not active or not active.issubset(PRODUCTS):
        raise ValueError("Missing independent product expectations for X goods")
    for slug in dict.fromkeys([*original, *PRODUCTS]):
        if slug not in active:
            routes["#/store/" + slug] = {"archived": "#/store"}
            continue
        routes["#/store/" + slug] = {"product": slug, "legacyName": original.get(slug),
                                     "download": DOWNLOADS.get(slug)}
    routes["#/store?page=all"] = {"catalogue": sorted(active)}
    return routes


@contextmanager
def local_site():
    spec = importlib.util.spec_from_file_location("smoke_server", ROOT / "server.py")
    server = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(server)
    with TemporaryDirectory(prefix="hlgdw-smoke-") as temp:
        server.CONTACTS_FILE = Path(temp) / "contacts.json"
        server.POLL_FILE = Path(temp) / "poll.json"
        server.DISC_FILE = Path(temp) / "discussions-live.json"
        server.forward_to_email = lambda entry: None

        class ReadOnly(server.Handler):
            def do_POST(self):
                self.send_error(405)

        class Loopback(ThreadingHTTPServer):
            # Windows rejects bursts of simultaneous cold HTTP/1.x connections
            # with Python 3.14's default backlog of 5. Allow six per browser
            # context, plus headroom for parallel stylesheet and image loads.
            request_queue_size = 128

        with Loopback(("127.0.0.1", 0), ReadOnly) as http:
            runner = threading.Thread(target=http.serve_forever, daemon=True)
            runner.start()
            try:
                yield f"http://127.0.0.1:{http.server_port}"
            finally:
                http.shutdown()
                runner.join()


def origin(url):
    parsed = urlsplit(url)
    if (parsed.scheme not in ("http", "https") or not parsed.hostname
            or parsed.username is not None or parsed.path not in ("", "/")
            or parsed.query or parsed.fragment):
        raise ValueError("--url requires a bare http(s) origin")
    host = f"[{parsed.hostname}]" if ":" in parsed.hostname else parsed.hostname
    port = parsed.port
    default = {"http": 80, "https": 443}[parsed.scheme]
    return f"{parsed.scheme}://{host}" + (f":{port}" if port and port != default else "")


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", type=origin, help="Read-only deployed origin instead of a local server")
    parser.add_argument("--widths", default="390,768,1024,1440", help="Comma-separated viewport widths")
    parser.add_argument("--routes", help="Comma-separated names or hashes. Use / for the empty hash")
    parser.add_argument("--jobs", type=int, choices=range(1, 9), default=3, help="Maximum concurrent tabs")
    parser.add_argument("--timeout", type=int, default=20, help="Navigation / render timeout in seconds")
    parser.add_argument("--output", type=Path, help="Write the JSON report here instead of stdout")
    parser.add_argument("--channel", default="chrome", help="Browser channel, e.g. chrome or chromium")
    parser.add_argument("--no-reload", action="store_true", help="Skip extra hard-refresh checks")
    args = parser.parse_args()
    try:
        args.widths = list(dict.fromkeys(map(int, args.widths.split(","))))
        if not all(240 <= x <= 4096 for x in args.widths) or args.timeout < 1:
            raise ValueError("Expected widths 240–4096 and a positive timeout")
        available = all_routes()
        if args.routes is None:
            args.routes = available
        else:
            selected = {}
            for name in map(str.strip, args.routes.split(",")):
                route = "" if name == "/" else name if name.startswith(("#", "/")) else "#/" + name
                if route not in available:
                    raise ValueError(f"Unknown route {name!r}")
                selected[route] = available[route]
            args.routes = selected
    except (ValueError, KeyError, OSError) as exc:
        parser.error(str(exc))
    return args


async def run_case(browser, base, width, route, expected, check_js, args):
    height = HEIGHTS.get(width, 900)
    start = time.monotonic()
    issues, warnings, snapshots = [], [], []
    target = urlsplit(base)
    result = {"width": width, "height": height, "route": route or "/", "snapshots": snapshots,
              "issues": issues, "warnings": warnings, "requests": 0}
    context = None

    async def read_only(intercept):
        request = intercept.request
        url = urlsplit(request.url)
        if (request.method in ("GET", "HEAD")
                and (url.scheme, url.netloc) == (target.scheme, target.netloc)):
            result["requests"] += 1
            await intercept.continue_()
        else:
            issues.append(f"blocked {request.method} {url.path[:150]}")
            await intercept.abort()

    async def no_socket(socket):
        issues.append("unexpected WebSocket")
        await socket.close()

    def response(r):
        path = urlsplit(r.url).path
        if r.status >= 400:
            issues.append(f"HTTP {r.status} {path}")
        if path == "/rss.xml":
            result["rss_type"] = r.headers.get("content-type", "")
        if path.endswith((".js", ".css")):
            mime = r.headers.get("content-type", "").split(";")[0].strip().lower()
            valid = {"text/css"} if path.endswith(".css") else {"text/javascript", "application/javascript"}
            if mime not in valid:
                issues.append(f"unexpected MIME {path} {mime}")

    def console(message):
        if message.type in ("warning", "error"):
            target = issues if message.type == "error" else warnings
            target.append(f"console.{message.type}: {message.text[:250]}")

    try:
        context = await browser.new_context(
            viewport={"width": width, "height": height}, locale="zh-CN",
            has_touch=width <= 1024, is_mobile=width <= 768, service_workers="block",
            reduced_motion="reduce", accept_downloads=False,
        )
        context.set_default_timeout(args.timeout * 1000)
        # Request routing disables Chrome's HTTP cache, including on reload.
        await context.route("**/*", read_only)
        await context.route_web_socket("**/*", no_socket)
        page = await context.new_page()
        page.on("response", response)
        page.on("console", console)
        page.on("pageerror", lambda exc: issues.append(f"pageerror: {str(exc)[:250]}"))
        page.on("requestfailed", lambda req: issues.append(f"failed {urlsplit(req.url).path} {req.failure}"))
        rss = route == "/rss.html"
        url = base + (route if rss else "/" + route)
        for reload in ([False, True] if route in RELOAD and not args.no_reload else [False]):
            if reload:
                await page.reload(wait_until="domcontentloaded")
            else:
                await page.goto(url, wait_until="domcontentloaded")
            await page.locator("#list .card" if rss else 'html[data-ready="true"]').first.wait_for(state="attached")
            await page.wait_for_load_state("networkidle")
            snap = await page.evaluate(check_js, {"route": route, "width": width, **expected})
            snap["mode"] = "reload" if reload else "direct"
            snapshots.append(snap)
            issues.extend(f"{snap['mode']} {message}" for message in snap["errors"])
            if rss and "xml" not in result.get("rss_type", ""):
                issues.append("missing RSS XML response or MIME type")
    except Exception as exc:
        issues.append(f"{type(exc).__name__}: {str(exc)[:500]}")
    finally:
        if context:
            await context.close()
    result["ms"] = round((time.monotonic() - start) * 1000)
    result["passed"] = not issues
    if issues:
        print(f"FAIL {width} {route or '/'}: {issues[0]}", file=sys.stderr, flush=True)
    return result


async def suite(args, base):
    from playwright.async_api import async_playwright

    check_js = (HERE / "inspect.js").read_text(encoding="utf-8")
    slots = asyncio.Semaphore(args.jobs)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel=args.channel, headless=True)

        async def limited(width, route, expected):
            async with slots:
                try:
                    return await asyncio.wait_for(
                        run_case(browser, base, width, route, expected, check_js, args),
                        timeout=args.timeout * 6 + 30,
                    )
                except asyncio.TimeoutError:
                    print(f"TIMEOUT {width} {route or '/'}", file=sys.stderr, flush=True)
                    return {"width": width, "route": route or "/", "snapshots": [], "requests": 0,
                            "passed": False, "issues": ["case timeout"], "warnings": []}

        try:
            cases = await asyncio.gather(*(limited(width, route, expected)
                                         for route, expected in args.routes.items()
                                         for width in args.widths))
        finally:
            await browser.close()
    return {
        "base": base, "local": args.url is None, "widths": args.widths, "jobs": args.jobs,
        "passed": sum(c["passed"] for c in cases), "total": len(cases),
        "snapshots": sum(len(c["snapshots"]) for c in cases),
        "requests": sum(c["requests"] for c in cases), "cases": cases,
    }


def main():
    args = parse_args()
    started = time.monotonic()
    try:
        with (nullcontext(args.url) if args.url else local_site()) as base:
            report = asyncio.run(suite(args, base))
        code = int(report["passed"] != report["total"])
        print(f"{report['passed']}/{report['total']} routes × viewports passed, "
              f"{report['snapshots']} snapshots, {report['requests']} requests", file=sys.stderr)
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
