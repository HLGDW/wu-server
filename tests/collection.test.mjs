import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { collection, newItems, filterItems, recordDownload } from '../js/collection.js';
import { valid } from '../js/my/schema.js';
import { templates } from '../js/press/catalog.js';
import { shortcuts } from '../js/lab/index.js';
import { devices, validate } from '../js/lab/devices.js';
import { getCatalogue } from '../js/catalogue.js';

const items = await collection();
test('Collection maps one unique canonical detail and working action per resource',async()=>{
  const old = await getCatalogue();
  assert.equal(items.length,old.length+templates.length+shortcuts.length);
  assert.ok(items.length >= 100);
  assert.equal(new Set(items.map(r=>r.id)).size, items.length);
  assert.equal(new Set(items.map(r=>r.href)).size, items.length);
  assert.equal(new Set(items.map(r=>r.target)).size, items.length);
  assert.equal(newItems.length,templates.length+shortcuts.length);
  for (const row of items) {
    assert.equal(row.href,'#/studio/collection/'+row.id);
    assert.ok(row.summary && row.title && row.target && row.action);
    if (row.mode === 'press') {
      assert.ok(templates.some(t=>t.id===row.source));
      assert.equal(row.target,'#/studio/templates/'+row.source);
    } else if (row.mode === 'tool') {
      const dev=devices.tools[row.source];
      assert.ok(dev.solve(validate(dev,{})).metrics.length);
      assert.equal(row.target,'#/lab/tools/'+row.source);
    } else {
      assert.ok(old.some(r=>r.id===row.id));
      if (row.item.art !== 'tool') assert.ok(statSync(new URL('..'+row.image,import.meta.url)).size);
      if (row.mode === 'download') {
        const bytes=statSync(new URL('..'+row.target,import.meta.url)).size;
        assert.ok(bytes > 0);
        if (row.item.bytes) assert.equal(bytes,row.item.bytes);
      } else assert.equal(row.target,row.item.route || row.item.href);
    }
  }
});
test('Mode, words and file format compose without presenting concept merchandise as downloadable',()=>{
  assert.equal(filterItems(items,{mode:'press'}).length,templates.length);
  assert.equal(filterItems(items,{mode:'tool'}).length,shortcuts.length);
  assert.equal(filterItems(items,{mode:'interest',format:'ZIP'}).length,0);
  assert.ok(filterItems(items,{mode:'tool',query:'ＡＤＣ 量化'}).some(r=>r.id==='tool-adc'));
  assert.ok(filterItems(items,{mode:'download',query:'丝带',format:'PNG'}).some(r=>r.id==='mark-8k'));
});
test('Download click history stays local, validates before overwriting and imports as a MY group',async()=>{
  let text=null;
  const storage={getItem:()=>text,setItem:(k,v)=>{assert.equal(k,'hlgdw25:downloads');text=v;}};
  const file=items.find(r=>r.mode==='download').item;
  assert.equal(recordDownload(items.find(r=>r.mode==='online').item,storage),false);
  for (let i=1;i<=201;i++) assert.ok(recordDownload(file,storage,i));
  const data=JSON.parse(text);
  assert.equal(data.items.length,200);
  assert.equal(data.items[0].at,201);
  assert.equal(data.items.at(-1).at,2);
  assert.equal(data.items[0].href,file.href);
  assert.ok(await valid('downloads',data));
  text='unreadable';
  assert.equal(recordDownload(file,storage),false);
  assert.equal(text,'unreadable');
});
