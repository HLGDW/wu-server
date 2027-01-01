"""Select publishable items, validate the entire bundle, then advance latest."""
from datetime import date, datetime, timedelta
from html import escape
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit

from sources import (CST, FEEDS, TYPES, ANNOUNCE, SENSITIVE, SKIP, canonical,
                     clean, instant, iso, story_id)

BASE = 'https://hlgdw.pages.dev'
PUBLIC = Path('data/v2/daily')
SHARE = Path('share/v2')
LIMIT = 90


def read_json(path, default=None):
    return json.loads(path.read_text(encoding='utf-8-sig')) if path.exists() else default


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + '\n').encode()


def atomic_write(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(payload)
    tmp = Path(f.name)
    try:
        tmp.chmod(0o644)
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def eligible(item):
    feed = FEEDS[item['source']['id']]
    text = item['title'] + ' ' + item['url'].replace('-', ' ')
    return (feed.tier == 'L0' and feed.format == 'xml' and item['kind'] in ('release', 'update')
            and ANNOUNCE.search(item['title']) is not None and not SKIP.search(text)
            and not SENSITIVE.search(text))


def metadata(record):
    """Copy a closed set of feed fields. Never publish private review metadata."""
    source = record['source']
    feed = FEEDS[source['id']]
    url = canonical(record['url'], feed)
    if url != record['url'] or record['id'] != story_id(url):
        raise ValueError('inconsistent story identity')
    source_type, confidence = TYPES[feed.tier]
    out = dict(id=record['id'], desk='ai', title=clean(record['title']), url=url,
               published_at=iso(instant(record['published_at'])), fetched_at=iso(instant(record['fetched_at'])),
               kind=record['kind'], category=clean(record['category'], 20),
               source=dict(id=source['id'], name=feed.name, url=url, type=source_type, tier=feed.tier),
               confidence=confidence, tags=[clean(tag, 30) for tag in record['tags'][:6]])
    if feed.format == 'hn':
        for key in ('score', 'comments'):
            if type(record[key]) != int or record[key] < 0:
                raise ValueError('invalid community snapshot')
            out[key] = record[key]
        out['snapshot_at'] = out['fetched_at']
    if not out['title'] or SKIP.search(out['title']) or out['published_at'] > out['fetched_at']:
        raise ValueError('invalid title or date')
    if out['kind'] not in ('news', 'discussion', 'research', 'release', 'update'):
        raise ValueError('invalid story kind')
    return out


def approve(record, now, manual=False):
    row = metadata(record)
    if not manual and not eligible(row):
        raise ValueError('editorial review required')
    row.update(status='published', ledger_id=row['id'], last_verified=iso(now),
               summary='', approval='editor' if manual else 'official-feed')
    if manual:
        row['title_zh'] = clean(record.get('title_zh'), 100)
        row['summary'] = clean(record.get('summary'), 280)
        if not row['title_zh'] or not row['summary']:
            raise ValueError('approved items require Chinese headline and summary')
        # Optional independent reference, editorial review only. No redirects
        # from community links are fetched by the collection robot.
        extra = []
        for ref in record.get('sources', [])[:3]:
            p = urlsplit(ref['url'])
            if p.scheme != 'https' or not p.hostname or p.netloc != p.hostname or not p.hostname.isascii():
                raise ValueError('invalid secondary reference')
            if any(ch.isspace() or ch in '<>"\\' for ch in ref['url']):
                raise ValueError('invalid secondary reference')
            extra.append({'name': clean(ref['name'], 50), 'url': ref['url']})
        if extra:
            row['sources'] = extra
    for event in record.get('history', []):
        when, note = iso(instant(event['at'])), clean(event['note'], 280)
        if not manual or not note or event['action'] != 'correction' or event['source_url'] != row['url']:
            raise ValueError('invalid correction')
        if when < row.get('corrected_at', row['last_verified']):
            raise ValueError('out of sequence correction')
        row.setdefault('history', []).append({'action': 'correction', 'at': when, 'note': note,
                                               'source_url': row['url']})
        row.update(corrected_at=when, status='corrected')
    return row


def validate(edition):
    if edition.get('schema_version') != '2.0' or not 0 < len(edition['items']) <= LIMIT:
        raise ValueError('empty or invalid edition')
    cutoff = instant(edition['updated_at'])
    if cutoff.astimezone(CST).date().isoformat() != edition['date']:
        raise ValueError('edition date mismatch')
    seen = set()
    for row in edition['items']:
        if row.get('approval') not in ('editor', 'official-feed'):
            raise ValueError('missing review')
        verified = instant(row['last_verified'])
        if verified > cutoff or instant(row['fetched_at']) > verified:
            raise ValueError('future record')
        if row['id'] in seen or row != approve(row, verified, row['approval'] == 'editor'):
            raise ValueError('duplicate or invalid approved record')
        seen.add(row['id'])


def merge(previous, approved, now):
    if previous:
        validate(previous)
        if instant(previous['updated_at']) > now:
            raise ValueError('refusing to roll back the latest edition')
    old = previous['items'] if previous else []
    merged = {r['id']: r for r in old}
    for row in approved:
        if row['id'] not in merged:
            merged[row['id']] = row
    items = sorted(merged.values(), key=lambda r: (r['published_at'], r['id']), reverse=True)[:LIMIT]
    if items == old:
        return None
    day = now.astimezone(CST).date()
    key = day.isoformat()
    revision = previous['revision'] + 1 if previous and previous['date'] == key else 1
    edition = dict(schema_version='2.0', date=key, updated_at=iso(now), revision=revision,
                   edition_no=(day - date(2027, 1, 1)).days + 1, items=items)
    validate(edition)
    return edition


def share_path(day):
    return SHARE / f'today-{day}.html'


def share_html(edition):
    day = edition['date']
    safe = [r for r in edition['items'] if r['confidence'] in ('official', 'reported')][:5]
    title = f'每日资讯 · {day} · HLGDW'
    headline = ' · '.join(r.get('title_zh') or r['title'] for r in safe[:3])
    description = escape(headline[:150] or '本期 AI 与田径资讯，附发布时间和原文。')
    url = f'{BASE}/share/v2/today-{day}'
    rows = ''.join(f'<li><a href="/#/ai/item/{r["id"]}?date={day}">{escape(r.get("title_zh") or r["title"])}</a>'
                   f'<small>{escape(r["source"]["name"])} · {r["published_at"][:10]} UTC</small></li>'
                   for r in safe)
    return f"""<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/assets/hlgdw-logo.svg">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="HLGDW">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>
body{{margin:0 auto;padding:5vh 6vw;max-width:720px;background:#050505;color:#f5f5f7;font:16px/1.6 system-ui,sans-serif;overflow-wrap:anywhere}}
a{{color:inherit;text-decoration:none}}a:hover,a:focus{{text-decoration:underline}}h1{{font-size:clamp(2rem,6vw,4rem);line-height:1.12;margin:1.3em 0 .7em}}
li{{padding:18px 0;border-top:1px solid #37373b}}ul{{list-style:none;padding:0}}small{{display:block;color:#aaaab0}}p a{{color:#f2c230}}
</style></head>
<body><main><a href="/"><img src="/assets/hlgdw-logo.svg" width="112" height="39" alt="HLGDW"></a>
<h1>今日头版<br>{day}</h1><p><a href="/#/today/{day}">进入完整日刊 →</a></p><ul>{rows}</ul></main>
<footer><a href="/#/today/archive">往期日刊</a></footer></body></html>
"""


def write_edition(root, edition):
    validate(edition)
    day = edition['date']
    path = root / PUBLIC
    data = encode(edition)
    if len(data) > 150 * 1024:
        raise ValueError('edition exceeds 150 KiB')
    days = read_json(path / 'index.json', {'days': []})['days']
    entry = {'date': day, 'updated_at': edition['updated_at'], 'count': len(edition['items'])}
    index = {'schema_version': '2.0', 'days': [entry] + [e for e in days if e['date'] != day]}
    atomic_write(path / (day + '.json'), data)
    atomic_write(root / share_path(day), share_html(edition).encode())
    atomic_write(path / 'index.json', encode(index))
    atomic_write(path / 'latest.json', data)


def verify(root):
    path = root / PUBLIC
    latest = read_json(path / 'latest.json')
    validate(latest)
    days = read_json(path / 'index.json')['days']
    delivered = [date.fromisoformat(d['date']).isoformat() for d in days]
    if sorted(set(delivered), reverse=True) != delivered or delivered[0] != latest['date']:
        raise ValueError('archive index not aligned with latest')
    for entry in days:
        day = entry['date']
        issue = read_json(path / (day + '.json'))
        if issue['date'] != day or issue['updated_at'] != entry['updated_at'] or len(issue['items']) != entry['count']:
            raise ValueError('archive entry mismatch')
        if day == latest['date'] and issue != latest:
            raise ValueError('latest and dated edition diverge')
        validate(issue)
        html = (root / share_path(day)).read_text(encoding='utf8')
        if f'/#/today/{day}' not in html or 'property="og:image"' not in html:
            raise ValueError('missing share metadata')
    return len(days)
