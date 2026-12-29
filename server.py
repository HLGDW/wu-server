#!/usr/bin/env python3
"""HLGDW personal site. Python standard library only, no dependencies.

Routes:
  GET  /                index.html
  GET  /site-data.json  editable site data (links, projects, workflow, changelog)
  GET  /favicon.svg, /og.jpg, /studio-desk.jpg, /studio-corner.jpg, /signal.jpg,
  GET  /llms.txt, /robots.txt, /sitemap.xml
  GET  /api/status      live uptime, runtime, memory, message count
  GET  /api/ping        latency probe
  POST /api/contact     contact form (validated, rate limited, stored to JSON)
  POST /api/message     legacy alias of /api/contact

Note: on Render's free tier the filesystem is ephemeral. Contact submissions
are stored in contacts.json next to this file and are lost when the instance
restarts or redeploys. Important messages should also go to the email address
shown on the page.
"""
import json
import os
import platform
import re
import threading
import time
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
import urllib.request

START = time.monotonic()
ROOT = Path(__file__).parent
CONTACTS_FILE = ROOT / "contacts.json"
POLL_FILE = ROOT / "poll.json"
DISC_FILE = ROOT / "discussions-live.json"
MAX_BODY = 16384
MAX_STORED = 500
RATE_LIMIT = 5          # submissions per IP ...
RATE_WINDOW = 600       # ... per 10 minutes
CATEGORIES = ("意见反馈", "加入我们", "技术交流", "项目合作", "其他")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
STATIC_FILES = {
    "/favicon.svg": ("favicon.svg", "image/svg+xml"),
    "/og.jpg": ("og.jpg", "image/jpeg"),
    "/studio-desk.jpg": ("studio-desk.jpg", "image/jpeg"),
    "/studio-corner.jpg": ("studio-corner.jpg", "image/jpeg"),
    "/signal.jpg": ("signal.jpg", "image/jpeg"),
    "/fan-desk.jpg": ("fan-desk.jpg", "image/jpeg"),
    "/fan-corner.jpg": ("fan-corner.jpg", "image/jpeg"),
    "/fan-signal.jpg": ("fan-signal.jpg", "image/jpeg"),
    "/track-stadium.jpg": ("track-stadium.jpg", "image/jpeg"),
    "/track-start.jpg": ("track-start.jpg", "image/jpeg"),
    "/track-relay.jpg": ("track-relay.jpg", "image/jpeg"),
    "/ai-chip.jpg": ("ai-chip.jpg", "image/jpeg"),
    "/ai-desk.jpg": ("ai-desk.jpg", "image/jpeg"),
    "/su-bingtian.jpg": ("su-bingtian.jpg", "image/jpeg"),
    "/logo.png": ("logo.png", "image/png"),
    "/favicon.png": ("favicon.png", "image/png"),
    "/hero-start.jpg": ("hero-start.jpg", "image/jpeg"),
    "/hero-finish.jpg": ("hero-finish.jpg", "image/jpeg"),
    "/hero-ai2.jpg": ("hero-ai2.jpg", "image/jpeg"),
    "/city-nanjing.jpg": ("city-nanjing.jpg", "image/jpeg"),
    "/city-hangzhou.jpg": ("city-hangzhou.jpg", "image/jpeg"),
    "/ai-time.jpg": ("ai-time.jpg", "image/jpeg"),
    "/join-track.jpg": ("join-track.jpg", "image/jpeg"),
    "/join-ai.jpg": ("join-ai.jpg", "image/jpeg"),
    "/join-both.jpg": ("join-both.jpg", "image/jpeg"),
    "/hero-stadium.jpg": ("hero-stadium.jpg", "image/jpeg"),
    "/hero-sprint.jpg": ("hero-sprint.jpg", "image/jpeg"),
    "/hero-ai.jpg": ("hero-ai.jpg", "image/jpeg"),
    "/hero-city.jpg": ("hero-city.jpg", "image/jpeg"),
    "/hero-relay.jpg": ("hero-relay.jpg", "image/jpeg"),
    "/data/llm-top20.json": ("data/llm-top20.json", "application/json; charset=utf-8"),
    "/data/changelog.json": ("data/changelog.json", "application/json; charset=utf-8"),
    "/rss.html": ("rss.html", "text/html; charset=utf-8"),
    "/rss-style.xsl": ("rss-style.xsl", "application/xml; charset=utf-8"),
    "/rss.xml": ("rss.xml", "application/rss+xml; charset=utf-8"),
    "/data/field-notes.json": ("data/field-notes.json", "application/json; charset=utf-8"),
    "/data/discussions.json": ("data/discussions.json", "application/json; charset=utf-8"),
    "/assets/hlgdw-logo-transparent.png": ("assets/hlgdw-logo-transparent.png", "image/png"),
    "/data/labs.json": ("data/labs.json", "application/json"),
    "/data/store.json": ("data/store.json", "application/json"),
    "/data/sponsors.json": ("data/sponsors.json", "application/json"),
    "/assets/qr-wechat.png": ("assets/qr-wechat.png", "image/png"),
    "/assets/qr-wechat-clean.png": ("assets/qr-wechat-clean.png", "image/png"),
    "/assets/qr-alipay-clean.png": ("assets/qr-alipay-clean.png", "image/png"),
    "/assets/qr-alipay.png": ("assets/qr-alipay.png", "image/png"),
    "/chen-yujie.jpg": ("chen-yujie.jpg", "image/jpeg"),
    "/yan-ziyi.jpg": ("yan-ziyi.jpg", "image/jpeg"),
    "/llms.txt": ("llms.txt", "text/plain; charset=utf-8"),
    "/robots.txt": ("robots.txt", "text/plain; charset=utf-8"),
    "/sitemap.xml": ("sitemap.xml", "application/xml; charset=utf-8"),
}

_lock = threading.Lock()
_hits = defaultdict(deque)


def ram_mb():
    try:
        for line in Path("/proc/self/status").read_text().splitlines():
            if line.startswith("VmRSS:"):
                return round(int(line.split()[1]) / 1024, 1)
    except Exception:
        pass
    return None


def load_contacts():
    try:
        data = json.loads(CONTACTS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def store_contact(entry):
    with _lock:
        items = load_contacts()
        entry["id"] = (items[-1]["id"] + 1) if items else 1
        items.append(entry)
        items = items[-MAX_STORED:]
        tmp = CONTACTS_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(items, ensure_ascii=False, indent=1),
                       encoding="utf-8")
        tmp.replace(CONTACTS_FILE)
        return entry["id"], len(items)


OWNER_EMAIL = "2899265225@qq.com"


def forward_to_email(entry):
    """把留言转发到站长邮箱（FormSubmit 免费转发，无需注册/绑卡）。
    首次提交会触发一封激活邮件，站长点确认后后续留言自动送达。"""
    try:
        payload = json.dumps({
            "name": entry["name"],
            "email": entry["email"],
            "_subject": f"HLGDW 网站新留言 · {entry['category']} · {entry['name']}",
            "类型": entry["category"],
            "留言": entry["message"],
            "时间": entry["at"],
            "_template": "table",
        }, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            f"https://formsubmit.co/ajax/{OWNER_EMAIL}",
            data=payload,
            headers={"Content-Type": "application/json",
                     "Accept": "application/json",
                     "User-Agent": "HLGDW-site/1.0"})
        urllib.request.urlopen(req, timeout=15).read()
    except Exception:
        pass


def load_poll():
    try:
        d = json.loads(POLL_FILE.read_text(encoding="utf-8"))
        return d if isinstance(d, list) and len(d) == 4 else [0, 0, 0, 0]
    except Exception:
        return [0, 0, 0, 0]


def save_poll(counts):
    tmp = POLL_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(counts), encoding="utf-8")
    tmp.replace(POLL_FILE)


def load_disc():
    try:
        d = json.loads(DISC_FILE.read_text(encoding="utf-8"))
        return d if isinstance(d, list) else []
    except Exception:
        return []


def save_disc(items):
    tmp = DISC_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
    tmp.replace(DISC_FILE)


def rate_limited(ip):
    now = time.monotonic()
    with _lock:
        q = _hits[ip]
        while q and now - q[0] > RATE_WINDOW:
            q.popleft()
        if len(q) >= RATE_LIMIT:
            return True
        q.append(now)
        return False


class Handler(BaseHTTPRequestHandler):
    server_version = "HLGDW/2.0"

    def _send(self, code, body, ctype, head=False, cache="no-store"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline'; "
            "font-src 'self'; img-src 'self' data:; "
            "connect-src 'self'; base-uri 'self'; form-action 'self'")
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def _json(self, code, obj, head=False):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode(),
                   "application/json; charset=utf-8", head=head)

    def _file(self, name, ctype, head=False):
        try:
            body = (ROOT / name).read_bytes()
        except OSError:
            self._json(404, {"ok": False, "error": "not found"}, head=head)
            return
        cache = ("public, max-age=86400" if ctype.startswith("image/")
                 else "no-store")
        self._send(200, body, ctype, head=head, cache=cache)

    def _route_get(self, head=False):
        if urlparse(self.path).path == "/api/discussions":
            self._json(200, {"ok": True, "items": load_disc()}, head)
            return
        if urlparse(self.path).path == "/api/poll":
            self._json(200, {"ok": True, "counts": load_poll()}, head)
            return
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            self._file("index.html", "text/html; charset=utf-8", head)
        elif path == "/site-data.json":
            self._file("site-data.json", "application/json; charset=utf-8", head)
        elif path in STATIC_FILES:
            name, ctype = STATIC_FILES[path]
            self._file(name, ctype, head)
        elif path == "/api/status":
            self._json(200, {
                "status": "online",
                "service": "wu-server",
                "region": "Singapore (SIN)",
                "uptime_seconds": round(time.monotonic() - START, 1),
                "ram_mb": ram_mb(),
                "ram_limit_mb": 512,
                "cpu_limit": "0.1 CPU",
                "runtime": f"Python {platform.python_version()}",
                "messages_received": len(load_contacts()),
                "server_time": time.strftime("%Y-%m-%d %H:%M:%S UTC",
                                             time.gmtime()),
            }, head=head)
        elif path == "/api/ping":
            self._json(200, {"pong": True, "ts": time.time()}, head=head)
        elif path == "/favicon.ico":
            self._file("favicon.svg", "image/svg+xml", head)
        else:
            self._json(404, {"ok": False, "error": "not found"}, head=head)

    def do_GET(self):
        self._route_get()

    def do_HEAD(self):
        self._route_get(head=True)

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/discussions":
            import html as _html, time as _time
            try:
                length = int(self.headers.get("Content-Length", 0))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception:
                data = {}
            limited = rate_limited(self.client_address[0]) if not data.get("like") else False
            with _lock:
                items = load_disc()
                if data.get("like"):
                    for it in items:
                        if it.get("id") == data["like"]:
                            it["likes"] = it.get("likes", 0) + 1
                else:
                    text = _html.escape(str(data.get("text", "")).strip()[:240])
                    if len(text) >= 2 and not limited:
                        items.append({
                            "id": str(data.get("id") or int(_time.time() * 1000))[:20],
                            "topic": str(data.get("topic", "track"))[:20],
                            "nick": _html.escape(str(data.get("nick") or "匿名读者")[:20]),
                            "badge": _html.escape(str(data.get("badge", "读者"))[:10]),
                            "text": text, "date": time.strftime("%Y-%m-%d"), "likes": 0})
                        items = items[-200:]
                save_disc(items)
            self._json(200, {"ok": True, "items": items})
            return
        if path == "/api/poll":
            try:
                length = int(self.headers.get("Content-Length", 0))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                choice = int(data.get("choice", -1))
            except Exception:
                choice = -1
            with _lock:
                counts = load_poll()
                if 0 <= choice < 3:
                    counts[choice] += 1
                    save_poll(counts)
            self._json(200, {"ok": True, "counts": counts})
            return
        if path not in ("/api/contact", "/api/message"):
            self._json(404, {"ok": False, "error": "not found"})
            return
        ip = (self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
              or self.client_address[0])
        if rate_limited(ip):
            self._json(429, {"ok": False,
                             "error": "提交太频繁，请稍后再试。"})
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self._json(400, {"ok": False, "error": "请求内容无效。"})
            return
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError
        except Exception:
            self._json(400, {"ok": False, "error": "请求内容无效。"})
            return

        name = str(data.get("name", "")).strip()[:40]
        email = str(data.get("email", data.get("contact", ""))).strip()[:80]
        category = str(data.get("category", "其他")).strip()
        message = str(data.get("message", "")).strip()[:2000]
        if category == "合作":  # legacy form value
            category = "项目合作"
        if category not in CATEGORIES:
            category = "其他"
        if not name:
            self._json(400, {"ok": False, "error": "请填写称呼。"})
            return
        if not EMAIL_RE.match(email):
            self._json(400, {"ok": False, "error": "请填写有效的邮箱。"})
            return
        if not message:
            self._json(400, {"ok": False, "error": "请填写留言内容。"})
            return

        entry = {
            "name": name,
            "email": email,
            "category": category,
            "message": message,
            "at": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
        }
        try:
            entry_id, total = store_contact(entry)
        except OSError:
            self._json(500, {"ok": False,
                             "error": "保存失败，请改用邮箱联系。"})
            return
        threading.Thread(target=forward_to_email, args=(entry,),
                         daemon=True).start()
        self._json(201, {"ok": True, "id": entry_id, "total": total})

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "10000"))
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
