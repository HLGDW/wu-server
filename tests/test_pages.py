"""Pages packaging tests use a small, isolated server tree."""
from pathlib import Path
import runpy
import tempfile
import unittest

PACK = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts" / "build-pages.py"))


class PagesTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.target = self.root / "dist"
        self.inputs = {
            "index.html": "home", "site-data.json": "{}",
            "pages/_worker.js": "export default {}", "pages/_routes.json": "{}",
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
        self.assertEqual(PACK["build"](self.root, self.target), 6)
        actual = {p.relative_to(self.target).as_posix(): p.read_text(encoding="utf-8")
                  for p in self.target.rglob("*") if p.is_file()}
        self.assertEqual(actual, {"index.html": "home", "site-data.json": "{}",
                                  "_worker.js": "export default {}", "_routes.json": "{}",
                                  "assets/public.png": "logo", "data/store.json": "[]"})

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

    def test_detects_unexpected_and_missing_outputs(self):
        PACK["build"](self.root, self.target)
        (self.target / "extra.txt").write_bytes(b"extra")
        (self.target / "data/store.json").unlink()
        with self.assertRaisesRegex(ValueError, "store.json.*extra.txt"):
            PACK["verify"](self.target, PACK["manifest"](self.root))


if __name__ == "__main__":
    unittest.main()
