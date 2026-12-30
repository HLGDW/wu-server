import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as ai from '../js/ai-desk.js';
import * as track from '../js/track-desk.js';
import * as regions from '../js/regions.js';
import { collectSources, reviewSources } from '../scripts/review-sources.mjs';

const asOf = '2026-12-30';
const story = (fields = {}) => ({
  id: 'example', title: '测试', sourceName: '发布机构', sourceUrl: 'https://example.org/a', verifiedAt: asOf, ...fields,
});
const cli = fileURLToPath(new URL('../scripts/review-sources.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('全量核对公开数据模块中的 URL，去重后仍保留每个原始字段', () => {
  const urls = [];
  function visit(node) {
    if (typeof node === 'string' && /^https?:\/\//.test(node)) urls.push(new URL(node).href);
    else if (node && typeof node === 'object') Object.values(node).forEach(visit);
  }
  [ai, track, regions].forEach(visit);
  const { queue, current, summary } = reviewSources({ asOf });
  const groups = [...queue, ...current];
  assert.ok(urls.length > 0);
  assert.equal(summary.invalidUrls, 0);
  assert.equal(summary.uniqueUrls, new Set(urls).size);
  assert.equal(summary.duplicateReferences, urls.length - summary.uniqueUrls);
  assert.equal(groups.length, summary.uniqueUrls);
  assert.deepEqual(groups.flatMap(g => g.references.map(() => g.url)).sort(), urls.sort());
  assert.equal(new Set(collectSources().map(r => r.field)).size, urls.length);
  for (const area of ['ai', 'track', 'region']) assert.ok(summary.byArea[area].references > 0);
});

test('保留查询参数和原始署名，较新的引用不会掩盖同一来源里的旧日期或缺失字段', () => {
  const data = {
    AI_NEWS: [
      story({ sourceUrl: 'https://EXAMPLE.org:443/a', verifiedAt: '2026-11-30' }),
      story({ sourceName: ' ', date: asOf, verifiedAt: '' }),
      story({ sourceUrl: 'https://example.org/a?id=2' }),
    ],
    TRACK_NEWS: [story()],
  };
  const before = structuredClone(data);
  const { summary, queue, current } = reviewSources({ asOf, data });
  assert.deepEqual(data, before);
  assert.equal(summary.references, 4);
  assert.equal(summary.uniqueUrls, 2);
  assert.equal(summary.needsReview, 1);
  assert.equal(queue[0].priority, 1);
  assert.equal(queue[0].oldestDays, 30);
  assert.deepEqual(queue[0].references.map(r => r.reasons), [['stale'], ['missingCredit', 'missingDate'], []]);
  assert.equal(queue[0].references[1].ageDays, null);
  assert.equal(current[0].url, 'https://example.org/a?id=2');
});

test('跨闰日计算完整自然日，分别检查 29、30、90 天、未来日期和无效日期', () => {
  const data = { AI_NEWS: ['2024-03-01', '2024-02-29', '2023-12-31', '2024-03-31', '2024-02-31'].map((verifiedAt, i) =>
    story({ verifiedAt, sourceUrl: 'https://example.org/' + i })) };
  const { queue, current, summary } = reviewSources({ asOf: '2024-03-30', data });
  assert.equal(current[0].references[0].ageDays, 29);
  assert.deepEqual(queue.map(r => r.priority), [1, 1, 2, 3]);
  assert.deepEqual(queue.map(r => r.oldestDays), [null, null, 90, 30]);
  assert.deepEqual(summary.byReason, { stale: 2, futureDate: 1, invalidDate: 1 });
});

test('赛事入口不补写空票务地址，规则、场馆及补充来源保留各自核实记录', () => {
  const url = 'https://example.org/event';
  const data = {
    TRACK_EVENTS: [{ verifiedAt: asOf, name: '赛事', officialLinks: { official: url, tickets: '' },
      sources: [{ label: '赛事公告', url }] }],
    TRACK_RULES: [{ title: '规则', verifiedAt: asOf, basis: [{ label: '规则原文', url, verifiedAt: '' }] }],
    REGIONS: [{ venues: [{ name: '场馆', url, verifiedAt: asOf, sourceLabel: '场馆公告',
      note: '开放时段待核实。', moreSource: { url: 'https://example.org/info', label: '开放信息' } }] }],
  };
  const { summary, queue } = reviewSources({ asOf, data });
  assert.equal(summary.references, 5);
  assert.deepEqual(summary.byReason, { missingDate: 1, pending: 2 });
  assert.equal(queue[0].references.find(r => r.field.endsWith('.basis[0].url')).verifiedAt, '');
  assert.equal(queue[1].references[0].verifiedAt, asOf);
  assert.deepEqual(queue[1].references[0].notes, ['开放时段待核实。']);
});

test('无效地址独立排队，不输出带凭据地址，模块更新时间不能代替核实日期', () => {
  const data = { AI_DESK_UPDATED: asOf, AI_MODELS: ['', 'javascript:void(0)', 'https://name:test-secret@example.org/']
    .map(officialUrl => ({ name: '模型', maker: '发布方', officialUrl, publishedAt: asOf })) };
  const report = reviewSources({ asOf, data });
  assert.equal(report.summary.invalidUrls, 3);
  assert.equal(report.summary.uniqueUrls, 0);
  assert.equal(report.queue.length, 3);
  assert.ok(report.queue.every(item => !item.url && item.reasons.includes('missingDate')));
  assert.ok(!JSON.stringify(report).includes('test-secret'));
});

test('CLI 文本、JSON、默认日期、帮助与错误输入', () => {
  const json = run('--as-of', asOf, '--json');
  assert.equal(json.status, 0, json.stderr);
  assert.deepEqual(JSON.parse(json.stdout), reviewSources({ asOf }));
  assert.match(run('--as-of=' + asOf).stdout, /离线，只读/);
  assert.match(JSON.parse(run('--json').stdout).asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(run('--help').stdout, /--as-of/);
  for (const args of [['--as-of', '2026-02-29'], ['--as-of', '2026-2-3'], ['--as-of'], ['--write']]) {
    const result = run(...args);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.trim());
  }
});
