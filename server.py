#!/usr/bin/env python3
"""WU // SERVER - lightweight personal cyber-lab. Stdlib only, no dependencies."""
import json
import os
import platform
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

START = time.monotonic()
ROOT = Path(__file__).parent
INDEX = (ROOT / "index.html").read_bytes()
MESSAGES = []  # in-memory only; resets when the free instance restarts


def ram_mb():
    try:
        for line in Path("/proc/self/status").read_text().splitlines():
            if line.startswith("VmRSS:"):
                return round(int(line.split()[1]) / 1024, 1)
    except Exception:
        pass
    return None


class Handler(BaseHTTPRequestHandler):
    server_version = "WuServer/1.0"

    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            self._send(200, INDEX, "text/html; charset=utf-8")
        elif self.path == "/api/status":
            data = {
                "status": "online",
                "service": "wu-server",
                "region": "Singapore (SIN)",
                "uptime_seconds": round(time.monotonic() - START, 1),
                "ram_mb": ram_mb(),
                "ram_limit_mb": 512,
                "cpu_limit": "0.1 CPU",
                "runtime": f"Python {platform.python_version()}",
                "messages_received": len(MESSAGES),
                "server_time": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
            }
            self._send(200, json.dumps(data).encode(), "application/json")
        elif self.path == "/api/ping":
            self._send(200, json.dumps({"pong": True, "ts": time.time()}).encode(),
                       "application/json")
        elif self.path == "/favicon.ico":
            self._send(204, b"", "image/x-icon")
        else:
            self._send(404, b'{"error":"not found"}', "application/json")

    def do_POST(self):
        if self.path != "/api/message":
            self._send(404, b'{"error":"not found"}', "application/json")
            return
        try:
            length = min(int(self.headers.get("Content-Length", 0)), 8192)
            data = json.loads(self.rfile.read(length) or b"{}")
            name = str(data.get("name", "")).strip()[:40]
            contact = str(data.get("contact", "")).strip()[:80]
            category = str(data.get("category", "其他")).strip()[:20]
            message = str(data.get("message", "")).strip()[:1000]
            if not name or not message:
                raise ValueError("name and message are required")
            if category not in ("技术交流", "合作", "其他"):
                category = "其他"
            MESSAGES.append({
                "id": len(MESSAGES) + 1, "name": name, "contact": contact,
                "category": category, "message": message,
                "at": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
            })
            body = json.dumps({"ok": True, "id": MESSAGES[-1]["id"],
                               "total": len(MESSAGES)}).encode()
            self._send(201, body, "application/json")
        except Exception as exc:
            body = json.dumps({"ok": False, "error": str(exc)}).encode()
            self._send(400, body, "application/json")

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "10000"))
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
