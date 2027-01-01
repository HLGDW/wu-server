#!/usr/bin/env python3
"""HLGDW personal site. Python standard library only, no dependencies.

Routes:
  GET  /                index.html
  GET  /site-data.json  editable site data (links, projects, workflow, changelog)
  GET  /favicon.svg, /og.jpg, /studio-desk.jpg, /studio-corner.jpg, /signal.jpg,
  GET  /llms.txt, /robots.txt, /sitemap.xml
  GET  /api/status      live uptime, runtime, memory, message count
  GET  /api/ping        latency probe
  GET/POST /api/poll         weekly topic votes
  GET/POST /api/discussions  public discussion and likes
  POST /api/contact     contact form (validated, rate limited, stored to JSON)
  POST /api/message     legacy alias of /api/contact

Note: on Render's free tier the filesystem is ephemeral. Contact submissions
are stored in contacts.json next to this file and are lost when the instance
restarts or redeploys. Important messages should also go to the email address
shown on the page.
"""
import html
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
CATEGORIES = ("意见反馈", "加入我们", "技术交流", "项目合作", "其他",
              "选题建议", "工具投稿", "加入共创", "商业合作")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
STATIC_FILES = {
    # BEGIN CURRENT
    "/assets/share-trace-deepseek-paper.jpg": ("assets/share-trace-deepseek-paper.jpg", "image/jpeg"),
    "/assets/share-trace-deepseek.jpg": ("assets/share-trace-deepseek.jpg", "image/jpeg"),
    "/assets/share-trace-paris-100m.jpg": ("assets/share-trace-paris-100m.jpg", "image/jpeg"),
    "/assets/share-trace-paris-40m.jpg": ("assets/share-trace-paris-40m.jpg", "image/jpeg"),
    "/assets/share-trace-paris-90m.jpg": ("assets/share-trace-paris-90m.jpg", "image/jpeg"),
    "/assets/share-trace-paris.jpg": ("assets/share-trace-paris.jpg", "image/jpeg"),
    "/assets/share-trace.jpg": ("assets/share-trace.jpg", "image/jpeg"),
    "/assets/v2/posters/prints/ai-brief-tall.png": ("assets/v2/posters/prints/ai-brief-tall.png", "image/png"),
    "/assets/v2/posters/prints/ai-brief-wide.png": ("assets/v2/posters/prints/ai-brief-wide.png", "image/png"),
    "/assets/v2/posters/prints/beijing-2027-tall.png": ("assets/v2/posters/prints/beijing-2027-tall.png", "image/png"),
    "/assets/v2/posters/prints/beijing-2027-wide.png": ("assets/v2/posters/prints/beijing-2027-wide.png", "image/png"),
    "/assets/v2/posters/prints/berlin-record-tall.png": ("assets/v2/posters/prints/berlin-record-tall.png", "image/png"),
    "/assets/v2/posters/prints/berlin-record-wide.png": ("assets/v2/posters/prints/berlin-record-wide.png", "image/png"),
    "/assets/v2/posters/prints/calendar-tall.png": ("assets/v2/posters/prints/calendar-tall.png", "image/png"),
    "/assets/v2/posters/prints/calendar-wide.png": ("assets/v2/posters/prints/calendar-wide.png", "image/png"),
    "/assets/v2/posters/prints/collection-tall.png": ("assets/v2/posters/prints/collection-tall.png", "image/png"),
    "/assets/v2/posters/prints/collection-wide.png": ("assets/v2/posters/prints/collection-wide.png", "image/png"),
    "/assets/v2/posters/prints/direction-tall.png": ("assets/v2/posters/prints/direction-tall.png", "image/png"),
    "/assets/v2/posters/prints/direction-wide.png": ("assets/v2/posters/prints/direction-wide.png", "image/png"),
    "/assets/v2/posters/prints/fast-feed-tall.png": ("assets/v2/posters/prints/fast-feed-tall.png", "image/png"),
    "/assets/v2/posters/prints/fast-feed-wide.png": ("assets/v2/posters/prints/fast-feed-wide.png", "image/png"),
    "/assets/v2/posters/prints/grid-tall.png": ("assets/v2/posters/prints/grid-tall.png", "image/png"),
    "/assets/v2/posters/prints/grid-wide.png": ("assets/v2/posters/prints/grid-wide.png", "image/png"),
    "/assets/v2/posters/prints/interval-tall.png": ("assets/v2/posters/prints/interval-tall.png", "image/png"),
    "/assets/v2/posters/prints/interval-wide.png": ("assets/v2/posters/prints/interval-wide.png", "image/png"),
    "/assets/v2/posters/prints/issue-one-tall.png": ("assets/v2/posters/prints/issue-one-tall.png", "image/png"),
    "/assets/v2/posters/prints/issue-one-wide.png": ("assets/v2/posters/prints/issue-one-wide.png", "image/png"),
    "/assets/v2/posters/prints/lane-five-tall.png": ("assets/v2/posters/prints/lane-five-tall.png", "image/png"),
    "/assets/v2/posters/prints/lane-five-wide.png": ("assets/v2/posters/prints/lane-five-wide.png", "image/png"),
    "/assets/v2/posters/prints/meridian-tall.png": ("assets/v2/posters/prints/meridian-tall.png", "image/png"),
    "/assets/v2/posters/prints/meridian-wide.png": ("assets/v2/posters/prints/meridian-wide.png", "image/png"),
    "/assets/v2/posters/prints/model-files-tall.png": ("assets/v2/posters/prints/model-files-tall.png", "image/png"),
    "/assets/v2/posters/prints/model-files-wide.png": ("assets/v2/posters/prints/model-files-wide.png", "image/png"),
    "/assets/v2/posters/prints/model-watch-tall.png": ("assets/v2/posters/prints/model-watch-tall.png", "image/png"),
    "/assets/v2/posters/prints/model-watch-wide.png": ("assets/v2/posters/prints/model-watch-wide.png", "image/png"),
    "/assets/v2/posters/prints/momentum-tall.png": ("assets/v2/posters/prints/momentum-tall.png", "image/png"),
    "/assets/v2/posters/prints/momentum-wide.png": ("assets/v2/posters/prints/momentum-wide.png", "image/png"),
    "/assets/v2/posters/prints/overnight-tall.png": ("assets/v2/posters/prints/overnight-tall.png", "image/png"),
    "/assets/v2/posters/prints/overnight-wide.png": ("assets/v2/posters/prints/overnight-wide.png", "image/png"),
    "/assets/v2/posters/prints/rank-change-tall.png": ("assets/v2/posters/prints/rank-change-tall.png", "image/png"),
    "/assets/v2/posters/prints/rank-change-wide.png": ("assets/v2/posters/prints/rank-change-wide.png", "image/png"),
    "/assets/v2/posters/prints/reaction-tall.png": ("assets/v2/posters/prints/reaction-tall.png", "image/png"),
    "/assets/v2/posters/prints/reaction-wide.png": ("assets/v2/posters/prints/reaction-wide.png", "image/png"),
    "/assets/v2/posters/prints/relay-tall.png": ("assets/v2/posters/prints/relay-tall.png", "image/png"),
    "/assets/v2/posters/prints/relay-wide.png": ("assets/v2/posters/prints/relay-wide.png", "image/png"),
    "/assets/v2/posters/prints/second-look-tall.png": ("assets/v2/posters/prints/second-look-tall.png", "image/png"),
    "/assets/v2/posters/prints/second-look-wide.png": ("assets/v2/posters/prints/second-look-wide.png", "image/png"),
    "/assets/v2/posters/prints/shift-tall.png": ("assets/v2/posters/prints/shift-tall.png", "image/png"),
    "/assets/v2/posters/prints/shift-wide.png": ("assets/v2/posters/prints/shift-wide.png", "image/png"),
    "/assets/v2/posters/prints/signal-tall.png": ("assets/v2/posters/prints/signal-tall.png", "image/png"),
    "/assets/v2/posters/prints/signal-wide.png": ("assets/v2/posters/prints/signal-wide.png", "image/png"),
    "/assets/v2/posters/prints/sprint-tall.png": ("assets/v2/posters/prints/sprint-tall.png", "image/png"),
    "/assets/v2/posters/prints/sprint-wide.png": ("assets/v2/posters/prints/sprint-wide.png", "image/png"),
    "/assets/v2/posters/prints/the-darkroom-tall.png": ("assets/v2/posters/prints/the-darkroom-tall.png", "image/png"),
    "/assets/v2/posters/prints/the-darkroom-wide.png": ("assets/v2/posters/prints/the-darkroom-wide.png", "image/png"),
    "/assets/v2/posters/prints/the-talk-tall.png": ("assets/v2/posters/prints/the-talk-tall.png", "image/png"),
    "/assets/v2/posters/prints/the-talk-wide.png": ("assets/v2/posters/prints/the-talk-wide.png", "image/png"),
    "/assets/v2/posters/prints/today-plate-tall.png": ("assets/v2/posters/prints/today-plate-tall.png", "image/png"),
    "/assets/v2/posters/prints/today-plate-wide.png": ("assets/v2/posters/prints/today-plate-wide.png", "image/png"),
    "/assets/v2/posters/prints/track-lab-tall.png": ("assets/v2/posters/prints/track-lab-tall.png", "image/png"),
    "/assets/v2/posters/prints/track-lab-wide.png": ("assets/v2/posters/prints/track-lab-wide.png", "image/png"),
    "/assets/v2/posters/prints/up-next-tall.png": ("assets/v2/posters/prints/up-next-tall.png", "image/png"),
    "/assets/v2/posters/prints/up-next-wide.png": ("assets/v2/posters/prints/up-next-wide.png", "image/png"),
    "/assets/v2/posters/prints/workshop-tall.png": ("assets/v2/posters/prints/workshop-tall.png", "image/png"),
    "/assets/v2/posters/prints/workshop-wide.png": ("assets/v2/posters/prints/workshop-wide.png", "image/png"),
    "/assets/v2/posters/prints/yearbook-tall.png": ("assets/v2/posters/prints/yearbook-tall.png", "image/png"),
    "/assets/v2/posters/prints/yearbook-wide.png": ("assets/v2/posters/prints/yearbook-wide.png", "image/png"),
    "/css/v2/current.css": ("css/v2/current.css", "text/css; charset=utf-8"),
    "/css/v2/edition.css": ("css/v2/edition.css", "text/css; charset=utf-8"),
    "/css/v2/rail.css": ("css/v2/rail.css", "text/css; charset=utf-8"),
    "/css/v2/signal.css": ("css/v2/signal.css", "text/css; charset=utf-8"),
    "/css/v2/track.css": ("css/v2/track.css", "text/css; charset=utf-8"),
    "/css/x/download.css": ("css/x/download.css", "text/css; charset=utf-8"),
    "/css/x/goods.css": ("css/x/goods.css", "text/css; charset=utf-8"),
    "/css/x/share.css": ("css/x/share.css", "text/css; charset=utf-8"),
    "/css/x/trace.css": ("css/x/trace.css", "text/css; charset=utf-8"),
    "/data/v2/daily/2027-01-01.json": ("data/v2/daily/2027-01-01.json", "application/json; charset=utf-8"),
    "/data/v2/daily/index.json": ("data/v2/daily/index.json", "application/json; charset=utf-8"),
    "/data/v2/daily/latest.json": ("data/v2/daily/latest.json", "application/json; charset=utf-8"),
    "/data/v2/posters/posters.json": ("data/v2/posters/posters.json", "application/json; charset=utf-8"),
    "/data/x/goods/catalogue.json": ("data/x/goods/catalogue.json", "application/json; charset=utf-8"),
    "/data/x/rankings/history.json": ("data/x/rankings/history.json", "application/json; charset=utf-8"),
    "/data/x/signal/calendar.json": ("data/x/signal/calendar.json", "application/json; charset=utf-8"),
    "/data/x/signal/companies.json": ("data/x/signal/companies.json", "application/json; charset=utf-8"),
    "/data/x/signal/concepts.json": ("data/x/signal/concepts.json", "application/json; charset=utf-8"),
    "/data/x/signal/links.json": ("data/x/signal/links.json", "application/json; charset=utf-8"),
    "/data/x/signal/models.json": ("data/x/signal/models.json", "application/json; charset=utf-8"),
    "/data/x/signal/people.json": ("data/x/signal/people.json", "application/json; charset=utf-8"),
    "/data/x/traces/deepseek.json": ("data/x/traces/deepseek.json", "application/json; charset=utf-8"),
    "/data/x/traces/index.json": ("data/x/traces/index.json", "application/json; charset=utf-8"),
    "/data/x/traces/paris.json": ("data/x/traces/paris.json", "application/json; charset=utf-8"),
    "/data/x/track/discussions.json": ("data/x/track/discussions.json", "application/json; charset=utf-8"),
    "/js/v2/ai.js": ("js/v2/ai.js", "text/javascript; charset=utf-8"),
    "/js/v2/current.js": ("js/v2/current.js", "text/javascript; charset=utf-8"),
    "/js/v2/edition.js": ("js/v2/edition.js", "text/javascript; charset=utf-8"),
    "/js/v2/edition/print.js": ("js/v2/edition/print.js", "text/javascript; charset=utf-8"),
    "/js/v2/edition/time.js": ("js/v2/edition/time.js", "text/javascript; charset=utf-8"),
    "/js/v2/feed.js": ("js/v2/feed.js", "text/javascript; charset=utf-8"),
    "/js/v2/front.js": ("js/v2/front.js", "text/javascript; charset=utf-8"),
    "/js/v2/ledger.js": ("js/v2/ledger.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/archive.js": ("js/v2/motion/archive.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/brief.js": ("js/v2/motion/brief.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/calendar.js": ("js/v2/motion/calendar.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/discussions.js": ("js/v2/motion/discussions.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/format.js": ("js/v2/motion/format.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/marks.js": ("js/v2/motion/marks.js", "text/javascript; charset=utf-8"),
    "/js/v2/motion/season.js": ("js/v2/motion/season.js", "text/javascript; charset=utf-8"),
    "/js/v2/personal.js": ("js/v2/personal.js", "text/javascript; charset=utf-8"),
    "/js/v2/posters.js": ("js/v2/posters.js", "text/javascript; charset=utf-8"),
    "/js/v2/rail.js": ("js/v2/rail.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/archive.js": ("js/v2/signal/archive.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/context.js": ("js/v2/signal/context.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/desk.js": ("js/v2/signal/desk.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/history.js": ("js/v2/signal/history.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/list.js": ("js/v2/signal/list.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/markets.js": ("js/v2/signal/markets.js", "text/javascript; charset=utf-8"),
    "/js/v2/signal/ui.js": ("js/v2/signal/ui.js", "text/javascript; charset=utf-8"),
    "/js/v2/track.js": ("js/v2/track.js", "text/javascript; charset=utf-8"),
    "/js/x/catalog.js": ("js/x/catalog.js", "text/javascript; charset=utf-8"),
    "/js/x/delta.js": ("js/x/delta.js", "text/javascript; charset=utf-8"),
    "/js/x/download.js": ("js/x/download.js", "text/javascript; charset=utf-8"),
    "/js/x/goods.js": ("js/x/goods.js", "text/javascript; charset=utf-8"),
    "/js/x/share.js": ("js/x/share.js", "text/javascript; charset=utf-8"),
    "/js/x/signal-data.js": ("js/x/signal-data.js", "text/javascript; charset=utf-8"),
    "/js/x/trace-links.js": ("js/x/trace-links.js", "text/javascript; charset=utf-8"),
    "/js/x/trace-model.js": ("js/x/trace-model.js", "text/javascript; charset=utf-8"),
    "/js/x/trace.js": ("js/x/trace.js", "text/javascript; charset=utf-8"),
    "/js/x/visibility.js": ("js/x/visibility.js", "text/javascript; charset=utf-8"),
    "/js/x/world-data.js": ("js/x/world-data.js", "text/javascript; charset=utf-8"),
    "/js/x/world-season.js": ("js/x/world-season.js", "text/javascript; charset=utf-8"),
    "/share/trace-deepseek-paper.html": ("share/trace-deepseek-paper.html", "text/html; charset=utf-8"),
    "/share/trace-deepseek.html": ("share/trace-deepseek.html", "text/html; charset=utf-8"),
    "/share/trace-paris-100m.html": ("share/trace-paris-100m.html", "text/html; charset=utf-8"),
    "/share/trace-paris-40m.html": ("share/trace-paris-40m.html", "text/html; charset=utf-8"),
    "/share/trace-paris-90m.html": ("share/trace-paris-90m.html", "text/html; charset=utf-8"),
    "/share/trace-paris.html": ("share/trace-paris.html", "text/html; charset=utf-8"),
    "/share/trace.html": ("share/trace.html", "text/html; charset=utf-8"),
    "/share/v2/today-2027-01-01.html": ("share/v2/today-2027-01-01.html", "text/html; charset=utf-8"),
    # END CURRENT
    "/assets/share-journal-bolt-958.jpg": ("assets/share-journal-bolt-958.jpg", "image/jpeg"),
    "/assets/share-journal-human-limit.jpg": ("assets/share-journal-human-limit.jpg", "image/jpeg"),
    "/assets/share-journal-photo-finish.jpg": ("assets/share-journal-photo-finish.jpg", "image/jpeg"),
    "/assets/share-v1-arena-baton.jpg": ("assets/share-v1-arena-baton.jpg", "image/jpeg"),
    "/assets/share-v1-arena-race.jpg": ("assets/share-v1-arena-race.jpg", "image/jpeg"),
    "/assets/share-v1-arena.jpg": ("assets/share-v1-arena.jpg", "image/jpeg"),
    "/assets/share-v1-journal.jpg": ("assets/share-v1-journal.jpg", "image/jpeg"),
    "/assets/share-v1-lab-chrono.jpg": ("assets/share-v1-lab-chrono.jpg", "image/jpeg"),
    "/assets/share-v1-lab-intelligence.jpg": ("assets/share-v1-lab-intelligence.jpg", "image/jpeg"),
    "/assets/share-v1-lab-tools.jpg": ("assets/share-v1-lab-tools.jpg", "image/jpeg"),
    "/assets/share-v1-lab.jpg": ("assets/share-v1-lab.jpg", "image/jpeg"),
    "/assets/share-v1-studio-collection.jpg": ("assets/share-v1-studio-collection.jpg", "image/jpeg"),
    "/assets/share-v1-studio-templates.jpg": ("assets/share-v1-studio-templates.jpg", "image/jpeg"),
    "/assets/share-v1-studio.jpg": ("assets/share-v1-studio.jpg", "image/jpeg"),
    "/assets/share-v1-world-cities.jpg": ("assets/share-v1-world-cities.jpg", "image/jpeg"),
    "/assets/share-v1-world.jpg": ("assets/share-v1-world.jpg", "image/jpeg"),
    "/assets/share-v1.jpg": ("assets/share-v1.jpg", "image/jpeg"),
    "/share/journal-bolt-958.html": ("share/journal-bolt-958.html", "text/html; charset=utf-8"),
    "/share/journal-human-limit.html": ("share/journal-human-limit.html", "text/html; charset=utf-8"),
    "/share/journal-photo-finish.html": ("share/journal-photo-finish.html", "text/html; charset=utf-8"),
    "/share/v1-arena-baton.html": ("share/v1-arena-baton.html", "text/html; charset=utf-8"),
    "/share/v1-arena-race.html": ("share/v1-arena-race.html", "text/html; charset=utf-8"),
    "/share/v1-arena.html": ("share/v1-arena.html", "text/html; charset=utf-8"),
    "/share/v1-journal.html": ("share/v1-journal.html", "text/html; charset=utf-8"),
    "/share/v1-lab-chrono.html": ("share/v1-lab-chrono.html", "text/html; charset=utf-8"),
    "/share/v1-lab-intelligence.html": ("share/v1-lab-intelligence.html", "text/html; charset=utf-8"),
    "/share/v1-lab-tools.html": ("share/v1-lab-tools.html", "text/html; charset=utf-8"),
    "/share/v1-lab.html": ("share/v1-lab.html", "text/html; charset=utf-8"),
    "/share/v1-studio-collection.html": ("share/v1-studio-collection.html", "text/html; charset=utf-8"),
    "/share/v1-studio-templates.html": ("share/v1-studio-templates.html", "text/html; charset=utf-8"),
    "/share/v1-studio.html": ("share/v1-studio.html", "text/html; charset=utf-8"),
    "/share/v1-world-cities.html": ("share/v1-world-cities.html", "text/html; charset=utf-8"),
    "/share/v1-world.html": ("share/v1-world.html", "text/html; charset=utf-8"),
    "/share/v1.html": ("share/v1.html", "text/html; charset=utf-8"),
    "/js/pages/collection.js": ("js/pages/collection.js", "text/javascript; charset=utf-8"),
    "/css/collection.css": ("css/collection.css", "text/css; charset=utf-8"),
    "/js/collection.js": ("js/collection.js", "text/javascript; charset=utf-8"),
    "/js/estimates.js": ("js/estimates.js", "text/javascript; charset=utf-8"),
    "/js/pages/arena.js": ("js/pages/arena.js", "text/javascript; charset=utf-8"),
    "/js/pages/intelligence.js": ("js/pages/intelligence.js", "text/javascript; charset=utf-8"),
    "/css/arena.css": ("css/arena.css", "text/css; charset=utf-8"),
    "/css/intelligence.css": ("css/intelligence.css", "text/css; charset=utf-8"),
    "/css/journal.css": ("css/journal.css", "text/css; charset=utf-8"),
    "/css/lab.css": ("css/lab.css", "text/css; charset=utf-8"),
    "/css/world.css": ("css/world.css", "text/css; charset=utf-8"),
    "/js/arena/track.js": ("js/arena/track.js", "text/javascript; charset=utf-8"),
    "/js/local-records.js": ("js/local-records.js", "text/javascript; charset=utf-8"),
    "/js/pages/journal.js": ("js/pages/journal.js", "text/javascript; charset=utf-8"),
    "/js/pages/lab.js": ("js/pages/lab.js", "text/javascript; charset=utf-8"),
    "/js/pages/world.js": ("js/pages/world.js", "text/javascript; charset=utf-8"),
    "/js/arena/engine.js": ("js/arena/engine.js", "text/javascript; charset=utf-8"),
    "/js/data/issue.js": ("js/data/issue.js", "text/javascript; charset=utf-8"),
    "/js/lab/charts.js": ("js/lab/charts.js", "text/javascript; charset=utf-8"),
    "/js/lab/export.js": ("js/lab/export.js", "text/javascript; charset=utf-8"),
    "/js/my/panels.js": ("js/my/panels.js", "text/javascript; charset=utf-8"),
    "/js/pages/my.js": ("js/pages/my.js", "text/javascript; charset=utf-8"),
    "/js/pages/press.js": ("js/pages/press.js", "text/javascript; charset=utf-8"),
    "/js/pages/v1.js": ("js/pages/v1.js", "text/javascript; charset=utf-8"),
    "/js/press/export.js": ("js/press/export.js", "text/javascript; charset=utf-8"),
    "/js/press/output-worker.js": ("js/press/output-worker.js", "text/javascript; charset=utf-8"),
    "/js/reading-progress.js": ("js/reading-progress.js", "text/javascript; charset=utf-8"),
    "/js/world/guides.js": ("js/world/guides.js", "text/javascript; charset=utf-8"),
    "/css/my.css": ("css/my.css", "text/css; charset=utf-8"),
    "/css/press.css": ("css/press.css", "text/css; charset=utf-8"),
    "/css/v1.css": ("css/v1.css", "text/css; charset=utf-8"),
    "/js/arena/baton.js": ("js/arena/baton.js", "text/javascript; charset=utf-8"),
    "/js/arena/data.js": ("js/arena/data.js", "text/javascript; charset=utf-8"),
    "/js/arena/storage.js": ("js/arena/storage.js", "text/javascript; charset=utf-8"),
    "/js/lab/devices.js": ("js/lab/devices.js", "text/javascript; charset=utf-8"),
    "/js/lab/index.js": ("js/lab/index.js", "text/javascript; charset=utf-8"),
    "/js/lab/math.js": ("js/lab/math.js", "text/javascript; charset=utf-8"),
    "/js/my/backup.js": ("js/my/backup.js", "text/javascript; charset=utf-8"),
    "/js/my/schema.js": ("js/my/schema.js", "text/javascript; charset=utf-8"),
    "/js/my/tape.js": ("js/my/tape.js", "text/javascript; charset=utf-8"),
    "/js/press/catalog.js": ("js/press/catalog.js", "text/javascript; charset=utf-8"),
    "/js/press/layout.js": ("js/press/layout.js", "text/javascript; charset=utf-8"),
    "/js/press/model.js": ("js/press/model.js", "text/javascript; charset=utf-8"),
    "/js/world/atlas.js": ("js/world/atlas.js", "text/javascript; charset=utf-8"),
    "/js/world/clock.js": ("js/world/clock.js", "text/javascript; charset=utf-8"),
    "/js/world/land.js": ("js/world/land.js", "text/javascript; charset=utf-8"),
    "/js/world/nodes.js": ("js/world/nodes.js", "text/javascript; charset=utf-8"),
    "/js/data/search-index.js": ("js/data/search-index.js", "text/javascript; charset=utf-8"),
    "/js/hints.js": ("js/hints.js", "text/javascript; charset=utf-8"),
    "/assets/reading-ai-time.webp": ("assets/reading-ai-time.webp", "image/webp"),
    "/assets/reading-hero-start.webp": ("assets/reading-hero-start.webp", "image/webp"),
    "/assets/reading-issue-ai.webp": ("assets/reading-issue-ai.webp", "image/webp"),
    "/assets/reading-issue-time.webp": ("assets/reading-issue-time.webp", "image/webp"),
    "/assets/reading-lead.webp": ("assets/reading-lead.webp", "image/webp"),
    "/assets/reading-su-bingtian.webp": ("assets/reading-su-bingtian.webp", "image/webp"),
    "/js/pages/search.js": ("js/pages/search.js", "text/javascript; charset=utf-8"),
    "/css/search.css": ("css/search.css", "text/css; charset=utf-8"),
    "/js/pages/track-mode.js": ("js/pages/track-mode.js", "text/javascript; charset=utf-8"),
    "/css/track-mode.css": ("css/track-mode.css", "text/css; charset=utf-8"),
    "/assets/store/labs-start.webp": ("assets/store/labs-start.webp", "image/webp"),
    "/js/data/calendar.js": ("js/data/calendar.js", "text/javascript; charset=utf-8"),
    "/assets/store/gallery-detail-badge.webp": ("assets/store/gallery-detail-badge.webp", "image/webp"),
    "/assets/store/gallery-detail-bib-pocket.webp": ("assets/store/gallery-detail-bib-pocket.webp", "image/webp"),
    "/assets/store/gallery-detail-bottle.webp": ("assets/store/gallery-detail-bottle.webp", "image/webp"),
    "/assets/store/gallery-detail-brass-bookmark.webp": ("assets/store/gallery-detail-brass-bookmark.webp", "image/webp"),
    "/assets/store/gallery-detail-cap.webp": ("assets/store/gallery-detail-cap.webp", "image/webp"),
    "/assets/store/gallery-detail-mat.webp": ("assets/store/gallery-detail-mat.webp", "image/webp"),
    "/assets/store/gallery-detail-pcb-ruler.webp": ("assets/store/gallery-detail-pcb-ruler.webp", "image/webp"),
    "/assets/store/gallery-detail-tee.webp": ("assets/store/gallery-detail-tee.webp", "image/webp"),
    "/assets/store/gallery-detail-towel.webp": ("assets/store/gallery-detail-towel.webp", "image/webp"),
    "/assets/store/gallery-preview-handbook-1.webp": ("assets/store/gallery-preview-handbook-1.webp", "image/webp"),
    "/assets/store/gallery-preview-handbook-2.webp": ("assets/store/gallery-preview-handbook-2.webp", "image/webp"),
    "/assets/store/gallery-preview-lab-notes-1.webp": ("assets/store/gallery-preview-lab-notes-1.webp", "image/webp"),
    "/assets/store/gallery-preview-lab-notes-2.webp": ("assets/store/gallery-preview-lab-notes-2.webp", "image/webp"),
    "/assets/store/gallery-preview-posters-2.webp": ("assets/store/gallery-preview-posters-2.webp", "image/webp"),
    "/assets/store/gallery-preview-rules-card-1.webp": ("assets/store/gallery-preview-rules-card-1.webp", "image/webp"),
    "/assets/store/gallery-preview-rules-card-2.webp": ("assets/store/gallery-preview-rules-card-2.webp", "image/webp"),
    "/assets/store/gallery-preview-scores-1.webp": ("assets/store/gallery-preview-scores-1.webp", "image/webp"),
    "/assets/store/gallery-preview-scores-2.webp": ("assets/store/gallery-preview-scores-2.webp", "image/webp"),
    "/assets/store/gallery-preview-slides-2.webp": ("assets/store/gallery-preview-slides-2.webp", "image/webp"),
    "/assets/store/gallery-preview-training-1.webp": ("assets/store/gallery-preview-training-1.webp", "image/webp"),
    "/assets/store/gallery-preview-training-2.webp": ("assets/store/gallery-preview-training-2.webp", "image/webp"),
    "/assets/store/gallery-preview-training-pro-1.webp": ("assets/store/gallery-preview-training-pro-1.webp", "image/webp"),
    "/assets/store/gallery-preview-training-pro-2.webp": ("assets/store/gallery-preview-training-pro-2.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-1.webp": ("assets/store/gallery-preview-wallpaper-1.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-2-1.webp": ("assets/store/gallery-preview-wallpaper-2-1.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-2-2.webp": ("assets/store/gallery-preview-wallpaper-2-2.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-2.webp": ("assets/store/gallery-preview-wallpaper-2.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-3-1.webp": ("assets/store/gallery-preview-wallpaper-3-1.webp", "image/webp"),
    "/assets/store/gallery-preview-wallpaper-3-2.webp": ("assets/store/gallery-preview-wallpaper-3-2.webp", "image/webp"),
    "/js/pages/features.js": ("js/pages/features.js", "text/javascript; charset=utf-8"),
    "/css/features.css": ("css/features.css", "text/css; charset=utf-8"),
    "/assets/share-ai-real-test-rt-android-01.jpg": ("assets/share-ai-real-test-rt-android-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-dsp-01.jpg": ("assets/share-ai-real-test-rt-dsp-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-dsp-02.jpg": ("assets/share-ai-real-test-rt-dsp-02.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-fpga-01.jpg": ("assets/share-ai-real-test-rt-fpga-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-fpga-02.jpg": ("assets/share-ai-real-test-rt-fpga-02.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-sports-01.jpg": ("assets/share-ai-real-test-rt-sports-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-sports-02.jpg": ("assets/share-ai-real-test-rt-sports-02.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-verilog-01.jpg": ("assets/share-ai-real-test-rt-verilog-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-verilog-02.jpg": ("assets/share-ai-real-test-rt-verilog-02.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-verilog-03.jpg": ("assets/share-ai-real-test-rt-verilog-03.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-zhdoc-01.jpg": ("assets/share-ai-real-test-rt-zhdoc-01.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-rt-zhdoc-02.jpg": ("assets/share-ai-real-test-rt-zhdoc-02.jpg", "image/jpeg"),
    "/assets/share-ai-real-test-v0-1.jpg": ("assets/share-ai-real-test-v0-1.jpg", "image/jpeg"),
    "/assets/share-athletes-chen-yujie.jpg": ("assets/share-athletes-chen-yujie.jpg", "image/jpeg"),
    "/assets/share-athletes-su-bingtian.jpg": ("assets/share-athletes-su-bingtian.jpg", "image/jpeg"),
    "/assets/share-athletes-usain-bolt.jpg": ("assets/share-athletes-usain-bolt.jpg", "image/jpeg"),
    "/assets/share-athletes-xie-zhenye.jpg": ("assets/share-athletes-xie-zhenye.jpg", "image/jpeg"),
    "/assets/share-athletes-yan-ziyi.jpg": ("assets/share-athletes-yan-ziyi.jpg", "image/jpeg"),
    "/assets/share-features-bolt-958.jpg": ("assets/share-features-bolt-958.jpg", "image/jpeg"),
    "/assets/share-features-photo-finish.jpg": ("assets/share-features-photo-finish.jpg", "image/jpeg"),
    "/assets/share-features-record-gap.jpg": ("assets/share-features-record-gap.jpg", "image/jpeg"),
    "/assets/share-features-su-60.jpg": ("assets/share-features-su-60.jpg", "image/jpeg"),
    "/assets/share-features-two-tracks.jpg": ("assets/share-features-two-tracks.jpg", "image/jpeg"),
    "/assets/share-features-verilog-carry.jpg": ("assets/share-features-verilog-carry.jpg", "image/jpeg"),
    "/assets/share-meets-diamond-league-final-zurich-2027.jpg": ("assets/share-meets-diamond-league-final-zurich-2027.jpg", "image/jpeg"),
    "/assets/share-meets-doha-diamond-league-2027.jpg": ("assets/share-meets-doha-diamond-league-2027.jpg", "image/jpeg"),
    "/assets/share-meets-london-diamond-league-2027.jpg": ("assets/share-meets-london-diamond-league-2027.jpg", "image/jpeg"),
    "/assets/share-meets-shanghai-keqiao-diamond-league-2027.jpg": ("assets/share-meets-shanghai-keqiao-diamond-league-2027.jpg", "image/jpeg"),
    "/assets/share-meets-world-athletics-championships-beijing-2027.jpg": ("assets/share-meets-world-athletics-championships-beijing-2027.jpg", "image/jpeg"),
    "/assets/share-meets-xiamen-diamond-league-2027.jpg": ("assets/share-meets-xiamen-diamond-league-2027.jpg", "image/jpeg"),
    "/assets/share-race-lab-duel-su-bingtian.jpg": ("assets/share-race-lab-duel-su-bingtian.jpg", "image/jpeg"),
    "/assets/share-race-lab-duel-usain-bolt.jpg": ("assets/share-race-lab-duel-usain-bolt.jpg", "image/jpeg"),
    "/assets/share-race-lab.jpg": ("assets/share-race-lab.jpg", "image/jpeg"),
    "/assets/share-region-beijing.jpg": ("assets/share-region-beijing.jpg", "image/jpeg"),
    "/assets/share-region-berlin.jpg": ("assets/share-region-berlin.jpg", "image/jpeg"),
    "/assets/share-region-chengdu.jpg": ("assets/share-region-chengdu.jpg", "image/jpeg"),
    "/assets/share-region-eugene.jpg": ("assets/share-region-eugene.jpg", "image/jpeg"),
    "/assets/share-region-fuyang.jpg": ("assets/share-region-fuyang.jpg", "image/jpeg"),
    "/assets/share-region-guangzhou.jpg": ("assets/share-region-guangzhou.jpg", "image/jpeg"),
    "/assets/share-region-hangzhou.jpg": ("assets/share-region-hangzhou.jpg", "image/jpeg"),
    "/assets/share-region-hefei.jpg": ("assets/share-region-hefei.jpg", "image/jpeg"),
    "/assets/share-region-london.jpg": ("assets/share-region-london.jpg", "image/jpeg"),
    "/assets/share-region-shanghai.jpg": ("assets/share-region-shanghai.jpg", "image/jpeg"),
    "/assets/share-region-shenzhen.jpg": ("assets/share-region-shenzhen.jpg", "image/jpeg"),
    "/assets/share-region-tokyo.jpg": ("assets/share-region-tokyo.jpg", "image/jpeg"),
    "/assets/share-store-adc-steps.jpg": ("assets/share-store-adc-steps.jpg", "image/jpeg"),
    "/assets/share-store-ai-budget.jpg": ("assets/share-store-ai-budget.jpg", "image/jpeg"),
    "/assets/share-store-ai-votes.jpg": ("assets/share-store-ai-votes.jpg", "image/jpeg"),
    "/assets/share-store-brief-pack.jpg": ("assets/share-store-brief-pack.jpg", "image/jpeg"),
    "/assets/share-store-city-beijing.jpg": ("assets/share-store-city-beijing.jpg", "image/jpeg"),
    "/assets/share-store-city-berlin.jpg": ("assets/share-store-city-berlin.jpg", "image/jpeg"),
    "/assets/share-store-city-chengdu.jpg": ("assets/share-store-city-chengdu.jpg", "image/jpeg"),
    "/assets/share-store-city-eugene.jpg": ("assets/share-store-city-eugene.jpg", "image/jpeg"),
    "/assets/share-store-city-fuyang.jpg": ("assets/share-store-city-fuyang.jpg", "image/jpeg"),
    "/assets/share-store-city-guangzhou.jpg": ("assets/share-store-city-guangzhou.jpg", "image/jpeg"),
    "/assets/share-store-city-hangzhou.jpg": ("assets/share-store-city-hangzhou.jpg", "image/jpeg"),
    "/assets/share-store-city-hefei.jpg": ("assets/share-store-city-hefei.jpg", "image/jpeg"),
    "/assets/share-store-city-london.jpg": ("assets/share-store-city-london.jpg", "image/jpeg"),
    "/assets/share-store-city-shanghai.jpg": ("assets/share-store-city-shanghai.jpg", "image/jpeg"),
    "/assets/share-store-city-shenzhen.jpg": ("assets/share-store-city-shenzhen.jpg", "image/jpeg"),
    "/assets/share-store-city-tokyo.jpg": ("assets/share-store-city-tokyo.jpg", "image/jpeg"),
    "/assets/share-store-fft-bins.jpg": ("assets/share-store-fft-bins.jpg", "image/jpeg"),
    "/assets/share-store-fixed-point.jpg": ("assets/share-store-fixed-point.jpg", "image/jpeg"),
    "/assets/share-store-lap-watch.jpg": ("assets/share-store-lap-watch.jpg", "image/jpeg"),
    "/assets/share-store-meet-order.jpg": ("assets/share-store-meet-order.jpg", "image/jpeg"),
    "/assets/share-store-pace-band.jpg": ("assets/share-store-pace-band.jpg", "image/jpeg"),
    "/assets/share-store-publish-check.jpg": ("assets/share-store-publish-check.jpg", "image/jpeg"),
    "/assets/share-store-relay-plan.jpg": ("assets/share-store-relay-plan.jpg", "image/jpeg"),
    "/assets/share-store-shot-list.jpg": ("assets/share-store-shot-list.jpg", "image/jpeg"),
    "/assets/share-store-split-board.jpg": ("assets/share-store-split-board.jpg", "image/jpeg"),
    "/assets/share-store-time-block.jpg": ("assets/share-store-time-block.jpg", "image/jpeg"),
    "/assets/share-store-uart-clock.jpg": ("assets/share-store-uart-clock.jpg", "image/jpeg"),
    "/assets/share-template-ai-compare.jpg": ("assets/share-template-ai-compare.jpg", "image/jpeg"),
    "/assets/share-template-ai-model.jpg": ("assets/share-template-ai-model.jpg", "image/jpeg"),
    "/assets/share-template-annual.jpg": ("assets/share-template-annual.jpg", "image/jpeg"),
    "/assets/share-template-article.jpg": ("assets/share-template-article.jpg", "image/jpeg"),
    "/assets/share-template-athlete.jpg": ("assets/share-template-athlete.jpg", "image/jpeg"),
    "/assets/share-template-brand.jpg": ("assets/share-template-brand.jpg", "image/jpeg"),
    "/assets/share-template-city.jpg": ("assets/share-template-city.jpg", "image/jpeg"),
    "/assets/share-template-duel.jpg": ("assets/share-template-duel.jpg", "image/jpeg"),
    "/assets/share-template-meet.jpg": ("assets/share-template-meet.jpg", "image/jpeg"),
    "/assets/share-template-pb.jpg": ("assets/share-template-pb.jpg", "image/jpeg"),
    "/assets/share-template-product.jpg": ("assets/share-template-product.jpg", "image/jpeg"),
    "/assets/share-template-ranking.jpg": ("assets/share-template-ranking.jpg", "image/jpeg"),
    "/assets/share-template-result.jpg": ("assets/share-template-result.jpg", "image/jpeg"),
    "/assets/share-template-training.jpg": ("assets/share-template-training.jpg", "image/jpeg"),
    "/assets/share-template-weekly.jpg": ("assets/share-template-weekly.jpg", "image/jpeg"),
    "/share/ai-real-test-rt-android-01.html": ("share/ai-real-test-rt-android-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-dsp-01.html": ("share/ai-real-test-rt-dsp-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-dsp-02.html": ("share/ai-real-test-rt-dsp-02.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-fpga-01.html": ("share/ai-real-test-rt-fpga-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-fpga-02.html": ("share/ai-real-test-rt-fpga-02.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-sports-01.html": ("share/ai-real-test-rt-sports-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-sports-02.html": ("share/ai-real-test-rt-sports-02.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-verilog-01.html": ("share/ai-real-test-rt-verilog-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-verilog-02.html": ("share/ai-real-test-rt-verilog-02.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-verilog-03.html": ("share/ai-real-test-rt-verilog-03.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-zhdoc-01.html": ("share/ai-real-test-rt-zhdoc-01.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-rt-zhdoc-02.html": ("share/ai-real-test-rt-zhdoc-02.html", "text/html; charset=utf-8"),
    "/share/ai-real-test-v0-1.html": ("share/ai-real-test-v0-1.html", "text/html; charset=utf-8"),
    "/share/athletes-chen-yujie.html": ("share/athletes-chen-yujie.html", "text/html; charset=utf-8"),
    "/share/athletes-su-bingtian.html": ("share/athletes-su-bingtian.html", "text/html; charset=utf-8"),
    "/share/athletes-usain-bolt.html": ("share/athletes-usain-bolt.html", "text/html; charset=utf-8"),
    "/share/athletes-xie-zhenye.html": ("share/athletes-xie-zhenye.html", "text/html; charset=utf-8"),
    "/share/athletes-yan-ziyi.html": ("share/athletes-yan-ziyi.html", "text/html; charset=utf-8"),
    "/share/features-bolt-958.html": ("share/features-bolt-958.html", "text/html; charset=utf-8"),
    "/share/features-photo-finish.html": ("share/features-photo-finish.html", "text/html; charset=utf-8"),
    "/share/features-record-gap.html": ("share/features-record-gap.html", "text/html; charset=utf-8"),
    "/share/features-su-60.html": ("share/features-su-60.html", "text/html; charset=utf-8"),
    "/share/features-two-tracks.html": ("share/features-two-tracks.html", "text/html; charset=utf-8"),
    "/share/features-verilog-carry.html": ("share/features-verilog-carry.html", "text/html; charset=utf-8"),
    "/share/meets-diamond-league-final-zurich-2027.html": ("share/meets-diamond-league-final-zurich-2027.html", "text/html; charset=utf-8"),
    "/share/meets-doha-diamond-league-2027.html": ("share/meets-doha-diamond-league-2027.html", "text/html; charset=utf-8"),
    "/share/meets-london-diamond-league-2027.html": ("share/meets-london-diamond-league-2027.html", "text/html; charset=utf-8"),
    "/share/meets-shanghai-keqiao-diamond-league-2027.html": ("share/meets-shanghai-keqiao-diamond-league-2027.html", "text/html; charset=utf-8"),
    "/share/meets-world-athletics-championships-beijing-2027.html": ("share/meets-world-athletics-championships-beijing-2027.html", "text/html; charset=utf-8"),
    "/share/meets-xiamen-diamond-league-2027.html": ("share/meets-xiamen-diamond-league-2027.html", "text/html; charset=utf-8"),
    "/share/race-lab-duel-su-bingtian.html": ("share/race-lab-duel-su-bingtian.html", "text/html; charset=utf-8"),
    "/share/race-lab-duel-usain-bolt.html": ("share/race-lab-duel-usain-bolt.html", "text/html; charset=utf-8"),
    "/share/race-lab.html": ("share/race-lab.html", "text/html; charset=utf-8"),
    "/share/region-beijing.html": ("share/region-beijing.html", "text/html; charset=utf-8"),
    "/share/region-berlin.html": ("share/region-berlin.html", "text/html; charset=utf-8"),
    "/share/region-chengdu.html": ("share/region-chengdu.html", "text/html; charset=utf-8"),
    "/share/region-eugene.html": ("share/region-eugene.html", "text/html; charset=utf-8"),
    "/share/region-fuyang.html": ("share/region-fuyang.html", "text/html; charset=utf-8"),
    "/share/region-guangzhou.html": ("share/region-guangzhou.html", "text/html; charset=utf-8"),
    "/share/region-hangzhou.html": ("share/region-hangzhou.html", "text/html; charset=utf-8"),
    "/share/region-hefei.html": ("share/region-hefei.html", "text/html; charset=utf-8"),
    "/share/region-london.html": ("share/region-london.html", "text/html; charset=utf-8"),
    "/share/region-shanghai.html": ("share/region-shanghai.html", "text/html; charset=utf-8"),
    "/share/region-shenzhen.html": ("share/region-shenzhen.html", "text/html; charset=utf-8"),
    "/share/region-tokyo.html": ("share/region-tokyo.html", "text/html; charset=utf-8"),
    "/share/store-adc-steps.html": ("share/store-adc-steps.html", "text/html; charset=utf-8"),
    "/share/store-ai-budget.html": ("share/store-ai-budget.html", "text/html; charset=utf-8"),
    "/share/store-ai-votes.html": ("share/store-ai-votes.html", "text/html; charset=utf-8"),
    "/share/store-brief-pack.html": ("share/store-brief-pack.html", "text/html; charset=utf-8"),
    "/share/store-city-beijing.html": ("share/store-city-beijing.html", "text/html; charset=utf-8"),
    "/share/store-city-berlin.html": ("share/store-city-berlin.html", "text/html; charset=utf-8"),
    "/share/store-city-chengdu.html": ("share/store-city-chengdu.html", "text/html; charset=utf-8"),
    "/share/store-city-eugene.html": ("share/store-city-eugene.html", "text/html; charset=utf-8"),
    "/share/store-city-fuyang.html": ("share/store-city-fuyang.html", "text/html; charset=utf-8"),
    "/share/store-city-guangzhou.html": ("share/store-city-guangzhou.html", "text/html; charset=utf-8"),
    "/share/store-city-hangzhou.html": ("share/store-city-hangzhou.html", "text/html; charset=utf-8"),
    "/share/store-city-hefei.html": ("share/store-city-hefei.html", "text/html; charset=utf-8"),
    "/share/store-city-london.html": ("share/store-city-london.html", "text/html; charset=utf-8"),
    "/share/store-city-shanghai.html": ("share/store-city-shanghai.html", "text/html; charset=utf-8"),
    "/share/store-city-shenzhen.html": ("share/store-city-shenzhen.html", "text/html; charset=utf-8"),
    "/share/store-city-tokyo.html": ("share/store-city-tokyo.html", "text/html; charset=utf-8"),
    "/share/store-fft-bins.html": ("share/store-fft-bins.html", "text/html; charset=utf-8"),
    "/share/store-fixed-point.html": ("share/store-fixed-point.html", "text/html; charset=utf-8"),
    "/share/store-lap-watch.html": ("share/store-lap-watch.html", "text/html; charset=utf-8"),
    "/share/store-meet-order.html": ("share/store-meet-order.html", "text/html; charset=utf-8"),
    "/share/store-pace-band.html": ("share/store-pace-band.html", "text/html; charset=utf-8"),
    "/share/store-publish-check.html": ("share/store-publish-check.html", "text/html; charset=utf-8"),
    "/share/store-relay-plan.html": ("share/store-relay-plan.html", "text/html; charset=utf-8"),
    "/share/store-shot-list.html": ("share/store-shot-list.html", "text/html; charset=utf-8"),
    "/share/store-split-board.html": ("share/store-split-board.html", "text/html; charset=utf-8"),
    "/share/store-time-block.html": ("share/store-time-block.html", "text/html; charset=utf-8"),
    "/share/store-uart-clock.html": ("share/store-uart-clock.html", "text/html; charset=utf-8"),
    "/share/template-ai-compare.html": ("share/template-ai-compare.html", "text/html; charset=utf-8"),
    "/share/template-ai-model.html": ("share/template-ai-model.html", "text/html; charset=utf-8"),
    "/share/template-annual.html": ("share/template-annual.html", "text/html; charset=utf-8"),
    "/share/template-article.html": ("share/template-article.html", "text/html; charset=utf-8"),
    "/share/template-athlete.html": ("share/template-athlete.html", "text/html; charset=utf-8"),
    "/share/template-brand.html": ("share/template-brand.html", "text/html; charset=utf-8"),
    "/share/template-city.html": ("share/template-city.html", "text/html; charset=utf-8"),
    "/share/template-duel.html": ("share/template-duel.html", "text/html; charset=utf-8"),
    "/share/template-meet.html": ("share/template-meet.html", "text/html; charset=utf-8"),
    "/share/template-pb.html": ("share/template-pb.html", "text/html; charset=utf-8"),
    "/share/template-product.html": ("share/template-product.html", "text/html; charset=utf-8"),
    "/share/template-ranking.html": ("share/template-ranking.html", "text/html; charset=utf-8"),
    "/share/template-result.html": ("share/template-result.html", "text/html; charset=utf-8"),
    "/share/template-training.html": ("share/template-training.html", "text/html; charset=utf-8"),
    "/share/template-weekly.html": ("share/template-weekly.html", "text/html; charset=utf-8"),
    "/js/data/features.js": ("js/data/features.js", "text/javascript; charset=utf-8"),
    "/js/share-manifest.js": ("js/share-manifest.js", "text/javascript; charset=utf-8"),
    "/js/space/annual.js": ("js/space/annual.js", "text/javascript; charset=utf-8"),
    "/assets/store/adc-steps.webp": ("assets/store/adc-steps.webp", "image/webp"),
    "/assets/store/ai-budget.webp": ("assets/store/ai-budget.webp", "image/webp"),
    "/assets/store/ai-votes.webp": ("assets/store/ai-votes.webp", "image/webp"),
    "/assets/store/badge.webp": ("assets/store/badge.webp", "image/webp"),
    "/assets/store/bib-pocket.webp": ("assets/store/bib-pocket.webp", "image/webp"),
    "/assets/store/bottle.webp": ("assets/store/bottle.webp", "image/webp"),
    "/assets/store/brass-bookmark.webp": ("assets/store/brass-bookmark.webp", "image/webp"),
    "/assets/store/brief-pack.webp": ("assets/store/brief-pack.webp", "image/webp"),
    "/assets/store/calendar.webp": ("assets/store/calendar.webp", "image/webp"),
    "/assets/store/cap.webp": ("assets/store/cap.webp", "image/webp"),
    "/assets/store/fft-bins.webp": ("assets/store/fft-bins.webp", "image/webp"),
    "/assets/store/fixed-point.webp": ("assets/store/fixed-point.webp", "image/webp"),
    "/assets/store/handbook.webp": ("assets/store/handbook.webp", "image/webp"),
    "/assets/store/lab-notes.webp": ("assets/store/lab-notes.webp", "image/webp"),
    "/assets/store/lap-watch.webp": ("assets/store/lap-watch.webp", "image/webp"),
    "/assets/store/mat.webp": ("assets/store/mat.webp", "image/webp"),
    "/assets/store/meet-order.webp": ("assets/store/meet-order.webp", "image/webp"),
    "/assets/store/pace-band.webp": ("assets/store/pace-band.webp", "image/webp"),
    "/assets/store/pcb-ruler.webp": ("assets/store/pcb-ruler.webp", "image/webp"),
    "/assets/store/posters.webp": ("assets/store/posters.webp", "image/webp"),
    "/assets/store/publish-check.webp": ("assets/store/publish-check.webp", "image/webp"),
    "/assets/store/relay-plan.webp": ("assets/store/relay-plan.webp", "image/webp"),
    "/assets/store/rules-card.webp": ("assets/store/rules-card.webp", "image/webp"),
    "/assets/store/scores.webp": ("assets/store/scores.webp", "image/webp"),
    "/assets/store/shot-list.webp": ("assets/store/shot-list.webp", "image/webp"),
    "/assets/store/slides.webp": ("assets/store/slides.webp", "image/webp"),
    "/assets/store/split-board.webp": ("assets/store/split-board.webp", "image/webp"),
    "/assets/store/tee.webp": ("assets/store/tee.webp", "image/webp"),
    "/assets/store/time-block.webp": ("assets/store/time-block.webp", "image/webp"),
    "/assets/store/towel.webp": ("assets/store/towel.webp", "image/webp"),
    "/assets/store/training-pro.webp": ("assets/store/training-pro.webp", "image/webp"),
    "/assets/store/training.webp": ("assets/store/training.webp", "image/webp"),
    "/assets/store/uart-clock.webp": ("assets/store/uart-clock.webp", "image/webp"),
    "/assets/store/wallpaper-2.webp": ("assets/store/wallpaper-2.webp", "image/webp"),
    "/assets/store/wallpaper-3.webp": ("assets/store/wallpaper-3.webp", "image/webp"),
    "/assets/store/wallpaper.webp": ("assets/store/wallpaper.webp", "image/webp"),
    "/assets/store/workflows.webp": ("assets/store/workflows.webp", "image/webp"),
    "/js/city/index.js": ("js/city/index.js", "text/javascript; charset=utf-8"),
    "/js/data/cities-cn.js": ("js/data/cities-cn.js", "text/javascript; charset=utf-8"),
    "/js/data/cities-world.js": ("js/data/cities-world.js", "text/javascript; charset=utf-8"),
    "/js/data/city-photos.js": ("js/data/city-photos.js", "text/javascript; charset=utf-8"),
    "/js/data/real-test-editorial.js": ("js/data/real-test-editorial.js", "text/javascript; charset=utf-8"),
    "/js/data/real-test-results.js": ("js/data/real-test-results.js", "text/javascript; charset=utf-8"),
    "/js/data/real-test-tasks.js": ("js/data/real-test-tasks.js", "text/javascript; charset=utf-8"),
    "/js/data/sports.js": ("js/data/sports.js", "text/javascript; charset=utf-8"),
    "/js/pages/race-lab.js": ("js/pages/race-lab.js", "text/javascript; charset=utf-8"),
    "/js/pages/real-test.js": ("js/pages/real-test.js", "text/javascript; charset=utf-8"),
    "/js/pages/sports.js": ("js/pages/sports.js", "text/javascript; charset=utf-8"),
    "/js/pages/studio.js": ("js/pages/studio.js", "text/javascript; charset=utf-8"),
    "/js/race/compare.js": ("js/race/compare.js", "text/javascript; charset=utf-8"),
    "/js/real-test/report.js": ("js/real-test/report.js", "text/javascript; charset=utf-8"),
    "/js/space/duels.js": ("js/space/duels.js", "text/javascript; charset=utf-8"),
    "/js/space/passport.js": ("js/space/passport.js", "text/javascript; charset=utf-8"),
    "/js/studio/drafts.js": ("js/studio/drafts.js", "text/javascript; charset=utf-8"),
    "/js/studio/registry.js": ("js/studio/registry.js", "text/javascript; charset=utf-8"),
    "/js/studio/renderer.js": ("js/studio/renderer.js", "text/javascript; charset=utf-8"),
    "/css/race-lab.css": ("css/race-lab.css", "text/css; charset=utf-8"),
    "/css/real-test.css": ("css/real-test.css", "text/css; charset=utf-8"),
    "/css/sports.css": ("css/sports.css", "text/css; charset=utf-8"),
    "/css/studio.css": ("css/studio.css", "text/css; charset=utf-8"),
    "/assets/cities/beijing-md.webp": ("assets/cities/beijing-md.webp", "image/webp"),
    "/assets/cities/beijing-sm.webp": ("assets/cities/beijing-sm.webp", "image/webp"),
    "/assets/cities/beijing.webp": ("assets/cities/beijing.webp", "image/webp"),
    "/assets/cities/berlin-md.webp": ("assets/cities/berlin-md.webp", "image/webp"),
    "/assets/cities/berlin-sm.webp": ("assets/cities/berlin-sm.webp", "image/webp"),
    "/assets/cities/berlin.webp": ("assets/cities/berlin.webp", "image/webp"),
    "/assets/cities/chengdu-md.webp": ("assets/cities/chengdu-md.webp", "image/webp"),
    "/assets/cities/chengdu-sm.webp": ("assets/cities/chengdu-sm.webp", "image/webp"),
    "/assets/cities/chengdu.webp": ("assets/cities/chengdu.webp", "image/webp"),
    "/assets/cities/eugene-md.webp": ("assets/cities/eugene-md.webp", "image/webp"),
    "/assets/cities/eugene-sm.webp": ("assets/cities/eugene-sm.webp", "image/webp"),
    "/assets/cities/eugene.webp": ("assets/cities/eugene.webp", "image/webp"),
    "/assets/cities/fuyang-md.webp": ("assets/cities/fuyang-md.webp", "image/webp"),
    "/assets/cities/fuyang-sm.webp": ("assets/cities/fuyang-sm.webp", "image/webp"),
    "/assets/cities/fuyang.webp": ("assets/cities/fuyang.webp", "image/webp"),
    "/assets/cities/guangzhou-md.webp": ("assets/cities/guangzhou-md.webp", "image/webp"),
    "/assets/cities/guangzhou-sm.webp": ("assets/cities/guangzhou-sm.webp", "image/webp"),
    "/assets/cities/guangzhou.webp": ("assets/cities/guangzhou.webp", "image/webp"),
    "/assets/cities/hangzhou-md.webp": ("assets/cities/hangzhou-md.webp", "image/webp"),
    "/assets/cities/hangzhou-sm.webp": ("assets/cities/hangzhou-sm.webp", "image/webp"),
    "/assets/cities/hangzhou.webp": ("assets/cities/hangzhou.webp", "image/webp"),
    "/assets/cities/hefei-md.webp": ("assets/cities/hefei-md.webp", "image/webp"),
    "/assets/cities/hefei-sm.webp": ("assets/cities/hefei-sm.webp", "image/webp"),
    "/assets/cities/hefei.webp": ("assets/cities/hefei.webp", "image/webp"),
    "/assets/cities/london-md.webp": ("assets/cities/london-md.webp", "image/webp"),
    "/assets/cities/london-sm.webp": ("assets/cities/london-sm.webp", "image/webp"),
    "/assets/cities/london.webp": ("assets/cities/london.webp", "image/webp"),
    "/assets/cities/shanghai-md.webp": ("assets/cities/shanghai-md.webp", "image/webp"),
    "/assets/cities/shanghai-sm.webp": ("assets/cities/shanghai-sm.webp", "image/webp"),
    "/assets/cities/shanghai.webp": ("assets/cities/shanghai.webp", "image/webp"),
    "/assets/cities/shenzhen-md.webp": ("assets/cities/shenzhen-md.webp", "image/webp"),
    "/assets/cities/shenzhen-sm.webp": ("assets/cities/shenzhen-sm.webp", "image/webp"),
    "/assets/cities/shenzhen.webp": ("assets/cities/shenzhen.webp", "image/webp"),
    "/assets/cities/tokyo-md.webp": ("assets/cities/tokyo-md.webp", "image/webp"),
    "/assets/cities/tokyo-sm.webp": ("assets/cities/tokyo-sm.webp", "image/webp"),
    "/assets/cities/tokyo.webp": ("assets/cities/tokyo.webp", "image/webp"),
    "/downloads/adc-steps.zip": ("downloads/adc-steps.zip", "application/zip"),
    "/downloads/ai-budget.zip": ("downloads/ai-budget.zip", "application/zip"),
    "/downloads/ai-votes.zip": ("downloads/ai-votes.zip", "application/zip"),
    "/downloads/brief-pack.zip": ("downloads/brief-pack.zip", "application/zip"),
    "/downloads/fft-bins.zip": ("downloads/fft-bins.zip", "application/zip"),
    "/downloads/fixed-point.zip": ("downloads/fixed-point.zip", "application/zip"),
    "/downloads/lap-watch.zip": ("downloads/lap-watch.zip", "application/zip"),
    "/downloads/meet-order.zip": ("downloads/meet-order.zip", "application/zip"),
    "/downloads/pace-band.zip": ("downloads/pace-band.zip", "application/zip"),
    "/downloads/publish-check.zip": ("downloads/publish-check.zip", "application/zip"),
    "/downloads/relay-plan.zip": ("downloads/relay-plan.zip", "application/zip"),
    "/downloads/shot-list.zip": ("downloads/shot-list.zip", "application/zip"),
    "/downloads/split-board.zip": ("downloads/split-board.zip", "application/zip"),
    "/downloads/time-block.zip": ("downloads/time-block.zip", "application/zip"),
    "/downloads/uart-clock.zip": ("downloads/uart-clock.zip", "application/zip"),
    "/share/news-boonson-990.html": ("share/news-boonson-990.html", "text/html; charset=utf-8"),
    "/share/news-chen-yujie-1106.html": ("share/news-chen-yujie-1106.html", "text/html; charset=utf-8"),
    "/share/news-seville-thompson.html": ("share/news-seville-thompson.html", "text/html; charset=utf-8"),
    "/share/news-su-bingtian-tokyo-983.html": ("share/news-su-bingtian-tokyo-983.html", "text/html; charset=utf-8"),
    "/share/news-yan-ziyi-7174.html": ("share/news-yan-ziyi-7174.html", "text/html; charset=utf-8"),
    "/share/store-badge.html": ("share/store-badge.html", "text/html; charset=utf-8"),
    "/share/store-bottle.html": ("share/store-bottle.html", "text/html; charset=utf-8"),
    "/share/store-calendar.html": ("share/store-calendar.html", "text/html; charset=utf-8"),
    "/share/store-cap.html": ("share/store-cap.html", "text/html; charset=utf-8"),
    "/share/store-handbook.html": ("share/store-handbook.html", "text/html; charset=utf-8"),
    "/share/store-lab-notes.html": ("share/store-lab-notes.html", "text/html; charset=utf-8"),
    "/share/store-mark-8k.html": ("share/store-mark-8k.html", "text/html; charset=utf-8"),
    "/share/store-mat.html": ("share/store-mat.html", "text/html; charset=utf-8"),
    "/share/store-posters.html": ("share/store-posters.html", "text/html; charset=utf-8"),
    "/share/store-scores.html": ("share/store-scores.html", "text/html; charset=utf-8"),
    "/share/store-slides.html": ("share/store-slides.html", "text/html; charset=utf-8"),
    "/share/store-tee.html": ("share/store-tee.html", "text/html; charset=utf-8"),
    "/share/store-towel.html": ("share/store-towel.html", "text/html; charset=utf-8"),
    "/share/store-training.html": ("share/store-training.html", "text/html; charset=utf-8"),
    "/share/store-wallpaper-2.html": ("share/store-wallpaper-2.html", "text/html; charset=utf-8"),
    "/share/store-wallpaper.html": ("share/store-wallpaper.html", "text/html; charset=utf-8"),
    "/share/store-workflows.html": ("share/store-workflows.html", "text/html; charset=utf-8"),
    "/share/weekly-w1.html": ("share/weekly-w1.html", "text/html; charset=utf-8"),
    "/share/weekly-w2.html": ("share/weekly-w2.html", "text/html; charset=utf-8"),
    "/share/weekly-w3.html": ("share/weekly-w3.html", "text/html; charset=utf-8"),
    "/assets/hero-city-hangzhou-960.webp": ("assets/hero-city-hangzhou-960.webp", "image/webp"),
    "/assets/hero-city-nanjing-960.webp": ("assets/hero-city-nanjing-960.webp", "image/webp"),
    "/assets/hero-ai2-960.webp": ("assets/hero-ai2-960.webp", "image/webp"),
    "/assets/hero-city-960.webp": ("assets/hero-city-960.webp", "image/webp"),
    "/assets/hero-finish-960.webp": ("assets/hero-finish-960.webp", "image/webp"),
    "/assets/hero-stadium-960.webp": ("assets/hero-stadium-960.webp", "image/webp"),
    "/assets/hero-start-960.webp": ("assets/hero-start-960.webp", "image/webp"),
    "/assets/bib-night.webp": ("assets/bib-night.webp", "image/webp"),
    "/assets/bib-track.webp": ("assets/bib-track.webp", "image/webp"),
    "/assets/detail-badge.webp": ("assets/detail-badge.webp", "image/webp"),
    "/assets/detail-bottle.webp": ("assets/detail-bottle.webp", "image/webp"),
    "/assets/detail-cap.webp": ("assets/detail-cap.webp", "image/webp"),
    "/assets/detail-mat.webp": ("assets/detail-mat.webp", "image/webp"),
    "/assets/detail-tee.webp": ("assets/detail-tee.webp", "image/webp"),
    "/assets/detail-towel.webp": ("assets/detail-towel.webp", "image/webp"),
    "/assets/preview-handbook-1.webp": ("assets/preview-handbook-1.webp", "image/webp"),
    "/assets/preview-handbook-2.webp": ("assets/preview-handbook-2.webp", "image/webp"),
    "/assets/preview-lab-notes-1.webp": ("assets/preview-lab-notes-1.webp", "image/webp"),
    "/assets/preview-lab-notes-2.webp": ("assets/preview-lab-notes-2.webp", "image/webp"),
    "/assets/preview-posters-1.webp": ("assets/preview-posters-1.webp", "image/webp"),
    "/assets/preview-posters-2.webp": ("assets/preview-posters-2.webp", "image/webp"),
    "/assets/preview-scores-1.webp": ("assets/preview-scores-1.webp", "image/webp"),
    "/assets/preview-scores-2.webp": ("assets/preview-scores-2.webp", "image/webp"),
    "/assets/preview-slides-1.webp": ("assets/preview-slides-1.webp", "image/webp"),
    "/assets/preview-slides-2.webp": ("assets/preview-slides-2.webp", "image/webp"),
    "/assets/preview-training-1.webp": ("assets/preview-training-1.webp", "image/webp"),
    "/assets/preview-training-2.webp": ("assets/preview-training-2.webp", "image/webp"),
    "/assets/preview-wallpaper-1.webp": ("assets/preview-wallpaper-1.webp", "image/webp"),
    "/assets/preview-wallpaper-2-1.webp": ("assets/preview-wallpaper-2-1.webp", "image/webp"),
    "/assets/preview-wallpaper-2-2.webp": ("assets/preview-wallpaper-2-2.webp", "image/webp"),
    "/assets/preview-wallpaper-2.webp": ("assets/preview-wallpaper-2.webp", "image/webp"),
    "/assets/product-bottle.webp": ("assets/product-bottle.webp", "image/webp"),
    "/assets/product-calendar.webp": ("assets/product-calendar.webp", "image/webp"),
    "/assets/product-cap.webp": ("assets/product-cap.webp", "image/webp"),
    "/assets/product-lab-notes.webp": ("assets/product-lab-notes.webp", "image/webp"),
    "/assets/hero-finish-1536.webp": ("assets/hero-finish-1536.webp", "image/webp"),
    "/assets/hero-lane-start.webp": ("assets/hero-lane-start.webp", "image/webp"),
    "/assets/hero-lane-ai.webp": ("assets/hero-lane-ai.webp", "image/webp"),
    "/assets/hero-lane-studio.webp": ("assets/hero-lane-studio.webp", "image/webp"),
    "/assets/hero-lane-relay.webp": ("assets/hero-lane-relay.webp", "image/webp"),
    "/assets/product-mark-8k.webp": ("assets/product-mark-8k.webp", "image/webp"),
    "/downloads/android.json": ("downloads/android.json", "application/json; charset=utf-8"),
    "/downloads/hlgdw-black-8k.png": ("downloads/hlgdw-black-8k.png", "image/png"),
    "/assets/product-mat.webp": ("assets/product-mat.webp", "image/webp"),
    "/assets/product-posters.webp": ("assets/product-posters.webp", "image/webp"),
    "/assets/product-scores.webp": ("assets/product-scores.webp", "image/webp"),
    "/assets/product-slides.webp": ("assets/product-slides.webp", "image/webp"),
    "/assets/product-towel.webp": ("assets/product-towel.webp", "image/webp"),
    "/assets/product-training.webp": ("assets/product-training.webp", "image/webp"),
    "/assets/product-wallpaper-2.webp": ("assets/product-wallpaper-2.webp", "image/webp"),
    "/assets/product-workflows.webp": ("assets/product-workflows.webp", "image/webp"),
    "/css/ai-assistant.css": ("css/ai-assistant.css", "text/css; charset=utf-8"),
    "/css/bib.css": ("css/bib.css", "text/css; charset=utf-8"),
    "/css/pb.css": ("css/pb.css", "text/css; charset=utf-8"),
    "/css/space.css": ("css/space.css", "text/css; charset=utf-8"),
    "/css/tools.css": ("css/tools.css", "text/css; charset=utf-8"),
    "/css/workflows.css": ("css/workflows.css", "text/css; charset=utf-8"),
    "/downloads/calendar.ics": ("downloads/calendar.ics", "text/calendar; charset=utf-8"),
    "/downloads/handbook.pdf": ("downloads/handbook.pdf", "application/pdf"),
    "/downloads/lab-notes.docx": ("downloads/lab-notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    "/downloads/posters.pptx": ("downloads/posters.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
    "/downloads/scores.xlsx": ("downloads/scores.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "/downloads/slides.pptx": ("downloads/slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
    "/downloads/training.xlsx": ("downloads/training.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "/downloads/wallpaper-2.zip": ("downloads/wallpaper-2.zip", "application/zip"),
    "/downloads/wallpaper.zip": ("downloads/wallpaper.zip", "application/zip"),
    "/js/catalogue.js": ("js/catalogue.js", "text/javascript; charset=utf-8"),
    "/js/flows.js": ("js/flows.js", "text/javascript; charset=utf-8"),
    "/js/library.js": ("js/library.js", "text/javascript; charset=utf-8"),
    "/js/pages/ai-assistant.js": ("js/pages/ai-assistant.js", "text/javascript; charset=utf-8"),
    "/js/pages/bib.js": ("js/pages/bib.js", "text/javascript; charset=utf-8"),
    "/js/pages/pb.js": ("js/pages/pb.js", "text/javascript; charset=utf-8"),
    "/js/pages/space.js": ("js/pages/space.js", "text/javascript; charset=utf-8"),
    "/js/pages/tools.js": ("js/pages/tools.js", "text/javascript; charset=utf-8"),
    "/js/pages/workflows.js": ("js/pages/workflows.js", "text/javascript; charset=utf-8"),
    "/js/pb-export.js": ("js/pb-export.js", "text/javascript; charset=utf-8"),
    "/js/ranks.js": ("js/ranks.js", "text/javascript; charset=utf-8"),
    "/offline.js": ("offline.js", "text/javascript; charset=utf-8"),
    "/css/ai.css": ("css/ai.css", "text/css; charset=utf-8"),
    "/css/article.css": ("css/article.css", "text/css; charset=utf-8"),
    "/css/base.css": ("css/base.css", "text/css; charset=utf-8"),
    "/css/contact.css": ("css/contact.css", "text/css; charset=utf-8"),
    "/css/training.css": ("css/training.css", "text/css; charset=utf-8"),
    "/css/pace.css": ("css/pace.css", "text/css; charset=utf-8"),
    "/css/home.css": ("css/home.css", "text/css; charset=utf-8"),
    "/css/reaction.css": ("css/reaction.css", "text/css; charset=utf-8"),
    "/css/mobile.css": ("css/mobile.css", "text/css; charset=utf-8"),
    "/css/nav.css": ("css/nav.css", "text/css; charset=utf-8"),
    "/css/pages.css": ("css/pages.css", "text/css; charset=utf-8"),
    "/css/palette.css": ("css/palette.css", "text/css; charset=utf-8"),
    "/css/poster.css": ("css/poster.css", "text/css; charset=utf-8"),
    "/css/profile.css": ("css/profile.css", "text/css; charset=utf-8"),
    "/css/store.css": ("css/store.css", "text/css; charset=utf-8"),
    "/css/track-lab.css": ("css/track-lab.css", "text/css; charset=utf-8"),
    "/css/track.css": ("css/track.css", "text/css; charset=utf-8"),
    "/css/weekly.css": ("css/weekly.css", "text/css; charset=utf-8"),
    "/js/api.js": ("js/api.js", "text/javascript; charset=utf-8"),
    "/js/content.js": ("js/content.js", "text/javascript; charset=utf-8"),
    "/js/pages/training.js": ("js/pages/training.js", "text/javascript; charset=utf-8"),
    "/js/training-log.js": ("js/training-log.js", "text/javascript; charset=utf-8"),
    "/js/pages/pace.js": ("js/pages/pace.js", "text/javascript; charset=utf-8"),
    "/js/pace-card.js": ("js/pace-card.js", "text/javascript; charset=utf-8"),
    "/js/pages/credits.js": ("js/pages/credits.js", "text/javascript; charset=utf-8"),
    "/js/decision.js": ("js/decision.js", "text/javascript; charset=utf-8"),
    "/js/reaction.js": ("js/reaction.js", "text/javascript; charset=utf-8"),
    "/js/home.js": ("js/home.js", "text/javascript; charset=utf-8"),
    "/js/history.js": ("js/history.js", "text/javascript; charset=utf-8"),
    "/js/main.js": ("js/main.js", "text/javascript; charset=utf-8"),
    "/js/motion.js": ("js/motion.js", "text/javascript; charset=utf-8"),
    "/js/nav.js": ("js/nav.js", "text/javascript; charset=utf-8"),
    "/js/palette.js": ("js/palette.js", "text/javascript; charset=utf-8"),
    "/js/poster.js": ("js/poster.js", "text/javascript; charset=utf-8"),
    "/js/profile.js": ("js/profile.js", "text/javascript; charset=utf-8"),
    "/js/qr.js": ("js/qr.js", "text/javascript; charset=utf-8"),
    "/js/utils.js": ("js/utils.js", "text/javascript; charset=utf-8"),
    "/js/pages/ai.js": ("js/pages/ai.js", "text/javascript; charset=utf-8"),
    "/js/pages/article.js": ("js/pages/article.js", "text/javascript; charset=utf-8"),
    "/js/pages/changelog.js": ("js/pages/changelog.js", "text/javascript; charset=utf-8"),
    "/js/pages/contact.js": ("js/pages/contact.js", "text/javascript; charset=utf-8"),
    "/js/pages/field-notes.js": ("js/pages/field-notes.js", "text/javascript; charset=utf-8"),
    "/js/pages/sponsor.js": ("js/pages/sponsor.js", "text/javascript; charset=utf-8"),
    "/js/pages/store.js": ("js/pages/store.js", "text/javascript; charset=utf-8"),
    "/js/pages/track-lab.js": ("js/pages/track-lab.js", "text/javascript; charset=utf-8"),
    "/js/pages/track.js": ("js/pages/track.js", "text/javascript; charset=utf-8"),
    "/js/pages/weekly.js": ("js/pages/weekly.js", "text/javascript; charset=utf-8"),
    "/model-notes.json": ("model-notes.json", "application/json; charset=utf-8"),
    "/assets/product-badge.webp": ("assets/product-badge.webp", "image/webp"),
    "/assets/product-handbook.webp": ("assets/product-handbook.webp", "image/webp"),
    "/assets/product-tee.webp": ("assets/product-tee.webp", "image/webp"),
    "/assets/product-wallpaper.webp": ("assets/product-wallpaper.webp", "image/webp"),
    "/favicon.svg": ("favicon.svg", "image/svg+xml"),
    "/assets/anton-latin.woff2": ("assets/anton-latin.woff2", "font/woff2"),
    "/anton-OFL.txt": ("anton-OFL.txt", "text/plain; charset=utf-8"),
    "/assets/share-news-su-bingtian-tokyo-983.jpg": ("assets/share-news-su-bingtian-tokyo-983.jpg", "image/jpeg"),
    "/assets/share-news-seville-thompson.jpg": ("assets/share-news-seville-thompson.jpg", "image/jpeg"),
    "/assets/share-news-boonson-990.jpg": ("assets/share-news-boonson-990.jpg", "image/jpeg"),
    "/assets/share-news-chen-yujie-1106.jpg": ("assets/share-news-chen-yujie-1106.jpg", "image/jpeg"),
    "/assets/share-news-yan-ziyi-7174.jpg": ("assets/share-news-yan-ziyi-7174.jpg", "image/jpeg"),
    "/assets/share-weekly-w1.jpg": ("assets/share-weekly-w1.jpg", "image/jpeg"),
    "/assets/share-weekly-w2.jpg": ("assets/share-weekly-w2.jpg", "image/jpeg"),
    "/assets/share-weekly-w3.jpg": ("assets/share-weekly-w3.jpg", "image/jpeg"),
    "/assets/share-store-slides.jpg": ("assets/share-store-slides.jpg", "image/jpeg"),
    "/assets/share-store-training.jpg": ("assets/share-store-training.jpg", "image/jpeg"),
    "/assets/share-store-wallpaper-2.jpg": ("assets/share-store-wallpaper-2.jpg", "image/jpeg"),
    "/assets/share-store-mark-8k.jpg": ("assets/share-store-mark-8k.jpg", "image/jpeg"),
    "/assets/share-store-mat.jpg": ("assets/share-store-mat.jpg", "image/jpeg"),
    "/assets/share-store-calendar.jpg": ("assets/share-store-calendar.jpg", "image/jpeg"),
    "/assets/share-store-posters.jpg": ("assets/share-store-posters.jpg", "image/jpeg"),
    "/assets/share-store-scores.jpg": ("assets/share-store-scores.jpg", "image/jpeg"),
    "/assets/share-store-workflows.jpg": ("assets/share-store-workflows.jpg", "image/jpeg"),
    "/assets/share-store-lab-notes.jpg": ("assets/share-store-lab-notes.jpg", "image/jpeg"),
    "/assets/share-store-cap.jpg": ("assets/share-store-cap.jpg", "image/jpeg"),
    "/assets/share-store-towel.jpg": ("assets/share-store-towel.jpg", "image/jpeg"),
    "/assets/share-store-bottle.jpg": ("assets/share-store-bottle.jpg", "image/jpeg"),
    "/assets/share-store-handbook.jpg": ("assets/share-store-handbook.jpg", "image/jpeg"),
    "/assets/share-store-wallpaper.jpg": ("assets/share-store-wallpaper.jpg", "image/jpeg"),
    "/assets/share-store-tee.jpg": ("assets/share-store-tee.jpg", "image/jpeg"),
    "/assets/share-store-badge.jpg": ("assets/share-store-badge.jpg", "image/jpeg"),
    "/assets/share-store-rules-card.jpg": ("assets/share-store-rules-card.jpg", "image/jpeg"),
    "/assets/share-store-training-pro.jpg": ("assets/share-store-training-pro.jpg", "image/jpeg"),
    "/assets/share-store-wallpaper-3.jpg": ("assets/share-store-wallpaper-3.jpg", "image/jpeg"),
    "/assets/share-store-pcb-ruler.jpg": ("assets/share-store-pcb-ruler.jpg", "image/jpeg"),
    "/assets/share-store-bib-pocket.jpg": ("assets/share-store-bib-pocket.jpg", "image/jpeg"),
    "/assets/share-store-brass-bookmark.jpg": ("assets/share-store-brass-bookmark.jpg", "image/jpeg"),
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
    "/assets/hlgdw-logo.svg": ("assets/hlgdw-logo.svg", "image/svg+xml"),
    "/assets/hlgdw-logo.png": ("assets/hlgdw-logo.png", "image/png"),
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
    "/css/brand.css": ("css/brand.css", "text/css; charset=utf-8"),
    "/css/region.css": ("css/region.css", "text/css; charset=utf-8"),
    "/css/track-desk.css": ("css/track-desk.css", "text/css; charset=utf-8"),
    "/css/ai-desk.css": ("css/ai-desk.css", "text/css; charset=utf-8"),
    "/css/trust.css": ("css/trust.css", "text/css; charset=utf-8"),
    "/js/search.js": ("js/search.js", "text/javascript; charset=utf-8"),
    "/js/regions.js": ("js/regions.js", "text/javascript; charset=utf-8"),
    "/js/track-desk.js": ("js/track-desk.js", "text/javascript; charset=utf-8"),
    "/js/ai-desk.js": ("js/ai-desk.js", "text/javascript; charset=utf-8"),
    "/js/trust-data.js": ("js/trust-data.js", "text/javascript; charset=utf-8"),
    "/js/pages/region.js": ("js/pages/region.js", "text/javascript; charset=utf-8"),
    "/js/pages/track-desk.js": ("js/pages/track-desk.js", "text/javascript; charset=utf-8"),
    "/js/pages/ai-desk.js": ("js/pages/ai-desk.js", "text/javascript; charset=utf-8"),
    "/js/pages/trust.js": ("js/pages/trust.js", "text/javascript; charset=utf-8"),
    "/assets/product-rules-card.webp": ("assets/product-rules-card.webp", "image/webp"),
    "/assets/preview-rules-card-1.webp": ("assets/preview-rules-card-1.webp", "image/webp"),
    "/assets/preview-rules-card-2.webp": ("assets/preview-rules-card-2.webp", "image/webp"),
    "/assets/product-training-pro.webp": ("assets/product-training-pro.webp", "image/webp"),
    "/assets/preview-training-pro-1.webp": ("assets/preview-training-pro-1.webp", "image/webp"),
    "/assets/preview-training-pro-2.webp": ("assets/preview-training-pro-2.webp", "image/webp"),
    "/assets/product-wallpaper-3.webp": ("assets/product-wallpaper-3.webp", "image/webp"),
    "/assets/preview-wallpaper-3-1.webp": ("assets/preview-wallpaper-3-1.webp", "image/webp"),
    "/assets/preview-wallpaper-3-2.webp": ("assets/preview-wallpaper-3-2.webp", "image/webp"),
    "/assets/product-pcb-ruler.webp": ("assets/product-pcb-ruler.webp", "image/webp"),
    "/assets/detail-pcb-ruler.webp": ("assets/detail-pcb-ruler.webp", "image/webp"),
    "/assets/product-bib-pocket.webp": ("assets/product-bib-pocket.webp", "image/webp"),
    "/assets/detail-bib-pocket.webp": ("assets/detail-bib-pocket.webp", "image/webp"),
    "/assets/product-brass-bookmark.webp": ("assets/product-brass-bookmark.webp", "image/webp"),
    "/assets/detail-brass-bookmark.webp": ("assets/detail-brass-bookmark.webp", "image/webp"),
    "/downloads/rules-card.pdf": ("downloads/rules-card.pdf", "application/pdf"),
    "/downloads/training-pro.xlsx": ("downloads/training-pro.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "/downloads/wallpaper-3.zip": ("downloads/wallpaper-3.zip", "application/zip"),
    "/share/store-rules-card.html": ("share/store-rules-card.html", "text/html; charset=utf-8"),
    "/share/store-training-pro.html": ("share/store-training-pro.html", "text/html; charset=utf-8"),
    "/share/store-wallpaper-3.html": ("share/store-wallpaper-3.html", "text/html; charset=utf-8"),
    "/share/store-pcb-ruler.html": ("share/store-pcb-ruler.html", "text/html; charset=utf-8"),
    "/share/store-bib-pocket.html": ("share/store-bib-pocket.html", "text/html; charset=utf-8"),
    "/share/store-brass-bookmark.html": ("share/store-brass-bookmark.html", "text/html; charset=utf-8"),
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
    except FileNotFoundError:
        return []
    # 只在文件尚未创建时从空记录开始，其他读取错误必须中止写入。
    if not isinstance(data, list) or any(
        not isinstance(item, dict) or type(item.get("id")) is not int or item["id"] < 1
        for item in data
    ):
        raise ValueError("Invalid contact records")
    return data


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


def _is_count(value):
    return type(value) is int and value >= 0


def load_poll():
    try:
        d = json.loads(POLL_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return [0, 0, 0, 0]
    if not isinstance(d, list) or len(d) != 4 or not all(map(_is_count, d)):
        raise ValueError("Invalid poll counts")
    return d


def save_poll(counts):
    tmp = POLL_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(counts), encoding="utf-8")
    tmp.replace(POLL_FILE)


def load_disc():
    try:
        state = json.loads(DISC_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"items": [], "seedLikes": {}}
    legacy = isinstance(state, list)
    if legacy:
        state = {"items": state, "seedLikes": {}}
    if (not isinstance(state, dict) or not isinstance(state.get("items"), list)
            or not isinstance(state.get("seedLikes"), dict)
            or not all(map(_is_count, state["seedLikes"].values()))):
        raise ValueError("Invalid discussion state")
    for item in state["items"]:
        if (not isinstance(item, dict) or not isinstance(item.get("id"), str)
                or not _is_count(item.get("likes", 0))
                or any(not isinstance(item.get(k, ""), str) for k in ("text", "nick", "badge"))):
            raise ValueError("Invalid discussion item")
        if legacy:
            # 旧版把展示用的 HTML 转义也存进了文件，迁移时只还原一次。
            for field in ("text", "nick", "badge"):
                item[field] = html.unescape(item.get(field, ""))
    return state


def save_disc(state):
    tmp = DISC_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    tmp.replace(DISC_FILE)


def update_disc(data, ip):
    like = data.get("like")
    topics = json.loads((ROOT / "data/discussions.json").read_text(encoding="utf-8"))["topics"]
    if not like:
        text = str(data.get("text") or "").strip()
        topic = data.get("topic", "track")
        if not 2 <= len(text) <= 240:
            return 400, {"ok": False, "error": "请填写 2 到 240 字的观点。"}
        if not any(t["id"] == topic for t in topics):
            return 400, {"ok": False, "error": "请选择讨论话题。"}
        if rate_limited(("discussions", ip)):
            return 429, {"ok": False, "error": "发布太频繁，请稍后再试。"}
    with _lock:
        state = load_disc()
        items = state["items"]
        if like:
            target = next((item for item in items if item["id"] == like), None)
            if target:
                target["likes"] = target.get("likes", 0) + 1
            elif any(like == f"seed:{t['id']}:{i}" for t in topics for i in range(len(t["seed"]))):
                likes = state["seedLikes"]
                likes[like] = likes.get(like, 0) + 1
            else:
                return 404, {"ok": False, "error": "未找到这条讨论，请刷新后重试。"}
        else:
            items.append({
                "id": str(time.time_ns()), "topic": topic,
                "nick": str(data.get("nick") or "匿名读者")[:20],
                "badge": str(data.get("badge") or "读者")[:10],
                "text": text, "date": time.strftime("%Y-%m-%d"), "likes": 0})
            state["items"] = items[-200:]
        save_disc(state)
    return 200, {"ok": True, **state}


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
            try:
                self._json(200, {"ok": True, **load_disc()}, head)
            except (OSError, ValueError):
                self._json(500, {"ok": False, "error": "讨论暂时无法读取。"}, head)
            return
        if urlparse(self.path).path == "/api/poll":
            try:
                counts = load_poll()
            except (OSError, ValueError):
                self._json(500, {"ok": False, "error": "票数暂时无法读取。"}, head)
                return
            self._json(200, {"ok": True, "counts": counts}, head)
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
            try:
                messages_received = len(load_contacts())
            except (OSError, ValueError):
                self._json(500, {"ok": False, "error": "留言统计暂时无法读取。"}, head)
                return
            self._json(200, {
                "status": "online",
                "service": "wu-server",
                "region": "Singapore (SIN)",
                "uptime_seconds": round(time.monotonic() - START, 1),
                "ram_mb": ram_mb(),
                "ram_limit_mb": 512,
                "cpu_limit": "0.1 CPU",
                "runtime": f"Python {platform.python_version()}",
                "messages_received": messages_received,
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
        if path not in ("/api/contact", "/api/message", "/api/poll", "/api/discussions"):
            self._json(404, {"ok": False, "error": "not found"})
            return
        ip = (self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
              or self.client_address[0])
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= MAX_BODY:
                raise ValueError
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError
        except ValueError:
            self._json(400, {"ok": False, "error": "请求内容无效。"})
            return

        if path == "/api/discussions":
            try:
                code, response = update_disc(data, ip)
            except (OSError, ValueError):
                code, response = 500, {"ok": False, "error": "讨论未保存，请稍后再试。"}
            self._json(code, response)
            return
        if path == "/api/poll":
            # 兼容仍在 Pages 缓存中的 option。第四项跳转到选题建议，不计票。
            choice = data.get("choice", data.get("option"))
            if type(choice) is not int or not 0 <= choice < 3:
                self._json(400, {"ok": False, "error": "请选择有效的投票选项。"})
                return
            try:
                with _lock:
                    counts = load_poll()
                    counts[choice] += 1
                    save_poll(counts)
            except (OSError, ValueError):
                self._json(500, {"ok": False, "error": "投票未保存，请稍后再试。"})
                return
            self._json(200, {"ok": True, "counts": counts})
            return
        if rate_limited(ip):
            self._json(429, {"ok": False, "error": "提交太频繁，请稍后再试。"})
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
        except (OSError, ValueError):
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
