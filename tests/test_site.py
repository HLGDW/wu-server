"""运行 python -m unittest discover -s tests。只在本机临时目录写入，不转发邮件。"""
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
