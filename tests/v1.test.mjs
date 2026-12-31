import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculators,estimate } from '../js/estimates.js';
import { makeCatalog } from '../js/pages/ai.js';
import { issue } from '../js/data/issue.js';
import { experiment } from '../js/pages/journal.js';
import { getShareManifest } from '../js/share-manifest.js';
import { loadGroup,saveGroup } from '../js/local-records.js';

const values = id => Object.fromEntries(calculators[id].fields.map(([key,,d])=>[key,d]));
test('估算费用区分命中、未命中与正常输出，无输入价格时不提供假报价',()=>{
  const defaults=values('cost');
  assert.throws(()=>estimate('cost',defaults));
  const input={...defaults,...calculators.cost.sample};
  const [month,parts]=estimate('cost',input);
  assert.ok(Math.abs(month-8.1)<1e-10);
  assert.ok(Math.abs(parts[2][1]-.54)<1e-10);
  assert.equal(estimate('cost',{...input,inPrice:0,outPrice:0,cached:0,cachePrice:''})[0],0);
  for(const invalid of [{input:12},{cachePrice:''},{input:NaN},{days:32},{days:'1.2'},{outPrice:-3},{calls:0}])
    assert.throws(()=>estimate('cost',{...input,...invalid}));
});
test('显存权重按十亿参数计算，KV 随并发线性增加，余量可为负',()=>{
  const defaults=values('hardware');
  const [total,parts]=estimate('hardware',defaults);
  assert.equal(parts[0][1],4e9/2**30);
  assert.equal(parts[1][1],1);
  assert.equal(total,4e9/2**30+2.5);
  assert.equal(estimate('hardware',{...defaults,batch:3})[0],total+2);
  assert.ok(estimate('hardware',{...defaults,gpu:3})[1][2][1]<0);
  assert.throws(()=>estimate('hardware',{...defaults,bits:'1e99'}));
});
test('图鉴保留两榜独立名次和可重开型号',async()=>{
  const {boards}=JSON.parse(await readFile(new URL('../data/llm-top20.json',import.meta.url)));
  const index=makeCatalog(boards);
  for(const key of ['aa','arena']) {
    assert.equal([...index.values()].filter(m=>m.ranks[key]).length,boards[key].models.length);
  }
  for(const id of index.keys()) assert.match(id,/^[a-zA-Z0-9._-]+$/);
});
test('创刊号计时算例以整毫秒或百分之一秒计，展示值同分时仍能判序',()=>{
  assert.equal(experiment(0,166)[0],'合计 9.58 s');
  assert.equal(experiment(0,161)[0],'合计 9.53 s');
  const [verdict,bars]=experiment(1,10009);
  assert.equal(verdict,'甲先到 8 毫秒');
  assert.equal(bars[0][2],bars[1][2]);
  assert.equal(experiment(1,10000)[1][1][2],'记为 10.00');
  assert.equal(experiment(2,0)[0],'合计 8.05 s');
  assert.equal(experiment(2,5)[0],'合计 9.58 s');
});
test('发行、频道和专题都有固定分享页，不生成个人、草稿和输入地址',async()=>{
  const hrefs=(await getShareManifest()).map(m=>m.href);
  for (const href of ['#/v1','#/arena','#/lab','#/world','#/studio','#/journal',...issue.map(i=>i.href)])
    assert.ok(hrefs.includes(href));
  assert.ok(!hrefs.some(h=>/^#\/my\b|[?&](time|compare|r|note|title)=/.test(h)));
});
test('本机笔记阻止损坏、超限及旧标签页覆盖',async()=>{
  const before=globalThis.localStorage;
  let raw=null;
  try {
    globalThis.localStorage={getItem:()=>raw,setItem:(key,x)=>{raw=x;}};
    const a=await loadGroup('watch'),b=await loadGroup('watch');
    const record={modelId:'choice',note:'观察笔记',at:1};
    const ok={v:1,notes:[record]};
    assert.equal(await saveGroup('watch',a,ok),true);
    assert.equal(await saveGroup('watch',b,{v:1,notes:[]}),false);
    assert.equal(await saveGroup('watch',a,{v:1,notes:[{...record,note:'x'.repeat(201)}]}),false);
    raw='{';
    assert.equal(await saveGroup('watch',await loadGroup('watch'),ok),false);
    assert.equal(raw,'{');
  } finally { if(before===undefined) delete globalThis.localStorage; else globalThis.localStorage=before; }
});
