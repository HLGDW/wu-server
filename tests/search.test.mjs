import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeSearch, compactSearch, searchTokens, matchesSearch } from '../js/search.js';
import { getCatalogue } from '../js/catalogue.js';
import { WORKFLOWS } from '../js/flows.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('搜索归一化：全半角、大小写、空白与标点一致', () => {
  assert.equal(normalizeSearch('  ＡＩ  模型 '), 'ai 模型');
  assert.equal(compactSearch('训练-表！'), '训练表');
  assert.deepEqual(searchTokens(' 训练表  训练表!!  ＰＤＦ '), ['训练表', 'pdf']);
  assert.deepEqual(searchTokens('!!'), []);
  assert.equal(matchesSearch('', 'anything'), true);
  assert.equal(matchesSearch('PDF', ['训练表', 'XLSX', '文件格式 PDF']), true);
  assert.equal(matchesSearch('训练 表', ['训练记录表']), true);
  assert.equal(matchesSearch('训练表', ['桌垫']), false);
  assert.equal(matchesSearch('pdf', 123), false);
});

test('好物目录：训练表别名让「训练表」搜到训练与成绩记录表', async () => {
  const items = await getCatalogue();
  const training = items.find(item => item.id === 'training');
  assert.ok(training, 'missing training item');
  assert.ok(Array.isArray(training.aliases), 'training aliases must be an array');
  assert.ok(training.aliases.includes('训练表'), 'training aliases must include 训练表');
  const fields = item => [
    item.title, item.name, item.short, item.desc, item.story, item.spec,
    item.cat, item.format, item.price, item.file,
    ...(Array.isArray(item.aliases) ? item.aliases : []),
  ];
  const hits = items.filter(item => matchesSearch('训练表', fields(item))).map(item => item.id);
  assert.ok(hits.includes('training'), '训练表 should match training: ' + hits.join(','));
  const newIds = ['rules-card', 'training-pro', 'wallpaper-3', 'pcb-ruler', 'bib-pocket', 'brass-bookmark'];
  for (const id of ['training', ...newIds]) {
    const item = items.find(row => row.id === id);
    assert.ok(Array.isArray(item.aliases) && item.aliases.length > 0, id + ' aliases');
  }
});

test('工作流别名：「写代码」「编程」命中工程类工作流', () => {
  assert.equal(WORKFLOWS.length, 12);
  for (const flow of WORKFLOWS) {
    assert.ok(Array.isArray(flow.aliases) && flow.aliases.length > 0, flow.id + ' aliases');
    assert.ok(flow.aliases.every(alias => typeof alias === 'string' && alias.trim()), flow.id + ' alias text');
  }
  const fields = flow => [
    flow.id, flow.cat, flow.title, flow.desc, flow.need, flow.goal, flow.output,
    ...flow.aliases,
  ];
  for (const query of ['写代码', '编程']) {
    const hits = WORKFLOWS.filter(flow => matchesSearch(query, fields(flow))).map(flow => flow.id);
    assert.ok(hits.includes('scope'), query + ' should match scope: ' + hits.join(','));
    assert.ok(hits.includes('code-review'), query + ' should match code-review: ' + hits.join(','));
  }
  const ids = new Set(WORKFLOWS.map(flow => flow.id));
  assert.equal(ids.size, WORKFLOWS.length);
});

test('旧路由兼容：#/ai-ranking、#/labs 与旧好物详情仍映射到现有页面', async () => {
  const main = await read('js/main.js');
  assert.ok(main.includes("path === '#/ai-ranking' ? '#/ai'"));
  const landingLine = main.match(/const landing = new Map\(\[[^\n]+\]\);/);
  assert.ok(landingLine, 'missing landing map');
  const routeTypeSource = main.match(/function routeType\(key\) \{[\s\S]*?\n\}/);
  assert.ok(routeTypeSource, 'missing routeType');
  const routeType = new Function(landingLine[0] + '\n' + routeTypeSource[0] + '\nreturn routeType;')();
  for (const [key, type] of [
    ['ai/arena', 'ai'],
    ['store/mat', 'store'],
    ['store/rules-card', 'store'],
    ['labs', 'store'],
    ['ai-ranking', 'ai-ranking'],
    ['region', 'region'], ['region/hefei', 'region'],
    ['track-desk', 'track-desk'], ['track-desk/rules', 'track-desk'],
    ['track-desk/news/x', 'track-desk'], ['track/event/doha', 'track-event'],
    ['ai-desk', 'ai-desk'], ['ai-desk/model/x', 'ai-desk'],
    ['privacy', 'privacy'], ['standards', 'standards'], ['notes', 'notes'], ['notes/pb-to-bib', 'notes'],
  ]) {
    assert.equal(routeType(key), type, key);
  }
  for (const type of ['region', 'track-desk', 'track-event', 'ai-desk', 'privacy', 'standards', 'notes']) {
    assert.ok(main.includes("'" + type + "'"), 'missing route module ' + type);
  }
  const items = await getCatalogue();
  const legacy = ['handbook', 'wallpaper', 'tee', 'badge', 'slides', 'training', 'wallpaper-2', 'mat',
    'calendar', 'posters', 'scores', 'workflows', 'lab-notes', 'cap', 'towel', 'bottle'];
  for (const id of legacy) {
    const item = items.find(row => row.id === id);
    assert.ok(item, 'missing legacy item ' + id);
    assert.equal(item.href, '#/store/' + id);
  }
  const offline = await read('offline.js');
  assert.match(offline, /!url\.search/);
  assert.match(offline, /no-store\|private/);
  const routes = await read('scripts/smoke/routes.py');
  for (const needle of ['ai-ranking', 'labs', 'store/']) assert.ok(routes.includes(needle), needle);
});
