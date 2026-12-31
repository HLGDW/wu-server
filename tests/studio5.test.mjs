import test from 'node:test';
import assert from 'node:assert/strict';
import { templates, sizes, themes, initialState, fieldText, allowedSize, cityState } from '../js/studio/registry.js';
import { validDrafts, backupDrafts, readDesign, portableDesign, remember } from '../js/studio/drafts.js';

test('Studio 注册表只允许 15 个公开模板和 5 组系列，默认数据可往返', () => {
  const ids = 'article weekly meet result athlete pb training duel ai-model ai-compare ranking city product brand annual'.split(' ');
  assert.deepEqual(templates.map(t => t.id).sort(),ids.sort());
  assert.equal(Object.keys(themes).length,5);
  for (const id of ids) {
    const card = initialState(id);
    assert.ok(card.fields.title && card.fields.value && themes[card.theme]);
    assert.deepEqual(readDesign(portableDesign(card)),card);
  }
  assert.throws(() => initialState('__proto__'));
});
test('仅桌面开放 4K，限制导入、低内存和移动端任意申请大画布', () => {
  const desktop = {width:1440, fine:true, memory:8};
  for (const key of Object.keys(sizes)) {
    assert.ok(allowedSize(key,desktop));
    for (const device of [{...desktop,width:390},{...desktop,fine:false},{...desktop,memory:2}]) {
      assert.equal(allowedSize(key,device),key !== 'uhd');
    }
  }
  for (const key of ['8k','__proto__','constructor','7680x4800']) assert.equal(allowedSize(key,desktop),false);
});
test('城市限定四个作品分别使用约定尺寸，号码布允许修改', () => {
  const city = {slug:'hefei',name:'合肥',en:'Hefei',tagline:'城市排版'};
  for (const [work,size] of Object.entries({poster:'ig-portrait',wallpaper:'story',bib:'ig-portrait',card:'square'})) {
    const state = cityState(city,work);
    assert.equal(state.work,work);
    assert.equal(state.size,size);
    assert.equal(state.fields.value,work === 'bib' ? '0009' : 'HEFEI');
    assert.deepEqual(readDesign(state),state);
  }
});
test('草稿校验、备份与可携 JSON 都隔离本机照片引用', () => {
  const row = {...initialState('duel'),id:'alpha-1',updatedAt:'2026-12-31T00:00:00.000Z',photo:'photo-12345'};
  assert.equal(validDrafts([row]), true);
  assert.equal(validDrafts([row,row]), false);
  assert.equal(validDrafts(Array.from({length:21},(_,i)=>({...row,id:'draft-'+i}))),false);
  assert.equal(validDrafts([{...row,extra:true}]),false);
  const [backup] = backupDrafts([row]);
  assert.equal(backup.photo,null);
  assert.ok(validDrafts([backup]));
  assert.equal(row.photo,'photo-12345');
  const portable = portableDesign(row);
  assert.equal(portable.requiresPhoto,true);
  assert.ok(!JSON.stringify(portable).includes(row.photo));
  assert.equal(readDesign(row).photo,null);
  for (const tamper of [{theme:'toString'},{size:'8192x8192'},{city:'../'},{photo:'../../../'},{v:2},
    {fields:{...row.fields,note:'\u202ehello'}},{crop:{x:0,y:50,zoom:Infinity}}]) {
    assert.throws(() => readDesign({...row,...tamper}));
  }
});
test('4.0 节奏卡保留原始选项和全部已选项，拒绝伪造选项', () => {
  const legacy = {theme:'track',format:'wide',quote:'风正好',items:{
    pb:{distance:100,cs:1201,timing:'auto'},training:{distance:100,sets:3,cs:1212,timing:'hand'},
    models:4,saved:2,event:{name:'百米',startDate:'2026-01-01',endDate:'2026-01-01'}
  }};
  const state = readDesign(legacy);
  assert.equal(state.size,'og');
  assert.equal(state.fields.value,'12.01 秒');
  assert.deepEqual(readDesign(portableDesign(state)).pace,legacy);
  assert.throws(() => readDesign({...legacy,items:{private:'no'}}));
  assert.throws(() => readDesign({...legacy,items:{training:{}}}));
});
test('中英文和 emoji 长度上限按码点处理，撤销仅保留 20 个快照', () => {
  assert.equal(Array.from(fieldText('title','😀'.repeat(100))).length,60);
  assert.equal(fieldText('value','12.34\u0000\u202E s'),'12.34 s');
  let history = {past:[],current:0,future:[33]};
  for (let i=1;i<=40;i++) history = remember(history,history.current,i);
  assert.equal(history.past.length,20);
  assert.equal(history.past[0],20);
  assert.deepEqual(history.future,[]);
});
