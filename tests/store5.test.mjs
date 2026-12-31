import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getCatalogue } from '../js/catalogue.js';
import { cities } from '../js/city/index.js';

const catalogue = await getCatalogue();
const byId = new Map(catalogue.map(item => [item.id, item]));
const read = path => readFileSync(new URL('..' + path, import.meta.url));
const isWebp = path => assert.equal(read(path).toString('ascii', 8, 12), 'WEBP', path);

test('好物目录与已核实城市、离线工具和原有 23 件商品一致', async () => {
  const base = await getCatalogue({ includeCities: false });
  assert.equal(base.length, 38);
  assert.equal(base.filter(item => !item.art).length, 23);
  assert.equal(base.filter(item => item.download).length, 28);
  assert.equal(base.filter(item => item.mode === 'interest').length, 9);
  assert.equal(byId.size, catalogue.length);
  assert.equal(catalogue.length, base.length + cities.length);
  assert.deepEqual(catalogue.filter(item => !item.city), base);
  for (const item of catalogue) {
    assert.equal(item.href, '#/store/' + item.id);
    isWebp(item.image);
    if (!item.art && item.id !== 'mark-8k') isWebp('/assets/store/' + item.id + '.webp');
    if (item.download) assert.equal(read(item.download).length, item.bytes);
    for (const id of item.related) assert.ok(id !== item.id && byId.has(id), item.id + ' → ' + id);
  }
});

test('15 个工具包各含离线页面和中文说明，预览不套用壁纸规格', () => {
  const tools = catalogue.filter(item => item.art === 'tool');
  assert.equal(tools.length, 15);
  for (const item of tools) {
    assert.equal(item.mode, 'download');
    assert.equal(item.format, 'ZIP');
    assert.equal(item.download, '/downloads/' + item.id + '.zip');
    assert.equal(item.image, '/assets/store/' + item.id + '.webp');
    assert.ok(item.previewRows.length >= 2 && item.steps.length >= 3);
    assert.equal(item.preview, undefined);
    assert.doesNotMatch(item.spec, /JPEG/);
    const zip = read(item.download);
    assert.equal(zip.readUInt32LE(0), 0x04034b50);
    for (const name of ['index.html', 'README.txt']) assert.ok(zip.includes(name), item.id);
  }
  assert.equal(byId.get('wallpaper-3').preview.length, 2);
});

test('城市套组只展示有摄影署名与许可的在线创作入口，四个模板均能还原城市', () => {
  assert.ok(cities.length > 0);
  for (const city of cities) {
    const item = byId.get('city-' + city.slug);
    assert.equal(item.mode, 'online');
    assert.equal(item.download, '');
    assert.equal(item.read[0], '#/region/' + city.slug);
    assert.equal(item.story, city.story.split('\n')[0]);
    assert.equal(item.photo.author, city.photo.author);
    assert.deepEqual(item.sources.map(source => source.url), [city.photo.url, city.photo.licenseUrl]);
    assert.equal(item.route, item.works[0].href);
    assert.deepEqual(item.works.map(work => work.id), ['poster', 'wallpaper', 'bib', 'card']);
    for (const work of item.works) {
      assert.equal(work.href, '#/studio/city?city=' + city.slug + '&work=' + work.id);
    }
  }
});
