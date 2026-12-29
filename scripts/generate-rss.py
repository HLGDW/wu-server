#!/usr/bin/env python3
"""读取 js/content.js 的纯 JSON 常量，保留已发布的 RSS 链接和 GUID。"""
from email.utils import parsedate_to_datetime
import json
from pathlib import Path
import re
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://hlgdw.pages.dev"
# 现有第一期的原始发布时间。后续文章可用 pubDate 指定自己的发布日期。
ISSUE_ONE = "Mon, 28 Dec 2026 12:00:00 +0800"


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"文章数据存在重复字段或周刊编号：{key}")
        result[key] = value
    return result


def read_constant(source, name):
    match = re.search(rf"^\s*(?:export\s+)?const\s+{name}\s*=\s*", source, re.MULTILINE)
    if not match:
        raise ValueError(f"js/content.js 缺少 {name}")
    value, _ = json.JSONDecoder(object_pairs_hook=unique_keys).raw_decode(source, match.end())
    return value


def news_items(news, allow_positional):
    if not all(isinstance(article, dict) for article in news):
        raise ValueError("新闻条目应为对象")
    # 仅为不含任何编号的旧版内联数据保留顺序编号。正式模块必须提供固定标识。
    positional = allow_positional and not any("legacyIndex" in a or "id" in a for a in news)
    ids, indexes = set(), set()
    for position, article in enumerate(news):
        slug = article.get("id")
        if "id" in article:
            # resolveArticle 将纯数字视为 legacyIndex，不能再用作新文章的 id。
            if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9-]+", slug) or slug.isdigit():
                raise ValueError(f"新闻 id 无法用于站内路由：{slug!r}")
            if slug in ids:
                raise ValueError(f"重复的新闻 id：{slug}")
            ids.add(slug)
        if "legacyIndex" in article:
            key = article["legacyIndex"]
            if type(key) is not int or not 0 <= key < 2**53:
                raise ValueError(f"legacyIndex 必须是非负安全整数：{key!r}")
            if key in indexes:
                raise ValueError(f"重复的 legacyIndex：{key}")
            indexes.add(key)
        elif slug is not None:
            key = slug
        elif positional:
            key = position
        else:
            raise ValueError(f"第 {position + 1} 条新闻缺少固定 id 或 legacyIndex")
        yield article, f"{BASE}/#/news/{key}", "田径"


def build_feed(source, *, allow_positional=True):
    news = read_constant(source, "NEWS")
    weekly = read_constant(source, "ARTICLES")
    if not isinstance(news, list) or not isinstance(weekly, dict) or not news or not weekly:
        raise ValueError("新闻或周刊数据缺失，保留原有 RSS")
    items = list(news_items(news, allow_positional))
    for key, article in weekly.items():
        if not re.fullmatch(r"[a-z0-9-]+", key) or not isinstance(article, dict):
            raise ValueError(f"周刊数据或路由无效：{key!r}")
        items.append((article, f"{BASE}/#/weekly/{key}", "每周发布"))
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
    source = root / "js" / "content.js"
    if not source.is_file():
        raise ValueError("缺少 js/content.js，保留原有 RSS")
    feed = build_feed(source.read_text(encoding="utf-8"), allow_positional=False)
    output = root / "rss.xml"
    if not output.exists() or output.read_text(encoding="utf-8") != feed:
        output.write_text(feed, encoding="utf-8")
    print(f"rss.xml: {feed.count('<item>')} items")


if __name__ == "__main__":
    generate(ROOT)
