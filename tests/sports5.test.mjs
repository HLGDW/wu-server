import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEWS } from '../js/content.js';
import { meets, athletes } from '../js/data/sports.js';
import { TRACK_EVENTS } from '../js/track-desk.js';
import { calendarText, calendarValue, CALENDAR_2027 } from '../js/pages/track.js';
import render, { localInstant, displayClock, roundCalendar } from '../js/pages/sports.js';

test('每位运动员的选录成绩至少来自两条官方资料，直接关联的新闻和赛事都存在', () => {
  assert.ok(athletes.length > 0 && athletes.length <= 5);
  assert.equal(new Set(athletes.map(a => a.slug)).size, athletes.length);
  for (const athlete of athletes) {
    assert.match(athlete.slug, /^[a-z][a-z0-9-]+$/);
    assert.match(athlete.verifiedAt, /^\d{4}-\d\d-\d\d$/);
    assert.ok(new Set(athlete.results.map(r => r.source.url)).size >= 2);
    for (const r of athlete.results) {
      assert.ok(r.date <= athlete.verifiedAt);
      assert.match(r.mark, /^\d+\.\d\d$/);
      assert.match(r.source.url, /^https:\/\/(www\.)?(sport\.gov\.cn|worldathletics\.org)\//);
      assert.ok(athlete.sources.includes(r.source));
      assert.equal(r.sourceLevel, 'official-result');
    }
    if (athlete.story) assert.ok(NEWS.some(n => n.id === athlete.story));
    if (athlete.relatedMeet) assert.ok(meets.some(m => m.slug === athlete.relatedMeet));
  }
  assert.deepEqual(athletes.filter(a => a.race).map(a => a.race).sort(), ['bolt', 'su']);
});

test('赛事与原赛历、旧专题逐一对应，导出保留全部 UID 与全天日期', () => {
  assert.deepEqual(meets.map(m => m.slug), TRACK_EVENTS.map(m => m.slug));
  assert.equal(meets.length, 6);
  for (const [i, m] of meets.entries()) {
    assert.equal(m.calendarName, CALENDAR_2027[i].name);
    for (const key of ['startDate', 'endDate', 'location', 'zone']) {
      assert.equal(m[key], CALENDAR_2027[i][key], m.slug + ': ' + key);
    }
    assert.ok(m.scheduleSource.url.startsWith('https://'));
    assert.ok(m.sources.some(source => source.url === m.scheduleSource.url));
  }
  const clean = text => text.replaceAll('\r\n', '\n');
  assert.equal(clean(calendarText()), clean(readFileSync(new URL('../downloads/calendar.ics', import.meta.url), 'utf8')));
});

test('正式分项时间只在已核实的场次出现，入选七轮不超出赛期', () => {
  const listed = meets.filter(m => m.timetable.length > 0);
  assert.deepEqual(listed.map(m => m.city), ['beijing']);
  assert.equal(listed[0].timetable.length, 7);
  for (const row of listed[0].timetable) {
    assert.ok(row.date >= listed[0].startDate && row.date <= listed[0].endDate);
    assert.ok(localInstant(row.date, row.time, listed[0].zone));
  }
});

test('赛地时间转换处理伦敦与苏黎世夏令时、北京时间跨日和非法日期', () => {
  const format = (date, time, zone) => displayClock(localInstant(date, time, zone), 'Asia/Shanghai');
  assert.equal(format('2027-07-17', '20:00', 'Europe/London'), '07 月 18 日  03:00');
  assert.equal(format('2027-08-25', '18:30', 'Europe/Zurich'), '08 月 26 日  00:30');
  assert.equal(format('2027-05-07', '20:00', 'Asia/Qatar'), '05 月 08 日  01:00');
  assert.equal(format('2027-09-12', '22:18', 'Asia/Shanghai'), '09 月 12 日  22:18');
  for (const [date, time] of [['2027-02-30', '10:00'], ['2027-08-25', ''], ['2027-08-25', '24:00'],
    ['2027-08-25', '08:60'], ['2027-03-28', '01:30']]) {
    assert.equal(localInstant(date, time, 'Europe/London'), null);
  }
});

test('错链进入说明页，拒绝未知实体且不反射 URL 内容', async () => {
  for (const key of ['athletes/<img>', 'meets/no-such-meet', 'track/event/unknown', 'athletes/su-bingtian/extra']) {
    const view = {};
    await render(view, { key });
    assert.match(view.innerHTML, /404/);
    assert.doesNotMatch(view.innerHTML, /<img>|unknown|extra/);
  }
});

test('北京世锦赛百米日历按 UTC 分别编码七轮，不凭空补结束时间，原全天日历不变', () => {
  const m = meets.find(meet => meet.city === 'beijing');
  const ics = roundCalendar(m);
  assert.equal(roundCalendar(meets[0]), '');
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 7);
  assert.equal(new Set(ics.match(/^UID:.+/gm)).size, 7);
  assert.match(ics, /DTSTART:20270911T141800Z/);
  assert.match(ics, /DTSTART:20270912T141800Z/);
  assert.doesNotMatch(ics, /DTEND|DURATION|VALARM/);
  assert.ok(ics.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  assert.equal(calendarValue('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
});
