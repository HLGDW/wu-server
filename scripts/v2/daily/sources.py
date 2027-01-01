"""Read only documented feeds. Keep article bodies and community posts off disk."""
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from hashlib import sha256
from html import unescape
from http.client import HTTPException
import gzip
import io
import json
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, parse_qsl, urlencode
from urllib.request import Request, build_opener, HTTPRedirectHandler
from xml.etree import ElementTree as ET

UTC = timezone.utc
CST = timezone(timedelta(hours=8))
LIMIT = 3 * 1024 * 1024
UA = 'HLGDW-Wire/1.0 (+https://hlgdw.pages.dev/#/standards)'


@dataclass(frozen=True)
class Feed:
    name: str
    url: str
    site: str
    tier: str = 'L0'
    format: str = 'xml'
    morning_only: bool = False


# Data sources reviewed 2027-01-01. No scraping or API tokens. Editorial
# sources without a clear syndication agreement stay out of the robot.
FEEDS = {
    'qwen': Feed('通义千问', 'https://qwen.ai/research/rss', 'qwen.ai'),
    'openai': Feed('OpenAI', 'https://openai.com/news/rss.xml', 'openai.com'),
    'deepmind': Feed('Google DeepMind', 'https://deepmind.google/blog/rss.xml', 'deepmind.google'),
    'msr': Feed('Microsoft Research', 'https://www.microsoft.com/en-us/research/blog/feed/',
                'www.microsoft.com', morning_only=True),
    'aws': Feed('AWS', 'https://aws.amazon.com/blogs/machine-learning/feed/',
                'aws.amazon.com', morning_only=True),
    'qbitai': Feed('量子位', 'https://www.qbitai.com/feed', 'www.qbitai.com', 'L1'),
    'hn': Feed('Hacker News', 'https://hacker-news.firebaseio.com/v0/topstories.json',
               'news.ycombinator.com', 'L3', 'hn'),
    **{repo.split('/')[1]: Feed(repo, 'https://api.github.com/repos/' + repo +
                                '/releases?per_page=5', 'github.com', format='github')
       for repo in ['huggingface/transformers', 'vllm-project/vllm', 'ollama/ollama']},
}
TYPES = {'L0': ('official', 'official'), 'L1': ('press', 'reported'), 'L3': ('community', 'community')}
AI = re.compile(r'\b(?:ai|llms?|gpt\w*|models?|agents?|ml|gpu|inference|gemini|anthropic|claude|grok|'
                r'optimus|opus|openai|copilot|qwen|deepseek|robot\w*|neural|diffusion|chatgpt|transformers?|'
                r'open.weight|cuda|machine learning|deep learning)\b|人工智能|智能体|机器人|大模型', re.I)
SKIP = re.compile(r'\b(?:how to|guide to|tutorial|workshop|quickstart|walkthrough|step.by.step|'
                  r'getting started|learn to|best practices|how .* built|webinar|prompting|cookbook|tips for|'
                  r'build your|hands.on|customer stor\w+)\b|教程|实操|手把手|提示词|实战|使用指南', re.I)
SENSITIVE = re.compile(r'\b(?:safe\w*|cyber\w*|secur\w*|privacy|policy|legal|law|court|risk|litigation|'
                       r'fee\w*|pric\w*|bill\w*|cost\w*|ranking\w*|leaderboard|beat\w*|sota|health\w*|'
                       r'financial|bench\w*|eval\w*|perform\w*|faster|fastest|best|first|cheaper|'
                       r'efficien\w*|vulnerab\w*|attack\w*|claim\w*|regulat\w*)\b|[%$€£¥]|安全|法[规律]|'
                       r'隐私|定价|价格|计费|榜单|性能|评测|基准|医疗|排名|最快|首个', re.I)
ANNOUNCE = re.compile(r'\b(?:introducing|announcing|releas(?:e|ed|ing)|launch(?:es|ing)?|'
                      r'now available|roll(?:s|ing) out|updates?)\b|发布|上线|更新', re.I)


def iso(dt):
    if dt.tzinfo is None:
        raise ValueError('time zone required')
    return dt.astimezone(UTC).isoformat(timespec='seconds').replace('+00:00', 'Z')


def instant(value):
    if not isinstance(value, str):
        raise ValueError('invalid time')
    try:
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except ValueError:
        dt = parsedate_to_datetime(value)
    if dt.tzinfo is None:
        raise ValueError('missing time zone')
    return dt.astimezone(UTC)


def clean(value, size=200):
    text = re.sub(r'<[^>]*>', ' ', unescape(value or ''))
    text = re.sub(r'[\x00-\x1f\u202a-\u202e\u2066-\u2069]', ' ', text)
    return ' '.join(text.split())[:size]


def canonical(url, source):
    if not url or not url.isascii() or len(url) > 2000 or re.search(r'[\s\\<>"\x00-\x1f]', url):
        raise ValueError('invalid source URL')
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.netloc.lower() != source.site or not parts.path.startswith('/'):
        raise ValueError('off-site URL')
    if source.format == 'github' and not parts.path.startswith('/' + source.name + '/releases/tag/'):
        raise ValueError('wrong project')
    if source.format == 'hn' and not re.fullmatch(r'/item\?id=\d+', parts.path + '?' + parts.query):
        raise ValueError('wrong thread')
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith('utm_') and k.lower() not in ('gclid', 'fbclid', 'ref')]
    return parts._replace(netloc=source.site, query=urlencode(query), fragment='').geturl()


def story_id(url):
    return 'ai-' + sha256(url.rstrip('/').encode()).hexdigest()[:16]


def item(key, title, url, when, fetched, **meta):
    feed = FEEDS[key]
    title = clean(title)
    if not title or SKIP.search(title) or '/customer-stories/' in url:
        return None
    if key in ('msr', 'aws', 'hn') and (not AI.search(title) or 'claude shannon' in title.casefold()):
        return None
    if when > fetched or when < fetched - timedelta(days=30):
        return None
    link = canonical(url, feed)
    source_type, confidence = TYPES[feed.tier]
    if key == 'hn':
        kind, category = 'discussion', '社区讨论'
    elif feed.format == 'github':
        kind, category = 'update', '开源动态'
    elif ANNOUNCE.search(title):
        kind, category = 'release', '模型与产品'
    elif key in ('msr', 'deepmind', 'qwen'):
        kind, category = 'research', '研究进展'
    else:
        kind, category = 'news', '行业动态'
    return dict(id=story_id(link), desk='ai', title=title, url=link,
                published_at=iso(when), fetched_at=iso(fetched), kind=kind, category=category,
                source=dict(id=key, name=feed.name, url=link, type=source_type, tier=feed.tier),
                confidence=confidence, tags=[feed.name, category], **meta)


def parse_feed(key, data, fetched):
    feed = FEEDS[key]
    if feed.format == 'github':
        entries = json.loads(data)
        if not isinstance(entries, list):
            raise ValueError('invalid releases')
        for row in entries[:5]:
            if not row.get('draft') and not row.get('prerelease') and row.get('published_at'):
                yield item(key, feed.name + ' ' + row['tag_name'], row['html_url'],
                           instant(row['published_at']), fetched)
        return
    if re.search(br'<!DOCTYPE|<!ENTITY|\x00', data, re.I):
        raise ValueError('unsupported XML')
    root = ET.fromstring(data)
    if root.tag == 'rss':
        entries = root.findall('./channel/item')
    elif root.tag == '{http://www.w3.org/2005/Atom}feed':
        entries = root.findall('{*}entry')
    else:
        raise ValueError('expected RSS or Atom')
    for row in entries[:15]:
        link = row.find('{*}link')
        when = row.findtext('{*}pubDate') or row.findtext('{*}published') or row.findtext('{*}updated')
        if link is not None and when:
            try:
                yield item(key, row.findtext('{*}title'), (link.text or link.get('href') or '').strip(),
                           instant(when), fetched)
            except (ValueError, OverflowError):
                continue


def discussion(row, fetched):
    if not isinstance(row, dict) or row.get('type') != 'story' or row.get('dead') or row.get('deleted'):
        return None
    if not all(type(row.get(k)) == int and row[k] >= 0 for k in ('score', 'time', 'id')):
        return None
    if type(row.get('descendants', 0)) != int or row.get('descendants', 0) < 0:
        return None
    return item('hn', row['title'], 'https://news.ycombinator.com/item?id=' + str(row['id']),
                datetime.fromtimestamp(row['time'], UTC), fetched,
                comments=row.get('descendants', 0), score=row['score'], snapshot_at=iso(fetched))


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def download(url, retry=True, timeout=12):
    request = Request(url, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
    for attempt in range(2):
        try:
            with build_opener(DirectOnly).open(request, timeout=timeout) as response:
                data = response.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError('large response')
            if data.startswith(b'\x1f\x8b'):
                with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
                    data = stream.read(LIMIT + 1)
                if len(data) > LIMIT:
                    raise ValueError('large response')
            return data
        except HTTPError as error:
            if not retry or attempt or (error.code != 429 and error.code < 500):
                raise
        except (TimeoutError, URLError):
            if attempt or not retry:
                raise
        time.sleep(2)


def collect(keys):
    """At most 50 requests. One serial stream per host including GitHub."""
    groups = {}
    for key in keys:
        groups.setdefault(urlsplit(FEEDS[key].url).hostname, []).append(key)

    def group(source_keys):
        for key in source_keys:
            rows = []
            try:
                if key == 'hn':
                    deadline = time.monotonic() + 60
                    data = download(FEEDS[key].url, retry=False, timeout=8)
                    missed = 0
                    # Stop starting new requests after the per-source budget.
                    # Keep already parsed snapshots and label the source partial.
                    for thread in json.loads(data)[:30]:
                        remaining = deadline - time.monotonic()
                        if remaining < 1:
                            missed += 1
                            break
                        if type(thread) != int:
                            continue
                        try:
                            msg = download(f'https://hacker-news.firebaseio.com/v0/item/{thread}.json',
                                           retry=False, timeout=min(7, remaining))
                            rows.append(discussion(json.loads(msg), datetime.now(UTC)))
                        except (OSError, HTTPException, ValueError, KeyError, TypeError, EOFError, OverflowError):
                            missed += 1
                            if missed >= 3:
                                break
                    status = 'partial' if missed else 'ok'
                else:
                    data = download(FEEDS[key].url)
                    rows = list(parse_feed(key, data, datetime.now(UTC)))
                    status = 'ok'
                yield key, status, [x for x in rows if x][:15]
            except (OSError, HTTPException, ValueError, KeyError, ET.ParseError, TypeError, EOFError,
                    AttributeError, OverflowError) as exc:
                yield key, type(exc).__name__, []

    candidates, health = {}, {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        for batch in pool.map(lambda group_keys: list(group(group_keys)), groups.values()):
            for key, status, rows in batch:
                health[key] = {'status': status, 'items': len(rows)}
                for row in rows:
                    candidates.setdefault(row['id'], row)
    return list(candidates.values()), health
