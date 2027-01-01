import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schedule, statusOf, composition } from '../../../js/v2/rail.js';
import { cityPhotos } from '../../../js/data/city-photos.js';

const local = file => new URL('../../../' + file, import.meta.url);
const catalog = JSON.parse(readFileSync(local('data/v2/posters/posters.json'),'utf8'));
const day = 86400000;
const epoch = Date.parse(catalog.epoch + 'T00:00:00+08:00');

test('按北京时间选片，首日到第 56 天品牌始终先于 AI 和田径', () => {
  const weeks = new Set(), brands = new Set();
  for (let d = 0; d < 56; d++) {
    const when = epoch + day * d;
    const opening = schedule(catalog,when);
    assert.deepEqual(opening.map(p => p.type), ['brand','ai','track','editorial','studio']);
    assert.equal(new Set(opening.map(p => p.slug)).size,5);
    assert.deepEqual(schedule(catalog,when + day - 1),opening);
    if (d) assert.notEqual(opening[0].slug,schedule(catalog,when-1)[0].slug);
    if (d%7) assert.deepEqual(opening.slice(1),schedule(catalog,when-1).slice(1));
    brands.add(opening[0].slug);
    weeks.add(opening[1].slug);
  }
  assert.equal(brands.size,6);
  assert.equal(weeks.size,8);
});

test('限时专题按优先级替换，截止时自动归档，品牌缺失有兜底', () => {
  const row = {...catalog.items.find(p=>p.type === 'ai'),slug:'breaking',
    priority:99, start:new Date(epoch+1).toISOString(), end:new Date(epoch+2).toISOString()};
  const list = {...catalog,items:[...catalog.items,row]};
  assert.equal(statusOf(row,epoch),'scheduled');
  assert.equal(statusOf({...row,draft:true},epoch+1),'draft');
  assert.equal(statusOf(row,epoch+1),'live');
  assert.equal(schedule(list,epoch+1)[1],row);
  assert.equal(statusOf(row,epoch+2),'archived');
  assert.notEqual(schedule(list,epoch+2)[1],row);
  assert.equal(schedule({...catalog,items:[]},epoch)[0].type,'brand');
});

test('30 套排印覆盖五类，横竖下载分辨率、来源及署名逐一核对', () => {
  const seen = new Set();
  assert.deepEqual(['brand','ai','track','editorial','studio'].map(k=>catalog.items.filter(p=>p.type===k).length),[6,8,8,4,4]);
  for (const p of catalog.items) {
    assert.ok(!seen.has(p.slug) && /^[a-z0-9-]+$/.test(p.slug));
    seen.add(p.slug);
    assert.ok(/^#(now|\/[a-z0-9/-]+)$/.test(p.href));
    if (p.photo) {
      const info = catalog.photographs[p.photo];
      for (const key of ['author','url','license','licenseUrl','verifiedAt','alt']) assert.equal(info[key],cityPhotos[p.photo][key]);
    }
    for (const [size,w,h] of [['wide',2560,1440],['tall',1080,1920]]) {
      const png = readFileSync(local('assets/v2/posters/prints/' + p.slug + '-' + size + '.png'));
      assert.equal(png.readUInt32BE(0),0x89504e47);
      assert.equal(png.readUInt32BE(16),w);
      assert.equal(png.readUInt32BE(20),h);
    }
    const hero = composition(p,{hero:true});
    assert.equal((hero.match(/<h1\b/g)||[]).length,1);
    if (p.type === 'brand') {
      assert.match(hero,/BEYOND.*THE FINISH\./);
      assert.match(hero,/终点之外，世界才刚刚开始。/);
    }
    assert.doesNotMatch(composition(p),/<h1\b/);
  }
});
