import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  at, distanceAt, distanceLabel, distances, readDistance, readRunners, seconds, series,
  standings, validRace, validStudy
} from '../js/x/trace-model.js';
import { chapters, publicFrame, traceKey, traceRoute } from '../js/x/trace-links.js';

const read = path => JSON.parse(readFileSync(new URL('../data/x/' + path + '.json', import.meta.url), 'utf8'));
const paris = read('traces/paris');
const study = read('traces/deepseek');
const race = paris.athletes;
const runners = Object.fromEntries(race.map(a => [a.id, a]));

// OG2024_ATHLETICS.pdf, pages 3 and 5. Reaction in ms, cumulative times in hundredths.
// The ten ranks are independent source values, including shared positions.
const parisRows = [
  ['lyles',    7,178,[195,298,390,476,561,644,726,809,893,979], '8888733321',9784],
  ['thompson', 4,176,[190,293,384,472,556,641,724,807,892,979], '4311111112',9789],
  ['kerley',   3,108,[187,292,385,473,558,641,725,809,894,981], '2222222233',null],
  ['simbine',  5,149,[190,295,387,475,560,646,727,811,896,982], '6665574444',null],
  ['jacobs',   9,114,[187,292,385,474,560,644,728,813,898,985], '1133345555',null],
  ['tebogo',   8,178,[190,294,387,475,561,645,729,813,898,986], '5546668666',null],
  ['bednarek', 2,163,[191,296,388,475,561,646,729,814,900,988], '7777886877',null],
  ['seville',  6,171,[189,294,387,475,560,645,729,813,900,991], '3444457688',null]
];

test('TRACE 目录与两份独立专题、修订号、订阅帧一致', () => {
  const index = read('traces/index');
  assert.deepEqual(index.map(r=>r.id).sort(), ['deepseek','paris']);
  for (const record of [paris,study]) {
    const {id,title,revision,latestFrameId,verifiedAt} = record;
    assert.deepEqual(index.find(r=>r.id === id), {id,title,revision,latestFrameId,verifiedAt});
    assert.equal(publicFrame({id,at:latestFrameId}).at, latestFrameId);
    assert.ok(revision > 0 && Number.isInteger(revision));
  }
});

test('巴黎保留 8 道次、8 个反应时、80 个累计成绩及 80 个原表名次', () => {
  assert.equal(validRace(paris),true);
  assert.equal(paris.date,'2024-08-04');
  assert.equal(paris.wind,1);
  assert.match(paris.results,/OG2024_ATHLETICS\.pdf#page=3$/);
  assert.match(paris.source,/OG2024_ATHLETICS\.pdf#page=5$/);
  for (const [id,lane,rt,times,ranks,finish] of parisRows) {
    const a = runners[id];
    assert.equal(a.lane,lane,id);
    assert.equal(a.rt,rt/1000,id);
    assert.deepEqual(a.times,times.map(n=>n/100),id);
    assert.deepEqual(a.ranks,Array.from(ranks,Number),id);
    assert.equal(a.finishMs,finish,id);
    assert.deepEqual(distances.slice(1).map(m=>standings(race,m).find(r=>r.athlete.id===id).rank),a.ranks,id);
  }
});

test('同一百分秒可列不同名次，也允许原表并列', () => {
  const rows = standings(race,60);
  assert.deepEqual(rows.slice(0,2).map(r=>[r.athlete.id,r.time,r.rank]), [['thompson',6.41,1],['kerley',6.41,2]]);
  assert.deepEqual(standings(race,30).map(r=>r.rank), [1,2,3,4,4,6,7,8]);
  assert.deepEqual(standings(race,80).map(r=>r.rank), [1,2,3,4,5,6,6,8]);
  assert.equal(standings(race,0).every(r=>r.rank===null),true);
  assert.equal(standings(race,0)[0].athlete.id,'kerley');
});

test('40、90、100 米保留第八、第二、第一和 5 毫秒的原始差距', () => {
  const lyles = m => standings(race,m).find(r=>r.athlete.id==='lyles');
  assert.equal(lyles(40).rank,8);
  assert.equal(lyles(90).rank,2);
  assert.equal(lyles(90).time,8.93);
  assert.equal(Math.round(lyles(90).gap*100),1);
  const [first,second] = standings(race,100);
  assert.equal(first.athlete.id,'lyles');
  assert.equal(first.time,9.784);
  assert.equal(second.time,9.789);
  assert.equal(Math.round(second.gap*1000),5);
  assert.equal(seconds(runners.kerley,10),9.81);
});

test('插值落在相邻两点之间，按领先者读数正反推算到 0.1 米', () => {
  const runner = runners.lyles;
  assert.equal(at(runner,5), (runner.rt+runner.times[0])/2);
  assert.ok(Math.abs(at(runner,95) - (8.93 + 9.784) / 2) < 1e-9);
  assert.equal(distanceAt(race,.1),0);
  assert.equal(distanceAt(race,15),100);
  for (let i=0;i<=1000;i++) {
    const m = i/10;
    const first = Math.min(...race.map(a=>at(a,m)));
    assert.equal(distanceAt(race,first),m);
    assert.equal(readDistance(distanceLabel(m)),m);
  }
  assert.equal(series(race,runner,'speed')[0],10/1.95);
  assert.equal(Math.round(series(race,runners.thompson,'gap')[9]),5);
  for (const a of race) {
    assert.ok(series(race,a,'speed').every(v=>v>0 && v<=13));
    assert.ok(series(race,a,'gap').every(v=>v>=0 && v<=150));
  }
});

test('DeepSeek 正式发布、arXiv 首次提交、R1、社区样本、Open-R1 及待证实节点各自独立', () => {
  assert.equal(validStudy(study),true);
  assert.deepEqual(study.frames.map(f=>f.id),chapters);
  assert.deepEqual(study.frames.map(f=>[f.id,f.date]), [
    ['v3','2024-12-26'],['paper','2024-12-27'],['r1','2025-01-20'],['market','2025-01-27'],
    ['open-r1','2025-01-28'],['open',null]
  ]);
  const terms = new Set(read('signal/concepts').map(x=>x.id));
  for (const frame of study.frames) {
    for (const term of frame.terms) assert.ok(terms.has(term),term);
    for (const source of frame.sources) assert.equal(new URL(source.url).protocol,'https:');
    if (frame.date) assert.equal(frame.sources[0].date,frame.date);
  }
  const [v3,paper,r1,community,reproduction,unknown] = study.frames;
  assert.match(v3.sources[0].url,/api-docs\.deepseek\.com\/news\/news1226/);
  assert.match(paper.sources[0].url,/arxiv\.org\/pdf\/2412\.19437v1/);
  assert.match(r1.sources[0].url,/api-docs\.deepseek\.com\/news\/news250120/);
  assert.equal(community.badge,'社区样本');
  assert.equal(reproduction.sources[0].url,'https://huggingface.co/blog/open-r1');
  assert.match(reproduction.evidence,/审计/);
  assert.equal(unknown.badge,'尚未证实');
  assert.deepEqual(study.stages.map(x=>[x.hours,x.cost]),[[2664000,5328000],[119000,238000],[5000,10000]]);
  assert.equal(study.stages.reduce((n,s)=>n+s.hours,0),2788000);
  assert.equal(study.stages.reduce((n,s)=>n+s.cost,0),5576000);
});

test('失效或畸形专题触发重试，不进入计时和金额计算', () => {
  const invalid = [null,{}, {athletes:[null]}, {...paris,athletes:[null,...race.slice(1)]}];
  for (const row of invalid) {
    assert.equal(validRace(row),false);
    assert.equal(validStudy(row),false);
  }
  for (const field of [{rt:'0.1'}, {lane:4}, {times:[.07]}, {ranks:Array(10).fill(9)}, {finishMs:9783}, {name:''}]) {
    assert.equal(validRace({...paris,athletes:[{...race[0],...field},...race.slice(1)]}),false);
  }
  assert.equal(validStudy({...study,stages:[]}),false);
  assert.equal(validStudy({...study,frames:study.frames.filter(f=>f.id!=='paper')}),false);
  assert.equal(validStudy({...study,frames:[...study.frames,study.frames[0]]}),false);
});

test('精准链接只透传可公开的距离、帧与两至三位合法选手，静态关键帧独立映射', () => {
  for (const value of ['100.1m','-1m','5m#','92.51m','90','m',null]) assert.equal(readDistance(value),90);
  assert.deepEqual(readRunners(race,'kerley,simbine,thompson,lyles'),['kerley','simbine','thompson']);
  assert.deepEqual(readRunners(race,'unknown,kerley,kerley'),['lyles','thompson']);
  assert.equal(traceRoute({id:'paris',at:'92.5m',compare:['kerley','private','jacobs','kerley'],notes:'private'}),
    '#/trace/paris?at=92.5m&compare=kerley,jacobs&view=share');
  assert.equal(traceRoute({id:'deepseek',at:'paper',compare:['lyles','kerley'],history:'private'}),
    '#/trace/deepseek?at=paper&view=share');
  for (const m of [40,90,100]) {
    assert.equal(traceKey(traceRoute({id:'paris',at:m+'m'})),'trace-paris-'+m+'m');
  }
  assert.equal(traceKey(traceRoute({id:'paris',at:'92.5m'})),'trace-paris');
  assert.equal(traceKey(traceRoute({id:'deepseek',at:'paper'})),'trace-deepseek-paper');
});
