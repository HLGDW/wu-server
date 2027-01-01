"""Pages packaging tests use a small, isolated server tree."""
import ast
import json
import re
from pathlib import Path
import runpy
import tempfile
import unittest
from xml.etree import ElementTree as ET

PACK = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts" / "build-pages.py"))


class SiteManifestTest(unittest.TestCase):
    def test_frontend_files_match_public_routes_and_mime_types(self):
        root = Path(__file__).resolve().parents[1]
        tree = ast.parse((root / "server.py").read_text(encoding="utf-8-sig"))
        routes = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                      and any(getattr(t, "id", None) == "STATIC_FILES" for t in n.targets))
        public = PACK["manifest"](root)
        for pattern, mime in [("js/**/*.js", "text/javascript"), ("css/**/*.css", "text/css"),
                              ("downloads/hlgdw-black-8k.png", "image/png"),
                              ("assets/cities/*.webp", "image/webp"), ("assets/store/*.webp", "image/webp"),
                              ("downloads/*.zip", "application/zip"), ("model-notes.json", "application/json"), ("assets/product-*.webp", "image/webp"),
                              ("assets/detail-*.webp", "image/webp"), ("assets/preview-*.webp", "image/webp")]:
            paths = list(root.glob(pattern))
            self.assertTrue(paths, pattern)
            for path in paths:
                name = path.relative_to(root).as_posix()
                with self.subTest(resource=name):
                    self.assertEqual(public.get(name), name)
                    self.assertEqual(routes["/" + name][1].split(";")[0], mime)

    def test_all_static_entries_exist_and_new_site_files_are_registered(self):
        root = Path(__file__).resolve().parents[1]
        tree = ast.parse((root / "server.py").read_text(encoding="utf-8-sig"))
        routes = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                      and any(getattr(t, "id", None) == "STATIC_FILES" for t in n.targets))
        public = PACK["manifest"](root)
        for route, (source, mime) in routes.items():
            with self.subTest(route=route):
                self.assertEqual(route, "/" + source)
                self.assertTrue((root / source).is_file(), source)
                self.assertTrue(mime and "/" in mime, mime)
        for name in ["js/search.js", "js/regions.js", "js/track-desk.js", "js/ai-desk.js", "js/trust-data.js",
                     "js/pages/region.js", "js/pages/track-desk.js", "js/pages/ai-desk.js", "js/pages/trust.js",
                     "js/pages/training.js", "js/pages/pace.js", "js/pages/credits.js", "js/training-log.js",
                     "js/pace-card.js", "js/reaction.js", "js/decision.js", "downloads/hlgdw-black-8k.png",
                     "downloads/rules-card.pdf", "downloads/training-pro.xlsx", "downloads/wallpaper-3.zip"]:
            self.assertEqual(public.get(name), name, name)
        for slug in ["rules-card", "training-pro", "wallpaper-3", "pcb-ruler", "bib-pocket", "brass-bookmark", "mark-8k"]:
            for name in [f"assets/product-{slug}.webp", f"share/store-{slug}.html"]:
                self.assertEqual(public.get(name), name, name)
        for slug in ["pcb-ruler", "bib-pocket", "brass-bookmark"]:
            name = f"assets/detail-{slug}.webp"
            self.assertEqual(public.get(name), name, name)
        for name in ["assets/preview-rules-card-1.webp", "assets/preview-rules-card-2.webp",
                     "assets/preview-training-pro-1.webp", "assets/preview-training-pro-2.webp",
                     "assets/preview-wallpaper-3-1.webp", "assets/preview-wallpaper-3-2.webp"]:
            self.assertEqual(public.get(name), name, name)

    def test_share_and_drop_paths(self):
        root = Path(__file__).resolve().parents[1]
        public = PACK["manifest"](root)
        for path in ["offline.js", "share/store-mat.html", "downloads/calendar.ics"]:
            self.assertEqual(public.get(path), path)
        shares = sorted(name for name in public if name.startswith("share/") and name.endswith(".html"))
        daily = sorted(name for name in shares if name.startswith("share/v2/"))
        self.assertTrue(daily)
        self.assertEqual(daily, sorted("share/v2/today-" + f.stem + ".html"
                                      for f in (root / "data/v2/daily").glob("????-??-??.json")))
        shares = [name for name in shares if name not in daily]
        self.assertEqual(len(shares), 142)
        self.assertEqual(sum(name.startswith("share/store-") for name in shares), 50)
        for slug in ["rules-card", "training-pro", "wallpaper-3", "pcb-ruler", "bib-pocket", "brass-bookmark", "mark-8k"]:
            self.assertIn(f"share/store-{slug}.html", shares)
            self.assertTrue((root / "share" / f"store-{slug}.html").is_file())
        sitemap = ET.parse(root / "sitemap.xml")
        urls = [loc.text for loc in sitemap.findall("./{*}url/{*}loc")]
        site = "https://hlgdw.pages.dev/"
        shares = [name for name in shares if 'content="noindex, follow"' not in (root / name).read_text(encoding='utf8')]
        self.assertEqual(len(shares), 86)
        self.assertIn("share/trace.html", shares)
        self.assertNotIn("share/v1-lab.html", shares)
        self.assertEqual(len(urls), len(shares)+2)
        self.assertCountEqual(urls, [site, site + "rss", *(site + path.removesuffix(".html") for path in shares)])
        for bad in ["draft.js", "downloads/key.txt", "downloads/private.json", "downloads/draft.png",
                    "share/../draft.html", "share/draft.js", "downloads/private/note.pdf", "js/private/notes.js", "assets/test/private.webp"]:
            self.assertIsNone(PACK["PUBLIC"].fullmatch(bad), bad)
        ics = (root / "downloads/calendar.ics").read_bytes()
        self.assertEqual(ics.count(b"BEGIN:VEVENT"), 6)
        self.assertNotIn(b"\n", ics.replace(b"\r\n", b""))

    def test_wallpaper_integrity(self):
        root = Path(__file__).resolve().parents[1]
        check = runpy.run_path(str(root / "scripts/smoke/downloads.py"))["check_wallpaper"]
        png = (root / "downloads/hlgdw-black-8k.png").read_bytes()
        self.assertEqual(check(png), {"width": 7680, "height": 4800})
        with self.assertRaises(ValueError):
            check(png[:-1])
        corrupted = bytearray(png)
        corrupted[corrupted.index(b"IDAT") + 4] ^= 1
        with self.assertRaisesRegex(ValueError, "CRC"):
            check(corrupted)

    def test_single_esm_shell(self):
        page = (Path(__file__).resolve().parents[1] / "index.html").read_text(encoding="utf-8")
        self.assertEqual(page.count("<script"), 3)
        self.assertIn('<script async src="/js/hints.js" fetchpriority="high"></script>', page)
        data = re.findall(r'<script type="application/ld\+json">(.*?)</script>', page)
        self.assertEqual(len(data), 1)
        self.assertEqual(json.loads(data[0])["@type"], "WebSite")
        self.assertEqual(page.count('<script type="module"'), 1)
        self.assertIn('<script type="module" src="/js/main.js"></script>', page)
        self.assertEqual(page.count("<footer"), 1)
        self.assertNotRegex(page, r"(?i)\son[a-z]+\s*=")


class PagesTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.target = self.root / "dist"
        self.inputs = {
            "index.html": "home", "site-data.json": "{}",
            "pages/_worker.js": "export default {}", "pages/_routes.json": "{}",
            "pages/_headers": "/\n  Cache-Control: no-cache\n",
            "assets/logo.png": "logo", "data/store.json": "[]",
        }
        private = ["contacts.json", "poll.json", "discussions-live.json", ".git/config",
                   "scripts/example.py", "data/temp.json", "pages/other.js", "assets/extra.jpg"]
        for name, content in {**self.inputs, **dict.fromkeys(private, "private")}.items():
            (self.root / name).parent.mkdir(exist_ok=True)
            (self.root / name).write_text(content, encoding="utf-8")
        self.server = self.root / "server.py"
        self.server.write_text(
            "raise RuntimeError('backend executed')\n"
            "STATIC_FILES = {'/assets/public.png': ('assets/logo.png', 'image/png'),"
            "'/data/store.json': ('data/store.json', 'application/json')}\n", encoding="utf-8")

    def test_public_routes_and_pages_files_only(self):
        self.target.mkdir()
        self.assertEqual(PACK["build"](self.root, self.target), 7)
        actual = {p.relative_to(self.target).as_posix(): p.read_text(encoding="utf-8")
                  for p in self.target.rglob("*") if p.is_file()}
        self.assertEqual(actual, {"index.html": "home", "site-data.json": "{}",
                                  "_worker.js": "export default {}", "_routes.json": "{}",
                                  "_headers": self.inputs["pages/_headers"],
                                  "assets/public.png": "logo", "data/store.json": "[]"})

    def test_frontend_modules_and_model_notes(self):
        entries = {"js/main.js": "text/javascript", "js/pages/track-lab.js": "text/javascript",
                   "css/base.css": "text/css", "model-notes.json": "application/json"}
        routes = {"/" + name: (name, mime) for name, mime in entries.items()}
        self.server.write_text(f"STATIC_FILES = {routes!r}", encoding="utf-8")
        for name in [*entries, "js/scratch.js", "js/pages/test.js", "css/private.css"]:
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            (self.root / name).write_text(name, encoding="utf-8")
        count = PACK["build"](self.root, self.target)
        self.assertEqual(count, len(entries) + 5)
        actual = {p.relative_to(self.target).as_posix() for p in self.target.rglob("*") if p.is_file()}
        self.assertEqual(actual, set(entries) | {"index.html", "site-data.json", "_worker.js",
                                                "_routes.json", "_headers"})
        for name in entries:
            self.assertEqual((self.target / name).read_text(encoding="utf-8"), name)

    def test_nested_module_without_top_level_module(self):
        name = "js/pages/weekly.js"
        self.server.write_text(f"STATIC_FILES = {{'/{name}': ('{name}', 'text/javascript')}}",
                               encoding="utf-8")
        (self.root / name).parent.mkdir(parents=True)
        (self.root / name).write_bytes(b"export default 1;")
        PACK["build"](self.root, self.target)
        self.assertEqual((self.target / name).read_bytes(), b"export default 1;")
        (self.target / "js/pages/unlisted.js").touch()
        with self.assertRaisesRegex(ValueError, "js/pages/unlisted.js"):
            PACK["verify"](self.target, PACK["manifest"](self.root))

    def test_pages_revalidation_rules(self):
        headers = Path(__file__).resolve().parents[1] / "pages" / "_headers"
        lines = headers.read_text(encoding="utf-8").splitlines()
        for path in ["/", "/index.html", "/js/*", "/css/*", "/model-notes.json",
                     "/data/*", "/assets/product-*"]:
            with self.subTest(path=path):
                self.assertIn(path, lines)
                self.assertEqual(lines[lines.index(path) + 1],
                                 "  Cache-Control: public, max-age=0, must-revalidate")

    def test_no_overwrite(self):
        self.target.mkdir()
        original = self.target / "index.html"
        original.write_bytes(b"keep")
        with self.assertRaisesRegex(ValueError, "empty destination"):
            PACK["build"](self.root, self.target)
        self.assertEqual(original.read_bytes(), b"keep")
        self.assertEqual(list(self.target.iterdir()), [original])

    def test_missing_input_fails_before_writing(self):
        (self.root / "pages/_worker.js").unlink()
        with self.assertRaisesRegex(ValueError, "_worker.js"):
            PACK["build"](self.root, self.target)
        self.assertFalse(self.target.exists())

    def test_disallowed_source_or_route(self):
        for route, name in [("/a.txt", "server.py"), ("/a.txt", "contacts.json"),
                            ("/../a.txt", "a.txt"), ("/a.txt", "scripts/file.txt")]:
            with self.subTest(route=route, name=name):
                self.server.write_text(f"STATIC_FILES = { {route: (name, 'x')}!r}", encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "Unexpected"):
                    PACK["build"](self.root, self.target)
                self.assertFalse(self.target.exists())

    def test_module_paths_do_not_expose_other_scripts_or_records(self):
        for bad in ["scripts/build.js", "pages/_worker.js", "server.js", "js/tool/helper.js",
                    "js/pages/private/test.js", "js/pages/../tool.js", r"js\pages\weekly.js",
                    "js/pages/.test.js", "js/main.js.map", "css/js/other.css", "css/main.js",
                    "poll.json", "discussions-live.json", "model-notes-private.json", "_headers"]:
            for route, source in [("/js/main.js", bad), ("/" + bad, "js/main.js")]:
                with self.subTest(route=route, source=source):
                    routes = {route: (source, "text/javascript")}
                    self.server.write_text(f"STATIC_FILES = {routes!r}", encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, "Unexpected"):
                        PACK["manifest"](self.root)

    def test_detects_unexpected_and_missing_outputs(self):
        PACK["build"](self.root, self.target)
        (self.target / "extra.txt").write_bytes(b"extra")
        (self.target / "data/store.json").unlink()
        with self.assertRaisesRegex(ValueError, "store.json.*extra.txt"):
            PACK["verify"](self.target, PACK["manifest"](self.root))

    def test_real_repository_builds_complete_pages_package(self):
        root = Path(__file__).resolve().parents[1]
        files = PACK["manifest"](root)
        target = self.root / "release"
        count = PACK["build"](root, target)
        self.assertEqual(count, len(files))
        PACK["verify"](target, files)
        for name in ["index.html", "_worker.js", "_routes.json", "_headers", "offline.js",
                     "js/search.js", "js/pages/region.js", "js/pages/track-desk.js", "js/pages/ai-desk.js",
                     "js/pages/trust.js", "downloads/rules-card.pdf", "downloads/training-pro.xlsx",
                     "downloads/wallpaper-3.zip", "assets/product-pcb-ruler.webp",
                     "share/store-brass-bookmark.html", "downloads/hlgdw-black-8k.png",
                     "assets/product-mark-8k.webp", "assets/share-store-mark-8k.jpg", "share/store-mark-8k.html"]:
            self.assertTrue((target / name).is_file(), name)


if __name__ == "__main__":
    unittest.main()
