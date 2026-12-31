import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSpace, backupV4, prepareImport, commit } from '../js/my/backup.js';
import { blank, annual, names, valid, storageKey } from '../js/my/schema.js';
import { panels, resume } from '../js/my/panels.js';
import { seal, canOpen, unseal, validTape, lockBackup, unlockBackup } from '../js/my/tape.js';
import { initialState } from '../js/studio/registry.js';
import { createDesign } from '../js/press/model.js';

function fixture(failAfter = 0) {
  const records = new Map();
  let count = 0;
  const write = (k,v) => {
    if (++count === failAfter) throw new Error('quota');
    if (v === null) records.delete(k);
    else records.set(k, v);
  };
  let value = blank('tape');
  const tape = async (before,after) => {
    if (after) {
      assert.deepEqual(before,value);
      value = after;
    }
    return value;
  };
  const store = { getItem:k => records.get(k) ?? null, setItem:write, removeItem:k=>write(k,null) };
  const read = () => readSpace(store, tape);
  return { records, store, read, tape };
}
const now = new Date(2026, 11, 30, 12);
const day = '2026-12-31';
const secret = 'only-a-test-password';
const pb = { cs:1300, distance:100, timing:'auto', date:'2026-10-01' };
const target = { cs:1200, distance:100, timing:'auto' };
const letter = {title:'给自己', body:'一'.repeat(600), day};
const saved = [{kind:'城市', href:'#/region/hefei',title:'合肥'}];

test('MY aggregates by local year, omitting future dates and duplicate training days', async () => {
  const {data} = await fixture().read();
  const training = {date:'2026-02-01',distance:100,sets:8};
  data.training.push(training, training, {...training,date:day}, {...training,date:'2025-12-31'});
  data.tape.items.push({openedAt:null},{openedAt:+now},{openedAt:+now+1});
  data.works.push({updatedAt:now.toISOString()});
  const result = annual(data,2026,now);
  assert.equal(result.trainingDays,1);
  assert.equal(result.meters,1600);
  assert.equal(result.tapeOpenedCount,1);
  assert.equal(result.worksCount,1);
  assert.equal(annual(data,2025,now).meters,800);
});
test('v4 validates all 21 groups, strips old local photos, retains real press and lab records', async () => {
  const f = fixture();
  const metadata = {id:'draft-001',updatedAt:now.toISOString()};
  const changes = {
    studio: [{...initialState('city'),...metadata, photo:'only-local'}],
    works: [{...createDesign('duel'),...metadata}],
    lab:{v:1,items:[{id:'lab-1',tool:'adc',title:'ADC',summary:'12 bit',href:'#/lab/tools/adc?bits=12',note:'',at:+now}]}
  };
  await commit(await f.read(),changes,f.store,f.tape);
  const state = await f.read();
  const file = await backupV4(state);
  assert.equal(names.length,21);
  assert.equal(file.data.studio[0].photo,null);
  assert.equal(state.data.studio[0].photo,'only-local');
  assert.equal(resume(state.data)[2],'#/studio/templates/duel?draft=draft-001');
  assert.deepEqual((await prepareImport(file,state)).changes,file.data);
  await assert.rejects(prepareImport({...file, extra:true},state));
  await assert.rejects(prepareImport({...file,data:{...file.data,works:[],'__extra':'bad'}},state));
  await assert.rejects(prepareImport({...file,data:{...file.data,studio:changes.studio}},state));
  assert.equal(await valid('lab',{v:1,items:[{...changes.lab.items[0],href:'javascript:alert(1)'}]}),false);
  assert.equal(await valid('downloads',{v:1,items:[{id:'d',at:1,title:'a',kind:'download',itemId:'b',href:'#/store/c'}]}),false);
});
test('v1, v2 and v3 restore only named groups. Legacy formats keep newer article and city entries', async () => {
  const f=fixture();
  f.records.set(storageKey('saved'),JSON.stringify(saved));
  const state=await f.read();
  for (const [version,count] of [[1,6],[2,7],[3,10]]) {
    const data = Object.fromEntries(names.slice(0,count).map(n=>[n,blank(n)]));
    const {changes} = await prepareImport({type:'HLGDW-space',version,data},state);
    assert.equal(Object.keys(changes).length,count);
    assert.deepEqual(changes.saved,version===3 ? [] : saved);
    assert.equal(Object.hasOwn(changes,'tape'),false);
  }
});
test('Unreadable and stale groups cannot be overwritten. Quota errors undo tape and local writes', async () => {
  const f=fixture(2);
  const state=await f.read();
  const item = await seal(letter,[],now);
  const changes={saved,search:['term'],tape:{v:1,items:[item]}};
  await assert.rejects(commit(state,changes,f.store,f.tape),/恢复原记录/);
  assert.equal(f.records.size,0);
  assert.deepEqual(await f.tape(),blank('tape'));
  f.records.set(storageKey('saved'),'bad');
  await assert.rejects(commit(state,changes,f.store,f.tape),/刷新/);
  const corrupt = await f.read();
  await assert.rejects(backupV4(corrupt));
  await assert.rejects(commit(corrupt,{saved:null},f.store,f.tape));
  assert.equal(f.records.get(storageKey('saved')),'bad');
});
test('Time capsules enforce date, body limit, PB event, clock and timing, before opening', async () => {
  const item=await seal(letter,[],now);
  assert.equal(validTape({v:1,items:[item]}),true);
  assert.equal(canOpen(item,[],'2026-12-30'),false);
  assert.equal(canOpen(item,[],day),true);
  await assert.rejects(unseal(item,[],null,now));
  await assert.rejects(seal({...letter,day:'2026-12-30'},[],now));
  await assert.rejects(seal({...letter,body:letter.body+'a'},[],now));
  await assert.rejects(seal({...letter,target:{...target,cs:pb.cs}},[pb],now));
  const goal=await seal({...letter,target},[pb],now);
  assert.equal(canOpen(goal,[{...target,timing:'hand',date:day}],day),false);
  assert.equal(canOpen(goal,[{...target,distance:60,date:day}],day),false);
  assert.equal(canOpen(goal,[{...target,date:day}],'2026-12-30'),false);
  assert.equal(canOpen(goal,[{...target,date:day}],day),true);
});
test('AES-GCM round trip, fresh randomness and authentication for backup and sealed note', async () => {
  const state=await fixture().read();
  const item=await seal({...letter,secret},[],now);
  state.data.tape.items.push(item);
  const file=await backupV4(state);
  const enc=await lockBackup(file,secret), enc2=await lockBackup(file,secret);
  assert.notEqual(enc.payload,enc2.payload);
  assert.equal(JSON.stringify(enc).includes(letter.body),false);
  assert.deepEqual((await prepareImport(enc,state,secret)).changes,file.data);
  await assert.rejects(unlockBackup(enc,secret+'x'));
  await assert.rejects(unlockBackup({...enc,created:now.toISOString()},secret));
  const future = new Date(2027,0,1);
  assert.deepEqual(await unseal(item,[],secret,future),{title:letter.title,body:letter.body});
  await assert.rejects(unseal(item,[],secret+'x',future));
  await assert.rejects(unseal({...item,sealColor:'W'},[],secret,future));
});
test('Saved filters escape private text and all nine panels render with an empty profile', async () => {
  const state=await fixture().read();
  for (const panel of Object.values(panels)) assert.ok((await panel(state,{params:new URLSearchParams(),year:2026})).length);
  state.data.saved=[{...saved[0],title:'<img onerror=alert(1)>'}];
  assert.match(await panels.saved(state,{params:new URLSearchParams()}),/&lt;img/);
});
