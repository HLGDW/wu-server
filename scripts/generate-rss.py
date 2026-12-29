#!/usr/bin/env python3
"""从 articles-v13.json 生成 /rss.xml（RSS 2.0）"""
import json, pathlib, email.utils, datetime
from xml.sax.saxutils import escape
ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://hlgdw.pages.dev"
d = json.loads((ROOT / "articles-v13.json").read_text(encoding="utf-8"))
items = []
for i, n in enumerate(d.get("news", [])):
    items.append((n["title"], f"{BASE}/#/news/{i}", n.get("tag", "田径"), n.get("intro", "")))
for i, a in enumerate(d.get("weekly", []), 1):
    items.append((a["title"], f"{BASE}/#/weekly/w{i}", a.get("tag", "每周发布"), a.get("intro", "")))
pub = email.utils.format_datetime(datetime.datetime(2026, 12, 28, 12, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=8))))
xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>',
 '<title>HLGDW 每周发布</title>', f'<link>{BASE}/</link>',
 '<description>田径新闻 · AI 使用技巧 · AI 圈动态 — 从跑道，到科技。</description>',
 '<language>zh-CN</language>', f'<lastBuildDate>{pub}</lastBuildDate>']
for title, link, cat, desc in items:
    xml += ['<item>', f'<title>{escape(title)}</title>', f'<link>{escape(link)}</link>',
            f'<guid isPermaLink="true">{escape(link)}</guid>', f'<category>{escape(cat)}</category>',
            f'<description>{escape(str(desc)[:300])}</description>', f'<pubDate>{pub}</pubDate>', '</item>']
xml += ['</channel></rss>']
(ROOT / "rss.xml").write_text("\n".join(xml), encoding="utf-8")
print(f"rss.xml: {len(items)} items")
