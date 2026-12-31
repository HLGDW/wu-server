import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { profiles, defaultProfile, getProfile, sources } from '../js/arena/data.js';
import { atDistance, parseRace, simulate, studioLink, relayRace } from '../js/arena/engine.js';
import { appendLeg, compactBaton, cleanLabel, decodeBaton, decodeB1, encodeBaton, batonPath } from '../js/arena/baton.js';
import { isBatonURL, isBatonList, isRaceList, isSettings, raceLink, saveRace, saveBaton } from '../js/arena/storage.js';

const parse = q => parseRace(new URLSearchParams(q));
const run = q => simulate(parse(q));
const leg = (chain, timeCs = 1234, nick = '') => appendLeg(chain, { perfId: defaultProfile, timeCs, nick, challenge: '下一棒，轮到你！' });
const at = Date.now();

test('第五道 · 参照档案唯一，官方起终点与途中分段均可追溯', () => {
  assert.equal(profiles.length, new Set(profiles.map(p => p.id)).size);
  assert.ok(profiles.length >= 10);
  assert.ok(profiles.filter(p => p.gender === 'women').length >= 3);
  assert.ok(profiles.filter(p => p.anchors.length >= 5).length >= 6);
  for (const ref of profiles) {
    assert.match(ref.id, /^race-(men|women)-100m-[a-z-]+-\d{4}$/);
    assert.equal(ref.anchors[0].kind, 'official-start');
    assert.equal(ref.anchors.at(-1).kind, 'official-finish');
    const result = run({ time: '12.00', perf: ref.id });
    for (const [i, a] of ref.anchors.entries()) {
      assert.ok(sources[a.sourceId][1].startsWith('https://'));
      if (i) {
        assert.ok(a.time > ref.anchors[i - 1].time);
        assert.ok(a.distance > ref.anchors[i - 1].distance);
      }
      assert.equal(result.opponent.positionAt(a.time), a.distance);
      assert.equal(atDistance(result.opponent, a.distance).time, a.time);
    }
  }
  assert.equal(getProfile('race-women-100m-bowie-2017').anchors[6].time, 7.04);
  assert.equal(getProfile('race-men-100m-gatlin-2017').anchors[6].time, 6.45);
});

test('第五道 · 反应后按参照节奏映射，同线、领先与双参照互不干扰', () => {
  const result = run('time=12.00');
  assert.equal(result.freeze, 9.58);
  assert.equal(result.value, '76.7 m');
  assert.equal(result.gap.toFixed(1), '23.3');
  assert.equal(result.you.positionAt(.15), 0);
  assert.equal(run('time=9,58').value, '同时冲线');
  assert.equal(run('time=8.39').value, '+1.19 s');
  const both = parse('time=12&perf=' + defaultProfile + ',race-men-100m-su-2021');
  assert.equal(simulate(both).gap, result.gap);
  assert.equal(simulate(both).extra.positionAt(6.279), 60);
  assert.deepEqual(parse(both.link.split('?')[1]), both);
  assert.match(decodeURIComponent(studioLink(result)), /模拟/);
});

test('第五道 · 极端分段、所有参照与 5–60 秒端点始终单调，插值可逆', () => {
  const list = ['time=5&reaction=0.5&s30=0.501&s60=0.502&s80=4.995',
    'time=60&reaction=0.08&s60=59.998', 'time=5&ghost=60', 'time=60&ghost=5',
    ...profiles.map(p => 'time=10.32&perf=' + p.id)];
  for (const q of list) {
    const { you, opponent } = run(q);
    for (const runner of [you, opponent]) {
      let prior = 0;
      for (let i = 0; i <= 2048; i++) {
        const d = runner.positionAt(runner.finish * i / 2048);
        assert.ok(d >= prior && d <= 100);
        prior = d;
      }
      assert.equal(prior, 100);
      for (let d = 10; d <= 100; d += 10) {
        assert.ok(Math.abs(runner.positionAt(atDistance(runner, d).time) - d) < .001);
      }
    }
  }
});

test('第五道 · 拒绝无效输入、重复参数、未发布参照和过期链接版本', () => {
  for (const value of ['4.99','60.001','12.345','NaN','1e1','0x10','Infinity','-5','', '99']) {
    assert.throws(() => parse({ time: value }), RangeError);
  }
  for (const q of ['reaction=0.079', 'reaction=0.501', 'reaction=0.1223', 'ghost=60.01', 's30=0.150',
    's60=7.100&s80=7.1','s80=12','perf=x', 'perf=' + defaultProfile + ',' + defaultProfile,
    'perf=' + defaultProfile + ',race-men-100m-su-2021&ghost=10', 'v=1','vs=bolt','time=13']) {
    assert.throws(() => parse('time=12&' + q), RangeError, q);
  }
});

test('BATON · 可逆短链接、压缩兼容、最近八棒滚动，历史快照不可变', async () => {
  const first = leg(null, 1200, 'A');
  let chain = first;
  for (let i = 0; i < 9; i++) chain = leg(chain, 1200 - i, '🏃'.repeat(12));
  assert.equal(first.e.length, 1);
  assert.equal(chain.o, 2);
  assert.equal(chain.e.length, 8);
  const plain = encodeBaton(chain), compact = await compactBaton(chain);
  assert.match(plain, /^b1\.[\w-]+\.[a-f0-9]{8}$/);
  assert.ok(plain.length <= 1400);
  assert.ok(compact === plain || compact.length <= plain.length * .9);
  assert.deepEqual(await decodeBaton(compact), chain);
  assert.deepEqual(decodeB1(plain), chain);
  assert.equal(relayRace(chain).value, '+0.01 s');
  assert.equal(relayRace(chain).opponent.name, '上一棒');
  assert.equal(relayRace(first).opponent.name, '博尔特');
});

test('BATON · 昵称按 Unicode 码点限长，归一化并拒绝标记与非法结构', () => {
  assert.equal(cleanLabel('  e\u0301   \u200b  跑  '), 'é 跑');
  assert.equal(cleanLabel('🏃‍♀️'), '🏃‍♀️');
  for (const nick of ['🏃'.repeat(13), '<script>', 'x@y', '"', '\\', '[]', '#', 'a\u200db']) {
    assert.throws(() => cleanLabel(nick), RangeError);
  }
  const obj = leg(null);
  for (const change of [{ v: 2 }, { r: 'unknown' }, { o: -1 }, { o: 100000 }, { c: 'a'.repeat(25) },
    { e: [] }, { e: [['', 490]] }, { e: [['', 6001]] }, { e: [['', 1200, 501]] }, { e: [['', 1200, 80, 0]] }, { hidden: true }]) {
    assert.throws(() => encodeBaton({ ...obj, ...change }), RangeError);
  }
});

test('BATON · 校验失败、超限压缩与截断一律拒绝', async () => {
  const raw = encodeBaton(leg(null));
  const bomb = 'b2.' + deflateRawSync(Buffer.alloc(20000)).toString('base64url') + '.00000000';
  for (const token of [raw.slice(0,-1), raw + 'z', raw.slice(0,-8) + 'abc00000', 'b1.a.12345678',
    'b1.' + 'a'.repeat(1401) + '.00000000', 'b1.____.88888888', bomb]) {
    await assert.rejects(decodeBaton(token), RangeError);
  }
});

test('MY · 存档严格校验，可还原分段与计时实验来源，不覆盖损坏数据', () => {
  const input = parse('time=12.19&reaction=0.134&s30=3.999&s80=9.91&ghost=13.45&from=chrono');
  const row = { ...input.row, id: 'race-42', at };
  assert.deepEqual(parse(raceLink(row).split('?')[1]), input);
  assert.ok(isRaceList({ version: 1, rows: [row] }));
  assert.ok(!isRaceList({ version: 1, rows: [row, row] }));
  for (const change of [{ splits: { s30: 4000, s60: 123 } }, { timeCs: 6001 }, { at: -1 }, { from: 'x' }, { id: '<x>' }]) {
    assert.equal(isRaceList({ version: 1, rows: [{ ...row, ...change }] }), false);
  }
  assert.ok(isSettings({ version: 1, view: 'photo', quality: 'auto' }));
  const url = batonPath + encodeBaton(leg(null));
  assert.ok(isBatonList([{ url, at }]));
  assert.ok(!isBatonURL('https://example.org/' + url));
  const memory = new Map([['hlgdw25:arena:baton', '{']]);
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k,v)
  } });
  try {
    assert.equal(saveBaton(url), false);
    assert.equal(memory.get('hlgdw25:arena:baton'), '{');
    for (let i = 0; i < 55; i++) assert.ok(saveRace({ ...input.row, timeCs: 1200 + i }));
    assert.equal(JSON.parse(memory.get('hlgdw25:arena:races')).rows.length, 50);
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});
