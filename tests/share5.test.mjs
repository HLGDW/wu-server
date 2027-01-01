import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { getCatalogue } from '../js/catalogue.js';
import { cities } from '../js/city/index.js';
import { athletes, meets } from '../js/data/sports.js';
import { FEATURES } from '../js/data/features.js';
import { tasks } from '../js/data/real-test-tasks.js';
import { templates } from '../js/studio/registry.js';
import { getShareManifest } from '../js/share-manifest.js';
import { esc, publicLink } from '../js/utils.js';

const origin = 'https://hlgdw.pages.dev/';
const path = name => new URL('../' + name, import.meta.url);
const shares = await getShareManifest();
const legacy = [
  'news-boonson-990', 'news-chen-yujie-1106', 'news-seville-thompson', 'news-su-bingtian-tokyo-983',
  'news-yan-ziyi-7174', 'weekly-w1', 'weekly-w2', 'weekly-w3',
  ...('badge bib-pocket bottle brass-bookmark calendar cap handbook lab-notes mark-8k mat pcb-ruler ' +
    'posters rules-card scores slides tee towel training training-pro wallpaper wallpaper-2 wallpaper-3 workflows')
    .split(' ').map(id => 'store-' + id)
];

test('旧 31 条链接及每个已发布实体都有唯一的可分享路径', async () => {
  const ids = new Set(shares.map(row => row.key));
  assert.equal(ids.size, shares.length);
  for (const id of legacy) assert.ok(ids.has(id), id);
  const routes = new Set(shares.map(row => row.href));
  assert.equal(routes.size, shares.length);
  const expected = [
    ...(await getCatalogue()).map(row => row.href),
    ...cities.map(row => '#/region/' + row.slug),
    ...athletes.map(row => '#/athletes/' + row.slug),
    ...meets.map(row => '#/meets/' + row.slug),
    ...FEATURES.map(row => '#/features/' + row.slug),
    ...templates.map(row => '#/studio/' + row.id),
    ...tasks.map(row => '#/ai/real-test/' + row.id),
    '#/ai/real-test', '#/race-lab', '#/race-lab?vs=su', '#/race-lab?vs=bolt'
  ];
  for (const route of expected) assert.ok(routes.has(route), route);
  assert.deepEqual([...routes].filter(href => href.includes('?')).sort(), ['#/race-lab?vs=bolt', '#/race-lab?vs=su',
    '#/trace/deepseek?at=paper&view=share', '#/trace/paris?at=100m&view=share',
    '#/trace/paris?at=40m&view=share', '#/trace/paris?at=90m&view=share']);
  assert.ok(![...routes].some(href => /^#\/(space|training|pb|pace|bib)\b/.test(href)));
  assert.deepEqual((await readdir(path('share'))).filter(f => f.endsWith('.html')).sort(),
    [...ids].map(key => key + '.html').sort());
});

test('分享入口与 OG、Twitter、结构化数据、封面和原始署名一一对应', async () => {
  const titles = new Set();
  for (const row of shares) {
    const page = await readFile(path('share/' + row.key + '.html'), 'utf8');
    assert.equal(page.includes('content="noindex, follow"'),row.archived,row.key);
    const canonical = origin + 'share/' + row.key;
    const image = origin + row.cover.slice(1);
    for (const fragment of [
      '<title>' + esc(row.title) + ' · HLGDW</title>', '<body data-entry="' + esc(row.href) + '">',
      'rel="canonical" href="' + canonical + '"', 'name="description" content="' + esc(row.intro) + '"',
      'property="og:url" content="' + canonical + '"', 'property="og:title" content="' + esc(row.title) + '"',
      'property="og:image" content="' + image + '"', 'property="og:image:type" content="image/jpeg"',
      'property="og:image:width" content="1200"', 'property="og:image:height" content="630"',
      'name="twitter:image" content="' + image + '"', 'name="twitter:card" content="summary_large_image"',
      '<noscript><article', 'href="/' + esc(row.href) + '"'
    ]) assert.ok(page.includes(fragment), row.key + ' ' + fragment);
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(data.url, canonical);
    assert.equal(data.name, row.title);
    assert.equal(data.description, row.intro);
    assert.equal(data.image.url ?? data.image, image);
    if (row.credit) {
      assert.equal(data.image.isBasedOn, row.credit.source);
      assert.ok(data.image.creditText.includes(row.credit.author));
      assert.ok(page.includes(esc(row.credit.licenseUrl)));
    }
    titles.add(data.name);
    const cover = await readFile(path(row.cover.slice(1)));
    assert.equal(cover.readUInt16BE(), 0xffd8, row.key);
    assert.equal(cover.readUInt16BE(cover.length - 2), 0xffd9, row.key);
  }
  assert.equal(titles.size, shares.length);
});

test('站点地图只有规范地址，仅覆盖在刊分享页，排除个人状态和别名', async () => {
  const sitemap = await readFile(path('sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(urls, [origin, origin + 'rss', ...shares.filter(row=>!row.archived).map(row => origin + 'share/' + row.key)]);
  for (const url of urls) assert.doesNotMatch(url, /[?#]|\.html$/);
});

test('Pages 使用规范地址，本地与 Render 使用静态文件，个人参数只保留在片段中', () => {
  const previous = globalThis.location;
  try {
    for (const [base, ext] of [['https://hlgdw.pages.dev', ''], ['http://127.0.0.1:10000', '.html'],
      ['https://wu-server.onrender.com', '.html']]) {
      globalThis.location = { origin: base };
      for (const row of shares) {
        const link = new URL(publicLink(row.href));
        assert.equal(link.pathname, '/share/' + row.key + ext, row.href);
        assert.equal(link.search, '');
        assert.equal(link.hash, row.href);
      }
      for (const href of [
        '#/studio/duel?time=12.00&vs=su', '#/studio/drafts', '#/studio/city?city=hefei',
        '#/race-lab?vs=bolt&time=12', '#/race-lab?vs=ghost', '#/race-lab?reaction=0.15',
        '#/ai/real-test/blind', '#/ai/real-test?domain=verilog', '#/region/hefei?tab=venues',
        '#/space?tab=passport', '#/news/0', '#/labs', '#/training'
      ]) assert.equal(publicLink(href), base + '/' + href);
    }
  } finally {
    if (previous === undefined) delete globalThis.location;
    else globalThis.location = previous;
  }
});
