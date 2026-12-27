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

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "10000"))
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
