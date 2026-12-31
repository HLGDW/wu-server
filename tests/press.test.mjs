import test from 'node:test';
import assert from 'node:assert/strict';
import { templates,byId,series,formats } from '../js/press/catalog.js';
import { templates as classic,initialState } from '../js/studio/registry.js';
import { plans,boxes } from '../js/press/layout.js';
import { createDesign,canExport,availableSizes,keys,validDesign,makeFile,parseFile,saveWork,validWorks,
  replaceWorks,readWorks,worksKey,batchRows,clean } from '../js/press/model.js';
import { pack } from '../js/press/export.js';

test('PRESS 五系列、40 个构图、140 种已声明画幅组合，保留刊头及署名',()=>{
  assert.equal(templates.length,40);
  assert.equal(new Set(templates.map(t=>t.id)).size,40);
  assert.equal(new Set(templates.map(t=>JSON.stringify(keys.map(k=>plans[t.id][k]?.slice(0,4))))).size,40);
  for (const s of Object.keys(series)) assert.equal(templates.filter(t=>t.series===s).length,8);
  assert.equal(templates.flatMap(t=>t.sizes).length,140);
  assert.equal(new Set(templates.flatMap(t=>t.sizes)).size,8);
  for (const t of templates) {
    const d=createDesign(t.id);
    assert.ok(validDesign(d));
    assert.equal(d.size,t.sizes[0]);
    assert.deepEqual(d.fields,t.sample);
    assert.equal(d.transparent,t.id==='d-sticker');
    for (const k of keys) {
      if (d.fields[k]) assert.ok(plans[t.id][k],t.id+':'+k);
      for (const [x,y,scale] of [[0,0,100],[-90,-85,40],[90,85,200]]) {
        Object.assign(d.layers[k],{x,y,scale});
        const b=boxes(d)[k];
        assert.ok(b.x>=3 && b.y>=12 && b.x+b.w<=97.01 && b.y+b.h<=89.01);
      }
    }
  }
});

test('手机、平板和内存不明的桌面不得申请 A3、4K 或 8K；每套都有可选画幅',()=>{
  for (const desktop of [true,false]) for (const width of [390,768,1024,1440]) {
    for (const memory of [undefined,.5,2,4,8]) for (const worker of [true,false]) {
      const c={desktop,width,memory,worker};
      for (const k of Object.keys(formats)) {
        const large=['uhd','wall-8k','print-a3'].includes(k);
        const expected=large?desktop&&width>=1280&&worker&&memory>=8:k==='fhd'?desktop:true;
        assert.equal(canExport(k,c),expected);
      }
      for (const t of templates) assert.ok(availableSizes(t.id,c).length);
      assert.equal(canExport('toString',c),false);
    }
  }
});

test('HGF 往返保持图层和裁剪，拒绝未知字段、损坏尺寸、非白名单照片和异常文本',async()=>{
  const d=createDesign('duel');
  d.requiresPhoto=true;
  d.layers.note.locked=true;
  d.layers.value.ink='accent';
  d.crop={x:4,y:10,zoom:200};
  d.order.reverse();
  const text=makeFile(d);
  assert.equal((await parseFile(text)).legacy,false);
  assert.deepEqual((await parseFile(text)).design,d);
  assert.ok(!text.includes('blob:')&&!text.includes('data:'));
  await assert.rejects(parseFile('x'.repeat(2100000)));
  await assert.rejects(parseFile(text.replace('{"schema"','{"__proto__":{"injected":1},"schema"')));
  assert.equal({}.injected,undefined);
  for (const spoil of [
    v=>v.layers.title.x=Infinity,v=>v.layers.note.scale=0,v=>v.fields.title='a'.repeat(61),
    v=>v.fields.rows='r;'.repeat(9),v=>v.layers.main={},v=>v.order=Array(1000).fill('note'),
    v=>v.template='__proto__',v=>v.city='https://invalid.test/image',v=>v.size='wall-8k',
    v=>v.crop.zoom=1000,v=>v.transparent=true,v=>v.layers.value.label='<img>',v=>v.photo='abc'
  ]) {
    const file=JSON.parse(text);
    spoil(file.design);
    assert.equal(validDesign(file.design),false);
    await assert.rejects(parseFile(JSON.stringify(file)));
  }
});

test('5.0 的 15 套旧工程及节奏卡可转为 V1 副本，不改动旧工程',async()=>{
  assert.equal(classic.length,15);
  for (const t of classic) {
    const old=initialState(t.id);
    const {legacy,design}=await parseFile(JSON.stringify(old));
    assert.equal(legacy,true);
    assert.ok(byId(design.template));
    assert.ok(validDesign(design));
    assert.equal(design.fields.title,old.fields.title);
    assert.equal(old.v,1);
  }
  const pace={theme:'track',format:'wide',quote:'节奏',items:{pb:{distance:100,cs:1200,timing:'auto'}}};
  const result=await parseFile(JSON.stringify(pace));
  assert.equal(result.design.template,'pb');
  assert.ok(validDesign(result.design));
});

test('本机作品不覆盖无效数据或多余草稿，容量不足时保留已有记录',()=>{
  const saved=new Map();
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>saved.get(key),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)
  }});
  try {
    const d=createDesign('city');
    assert.deepEqual(readWorks(),[]);
    for (let n=0;n<24;n++) saveWork(d,'press-'+n);
    assert.ok(validWorks(readWorks()));
    const previous=saved.get(worksKey);
    assert.throws(()=>saveWork(d,'press-25'));
    assert.equal(saved.get(worksKey),previous);
    saveWork(d,'press-0');
    assert.equal(readWorks().length,24);
    assert.equal(readWorks()[0].id,'press-0');
    assert.equal(validWorks([readWorks()[0],readWorks()[0]]),false);
    saved.set(worksKey,'malformed');
    assert.throws(()=>saveWork(d,'press-3'));
    assert.equal(saved.get(worksKey),'malformed');
    replaceWorks([]);
    assert.equal(saved.has(worksKey),false);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
});

test('跨频道输入不混入样例和无关城市，限制文本、表格与批量行数',async()=>{
  const d=createDesign('city',new URLSearchParams({city:'not-yet',title:'青岛',value:'QINGDAO'}));
  assert.equal(d.city,'');
  assert.equal(d.fields.detail,'');
  assert.equal(clean('value','x\u0000y'),'xy');
  assert.equal([...clean('title','⚡'.repeat(80))].length,60);
  const rows=batchRows('"AB, ""CD""",42\nEF\t17\n,invalid');
  assert.equal(rows[0].fields.title,'AB, "CD"');
  assert.equal(rows[1].fields.value,'17');
  assert.ok(rows[2].error);
  assert.throws(()=>batchRows('ok\n'.repeat(21),20));
  assert.throws(()=>batchRows('ok\n'.repeat(51)));
  assert.equal(batchRows('ok\n'.repeat(50)).length,50);
  await assert.rejects(pack([{name:'../example.png',blob:new Blob(['test'])}]));
});

test('波形快照保留实验室传入的采样点，隔离不完整、越界或不属于当前模板的数据',async()=>{
  const params=new URLSearchParams({trace:'-1.23,3.4e-6,0,1.5'});
  const scope=createDesign('l-scope',params);
  assert.deepEqual(scope.trace,[-1.23,3.4e-6,0,1.5]);
  assert.deepEqual((await parseFile(makeFile(scope))).design.trace,scope.trace);
  assert.ok(!createDesign('h-quote',params).trace);
  for (const invalid of ['1,2,,3','3','inf,NaN','1e900,2','1,'.repeat(80)+'1']) {
    assert.ok(!createDesign('l-scope',new URLSearchParams({trace:invalid})).trace);
  }
  assert.equal(validDesign({...scope,trace:[Number.NaN,1]}),false);
  assert.equal(validDesign({...createDesign('h-quote'),trace:[0,1]}),false);
  const city=createDesign('city',new URLSearchParams({city:'tokyo'}));
  assert.equal(city.city,'tokyo');
  assert.equal(city.fields.value,'TOKYO');
  assert.equal(createDesign('d-sticker',new URLSearchParams({city:'tokyo'})).transparent,false);
});
