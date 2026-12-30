"""Screenshot the 1200 x 630 link previews with local Chrome and original site assets.

    python scripts/share-covers.py
    node scripts/generate-share.mjs
    node scripts/generate-share.mjs --check

Requires the same Playwright/Chrome setup as scripts/smoke. This editorial tool
is not part of page loads or deployment. Run --check in the same font/browser
environment to verify pixel output. No private data or network traffic.
"""
import argparse
from base64 import b64encode
from html import escape
import json
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZE = {"width": 1200, "height": 630}

# The full article headline/product name remains in the HTML and link metadata.
# Keep a recognisable, legible excerpt on cards even at small social-feed sizes.
HEADLINES = {
    "news-su-bingtian-tokyo-983": ("9.83", "苏炳添", "东京百米半决赛"),
    "news-chen-yujie-1106": ("11.06", "陈妤颉", "女子 100 米"),
    "news-yan-ziyi-7174": ("71.74", "严子怡", "女子标枪"),
    "news-boonson-990": ("9.90", "布森", "男子 100 米"),
    "news-seville-thompson": ("塞维尔", "与汤普森", "牙买加的百米对决"),
    "weekly-w1": ("亚洲短跑", "世界百米", "田径周报  /  第一期"),
    "weekly-w2": ("用三句话", "拆解任务", "AI 技巧  /  第一期"),
    "weekly-w3": ("开源模型", "万亿参数", "AI 周报  /  第一期"),
}

PRODUCTS = {
    "mark-8k": ("黑曜", "8K 壁纸"),
    "slides": ("运动视觉", "PPT 模板"),
    "training": ("田径训练", "成绩记录表"),
    "training-pro": ("训练记录表", "2.0"),
    "mat": ("电路跑道", "桌垫"),
    "calendar": ("2027", "田径赛历"),
    "posters": ("田径赛事", "海报模板"),
    "scores": ("AI 模型", "实测评分表"),
    "workflows": ("Agent", "工作流库"),
    "lab-notes": ("电子实验", "与故障排查"),
    "cap": ("轻量", "运动帽"),
    "towel": ("Track 01", "运动毛巾"),
    "bottle": ("随行", "运动水杯"),
    "handbook": ("AI 提示词", "效率手册"),
    "wallpaper": ("踏夜", "跑道壁纸"),
    "wallpaper-2": ("破晓", "跑道壁纸"),
    "wallpaper-3": ("五色分道线", "跑道壁纸"),
    "tee": ("Run & Build", "速干 Tee"),
    "badge": ("五色丝带", "徽章与贴纸"),
    "rules-card": ("田径规则", "速查卡"),
    "pcb-ruler": ("PCB", "参考尺"),
    "bib-pocket": ("号码布", "收藏夹"),
    "brass-bookmark": ("黄铜", "刻度书签"),
}

# Abstract/venue photography for subjects whose portraits are not available.
PHOTOS = {
    "news-boonson-990": "/track-stadium.jpg",
    "weekly-w2": "/ai-desk.jpg",
    "weekly-w3": "/ai-chip.jpg",
}

CSS = """
* { box-sizing:border-box }
body { margin:0; width:1200px; height:630px; overflow:hidden; background:#050505;
  color:#fff; font-family:Arial, "Microsoft YaHei", "PingFang SC", sans-serif }
.photo { position:absolute; right:0; top:0; width:720px; height:630px; object-fit:cover }
.store .photo { width:688px }
.template .photo { object-fit:contain; right:24px }
.edge .photo { object-position:right center }
.wallpaper .photo { object-position:left center }
.mark .photo { object-fit:contain; right:14px }
.mark .logo { display:none }
.mark .shade { background:linear-gradient(90deg,#000 40%,transparent 52%) }
.mark h1 { top:164px; font-size:108px }
.story .photo { width:855px }
.portrait .photo { width:664px; object-position:center 22% }
.home .photo { width:100% }
.shade { position:absolute; inset:0; background:linear-gradient(90deg,#050505 43%,transparent 57%) }
.story .shade { background:linear-gradient(90deg,#050505 29%,#050505d8 40%,transparent 61%) }
.portrait .shade { background:linear-gradient(90deg,#050505 45%,transparent 61%) }
.home .shade { background:linear-gradient(90deg,#030303 0%,#030303ed 23%,#030303b3 39%,transparent 70%) }
.logo { position:absolute; left:60px; top:54px; width:190px }
h1 { position:absolute; top:223px; left:64px; margin:0; max-width:490px; line-height:1.13;
  font-size:85px; letter-spacing:-.05em; font-weight:800 }
span { display:block; white-space:nowrap }
p { position:absolute; left:66px; bottom:55px; font-size:28px; margin:0;
  color:#e5cb97; font-weight:600 }
.result span:first-child { font:normal 148px/1.06 Anton, Impact, "Arial Black", sans-serif; letter-spacing:-.025em }
.result h1 { top:191px }
.result span+span { margin-top:15px; font-size:64px }
.home .logo { width:225px }
.home h1 { font:normal 144px/1.04 Anton, Impact, "Arial Black", sans-serif;
  letter-spacing:-.003em; top:auto; bottom:56px; max-width:630px }
"""


def image_uri(name):
    path = ROOT / name.removeprefix("/")
    content_type = {".jpg": "jpeg", ".png": "png", ".webp": "webp"}[path.suffix]
    return "data:image/" + content_type + ";base64," + b64encode(path.read_bytes()).decode("ascii")


def compose(item, logo, font):
    key = item["key"]
    photo = image_uri(PHOTOS.get(key, item["img"]))
    if key == "home":
        style = "home"
        lines = ("SET THE", "PACE.")
        caption = ""
    elif key in HEADLINES:
        style = "story"
        *lines, caption = HEADLINES[key]
        if key in ("news-chen-yujie-1106", "news-yan-ziyi-7174"):
            style += " portrait"
        if lines[0][0].isdigit():
            style += " result"
    elif key.startswith("store-") and key[6:] in PRODUCTS:
        style = "store"
        if key[6:] in ("badge", "bib-pocket", "mat", "pcb-ruler", "towel", "wallpaper",
                       "wallpaper-2"):
            style += " edge"
        if key in ("store-posters", "store-slides"):
            style += " template"
        if key == "store-wallpaper-3":
            style += " wallpaper"
        if key == "store-mark-8k":
            style += " mark"
        lines = PRODUCTS[key[6:]]
        kind = item["format"]
        caption = {"在线": "在线使用", "概念设计": "品牌周边  /  概念设计"}.get(kind, f"免费下载  /  {kind}")
    else:
        raise ValueError(f"Add a short cover headline for {key} in {Path(__file__).name}.")
    headline = "".join(f"<span>{escape(line)}</span>" for line in lines)
    face = "@font-face{font-family:Anton;src:url(data:font/woff2;base64," + font + ") format('woff2')}"
    return (f'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>{face}{CSS}</style>'
            f'<body class="{style}"><img class="photo" src="{photo}"><div class="shade"></div>'
            f'<img class="logo" src="{logo}"><h1>{headline}</h1><p>{escape(caption)}</p></body></html>')


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare all screenshots without writing files")
    args = parser.parse_args()
    items = json.loads(subprocess.check_output(
        ["node", "scripts/generate-share.mjs", "--covers"], cwd=ROOT))
    items.append({"key": "home", "img": "/hero-finish.jpg", "cover": "/og.jpg"})
    logo = image_uri("/assets/hlgdw-logo.png")
    font = b64encode((ROOT / "assets/anton-latin.woff2").read_bytes()).decode("ascii")
    pending = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(viewport=SIZE, device_scale_factor=1)
        page.route("**/*", lambda route: route.abort())
        # Prime Chrome's first raster of the shared transparent logo. Its first
        # downsample can otherwise differ from later cards at the edges.
        page.set_content(f'<img width="190" src="{logo}">')
        page.evaluate("document.images[0].decode()")
        page.screenshot()
        for item in items:
            page.set_content(compose(item, logo, font))
            page.evaluate("() => Promise.all([...document.images].map(el => el.decode()))")
            fits = page.evaluate("""async () => {
              await document.fonts.ready;
              const title = document.querySelector('h1');
              while (title.scrollWidth > title.clientWidth + 1 && parseFloat(getComputedStyle(title).fontSize) > 52) {
                title.style.fontSize = parseFloat(getComputedStyle(title).fontSize) - 2 + 'px';
              }
              return title.scrollWidth <= title.clientWidth + 1 &&
                title.getBoundingClientRect().bottom <= document.querySelector('p').getBoundingClientRect().top;
            }""")
            if not fits:
                raise ValueError(f"Text does not fit {item['key']}")
            shot = page.screenshot(type="jpeg", quality=91)
            path = ROOT / item["cover"].removeprefix("/")
            if not path.is_file() or path.read_bytes() != shot:
                pending[path] = shot
        browser.close()
    if args.check and pending:
        raise SystemExit("Refresh with python scripts/share-covers.py: " +
                         ", ".join(path.name for path in pending))
    for path, data in pending.items():
        path.write_bytes(data)
    print(f"{len(items)} cover screenshots at 1200 x 630. Updated {len(pending)}.")


if __name__ == "__main__":
    run()
