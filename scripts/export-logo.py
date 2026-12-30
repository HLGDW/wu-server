"""Render the hand-drawn master at 4x in local Chrome, then area-average to PNG."""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image, ImageChops, ImageFilter


SVG = Path(__file__).resolve().parents[1] / "assets" / "hlgdw-logo.svg"
PNG = SVG.with_suffix(".png")
SIZE = 1521, 534
# Only this reviewed source (LF) and PNG (decoded premultiplied pixels) get
# cross-Chrome tolerance. A new master must first pass an exact re-export.
MASTER_SHA256 = "748bb5a7cbd01d205545ada517b04793df521c04a745ce1ee0c8f369aa808d34"
PIXELS_SHA256 = "65d70270f0d57de18748d10f942008e4467806aa3e2ea7d5c3795319ecae7878"


def render():
    from playwright.sync_api import sync_playwright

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


def check(current, rendered, strict=False):
    """Compare decoded PNG pixels without writing. Return the diagnostic on success."""
    for image in (current, rendered):
        if image.mode != "RGBA" or image.size != SIZE:
            raise ValueError(f"Expected 1521 x 534 RGBA, got {image.size} {image.mode}")
    if current.tobytes() == rendered.tobytes():
        return "Exact RGBA match"
    if strict:
        raise ValueError("Strict check failed: decoded RGBA pixels differ")

    # Premultiply before comparing: RGB hidden by zero alpha has no visible effect.
    reference = current.convert("RGBa")
    delta = ImageChops.difference(reference, rendered.convert("RGBa"))
    r, g, b, alpha = delta.split()
    rgb = ImageChops.lighter(ImageChops.lighter(r, g), b)
    histogram = ImageChops.lighter(rgb, alpha).histogram()
    mae = sum(i % 256 * n for i, n in enumerate(delta.histogram())) / (4 * current.width * current.height)
    stats = (f"premultiplied MAE={mae:.6f}/255, max RGB={rgb.getextrema()[1]}, "
             f"max alpha={alpha.getextrema()[1]}, pixels >1={sum(histogram[2:])}")
    if not sum(histogram[1:]):
        return f"Exact visible match ({stats})"

    # Pin the *inputs*, never the new browser render. Even a one-level edit in
    # the stored logo must not silently spend the browser's rounding allowance.
    source = SVG.read_text(encoding="utf-8").encode("utf-8")
    if sha256(source).hexdigest() != MASTER_SHA256 or sha256(reference.tobytes()).hexdigest() != PIXELS_SHA256:
        raise ValueError(f"Unreviewed SVG or PNG change ({stats})")

    # Chrome 159.0.8154.113: MAE .021918, 508 pixels >1, RGB <=12,
    # alpha <=19. Alpha may vary only at edges, by <=1/12 of local contrast.
    opacity = reference.getchannel(3)
    contrast = ImageChops.difference(opacity.filter(ImageFilter.MaxFilter(3)),
                                     opacity.filter(ImageFilter.MinFilter(3)))
    if (mae > 0.023 or sum(histogram[2:]) > 520 or rgb.getextrema()[1] > 13
            or alpha.getextrema()[1] > 20 or current.getbbox() != rendered.getbbox()
            or ImageChops.subtract(alpha, contrast.point(lambda n: n // 12)).getbbox()
            or ImageChops.subtract(rgb, alpha).getextrema()[1] > 3):
        raise ValueError(f"Rendering exceeds antialiasing tolerance ({stats})")
    return f"Within antialiasing tolerance ({stats})"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare decoded pixels without writing")
    parser.add_argument("--strict", action="store_true", help="Implies --check, require exact decoded RGBA")
    args = parser.parse_args()
    output = render()
    if args.check or args.strict:
        with Image.open(PNG) as current:
            try:
                print(check(current, output, strict=args.strict))
            except ValueError as error:
                raise SystemExit(str(error)) from None
    else:
        output.save(PNG, optimize=True)
        print(f"Exported {PNG.name} at 1521 x 534, RGBA")
