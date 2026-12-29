"""Feed generation must follow the site's real routes, including non-contiguous IDs."""
import json
from pathlib import Path
import runpy
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "generate-rss.py"


class RssTest(unittest.TestCase):
    def test_published_feed(self):
        build = runpy.run_path(str(SCRIPT))["build_feed"]
        generated = build((ROOT / "index.html").read_text(encoding="utf-8"))
        self.assertEqual(generated, (ROOT / "rss.xml").read_text(encoding="utf-8"))
        self.assertIn('href="/rss-style.xsl"', generated)
        items = ET.fromstring(generated).findall("./channel/item")
        self.assertTrue(items)
        for item in items:
            self.assertEqual(item.findtext("link"), item.findtext("guid"))

    def test_article_keys_and_xml_characters(self):
        build = runpy.run_path(str(SCRIPT))["build_feed"]
        article = {"title": "A & B <C>", "tag": "AI", "intro": "1 < 2"}
        source = ("const NEWS = " + json.dumps([article]) + ";\n"
                  "const ARTICLES = " + json.dumps({"w7": article}, indent=2) + ";")
        items = ET.fromstring(build(source)).findall("./channel/item")
        self.assertEqual(len(items), 2)
        self.assertEqual(items[1].findtext("title"), article["title"])
        self.assertTrue(items[1].findtext("link").endswith("/#/weekly/w7"))
        self.assertTrue(items[0].findtext("link").endswith("/#/news/0"))

    def test_missing_source_does_not_overwrite_feed(self):
        generate = runpy.run_path(str(SCRIPT))["generate"]
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "index.html").write_text("const NEWS=[];", encoding="utf-8")
            old = root / "rss.xml"
            old.write_text("original", encoding="utf-8")
            with self.assertRaises(ValueError):
                generate(root)
            self.assertEqual(old.read_text(encoding="utf-8"), "original")
