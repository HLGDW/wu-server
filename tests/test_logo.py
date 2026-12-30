"""Exercise logo checks entirely in memory. No browser launch or file export."""
import runpy
import unittest
from pathlib import Path

try:
    from PIL import Image, ImageChops
except ImportError:
    Image = None


@unittest.skipIf(Image is None, "Logo checks require the optional Pillow export tool")
class LogoCheckTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        module = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts" / "export-logo.py"))
        cls.check = staticmethod(module["check"])
        with Image.open(module["PNG"]) as image:
            cls.logo = image.copy()

    def test_exact_and_hidden_rgb(self):
        self.check(self.logo, self.logo.copy(), strict=True)
        hidden = self.logo.copy()
        hidden.putpixel((0, 0), (255, 127, 88, 0))
        self.check(self.logo, hidden)
        with self.assertRaisesRegex(ValueError, "Strict"):
            self.check(self.logo, hidden, strict=True)

    def test_edge_rounding_is_allowed_only_for_browser_output(self):
        rounded = self.logo.copy()
        x, y = 811, 101  # Partially covered pixel on the teal ribbon.
        r, g, b, a = rounded.getpixel((x, y))
        self.assertTrue(0 < a < 255)
        rounded.putpixel((x, y), (r, g, b, a - 3))
        self.check(self.logo, rounded)
        with self.assertRaisesRegex(ValueError, "Strict"):
            self.check(self.logo, rounded, strict=True)
        with self.assertRaisesRegex(ValueError, "Unreviewed"):
            self.check(rounded, self.logo)

    def test_stored_single_level_edit_is_rejected(self):
        edited = self.logo.copy()
        point = (237, 164)
        r, g, b, a = edited.getpixel(point)
        edited.putpixel(point, (r ^ 1, g, b, a))
        with self.assertRaisesRegex(ValueError, "Unreviewed"):
            self.check(edited, self.logo)

    def test_dimensions_mode_and_alignment(self):
        for altered in (self.logo.convert("RGB"), self.logo.crop((0, 0, 1520, 534)),
                        ImageChops.offset(self.logo, 1, 0)):
            with self.subTest(size=altered.size, mode=altered.mode), self.assertRaises(ValueError):
                self.check(self.logo, altered)

    def test_color_and_alpha_outside_edges(self):
        for point, channel, amount in [((237, 164), 0, 4), ((237, 164), 3, 1),
                                       ((811, 101), 3, 21), ((100, 30), 3, 1)]:
            with self.subTest(point=point, channel=channel):
                edited = self.logo.copy()
                pixel = list(edited.getpixel(point))
                pixel[channel] += amount if pixel[channel] < 128 else -amount
                edited.putpixel(point, tuple(pixel))
                with self.assertRaisesRegex(ValueError, "exceeds"):
                    self.check(self.logo, edited)

    def test_broad_low_level_color_shift(self):
        r, g, b, a = self.logo.split()
        shifted = Image.merge("RGBA", (r.point(lambda n: n ^ 1), g, b, a))
        with self.assertRaisesRegex(ValueError, "exceeds"):
            self.check(self.logo, shifted)
