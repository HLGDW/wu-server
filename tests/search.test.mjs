import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeSearch, compactSearch, searchTokens, matchesSearch, indexSearch, rankSearch, searchHistory } from '../js/search.js';
import { getCatalogue } from '../js/catalogue.js';
import { WORKFLOWS } from '../js/flows.js';
import * as publicIndex from '../js/data/search-index.js';
import { cities } from '../js/city/index.js';
import { athletes } from '../js/data/sports.js';
import { FEATURES } from '../js/data/features.js';
import { templates } from '../js/studio/registry.js';
import { tasks } from '../js/data/real-test-tasks.js';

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
  assert.ok(main.includes("path === '#/ai-ranking' ? '#/ai/aa'"));
  const landingLine = main.match(/const landing = new Map\(\[[^\n]+\]\);/);
  assert.ok(landingLine, 'missing landing map');
  const routeTypeSource = main.match(/function routeType\(key, params\) \{[\s\S]*?\n\}/);
  assert.ok(routeTypeSource, 'missing routeType');
  const routeType = new Function(landingLine[0] + '\n' + routeTypeSource[0] + '\nreturn routeType;')();
  for (const [key, type] of [
    ['ai/arena', 'ai'], ['ai/aa', 'ai'], ['ai/latest','signal'], ['track/calendar','motion'],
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

test('面板按完整标题、别名、标题片段、其它字段与正文排序', async () => {
  const catalogue = (await getCatalogue()).map(({ id, name, aliases, format }) =>
    ({ id, ...indexSearch({ title: name, aliases, terms: [format] }) }));
  const entries = [
    { id: 'timer', ...indexSearch({ title: '训练倒计时' }) },
    { id: 'day', ...indexSearch({ title: '训练日' }) },
    { id: 'body', ...indexSearch({ title: '训练心得', summary: '我的训练表' }) },
    { id: 'extra', ...indexSearch({ title: '训练表说明' }) },
    { id: 'exact', ...indexSearch({ title: '训练表' }) },
    ...catalogue
  ];
  const ids = query => rankSearch(entries, query).map(item => item.id);
  assert.deepEqual(ids('训练-表').slice(0, 4), ['exact', 'training', 'training-pro', 'extra']);
  assert.ok(!ids('训练表').includes('timer'));
  assert.ok(!ids('训练表').includes('day'));
  assert.deepEqual(ids('训练表 ＸＬＳＸ').slice(0, 2), ['training', 'training-pro']);
  assert.equal(ids('训练日')[0], 'day');
  assert.deepEqual(ids('！'), []);
  const flows = WORKFLOWS.map(flow => ({ ...flow, ...indexSearch(flow) }));
  assert.ok(rankSearch(flows, '写代码').some(flow => flow.id === 'code-review'));
});

test('搜索保留英文错拼容错，短中文和纯数字不会模糊命中', () => {
  const item = indexSearch({ title: 'Claude / 训练日', aliases: ['配速卡'], terms: ['100', '跑步'] });
  assert.equal(rankSearch([item], 'Cluade')[0], item);
  assert.equal(rankSearch([item], '配速卡 跑步')[0], item);
  for (const query of ['训练表', '101', '日配速', '100跑步']) {
    assert.deepEqual(rankSearch([item], query), [], query);
  }
});

test('搜索历史按使用先后归一去重，丢弃无效数据并遵守备份上限', () => {
  const rows = ['  ＡＩ  模型  ', 'AI 模型', {}, null, '', ' ', 'a'.repeat(257), '训练表'];
  assert.deepEqual(searchHistory(rows), ['ＡＩ  模型', '训练表']);
  assert.deepEqual(searchHistory(null), []);
  assert.equal(searchHistory(Array.from({ length: 40 }, (_, i) => String(i))).length, 30);
});

test('公开搜索索引保持目录顺序、检索字段、别名与缩略图，排除完整详情和本机记录', async () => {
  const {isGood}=await import('../js/x/catalog.js');
  const sources = { cities, athletes, FEATURES:FEATURES.filter(row=>row.slug!=='verilog-carry'), catalogue: (await getCatalogue()).filter(row=>isGood(row.id)) };
  assert.deepEqual(Object.keys(publicIndex).sort(), Object.keys(sources).sort());
  for (const [key, rows] of Object.entries(sources)) {
    const indexed = publicIndex[key];
    assert.equal(indexed.length, rows.length, key);
    for (const [i, item] of indexed.entries()) {
      for (const [field, value] of Object.entries(item)) {
        assert.deepEqual(value, rows[i][field], key + '.' + field);
      }
      for (const field of ['body', 'draft', 'photo', 'included', 'sources', 'faq', 'steps', 'answer']) {
        assert.ok(!Object.hasOwn(item, field), key + '.' + field);
      }
    }
  }
  const terms = ({ name, href, desc, aliases, image }) => ({ name, href, desc, aliases, image });
  assert.deepEqual(publicIndex.catalogue.map(terms), sources.catalogue.map(terms));
  assert.doesNotMatch(JSON.stringify(publicIndex),/创作台|模板库|示波与信号|工程实测|计时链路/);
});
