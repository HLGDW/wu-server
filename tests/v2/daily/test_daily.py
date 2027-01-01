"""Offline contract checks. All generated editions live in a temporary directory."""
from datetime import datetime, timedelta
import copy
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
import contextlib
import io
import os
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[3] / 'scripts/v2/daily'
sys.path.insert(0, str(SCRIPTS))
import edition as ed
import run as daily
import sources as src
import report as trial_report
sys.path.pop(0)


def story(n, now):
    return src.item('openai', 'Introducing product ' + str(n),
                    f'https://openai.com/index/test-news-{n}', now - timedelta(hours=1), now)


class Pipeline(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / 'site'
        self.work = Path(folder.name) / 'private'
        self.work.mkdir()
        self.now = datetime.now(src.UTC).replace(microsecond=0)
        self.row = story(1, self.now)
        self.approved = ed.approve(self.row, self.now)
        self.issue = ed.merge(None, [self.approved], self.now)
        ed.write_edition(self.root, self.issue)

    def latest(self):
        return ed.read_json(self.root / ed.PUBLIC / 'latest.json')

    def test_feed_filtering(self):
        xml = b'<rss><channel><item><title>Introducing AI</title><link>https://openai.com/index/new/?utm_id=x#test</link><pubDate>' + src.iso(self.now).encode() + b'</pubDate><description>Private payload</description></item></channel></rss>'
        row = next(src.parse_feed('openai', xml, self.now))
        self.assertEqual(row['url'], 'https://openai.com/index/new/')
        self.assertNotIn('Private payload', str(row))
        self.assertEqual(row['id'], src.story_id('https://openai.com/index/new'))
        with self.assertRaises(ValueError):
            list(src.parse_feed('openai', b'<html/>', self.now))
        with self.assertRaises(ValueError):
            list(src.parse_feed('openai', b'<!DOCTYPE rss><rss/>', self.now))

    def test_url_and_time(self):
        for url in ('http://openai.com/a', 'https://openai.com.evil.invalid/a',
                    'https://openai.com@invalid.test/a', 'javascript:void(0)'):
            with self.assertRaises(ValueError):
                src.canonical(url, src.FEEDS['openai'])
        with self.assertRaises(ValueError):
            src.instant('2027-01-01')
        for delta in (timedelta(seconds=1), timedelta(days=-35)):
            self.assertIsNone(src.item('qwen', 'An AI announcement', 'https://qwen.ai/a',
                                       self.now + delta, self.now))

    def test_no_tutorials_or_overclaim(self):
        for title in ('How to use AI', 'AI 提示词', 'An AI guide to inference'):
            self.assertIsNone(src.item('openai', title, 'https://openai.com/a', self.now, self.now))
        for title in ('Introducing cheaper models', 'Introducing a safety case', 'New pricing updates',
                      'Introducing GPT benchmark results', 'Introducing our latest policy'):
            row = src.item('openai', title, 'https://openai.com/a', self.now, self.now)
            self.assertFalse(ed.eligible(row))
        self.assertIsNone(src.discussion({'type': 'story', 'deleted': True}, self.now))

    def test_community_heat_is_never_proof(self):
        row = src.discussion(dict(id=1, type='story', title='New AI release', time=int(self.now.timestamp()),
                                  score=12345, descendants=42), self.now)
        self.assertEqual(row['comments'], 42)
        self.assertFalse(ed.eligible(row))
        with self.assertRaises(ValueError):
            ed.approve(row, self.now)
        entry = ed.approve(dict(row, title_zh='讨论', summary='编辑选读'), self.now, True)
        self.assertEqual(entry['confidence'], 'community')
        self.assertNotIn('编辑选读', ed.share_html(ed.merge(None, [entry], self.now)))

    def test_slow_thread_reader_stops_at_budget(self):
        sample = (b'{"id":10,"type":"story","title":"AI debate","time":' +
                  str(int(self.now.timestamp())).encode() + b',"score":5}')
        with patch.object(src, 'download', side_effect=[b'[10,11,12]', sample]) as fetch, \
                patch.object(src.time, 'monotonic', side_effect=[0, 1, 61]):
            stories, health = src.collect(['hn'])
        self.assertEqual(fetch.call_count, 2)
        self.assertEqual(stories[0]['url'], 'https://news.ycombinator.com/item?id=10')
        self.assertEqual(health['hn']['items'], 1)
        self.assertEqual(health['hn']['status'], 'partial')

    def test_only_publishable_fields(self):
        public = ed.approve(dict(self.row, private_note='review text', decision='hold'), self.now)
        self.assertNotIn('private_note', public)
        self.assertNotIn('decision', public)
        unsafe = copy.deepcopy(self.issue)
        unsafe['items'][0]['note'] = 'internal'
        with self.assertRaises(ValueError):
            ed.validate(unsafe)

    def test_no_false_new_issue(self):
        tomorrow = self.now + timedelta(days=1)
        self.assertIsNone(ed.merge(self.issue, [], tomorrow))
        self.assertIsNone(ed.merge(self.issue, [self.approved], tomorrow))
        with self.assertRaises(ValueError):
            ed.merge(self.issue, [], self.now - timedelta(minutes=1))

    def test_two_runs_revise_one_day(self):
        updated = ed.merge(self.issue, [ed.approve(story(2, self.now), self.now)], self.now)
        ed.write_edition(self.root, updated)
        self.assertEqual(self.latest()['revision'], 2)
        self.assertEqual(ed.verify(self.root), 1)
        self.assertEqual(len(self.latest()['items']), 2)

    def test_new_day_preserves_archived_edition(self):
        tomorrow = self.now + timedelta(days=1)
        update = ed.approve(story(2, tomorrow), tomorrow)
        ed.write_edition(self.root, ed.merge(self.issue, [update], tomorrow))
        self.assertEqual(ed.verify(self.root), 2)
        self.assertEqual(ed.read_json(self.root / ed.PUBLIC / (self.issue['date'] + '.json')), self.issue)
        self.assertEqual(self.latest()['revision'], 1)

    def test_cst_date_boundary(self):
        edge = src.instant('2026-12-31T16:00:00Z')
        issue = ed.merge(None, [ed.approve(story(1, edge), edge)], edge)
        self.assertEqual(issue['date'], '2027-01-01')

    def test_no_publication_without_sources(self):
        with patch.object(daily, 'collect', return_value=([], {'openai': {'status': 'timeout'}})):
            result = daily.run(self.root, self.work)
        self.assertTrue(result['all_failed'])
        self.assertFalse(result['publish'])
        self.assertEqual(self.issue, self.latest())

    def test_partial_outage_trial_hold_review_and_replay(self):
        heartbeat = {'qwen': {'status': 'timeout'}, 'openai': {'status': 'ok'}}
        with patch.object(daily, 'collect', return_value=([story(2, self.now)], heartbeat)):
            outcome = daily.run(self.root, self.work, policy='steady')
        self.assertEqual(outcome['policy'], 'trial')
        self.assertFalse(outcome['publish'])
        self.assertEqual(outcome['pending'], 1)
        self.assertFalse(outcome['all_failed'])
        candidates = ed.read_json(self.work / 'review.json')
        candidates[0].update(decision='publish', title_zh='发布动态', summary='短导读')
        ed.atomic_write(self.work / 'review.json', ed.encode(candidates))
        self.assertFalse(daily.run(self.root, self.work, mode='review', dry_run=True)['publish'])
        self.assertEqual(self.issue, self.latest())
        self.assertTrue(daily.run(self.root, self.work, mode='review')['publish'])
        self.assertFalse(daily.run(self.root, self.work, mode='review')['publish'])
        self.assertEqual(len(self.latest()['items']), 2)

    def test_near_duplicates_hold_only(self):
        title = 'Introducing new AI model for multilingual coding'
        row = dict(story(3, self.now), title=title)
        old = dict(self.approved, title=title + ' now')
        queue, accepted = daily.pending([row], [], {'items': [old]}, self.now, True)
        self.assertFalse(accepted)
        self.assertEqual(queue[0]['related_id'], old['id'])

    def test_automatic_only_for_recent_official_feed(self):
        new = story(2, self.now)
        stale = story(3, self.now - timedelta(days=4))
        q, ready = daily.pending([new, stale], [], self.issue, self.now, True)
        self.assertEqual([r['id'] for r in ready], [new['id']])
        self.assertEqual(q[0]['id'], stale['id'])

    def test_rebuild_and_private_paths(self):
        with self.assertRaises(ValueError):
            daily.private_dir(daily.ROOT / 'data/v2/daily/tmp')
        path = self.root / ed.share_path(self.issue['date'])
        before = path.read_bytes()
        self.assertFalse(daily.run(self.root, self.work, mode='rebuild', dry_run=True)['publish'])
        self.assertEqual(before, path.read_bytes())
        self.assertIn(b'?date=', before)

    def test_correction_reaches_all_snapshots(self):
        tomorrow = self.now + timedelta(days=1)
        ed.write_edition(self.root, ed.merge(self.issue, [ed.approve(story(2, tomorrow), tomorrow)], tomorrow))
        edits = [dict(id=self.row['id'], reason='更正名称', title_zh='修正标题', summary='修正导读')]
        self.assertTrue(daily.correct(self.root, self.root, edits, tomorrow))
        self.assertFalse(daily.correct(self.root, self.root, edits, tomorrow))
        self.assertEqual(ed.verify(self.root), 2)
        for d in ed.read_json(self.root / ed.PUBLIC / 'index.json')['days']:
            issue = ed.read_json(self.root / ed.PUBLIC / (d['date'] + '.json'))
            entry = next(it for it in issue['items'] if it['id'] == self.row['id'])
            self.assertEqual(entry['history'][0]['note'], '更正名称')
            self.assertEqual(entry['status'], 'corrected')

    def test_requires_fourteen_days_and_forty_real_reviews(self):
        self.assertFalse(daily.trial_complete(self.root, self.now + timedelta(days=15)))
        approved = [ed.approve(dict(story(i, self.now), title_zh='编辑签发', summary='经过审核'),
                               self.now, True) for i in range(2, 42)]
        ed.write_edition(self.root, ed.merge(self.issue, approved, self.now))
        self.assertFalse(daily.trial_complete(self.root, self.now + timedelta(days=13)))
        self.assertTrue(daily.trial_complete(self.root, self.now + timedelta(days=14)))

    def test_held_candidate_not_promoted_silently(self):
        row = story(2, self.now)
        queue, _ = daily.pending([row], [], self.issue, self.now, False)
        queue, accepted = daily.pending([row], queue, self.issue, self.now, True)
        self.assertFalse(accepted)
        self.assertEqual(queue[0]['decision'], 'hold')

    def test_schedule_never_accepts_mutating_modes(self):
        for flags in (['--mode', 'daily'], ['--mode', 'daily', '--policy', 'steady', '--dry-run'],
                      ['--mode', 'correct'], ['--mode', 'review'], ['--mode', 'rebuild']):
            with patch.dict(os.environ, {'GITHUB_ACTIONS': 'true'}), \
                    patch.object(sys, 'argv', ['run.py', '--work', str(self.work), *flags]), \
                    contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as exc:
                daily.main()
            self.assertEqual(exc.exception.code, 2)

    def test_trial_produces_public_counts_only(self):
        health = {'openai': {'status': 'ok', 'items': 1}}
        with patch.object(daily, 'collect', return_value=([story(2, self.now)], health)):
            result = daily.run(self.root, self.work, dry_run=True)
        summary = trial_report.report(result)
        self.assertIn('OpenAI | ok | 1', summary)
        self.assertNotIn(story(2, self.now)['title'], summary)
        self.assertNotIn(story(2, self.now)['url'], summary)
        self.assertEqual(self.latest(), self.issue)
        with self.assertRaises(ValueError):
            trial_report.report(dict(result, publish=True))
        with self.assertRaises(ValueError):
            trial_report.report(dict(result, changed=True))

    def test_trial_workflow_read_only(self):
        config = (daily.ROOT / '.github/workflows/v2-daily.yml').read_text(encoding='utf8')
        self.assertIn('contents: read', config)
        self.assertIn('persist-credentials: false', config)
        self.assertIn('--mode daily --policy trial --dry-run', config)
        self.assertIn('GITHUB_STEP_SUMMARY', config)
        self.assertNotRegex(config, r'contents: write|git push|wrangler|secrets\.|vars\.|deploy|upload-artifact')

    def test_public_issue_and_share_are_consistent(self):
        html = ed.share_html(self.issue)
        self.assertIn('og:image', html)
        self.assertIn('/#/today/' + self.issue['date'], html)
        self.assertNotIn('review.json', html)
        bad = dict(self.issue, items=self.issue['items'] * 2)
        with self.assertRaises(ValueError):
            ed.write_edition(self.root, bad)
        self.assertEqual(self.latest(), self.issue)
