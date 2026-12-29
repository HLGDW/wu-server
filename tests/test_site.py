"""运行 python -m unittest discover -s tests。只在本机临时目录写入，不转发邮件。"""
from concurrent.futures import ThreadPoolExecutor
import json
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

import server


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.worker = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.worker.join()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        patches = patch.multiple(server, CONTACTS_FILE=root / "contacts.json",
                                 POLL_FILE=root / "poll.json", DISC_FILE=root / "wall.json",
                                 forward_to_email=lambda entry: None)
        patches.start()
        self.addCleanup(patches.stop)
        server._hits.clear()

    def request(self, path, data=None, method="GET"):
        conn = HTTPConnection(*self.httpd.server_address, timeout=5)
        try:
            body = None if data is None else json.dumps(data).encode()
            conn.request(method if data is None else "POST", path, body,
                         {"Content-Type": "application/json"})
            response = conn.getresponse()
            return response.status, response.headers, response.read()
        finally:
            conn.close()

    def api(self, path, data=None, expected=200):
        status, _, body = self.request("/api/" + path, data)
        self.assertEqual(status, expected, body)
        return json.loads(body)

    def test_linked_files(self):
        for path, mime in [("/rss.html", "text/html"), ("/rss.xml", "application/rss+xml"),
                           ("/rss-style.xsl", "application/xml"),
                           ("/assets/qr-wechat-clean.png", "image/png"),
                           ("/assets/qr-alipay-clean.png", "image/png")]:
            with self.subTest(path=path):
                status, headers, body = self.request(path)
                self.assertEqual(status, 200)
                self.assertEqual(headers.get_content_type(), mime)
                self.assertEqual(body, (server.ROOT / path[1:]).read_bytes())
                status, headers, body = self.request(path, method="HEAD")
                self.assertEqual((status, body), (200, b""))
                self.assertGreater(int(headers["Content-Length"]), 0)


    def test_contact_categories_and_validation(self):
        form = {"name": "Local", "email": "test@example.invalid", "message": "本地校验"}
        self.api("contact", {**form, "message": " "}, 400)
        self.api("contact", {**form, "email": "invalid"}, 400)
        self.assertEqual(server.load_contacts(), [])
        result = self.api("contact", {**form, "category": "选题建议"}, 201)
        self.assertEqual(result["id"], 1)
        self.assertEqual(server.load_contacts()[0]["category"], "选题建议")
        self.api("message", {**form, "category": "合作"}, 201)
        self.assertEqual(server.load_contacts()[1]["category"], "项目合作")

    def test_poll_accepts_both_versions_without_counting_suggestions(self):
        self.assertEqual(self.api("poll")["counts"], [0, 0, 0, 0])
        for key, idx in [("option", 0), ("choice", 1), ("choice", 2)]:
            self.assertTrue(self.api("poll", {key: idx})["ok"])
        for choice in [3, -1, None, 0.5, True]:
            self.assertFalse(self.api("poll", {"choice": choice}, 400)["ok"])
        self.assertEqual(self.api("poll")["counts"], [1, 1, 1, 0])

    def test_discussion_and_likes_survive_reload(self):
        entry = {"text": "AI & 田径，很喜欢这个讨论。", "topic": "ai", "nick": "A & B"}
        result = self.api("discussions", entry)
        item = result["items"][0]
        self.assertEqual((item["text"], item["nick"]), (entry["text"], entry["nick"]))
        self.api("discussions", {"like": item["id"]})
        self.api("discussions", {"like": "seed:track:0"})
        wall = self.api("discussions")
        self.assertEqual(len(wall["items"]), 1)
        self.assertEqual(wall["items"][0]["likes"], 1)
        self.assertEqual(wall["seedLikes"], {"seed:track:0": 1})

    def test_discussion_reports_rejections(self):
        self.api("discussions", {"text": " "}, 400)
        self.api("discussions", {"like": "missing"}, 404)
        for i in range(server.RATE_LIMIT):
            self.api("discussions", {"text": f"本机回归 {i}"})
        self.api("discussions", {"text": "频率限制校验"}, 429)
        self.assertEqual(len(self.api("discussions")["items"]), server.RATE_LIMIT)

    def test_previous_discussion_format_is_preserved(self):
        legacy = [{"id": "old", "topic": "track", "text": "A &amp; B", "nick": "A",
                   "likes": 1, "badge": "读者", "date": "2026-12-29"}]
        server.DISC_FILE.write_text(json.dumps(legacy), encoding="utf-8")
        self.assertEqual(self.api("discussions")["items"][0]["text"], "A & B")
        self.api("discussions", {"like": "old"})
        self.api("discussions", {"text": "保留 &amp; 原文"})
        items = self.api("discussions")["items"]
        self.assertEqual(items[0]["likes"], 2)
        self.assertEqual(items[1]["text"], "保留 &amp; 原文")

    def test_concurrent_votes(self):
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda i: self.api("poll", {"choice": i % 3}), range(12)))
        self.assertEqual(self.api("poll")["counts"], [4, 4, 4, 0])

    def test_unreadable_or_invalid_data_is_not_replaced(self):
        form = {"name": "Local", "email": "test@example.invalid", "message": "反馈"}
        cases = [
            (server.CONTACTS_FILE, "status", "contact", form, ["{}", '[{"id":"1"}]']),
            (server.POLL_FILE, "poll", "poll", {"choice": 1}, ["[]", "[0,1,null,0]", "[0,1,2,-1]"]),
            (server.DISC_FILE, "discussions", "discussions", {"text": "观点"},
             ["null", "[null]", '{"items":[],"seedLikes":{"seed:ai:0":false}}']),
        ]
        for file, read, write, body, invalid in cases:
            for raw in ["{", *invalid]:
                with self.subTest(file=file.name, content=raw):
                    file.write_bytes(raw.encode())
                    self.assertFalse(self.api(read, expected=500)["ok"])
                    self.assertFalse(self.api(write, body, 500)["ok"])
                    self.assertEqual(file.read_bytes(), raw.encode())

    def test_io_errors_preserve_the_last_save_and_allow_retry(self):
        form = {"name": "Local", "email": "test@example.invalid", "message": "反馈"}
        cases = [
            (server.CONTACTS_FILE, "contact", form, 201),
            (server.POLL_FILE, "poll", {"choice": 1}, 200),
            (server.DISC_FILE, "discussions", {"text": "观点"}, 200),
        ]
        for file, endpoint, body, status in cases:
            self.api(endpoint, body, status)
            original = file.read_bytes()
            for method in ("read_text", "write_text", "replace"):
                target = file if method == "read_text" else file.with_suffix(".tmp")
                operation = getattr(Path, method)

                def fail_once(path, *args, **kwargs):
                    if path == target:
                        raise OSError("local storage unavailable")
                    return operation(path, *args, **kwargs)

                with self.subTest(file=file.name, method=method):
                    with patch.object(Path, method, fail_once):
                        self.assertFalse(self.api(endpoint, body, 500)["ok"])
                    self.assertEqual(file.read_bytes(), original)
            self.api(endpoint, body, status)
        self.assertEqual([item["id"] for item in server.load_contacts()], [1, 2])
        self.assertEqual(server.load_poll(), [0, 2, 0, 0])
        self.assertEqual(len(server.load_disc()["items"]), 2)
