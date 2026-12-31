import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { nodes } from '../js/world/nodes.js';
import { local, utcOffset, daylight, distance } from '../js/world/clock.js';
import { guideFor } from '../js/world/guides.js';
import { land } from '../js/world/land.js';
import { projection } from '../js/world/atlas.js';
import { cities } from '../js/city/index.js';

test('60 distinct city nodes, 16 guides and 12 credited legacy stories', () => {
  assert.equal(nodes.length, 60);
  assert.equal(new Set(nodes.map(c => c.slug)).size, 60);
  assert.deepEqual(['L0', 'L1', 'L2', 'L3'].map(t => nodes.filter(c => c.tier === t).length), [44, 9, 5, 2]);
  for (const c of nodes) {
    assert.match(c.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180);
    assert.ok(local(c.zone));
    const g = guideFor(c.slug);
    assert.equal(!!g, c.guide);
    if (!c.guide) continue;
    assert.ok(g.story.length >= 150 && g.sources.length >= 1);
    assert.ok([g.venue, g.event, ...g.sources].every(s => new URL(s.url).protocol === 'https:'));
  }
  assert.equal(cities.length, 12);
  for (const city of cities) assert.equal(guideFor(city.slug), city);
  assert.equal(guideFor('constructor'), undefined);
});

test('offsets use the requested instant, support DST, half hours and date rollover', () => {
  const t = Date.parse('2026-03-08T07:00:00Z');
  const ny = 'America/New_York';
  assert.equal(local(ny, t - 1).time, '01:59');
  assert.equal(local(ny, t).time, '03:00');
  assert.equal(utcOffset(local(ny, t).offset), 'UTC−04:00');
  assert.equal(utcOffset(local('Asia/Kolkata', t).offset), 'UTC+05:30');
  assert.equal(local('Asia/Shanghai', Date.parse('2026-12-31T16:00Z')).date, '2027-01-01');
  assert.equal(local('UTC', Date.parse('2027-01-01T00:00Z')).time, '00:00');
  assert.equal(local('not/a/zone', t), null);
  assert.equal(local(ny, NaN), null);
});

test('daylight ±2 min sanity checks, polar days, invalid points and great-circle distance', () => {
  const parse = s => s.split(':').reduce((a,b) => a * 60 + Number(b), 0);
  const london = nodes.find(c => c.slug === 'london');
  for (const [c, date, rise, noon, set] of [
    [nodes[0], '2027-01-01', '07:12', '12:15', '17:18'],
    [london, '2027-06-21', '04:44', '13:03', '21:22'],
    [london, '2027-12-21', '08:04', '11:59', '15:54']
  ]) {
    const sun = daylight(c, Date.parse(date));
    assert.ok(Math.abs(parse(sun.sunrise) - parse(rise)) <= 2);
    assert.ok(Math.abs(parse(sun.noon) - parse(noon)) <= 2);
    assert.ok(Math.abs(parse(sun.sunset) - parse(set)) <= 2);
  }
  const polar = {lat: 78.22, lon: 15.63, zone: 'Europe/Oslo'};
  assert.equal(daylight(polar, Date.parse('2027-06-21')).state, '极昼');
  assert.equal(daylight(polar, Date.parse('2027-12-21')).state, '极夜');
  assert.equal(daylight({ ...polar, lat: -91 }), null);
  assert.equal(distance(london, london), 0);
  assert.equal(distance({lat: 0, lon: 0}, {lat: 0, lon: 180}), 20015);
});

test('orthographic depth rejects the far hemisphere, flat mode and land grid stay in bounds', () => {
  const facing = projection(0, 0);
  const origin = [0, 0, 1, 0, 0];
  assert.deepEqual(facing(origin), [0, 0, 1]);
  assert.ok(projection(0, 180)(origin)[2] < 0);
  assert.deepEqual(projection(0, 0, true)([0,0,-1,1,1]), [1, -.5, 1]);
  let count = 0;
  for (const [lat, n, ...spans] of land) {
    assert.ok(Math.abs(lat) < 90 && n >= 1 && spans.length % 2 === 0);
    for (let i = 0; i < spans.length; i += 2) {
      assert.ok(spans[i] >= 0 && spans[i] < spans[i + 1] && spans[i + 1] <= n);
      count += spans[i + 1] - spans[i];
    }
  }
  assert.equal(count, 7626);
  for (const [file, kb] of [['land',90], ['atlas',14]]) {
    const source = readFileSync(new URL(`../js/world/${file}.js`, import.meta.url));
    assert.ok(gzipSync(source).length < kb * 1024);
  }
})
