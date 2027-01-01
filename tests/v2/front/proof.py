"""Verify the gallery in Chromium and optionally save screenshots of the two web layouts."""
from argparse import ArgumentParser
from pathlib import Path
import json
import mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
ORIGIN = 'http://127.0.0.1:38127'
LAYOUTS = [('wide', 2560, 1440), ('tall', 1080, 1920)]
HTML = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<link rel="stylesheet" href="/css/base.css">
<link rel="stylesheet" href="/css/v2/rail.css">
<link rel="stylesheet" href="/css/mobile.css">
<body><main style="width:100vw;height:100vh"></main><script type="module">
import {composition,readCatalog} from '/js/v2/rail.js';
const {items} = await readCatalog();
window.place = async slug => {
  const item = items.find(row => row.slug === slug);
  if (!item) throw Error('Invalid or unpublished manifest entry: ' + slug);
  const main = document.querySelector('main');
  main.innerHTML = composition(item,{print:true});
  await Promise.all([...document.images].map(img=>img.decode()));
  await document.fonts.ready;
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const bounds = node => node.getBoundingClientRect();
  const ok = [...main.querySelectorAll('.cr-logo,.cr-title span,.cr-sub,.cr-credit')].every(node=>{
    const rect = bounds(node);
    return rect.x >= -1 && rect.y >= -1 && rect.right <= innerWidth+1 && rect.bottom <= innerHeight+1
      && node.scrollWidth <= node.clientWidth+1;
  });
  const a = bounds(main.querySelector('.cr-logo')), b = bounds(main.querySelector('.cr-copy'));
  const overlap = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  if (!ok || overlap) throw Error('Layout overflow or overlap: ' + slug);
};
</script>"""


def handle(route):
    """Fulfil all requests from a short allowlist of public files, without a web server."""
    if not route.request.url.startswith(ORIGIN + '/'):
        return route.abort()
    path = urlparse(route.request.url).path
    if path == '/proof':
        return route.fulfill(content_type='text/html', body=HTML)
    if not path.startswith(('/js/', '/assets/', '/data/v2/posters/', '/css/')):
        return route.abort()
    file = (ROOT / path.lstrip('/')).resolve()
    if ROOT not in file.parents or not file.is_file():
        return route.abort()
    content_type = {'.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml'}
    route.fulfill(content_type=content_type.get(file.suffix) or mimetypes.guess_type(path)[0],
                  body=file.read_bytes())


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--only', help='one manifest slug')
    parser.add_argument('--output', type=Path, help='save screenshots in a new empty folder')
    args = parser.parse_args()
    manifest = json.loads((ROOT / 'data/v2/posters/posters.json').read_text(encoding='utf-8-sig'))
    slugs = [p['slug'] for p in manifest['items'] if not p.get('draft')]
    if args.only:
        if args.only not in slugs:
            parser.error('Unknown slug')
        slugs = [args.only]
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
        if any(args.output.iterdir()):
            parser.error('Output folder must be empty')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(reduced_motion='reduce', locale='zh-CN')
        page.route('**/*', handle)
        page.goto(ORIGIN + '/proof')
        page.wait_for_function('typeof window.place === "function"', timeout=10000)
        for name, width, height in LAYOUTS:
            page.set_viewport_size({'width':width, 'height':height})
            for slug in slugs:
                page.evaluate('slug=>window.place(slug)', slug)
                if args.output:
                    page.screenshot(path=args.output / f'{slug}-{name}.png')
        browser.close()
    print(f'{len(slugs)} posters x {len(LAYOUTS)} sizes checked')


if __name__ == '__main__':
    main()
