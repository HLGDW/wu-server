import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEIJING, instant, issueStats, localStamp, nightWindow, entriesInNight,
  offsetLabel, plateStats, pubDay, resolveZone, shiftDay, validDay
} from '../../../js/v2/edition/time.js';

test('invalid dates, date-only entries and ambiguous local times stay out of overnight', () => {
  for (const bad of ['', '2027-02-29','2027-01-01','2027-01-01T12:00:00','2027-02-31T01:00:00Z',
    '2027-10-10T24:00:00Z','2027-01-01T08:00:00Zjunk', null]) assert.ok(Number.isNaN(instant(bad)));
  assert.equal(validDay('2024-02-29'),true);
  assert.equal(shiftDay('2024-02-29',1),'2024-03-01');
  assert.equal(shiftDay('2027-01-01',-1),'2026-12-31');
  assert.equal(pubDay({published_at:'2027-01-01'}),'2027-01-01');
  assert.equal(pubDay({published_at:'2026-12-31T17:31:09Z'}),'2027-01-01');
});

test('the requested zone is checked, including fractional offsets', () => {
  assert.deepEqual(resolveZone('<test>'),{zone:BEIJING,fallback:true});
  assert.deepEqual(resolveZone('America/New_York'),{zone:'America/New_York',fallback:false});
  assert.equal(offsetLabel(Date.parse('2024-01-01T00:00:00Z'),'Asia/Kathmandu'),'UTC+05:45');
});

test('22:00 inclusive, 08:00 exclusive, dedupe and separate community commentary', () => {
  const win = nightWindow({zone:BEIJING,now:Date.parse('2027-01-01T09:00:00+08:00')});
  const row = (id,published_at,confidence='official')=>({id,published_at,confidence});
  const items = [
    row('last','2027-01-01T07:59:59+08:00'),row('outside','2027-01-01T08:00:00+08:00'),
    row('first','2026-12-31T14:00:00Z'),row('untimed','2027-01-01'),
    row('opinion','2027-01-01T06:00:00+08:00','opinion'),row('first','2026-12-31T14:00:00Z'),
    row('talk','2027-01-01T06:00:00+08:00','community')
  ];
  assert.deepEqual(entriesInNight(items,win).map(x=>x.id),['first','last']);
  assert.deepEqual(entriesInNight(items,win,x=>x.confidence==='community').map(x=>x.id),['talk']);
});

test('night in progress uses a local day and excludes later timestamps', () => {
  const now=Date.parse('2027-01-01T05:00:00+08:00');
  const win=nightWindow({ zone:BEIJING, date:'2030-01-02', hours:'bad', now });
  assert.equal(win.active,true);
  assert.equal(win.day,'2027-01-01');
  assert.equal(win.hours,10);
  assert.equal(localStamp(win.cutoff),'2027-01-01T05:00');
  assert.deepEqual(entriesInNight([{id:1,published_at:'2027-01-01T05:01:00+08:00',confidence:'reported'}],win),[]);
  for (const [hours,start] of [[8,'2027-01-01T00:00'],[10,'2026-12-31T22:00'],[12,'2026-12-31T20:00']]) {
    assert.equal(localStamp(nightWindow({zone:BEIJING,now,hours}).start),start);
  }
});

for (const [zone,date,start,end,hours] of [
  ['America/New_York','2024-03-10','2024-03-10T03:00Z','2024-03-10T12:00Z',9],
  ['America/New_York','2024-11-03','2024-11-03T02:00Z','2024-11-03T13:00Z',11],
  ['Europe/Berlin','2024-03-31','2024-03-30T21:00Z','2024-03-31T06:00Z',9],
  ['Europe/Berlin','2024-10-27','2024-10-26T20:00Z','2024-10-27T07:00Z',11]
]) {
  test('wall-time boundaries on DST day ' + zone + ' ' + date, () => {
    const win = nightWindow({zone,date,now:Date.parse('2025-01-01T00:00:00Z')});
    assert.equal(win.start,Date.parse(start));
    assert.equal(win.end,Date.parse(end));
    assert.equal((win.end - win.start)/3600000,hours);
  });
}

test('plate totals reference individual rows and do not treat recent stories as issued today', () => {
  const items=[
    {id:'older',desk:'ai',published_at:'2026-12-29',confidence:'reported'},
    {id:'event',desk:'track',published_at:'2026-12-28',event_date:'2027-01-01',confidence:'official'},
    {id:'one',desk:'ai',published_at:'2026-12-31T20:02:00Z',confidence:'official'},
    {id:'two',desk:'ai',published_at:'2027-01-01',confidence:'community'},
    {id:'three',desk:'journal',published_at:'2027-01-01',confidence:'opinion'},
  ];
  assert.deepEqual(issueStats(items).map(s=>s.count),[2,1,1]);
  const stats=plateStats(items,'2027-01-01');
  assert.deepEqual(stats.map(s=>s.count),[1,1,null]);
  assert.deepEqual(stats.flatMap(s=>s.items.map(r=>r.id)),['one','event']);
});
