"""Feed generation must follow the site's real routes, including non-contiguous IDs."""
import json
from pathlib import Path
import runpy
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "generate-rss.py"
CONTENT = ROOT / "js" / "content.js"


def module_source(news):
    return ("export const NEWS = " + json.dumps(news) + ";\n"
            'export const ARTICLES = {"w7": {"title": "Issue 7"}};')


class RssTest(unittest.TestCase):
    def test_published_feed(self):
        build = runpy.run_path(str(SCRIPT))["build_feed"]
        generated = build(CONTENT.read_text(encoding="utf-8"))
        self.assertEqual(generated, (ROOT / "rss.xml").read_text(encoding="utf-8"))
        self.assertIn('href="/rss-style.xsl"', generated)
        items = ET.fromstring(generated).findall("./channel/item")
        self.assertTrue(items)
        for item in items:
            self.assertEqual(item.findtext("link"), item.findtext("guid"))

    def test_published_feed_keeps_eight_items_and_original_links(self):
        items = ET.fromstring((ROOT / "rss.xml").read_text(encoding="utf-8")).findall("./channel/item")
        self.assertEqual(len(items), 8)
        self.assertEqual([(item.findtext("title"), item.findtext("link")) for item in items], [
            ("亚洲人跑得最快的那一秒：苏炳添东京 9 秒 83 全记录", "https://hlgdw.pages.dev/#/news/0"),
            ("塞维尔登顶世界第一，汤普森的 9 秒 75 还在等他", "https://hlgdw.pages.dev/#/news/1"),
            ("20 岁布森 9 秒 90：泰国少年改写亚洲短跑格局", "https://hlgdw.pages.dev/#/news/2"),
            ("17 岁陈妤颉 11 秒 06：亚运三金一银的「小孩姐」", "https://hlgdw.pages.dev/#/news/3"),
            ("严子怡 71 米 74：18 岁第一投，投出亚洲纪录", "https://hlgdw.pages.dev/#/news/4"),
            ("田径周报第一期：亚洲短跑改朝换代，世界百米双雄争霸", "https://hlgdw.pages.dev/#/weekly/w1"),
            ("AI 技巧第一期：把大任务拆成三句话，返工率降一半", "https://hlgdw.pages.dev/#/weekly/w2"),
            ("AI 周报第一期：模型发布快过新闻稿，开源冲进万亿参数", "https://hlgdw.pages.dev/#/weekly/w3"),
        ])
        for item in items:
            self.assertEqual(item.findtext("link"), item.findtext("guid"))

    def test_generate_uses_content_module_and_keeps_published_bytes(self):
        generate = runpy.run_path(str(SCRIPT))["generate"]
        published = (ROOT / "rss.xml").read_bytes()
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "js").mkdir()
            (root / "js" / "content.js").write_bytes(CONTENT.read_bytes())
            (root / "index.html").write_text("<main></main>", encoding="utf-8")
            feed = root / "rss.xml"
            generate(root)
            self.assertEqual(feed.read_text(encoding="utf-8"),
                             (ROOT / "rss.xml").read_text(encoding="utf-8"))
            feed.write_bytes(published)
            generate(root)
            self.assertEqual(feed.read_bytes(), published)

    def test_reordering_news_preserves_existing_guids_and_new_slugs(self):
        build = runpy.run_path(str(SCRIPT))["build_feed"]
        news = [
            {"title": "Old 8", "legacyIndex": 8, "id": "old-eight"},
            {"title": "New", "id": "new-article"},
            {"title": "Old 0", "legacyIndex": 0, "id": "old-zero"},
        ]
        for order in (news, news[::-1], news[1:] + news[:1]):
            with self.subTest(order=[a["title"] for a in order]):
                items = ET.fromstring(build(module_source(order))).findall("./channel/item")
                self.assertEqual(len(items), 4)
                self.assertEqual({item.findtext("title"): item.findtext("link").split("#/")[1]
                                  for item in items}, {
                    "Old 0": "news/0", "Old 8": "news/8", "New": "news/new-article",
                    "Issue 7": "weekly/w7",
                })
                for item in items:
                    self.assertEqual(item.findtext("link"), item.findtext("guid"))

    def test_ambiguous_or_invalid_identifiers_keep_previous_feed(self):
        generate = runpy.run_path(str(SCRIPT))["generate"]
        first = {"title": "One", "legacyIndex": 0, "id": "first"}
        cases = [
            {"legacyIndex": 1, "id": "first"}, {"legacyIndex": 0, "id": "other"},
            {"id": "0"}, {"id": ""}, {"id": "bad/id"}, {"id": "UPPER"},
            {"legacyIndex": False}, {"legacyIndex": -1}, {"legacyIndex": "2"},
            {"legacyIndex": 2**53}, {},
        ]
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "js").mkdir()
            module = root / "js" / "content.js"
            feed = root / "rss.xml"
            feed.write_bytes(b"published")
            for fields in cases:
                with self.subTest(fields=fields):
                    module.write_text(module_source([first, {"title": "Two", **fields}]),
                                      encoding="utf-8")
                    with self.assertRaises(ValueError):
                        generate(root)
                    self.assertEqual(feed.read_bytes(), b"published")

    def test_repeated_json_keys_are_rejected(self):
        build = runpy.run_path(str(SCRIPT))["build_feed"]
        source = ('const NEWS = [{"title":"A","id":"a"}];\n'
                  'const ARTICLES = {"w1":{"title":"Week"},"w1":{"title":"Other"}};')
        with self.assertRaises(ValueError):
            build(source)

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

            (root / "js").mkdir()
            for source in ("const NEWS=[];", module_source([]), module_source([{"title": "No ID"}])):
                with self.subTest(source=source):
                    (root / "js" / "content.js").write_text(source, encoding="utf-8")
                    with self.assertRaises(ValueError):
                        generate(root)
                    self.assertEqual(old.read_text(encoding="utf-8"), "original")
