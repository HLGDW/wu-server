"""Render the hand-drawn master at 4x in local Chrome, then area-average to PNG."""
import argparse
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image
from playwright.sync_api import sync_playwright


SVG = Path(__file__).resolve().parents[1] / "assets" / "hlgdw-logo.svg"
PNG = SVG.with_suffix(".png")
SIZE = 1521, 534


def render():
    source = SVG.read_text(encoding="utf-8")
    root = ElementTree.fromstring(source)
    if root.get("viewBox") != "0 0 1521 534":
        raise ValueError("Unexpected logo proportions")
    elements = {"svg", "title", "defs", "g", "linearGradient", "stop", "path", "clipPath", "use"}
    for node in root.iter():
        if node.tag.rsplit("}", 1)[-1] not in elements:
            raise ValueError(f"Unexpected element {node.tag}")
        for key, value in node.attrib.items():
            if key.endswith("href") and not value.startswith("#"):
                raise ValueError("Only local references are supported")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=4)
        page.route("**/*", lambda route: route.abort())
        page.set_content("<!doctype html><style>body{margin:0}svg{display:block}</style>" + source)
        shot = page.screenshot(omit_background=True)
        browser.close()
    # BOX averages premultiplied alpha without adding a halo to the outside edge.
    image = Image.open(BytesIO(shot)).convert("RGBA").resize(SIZE, Image.Resampling.BOX)
    left, top, right, bottom = image.getbbox()
    if not (0 < left < right < SIZE[0] and 0 < top < bottom < SIZE[1]):
        raise ValueError("Missing transparent margins")
    for x, y in ((237, 164), (471, 172), (593, 300), (867, 281), (1105, 262)):
        if image.getpixel((x, y))[3] != 255:
            raise ValueError(f"Missing ribbon at {(x, y)}")
    return image


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare decoded pixels without writing")
    args = parser.parse_args()
    output = render()
    if args.check:
        with Image.open(PNG) as current:
            if current.mode != "RGBA" or current.size != SIZE or current.tobytes() != output.tobytes():
                raise SystemExit("PNG differs from the SVG rendering. Check Chrome version and run scripts/export-logo.py.")
        print("PNG matches SVG at 1521 x 534, RGBA")
    else:
        output.save(PNG, optimize=True)
        print(f"Exported {PNG.name} at 1521 x 534, RGBA")
