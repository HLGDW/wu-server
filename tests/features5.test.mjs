import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FEATURES } from '../js/data/features.js';
import { intervals, photoDecision, counter } from '../js/pages/features.js';

test('专题使用稳定深链、在地摄影及可核查的来源', () => {
  assert.equal(FEATURES.length, 6);
  assert.equal(new Set(FEATURES.map(s=>s.slug)).size, 6);
  for (const row of FEATURES) {
    assert.match(row.slug,/^[a-z0-9-]+$/);
    assert.equal(row.href, '#/features/' + row.slug);
    assert.ok(row.sections.length >= 3 && row.sections.every(c=>c.length === 3 && c.every(Boolean)));
    assert.ok(row.sources.length && row.sources.every(([title,url])=> title && new URL(url).protocol==='https:'));
    assert.ok(row.photo.author && row.photo.license && row.photo.licenseUrl && row.photo.url);
    assert.ok([row.img,row.photo.thumb].every(path=>existsSync(new URL('../'+path,import.meta.url))));
  }
});

test('分段时长逐段相加，区分研究拟合终点与正式比赛成绩', () => {
  const bolt = intervals('bolt');
  const su = intervals('su');
  assert.deepEqual(bolt.map(r=>r.duration),[2880,1760,1670,1610,1660]);
  assert.equal((bolt[3].speed * 3.6).toFixed(1),'44.7');
  assert.equal(su[5].ms,6279);
  assert.equal(su[6].duration-su[5].duration,11);
  assert.equal(su.reduce((total,r)=>total+r.duration,0),9826);
});

test('终点判读按躯干时刻，成绩进到下一个整百分之一秒，保留并列', () => {
  assert.deepEqual(photoDecision([[9991,10004],[9994,10003]]),{winner:2,gap:1,official:['10.01','10.01']});
  assert.deepEqual(photoDecision([[9982,10000],[9980,10001]]),{winner:0,gap:1,official:['10.00','10.01']});
  assert.deepEqual(photoDecision([[9997,10010],[9994,10010]]),{winner:1,gap:0,official:['10.01','10.01']});
});

test('八位记数练习对全部无符号输入组合都保留进位', () => {
  for (let a=0;a<256;a++) for (let b=0;b<256;b++) {
    const { value, carry } = counter(a,b);
    assert.equal(value,(a+b)&255);
    assert.equal(carry,(a+b)>>8);
  }
});
