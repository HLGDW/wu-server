#!/usr/bin/env python3
"""读取 index.html 内的 JSON 文章常量，生成与站内路由一致的 RSS 2.0。"""
from email.utils import parsedate_to_datetime
import json
from pathlib import Path
import re
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://hlgdw.pages.dev"
# 现有第一期的原始发布时间。后续文章可用 pubDate 指定自己的发布日期。
ISSUE_ONE = "Mon, 28 Dec 2026 12:00:00 +0800"


def read_constant(source, name):
    match = re.search(rf"^\s*const\s+{name}\s*=\s*", source, re.MULTILINE)
    if not match:
        raise ValueError(f"index.html 缺少 {name}")
    value, _ = json.JSONDecoder().raw_decode(source, match.end())
    return value


def build_feed(source):
    news = read_constant(source, "NEWS")
    weekly = read_constant(source, "ARTICLES")
    if not isinstance(news, list) or not isinstance(weekly, dict) or not news or not weekly:
        raise ValueError("新闻或周刊数据缺失，保留原有 RSS")
    items = [(article, f"{BASE}/#/news/{idx}", "田径") for idx, article in enumerate(news)]
    items.extend((article, f"{BASE}/#/weekly/{key}", "每周发布")
                 for key, article in weekly.items())
    latest = max((a.get("pubDate", ISSUE_ONE) for a, _, _ in items), key=parsedate_to_datetime)
    xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<?xml-stylesheet type="text/xsl" href="/rss-style.xsl"?>',
        '<rss version="2.0"><channel>',
        '<title>HLGDW 每周发布</title>', f'<link>{BASE}/</link>',
        '<description>田径新闻 · AI 使用技巧 · AI 圈动态 — 从跑道，到科技。</description>',
        '<language>zh-CN</language>',
        f'<lastBuildDate>{escape(latest)}</lastBuildDate>',
    ]
    for article, link, default_tag in items:
        link = escape(link)
        title = escape(article["title"])
        tag = escape(article.get("tag", default_tag))
        description = escape(article.get("intro", "")[:300])
        pub = escape(article.get("pubDate", ISSUE_ONE))
        xml.extend([
            '<item>', f'<title>{title}</title>', f'<link>{link}</link>',
            f'<guid isPermaLink="true">{link}</guid>', f'<category>{tag}</category>',
            f'<description>{description}</description>', f'<pubDate>{pub}</pubDate>', '</item>',
        ])
    xml.append('</channel></rss>')
    return "\n".join(xml)


def generate(root):
    feed = build_feed((root / "index.html").read_text(encoding="utf-8"))
    (root / "rss.xml").write_text(feed, encoding="utf-8")
    print(f"rss.xml: {feed.count('<item>')} items")


if __name__ == "__main__":
    generate(ROOT)
