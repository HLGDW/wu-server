"""Two daily collections; only approved items may be written to the site."""
import argparse
import json
from datetime import datetime, timedelta
import os
from pathlib import Path
import re
import sys

from edition import (PUBLIC, approve, atomic_write, eligible, encode, merge,
                     metadata, read_json, share_html, share_path, validate, verify, write_edition)
from sources import FEEDS, UTC, CST, collect, instant, iso

ROOT = Path(__file__).resolve().parents[3]


def private_dir(path):
    path = path.resolve()
    if path == ROOT or ROOT in path.parents:
        raise ValueError('review work must be outside the repository')
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    return path


def trial_complete(root, now):
    archive = read_json(root / PUBLIC / 'index.json')['days']
    if instant(archive[-1]['updated_at']) + timedelta(days=14) > now:
        return False
    checked = set()
    for day in archive:
        rows = read_json(root / PUBLIC / (day['date'] + '.json'))['items']
        checked.update(r['id'] for r in rows if r.get('approval') == 'editor')
        if len(checked) >= 40:
            return True
    return False


def match_topic(candidate, published):
    """Flag similar headlines for the editor. Do not merge on similarity alone."""
    def tokens(row):
        return set(re.findall(r'[a-z0-9.]+|[\u4e00-\u9fff]', row['title'].casefold()))
    terms = tokens(candidate)
    for row in published:
        if abs(instant(row['published_at']) - instant(candidate['published_at'])) > timedelta(hours=48):
            continue
        other = tokens(row)
        if len(terms) >= 4 and len(terms & other) >= .72 * len(terms | other):
            return row['id']
    return None


def pending(rows, prior, current, now, steady):
    """Keep the existing private queue, including deferred/rejected decisions."""
    old = current['items']
    ids = {x['id'] for x in old}
    queue = {r['id']: r for r in prior if r['id'] not in ids
             and instant(r['published_at']) >= now - timedelta(days=30)}
    approved = []
    for record in sorted(rows, key=lambda r: (r['source']['tier'], r['id'])):
        row = metadata(record)
        rid = row['id']
        if rid in ids:
            continue
        known = queue.get(rid)
        if known:
            continue
        similar = match_topic(row, old + approved)
        recent = instant(row['published_at']) >= now - timedelta(hours=48)
        if steady and recent and eligible(row) and not similar:
            approved.append(approve(row, now))
            queue.pop(rid, None)
        else:
            queue[rid] = dict(row, decision='hold', title_zh='', summary='', related_id=similar)
    return list(queue.values()), approved


def rebuild(root, target):
    days = read_json(root / PUBLIC / 'index.json')['days']
    for entry in days:
        record = read_json(root / PUBLIC / (entry['date'] + '.json'))
        atomic_write(target / share_path(entry['date']), share_html(record).encode())
    return len(days)


def correct(root, target, edits, now):
    """Reissue every snapshot of an affected story, keeping original dates."""
    index = read_json(root / PUBLIC / 'index.json')
    revised, seen = {}, set()
    if not edits or len({edit['id'] for edit in edits}) != len(edits):
        raise ValueError('missing or duplicate correction')
    for entry in index['days']:
        day = entry['date']
        edition = read_json(root / PUBLIC / (day + '.json'))
        for edit in edits:
            item = next((r for r in edition['items'] if r['id'] == edit['id']), None)
            if not item:
                continue
            seen.add(edit['id'])
            if (item.get('title_zh'), item['summary']) == (edit['title_zh'], edit['summary']):
                continue
            item['title_zh'], item['summary'] = edit['title_zh'], edit['summary']
            item.setdefault('history', []).append(dict(action='correction', at=iso(now),
                                                       note=edit['reason'], source_url=item['url']))
            item.update(approve(item, instant(item['last_verified']), manual=True))
            revised[day] = edition
    if len(seen) != len(edits):
        raise ValueError('correction target not found')
    for edition in revised.values():
        validate(edition)
        if len(encode(edition)) > 150 * 1024:
            raise ValueError('corrected edition exceeds the size budget')
    for day, edition in revised.items():
        edition['revision'] += 1
        data = encode(edition)
        atomic_write(target / PUBLIC / (day + '.json'), data)
        atomic_write(target / share_path(day), share_html(edition).encode())
        if day == index['days'][0]['date']:
            atomic_write(target / PUBLIC / 'latest.json', data)
    return bool(revised)


def run(root, work, mode='daily', policy='trial', dry_run=False, skip=()):
    verify(root)
    current = read_json(root / PUBLIC / 'latest.json')
    target = work / 'preview' if dry_run else root
    queue_file = work / 'review.json'
    prior = read_json(queue_file, [])
    if any(row.get('decision') not in ('hold', 'publish', 'reject') for row in prior):
        raise ValueError('unknown editorial decision')
    now = datetime.now(UTC)
    health, queue, approved, corrected = {}, prior, [], False
    steady = policy == 'steady' and trial_complete(root, now)
    if mode == 'daily':
        keys = [k for k, feed in FEEDS.items() if k not in skip and
                (not feed.morning_only or now.astimezone(CST).hour < 16)]
        rows, health = collect(keys)
        now = datetime.now(UTC)
        queue, approved = pending(rows, prior, current, now, steady)
    elif mode == 'review':
        approved = [approve(r, now, manual=True) for r in prior if r['decision'] == 'publish']
    elif mode == 'correct':
        corrected = correct(root, target, read_json(work / 'corrections.json'), now)
        if not dry_run:
            verify(root)
    elif mode == 'rebuild':
        rebuild(root, target)
    else:
        raise ValueError('unknown mode')
    edition = merge(current, approved, now)
    if edition:
        if dry_run:
            atomic_write(target / PUBLIC / 'index.json', (root / PUBLIC / 'index.json').read_bytes())
        write_edition(target, edition)
        if not dry_run:
            verify(root)
            published = {r['id'] for r in edition['items']}
            queue = [r for r in queue if r['id'] not in published]
    if mode in ('review', 'daily'):
        atomic_write(queue_file, encode(queue))
        queue_file.chmod(0o600)
    failed = bool(mode == 'daily' and not any(s['status'] == 'ok' for s in health.values()))
    result = dict(mode=mode, sampled_at=iso(now), policy='steady' if steady else 'trial',
                  date=(edition or current)['date'], changed=bool(edition) or corrected,
                  publish=not dry_run and not failed and (bool(edition) or corrected or mode == 'rebuild'),
                  dry_run=dry_run, sources=health, all_failed=failed,
                  pending=sum(1 for r in queue if r.get('decision') == 'hold'))
    atomic_write(work / 'summary.json', encode(result))
    return result


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--mode', choices=['daily', 'review', 'correct', 'rebuild', 'check'], default='daily')
    cli.add_argument('--work', type=Path)
    cli.add_argument('--policy', choices=['trial', 'steady'], default='trial')
    cli.add_argument('--dry-run', action='store_true')
    cli.add_argument('--skip', choices=sorted(FEEDS), nargs='*', default=[])
    args = cli.parse_args()
    if args.mode == 'check':
        print(f'{verify(ROOT)} edition(s) verified')
        return 0
    if not args.work:
        cli.error('--work must identify a private directory outside the repository')
    if os.environ.get('GITHUB_ACTIONS') == 'true':
        if args.mode != 'daily' or args.policy != 'trial' or not args.dry_run:
            cli.error('the GitHub job can only run an anonymous collection trial')
    result = run(ROOT, private_dir(args.work), args.mode, args.policy, args.dry_run, args.skip)
    print(json.dumps(result, ensure_ascii=True))
    return 2 if result['all_failed'] else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, TypeError, KeyError, IndexError) as exc:
        # Do not echo source payloads, private queue entries or environment.
        print('Edition validation stopped:', type(exc).__name__, file=sys.stderr)
        sys.exit(2)
