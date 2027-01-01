import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateContent, isValidDate, isHttpUrl } from '../scripts/verify-content.mjs';
import { getCatalogue } from '../js/catalogue.js';
import { WORKFLOWS } from '../js/flows.js';
import { TRACK_RULES, TRACK_EVENTS, TRACK_NEWS, TRACK_OFFICIAL_LINKS } from '../js/track-desk.js';
import { CALENDAR_2027 } from '../js/pages/track.js';
import { AI_NEWS, AI_MODELS, AI_BUNDLES } from '../js/ai-desk.js';
import { REGIONS } from '../js/regions.js';
import { TRUST_PAGES, NOTES } from '../js/trust-data.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OLD_IDS = ['handbook', 'wallpaper', 'tee', 'badge', 'slides', 'training', 'wallpaper-2', 'mat',
  'calendar', 'posters', 'scores', 'workflows', 'lab-notes', 'cap', 'towel', 'bottle'];
const NEW_IDS = ['rules-card', 'training-pro', 'wallpaper-3', 'pcb-ruler', 'bib-pocket', 'brass-bookmark', 'mark-8k'];

const TOOLS = 'split-board relay-plan meet-order pace-band lap-watch adc-steps uart-clock fixed-point fft-bins ai-budget ai-votes shot-list brief-pack time-block publish-check'.split(' ');
const CITY_IDS = 'hefei fuyang shanghai beijing guangzhou shenzhen hangzhou chengdu tokyo london berlin eugene'.split(' ').map(slug => 'city-' + slug);
const ALL_IDS = [...OLD_IDS, ...NEW_IDS, ...TOOLS, ...CITY_IDS];

test('日期与 URL 校验辅助函数', () => {
  assert.equal(isValidDate('2026-12-30'), true);
  for (const bad of ['2026-02-30', '2026-13-01', '2026-1-1', '20261230', '', null]) {
    assert.equal(isValidDate(bad), false, String(bad));
  }
  assert.equal(isHttpUrl('https://example.com/a'), true);
  assert.equal(isHttpUrl('http://example.com'), true);
  for (const bad of ['javascript:alert(1)', 'ftp://example.com', '//example.com', '/relative', '', null]) {
    assert.equal(isHttpUrl(bad), false, String(bad));
  }
});

test('verify-content 全量校验通过', async () => {
  const report = await validateContent({ root: ROOT });
  assert.deepEqual(report.errors, []);
  assert.equal(report.ok, true);
  assert.equal(report.stats.catalogue.total, 50);
  assert.equal(report.stats.track.rules, 8);
  assert.equal(report.stats.track.events, 6);
  assert.ok(report.stats.track.news >= 8);
  assert.ok(report.stats.track.officialLinks >= 10);
  assert.ok(report.stats.ai.news >= 12);
  assert.ok(report.stats.ai.models >= 6);
  assert.equal(report.stats.ai.bundles, 8);
});

test('好物目录 50 件，原有入口与 8K 壁纸的名称、大小和类型均匹配', async () => {
  const items = await getCatalogue();
  assert.equal(items.length, 50);
  const ids = items.map(item => item.id);
  assert.equal(new Set(ids).size, 50);
  for (const id of ALL_IDS) assert.ok(ids.includes(id), 'missing ' + id);
  assert.deepEqual(ids.filter(id => !OLD_IDS.includes(id)).sort(), [...NEW_IDS, ...TOOLS, ...CITY_IDS].sort());
  assert.equal(items.filter(item => item.mode === 'download').length, 28);
  assert.equal(items.filter(item => item.mode === 'online').length, 13);
  assert.equal(items.filter(item => item.mode === 'interest').length, 9);
  const downloads = items.filter(item => item.mode === 'download');
  for (const item of downloads) {
    const file = join(ROOT, 'downloads', item.file);
    assert.ok(existsSync(file), 'missing downloads/' + item.file);
    assert.equal(statSync(file).size, item.bytes, item.id + ' bytes mismatch');
    assert.equal(item.download, '/downloads/' + item.file);
  }
  assert.deepEqual(Object.fromEntries(downloads.filter(item => NEW_IDS.includes(item.id))
    .map(item => [item.id, item.file])), {
    'rules-card': 'rules-card.pdf', 'training-pro': 'training-pro.xlsx', 'wallpaper-3': 'wallpaper-3.zip',
    'mark-8k': 'hlgdw-black-8k.png',
  });
  for (const item of items) {
    for (const name of [item.image.slice(1)]) {
      assert.ok(existsSync(join(ROOT, name)), 'missing ' + name);
    }
    if (item.mode === 'interest') assert.ok(existsSync(join(ROOT, `assets/detail-${item.id}.webp`)), item.id + ' detail');
    (item.preview || []).forEach((_, index) => {
      const name = `assets/preview-${item.id}-${index + 1}.webp`;
      assert.ok(existsSync(join(ROOT, name)), 'missing ' + name);
    });
  }
  for (const id of NEW_IDS) {
    const item = items.find(row => row.id === id);
    assert.ok(Array.isArray(item.aliases) && item.aliases.length > 0, id + ' aliases');
    for (const name of [`assets/product-${id}.webp`]) assert.ok(existsSync(join(ROOT, name)));
    if (Object.hasOwn({ 'rules-card': 1, 'training-pro': 1, 'wallpaper-3': 1 }, id)) {
      assert.ok(Array.isArray(item.preview) && item.preview.length === 2, id + ' previews');
      for (const n of [1, 2]) assert.ok(existsSync(join(ROOT, `assets/preview-${id}-${n}.webp`)));
    }
  }
  for (const id of ['pcb-ruler', 'bib-pocket', 'brass-bookmark']) {
    assert.ok(existsSync(join(ROOT, `assets/detail-${id}.webp`)), id + ' detail');
  }
  const mark = items.find(item => item.id === 'mark-8k');
  assert.equal(mark.image, '/assets/product-mark-8k.webp');
  assert.equal(mark.bytes, 1078831);
  assert.equal(mark.format, 'PNG');
  const png = readFileSync(join(ROOT, 'downloads', mark.file));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.subarray(12, 16).toString(), 'IHDR');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [7680, 4800]);
  assert.equal(png.subarray(-8, -4).toString(), 'IEND');
  const training = items.find(item => item.id === 'training');
  assert.ok(training.aliases.includes('训练表'));
});

test('田径资料台数据：最低数量、赛历对应、唯一 ID 与来源', () => {
  assert.ok(TRACK_RULES.length >= 8);
  assert.ok(TRACK_EVENTS.length >= 6);
  assert.ok(TRACK_NEWS.length >= 8);
  assert.ok(TRACK_OFFICIAL_LINKS.length >= 10);
  assert.equal(new Set(TRACK_RULES.map(rule => rule.slug)).size, TRACK_RULES.length);
  assert.equal(new Set(TRACK_EVENTS.map(event => event.slug)).size, TRACK_EVENTS.length);
  assert.equal(new Set(TRACK_NEWS.map(item => item.id)).size, TRACK_NEWS.length);
  const calendarNames = new Set(CALENDAR_2027.map(meet => meet.name));
  for (const event of TRACK_EVENTS) {
    assert.ok(calendarNames.has(event.calendarName), 'calendarName missing: ' + event.calendarName);
    assert.match(event.startDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(event.endDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(event.sources.length > 0 && event.sources.every(source => /^https?:\/\//.test(source.url)));
  }
  assert.equal(new Set(TRACK_EVENTS.map(event => event.calendarName)).size, TRACK_EVENTS.length);
  for (const item of TRACK_NEWS) {
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(item.sourceUrl, /^https?:\/\//);
    assert.ok(item.points.length > 0);
  }
  for (const link of TRACK_OFFICIAL_LINKS) assert.match(link.url, /^https?:\/\//);
  const rules = new Map(TRACK_RULES.map(rule => [rule.slug, rule]));
  assert.ok(rules.has('wind-legal'));
});

test('AI 动态数据：数量、任务全覆盖与引用完整', () => {
  assert.ok(AI_NEWS.length >= 12);
  assert.ok(AI_MODELS.length >= 6);
  assert.equal(AI_BUNDLES.length, 8);
  const tasks = ['code', 'study', 'write', 'image', 'math', 'agent', 'long', 'budget'];
  assert.deepEqual(AI_BUNDLES.map(bundle => bundle.task).sort(), [...tasks].sort());
  const flowIds = new Set(WORKFLOWS.map(flow => flow.id));
  const modelIds = new Set(AI_MODELS.map(model => model.id));
  const newsIds = new Set(AI_NEWS.map(item => item.id));
  assert.equal(modelIds.size, AI_MODELS.length);
  assert.equal(newsIds.size, AI_NEWS.length);
  for (const bundle of AI_BUNDLES) {
    assert.ok(bundle.title && bundle.summary, bundle.task + ' text');
    assert.ok(bundle.models.length > 0, bundle.task + ' models');
    for (const entry of bundle.models) {
      const id = typeof entry === 'string' ? entry : entry.id;
      assert.ok(modelIds.has(id), bundle.task + ' unknown model ' + id);
    }
    assert.ok(bundle.workflows.length > 0, bundle.task + ' workflows');
    for (const id of bundle.workflows) assert.ok(flowIds.has(id), bundle.task + ' unknown workflow ' + id);
  }
  for (const item of AI_NEWS) {
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(item.sourceUrl, /^https?:\/\//);
    for (const id of item.relatedModels || []) assert.ok(modelIds.has(id), item.id + ' model ' + id);
    for (const id of item.relatedWorkflows || []) assert.ok(flowIds.has(id), item.id + ' workflow ' + id);
  }
  for (const model of AI_MODELS) {
    assert.match(model.officialUrl, /^https?:\/\//);
    assert.match(model.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('地区、信任页与手记：首期仅合肥，隐私/准则与两篇手记齐全', () => {
  assert.equal(REGIONS.length, 1);
  assert.equal(REGIONS[0].slug, 'hefei');
  assert.ok(REGIONS[0].official.length > 0);
  assert.ok(REGIONS[0].venues.length > 0);
  assert.ok(TRUST_PAGES.privacy && TRUST_PAGES.standards);
  assert.match(TRUST_PAGES.privacy.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(NOTES.length, 2);
  assert.deepEqual(NOTES.map(note => note.slug).sort(), ['pb-to-bib', 'zero-build-release']);
  for (const note of NOTES) {
    assert.match(note.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(note.body.length > 0);
  }
});

test('142 个分享页兼容 50 个旧商品链接，站点地图仅包含在刊页面', () => {
  const shares = readdirSync(join(ROOT, 'share')).filter(name => name.endsWith('.html'));
  assert.equal(shares.length, 142);
  for (const id of ALL_IDS) assert.ok(shares.includes(`store-${id}.html`), 'share ' + id);
  const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  const published = shares.filter(name=>!readFileSync(join(ROOT,'share',name),'utf8').includes('content="noindex, follow"'));
  assert.ok(published.includes('trace-paris-90m.html'));
  assert.ok(!published.includes('v1-lab.html')&&!published.includes('v1-studio.html'));
  assert.equal(urls.length,88);
  const site = 'https://hlgdw.pages.dev/';
  assert.deepEqual(urls.sort(), [site, site + 'rss',
    ...published.map(name => site + 'share/' + name.slice(0, -5))].sort());
  const workflowShare = readFileSync(join(ROOT, 'share/store-rules-card.html'), 'utf8');
  assert.match(workflowShare, /<title>.*HLGDW<\/title>/);
  assert.match(workflowShare, /data-entry="#\/store\/rules-card"/);
});
