/** Refresh static cards after shell edits. For new stories, photos or products,
 * first run python scripts/share-covers.py. Neither tool runs on the server. */
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { getCatalogue } from '../js/catalogue.js';
import { ARTICLES, NEWS, newsHref } from '../js/content.js';
import { esc } from '../js/utils.js';

const root = new URL('../', import.meta.url);
const file = name => new URL(name, root);
const check = process.argv.includes('--check');
const covers = process.argv.includes('--covers');
const origin = 'https://hlgdw.pages.dev';
let template = (await readFile(file('index.html'), 'utf8')).replaceAll('\r\n', '\n');
// The landing page can omit Twitter fields. Detail links always carry their own preview.
const required = ['property="og:image:type"', ...['title', 'description', 'image', 'image:alt']
  .map(key => 'name="twitter:' + key + '"')];
const missing = required.filter(attr => !template.includes('<meta ' + attr + ' '));
if (missing.length) template = template.replace('</head>', () =>
  missing.map(attr => '  <meta ' + attr + ' content="">').join('\n') + '\n</head>');
const items = [
  ...NEWS.map((row, i) => ({ ...row, href: newsHref(i) })),
  ...Object.entries(ARTICLES).map(([id, row]) => ({ ...row, href: '#/weekly/' + id })),
  ...(await getCatalogue()).map(item => ({ href: item.href, title: item.short, format: item.format,
    img: item.image, intro: item.desc + ' ' + item.price + '。', resource: true })),
];
async function emit(name, value) {
  if (!check) return writeFile(file(name), value);
  const seen = (await readFile(file(name), 'utf8')).replaceAll('\r\n', '\n');
  if (seen !== value) throw Error('Refresh ' + name + ' with node scripts/generate-share.mjs');
}
if (!check && !covers) await mkdir(file('share/'), { recursive: true });
const urls = new Set([origin + '/', origin + '/rss']);
const artwork = [];
for (const { href, title, intro, img, resource, format } of items) {
  if (!/^#\/(news|weekly|store)\/[a-z0-9-]+$/.test(href) ||
      !/^\/(assets\/)?[a-z0-9-]+\.(jpg|png|webp)$/.test(img)) throw Error(href);
  await access(file(img.slice(1)));
  const key = href.slice(2).replace('/', '-');
  const path = 'share/' + key;
  const url = origin + '/' + path;
  if (urls.has(url)) throw Error('Repeated ' + href);
  urls.add(url);
  const cover = '/assets/share-' + key + '.jpg';
  if (covers) {
    artwork.push({ key, title, img, format, cover });
    continue;
  }
  await access(file(cover.slice(1)));
  const image = origin + cover;
  const data = { '@context': 'https://schema.org', '@type': resource ? 'CreativeWork' : 'Article',
    url, name: title, headline: title, description: intro, image, inLanguage: 'zh-CN',
    publisher: { '@type': 'Organization', name: 'HLGDW 个人工作室', url: origin + '/' } };
  const metadata = JSON.stringify(data).replaceAll('<', '\\u003c');
  const social = { title, description: intro, image, 'image:alt': 'HLGDW · ' + title,
    'image:width': '1200', 'image:height': '630', 'image:type': 'image/jpeg',
    url, type: resource ? 'website' : 'article' };
  const page = template
    .replace(/<title>.*?<\/title>/, () => '<title>' + esc(title) + ' · HLGDW</title>')
    .replace(/(<meta name="description" content=")[^"]+/, (_, attr) => attr + esc(intro))
    .replace(/(<link rel="canonical" href=")[^"]+/, (_, attr) => attr + url)
    .replace(/(<meta (?:property="og|name="twitter):([^"]+)" content=")([^"]*)/g, (_, attr, prop, value) =>
      attr + (Object.hasOwn(social, prop) ? esc(social[prop]) : value))
    .replace(/(<script type="application\/ld\+json">).*?<\/script>/, (_, start) => start + metadata + '</script>')
    .replace('<body>', '<body data-entry="' + href + '">')
    .replace(/<noscript>.*?<\/noscript>/, () => '<noscript><article class="wrap"><h1>' + esc(title) +
      '</h1><p>' + esc(intro) + '</p><img src="' + cover + '" width="1200" height="630" alt=""><a href="/' + href +
      '">启用 JavaScript 后打开完整内容</a> · <a href="/rss.html">阅读订阅目录</a></article></noscript>');
  await emit(path + '.html', page);
}
if (covers) {
  console.log(JSON.stringify(artwork));
} else {
  await emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].map(url => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n');
  console.log(items.length + ' share pages ' + (check ? 'verified' : 'written'));
}
