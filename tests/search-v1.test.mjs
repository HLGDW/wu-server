import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { publicResults } from '../js/palette.js'
import { kind, searchURL } from '../js/pages/search.js'
import { nodes } from '../js/world/nodes.js'
import { templates } from '../js/press/catalog.js'
import { issue } from '../js/data/issue.js'
import { labIndex } from '../js/lab/index.js'

test('V1 搜索 / 仅访问站内公开数据，索引与各目录逐条对应', async t => {
  const wanted = new Set(['/data/v2/posters/posters.json','/data/v2/daily/latest.json','/data/labs.json','/data/llm-top20.json','/data/field-notes.json'])
  const requests = []
  t.mock.method(globalThis,'fetch', async path => {
    requests.push(path)
    assert.ok(wanted.has(path),path)
    return new Response(await readFile(new URL('..'+path,import.meta.url)))
  })
  const result = await publicResults('')
  assert.deepEqual(result.missing,[])
  assert.deepEqual(new Set(requests),wanted)
  const urls = result.rows.map(row=>row.target)
  assert.ok(urls.some(url => url.startsWith('#/ai/item/')))
  assert.ok(urls.includes('#/today/overnight'))
  const { season, eventLink } = await import('../js/v2/motion/season.js')
  for (const race of season) assert.ok(result.rows.some(row=>row.target === eventLink(race) && kind(row)==='event'))
  const { statusOf } = await import('../js/v2/rail.js')
  const posters = JSON.parse(await readFile(new URL('../data/v2/posters/posters.json',import.meta.url)))
  const active = posters.items.filter(p=>['live','archived'].includes(statusOf(p)))
  assert.deepEqual(result.rows.filter(row=>kind(row)==='poster').map(row=>row.target),active.map(p=>'#/studio/posters?p='+p.slug))
  assert.equal(urls.length,new Set(urls).size)
  for (const row of result.rows) {
    assert.match(row.target,/^#\//)
    assert.doesNotMatch(row.target,/[?&](draft|note|photo|time|r)=/)
  }
  for (const [prefix,expected,type] of [
    ['#/world/cities/',nodes.map(row=>'#/world/cities/'+row.slug),'world'],
    ['#/studio/templates/',templates.map(row=>'#/studio/templates/'+row.id),'template'],
    ['#/journal/features/',issue.map(row=>row.href),'article']
  ]) {
    const got=result.rows.filter(row=>row.target.startsWith(prefix))
    assert.deepEqual(got.map(row=>row.target),expected)
    assert.ok(got.every(row=>kind(row)===type))
  }
  assert.deepEqual(result.rows.filter(row=>kind(row)==='lab').map(row=>row.target),labIndex.map(row=>row.href))
  for (const [term,href] of [
    ['FFT','#/lab/scope'],['>chrono','#/lab/chrono'],['>my','#/my'],['>tape','#/my?tab=tape'],
    ['>collection','#/studio/collection'],['>world','#/world'],['＞Ｖ１','#/v1'],['>templates','#/studio/templates'],
    ['>race','#/arena/race'],['>baton','#/arena/baton'],['显存','#/lab/intelligence/hardware'],
    ['Hefei','#/world/cities/hefei'],['训练表','#/store/training']
  ]) assert.equal((await publicResults(term)).rows[0]?.target,href,term)
  assert.equal((await publicResults('>')).rows.length,28)
  assert.deepEqual((await publicResults('>javascript:alert(1)')).rows,[])
  const old=(await publicResults('柏林')).rows.filter(row=>kind(row)==='city')
  assert.deepEqual(old.map(row=>row.target),['#/region/berlin'])
  assert.equal(searchURL('FFT','lab'),'#/search?q=FFT&type=lab')
  assert.equal(searchURL('','world',3),'#/search?type=world&page=3')
  assert.equal(searchURL('','product',2),'#/search?type=product&page=2')
  assert.equal(searchURL('','__proto__',-1),'#/search')
  assert.equal(requests.length,wanted.size)
})
