import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cities, cityCandidates, cityClock, findCity, missingCityFields } from '../js/city/index.js';
import { REGIONS } from '../js/regions.js';

test('城市专题只开放资料齐全的条目，合肥既有指南不丢失', () => {
  const published = cityCandidates.filter(city => !missingCityFields(city).length);
  assert.deepEqual(cities, published);
  assert.ok(cities.length > 0);
  assert.equal(new Set(cities.map(city => city.slug)).size, cities.length);
  assert.equal(new Set(cities.map(city => city.story)).size, cities.length);
  assert.equal(new Set(cities.map(city => city.photo.src)).size, cities.length);
  assert.equal(findCity('unknown'), undefined);
  const hefei = REGIONS.find(city => city.slug === 'hefei');
  assert.equal(hefei.official.length, 8);
  assert.equal(hefei.venues.length, 5);
  assert.equal(hefei.events.length, 4);
});

test('每城来源可追溯，摄影文件存在，四类作品链接不串城', () => {
  const today = cityClock('Asia/Shanghai').slice(0, 10);
  for (const city of cities) {
    assert.equal(findCity(city.slug), city);
    assert.deepEqual(missingCityFields(city), []);
    for (const item of [city, city.venue, city.org, city.event, ...city.sources, city.photo]) {
      const verified = item.verifiedAt || city.verifiedAt;
      assert.ok(verified <= today, city.slug + ' 未来核验日期');
    }
    const { photo } = city;
    for (const path of [photo.src, photo.thumb, photo.hero].filter(Boolean)) {
      const asset = readFileSync(new URL('../' + path, import.meta.url));
      assert.equal(asset.subarray(8, 12).toString(), 'WEBP');
    }
    assert.deepEqual(city.works.map(work => work.id), ['poster', 'wallpaper', 'bib', 'card']);
    for (const work of city.works) {
      assert.equal(work.href, '#/studio/city?city=' + city.slug + '&work=' + work.id);
    }
  }
});

test('缺照片、署名、机构、场地、比赛、故事或作品时无法通过城市校验', () => {
  for (const city of cities) {
    for (const key of ['org', 'venue', 'event', 'story', 'photo', 'works']) {
      assert.ok(missingCityFields({ ...city, [key]: undefined }).includes(key));
    }
    assert.ok(missingCityFields({ ...city, photo: { ...city.photo, author: '' } }).includes('photo'));
    assert.ok(missingCityFields({ ...city, org: { ...city.org, access: 'blocked' } }).includes('org'));
    assert.ok(missingCityFields({ ...city, venue: { ...city.venue, url: 'javascript:x' } }).includes('venue'));
    assert.ok(missingCityFields({ ...city, zone: 'Bad/Timezone' }).includes('zone'));
    assert.ok(missingCityFields({ ...city, sources: [] }).includes('story'));
    assert.ok(missingCityFields({ ...city, works: city.works.slice(1) }).includes('works'));
  }
});

test('同一时刻的城市日期跨年，并按 IANA 时区自动处理夏令时', () => {
  const winter = new Date('2026-12-31T16:30:00Z');
  const summer = new Date('2026-07-01T12:00:00Z');
  assert.equal(cityClock('Asia/Shanghai', winter), '2027-01-01 00:30');
  assert.equal(cityClock('Asia/Tokyo', winter), '2027-01-01 01:30');
  assert.equal(cityClock('Europe/London', winter), '2026-12-31 16:30');
  assert.equal(cityClock('Europe/London', summer), '2026-07-01 13:00');
  assert.equal(cityClock('Asia/Tokyo', summer), '2026-07-01 21:00');
  assert.equal(cityClock('Asia/Shanghai', summer), '2026-07-01 20:00');
});
