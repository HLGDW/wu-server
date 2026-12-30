/** Refresh static cards when publishing stories, resources or shell edits.
 * Native ESM, no bundler. Node only runs during editorial maintenance. */
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { getCatalogue } from '../js/catalogue.js';
import { ARTICLES, NEWS, newsHref } from '../js/content.js';
import { esc } from '../js/utils.js';

const root = new URL('../', import.meta.url);
const file = name => new URL(name, root);
const check = process.argv.includes('--check');
const origin = 'https://hlgdw.pages.dev';
const template = (await readFile(file('index.html'), 'utf8')).replaceAll('\r\n', '\n');
const items = [
  ...NEWS.map((row, i) => ({ ...row, href: newsHref(i) })),
  ...Object.entries(ARTICLES).map(([id, row]) => ({ ...row, href: '#/weekly/' + id })),
  ...(await getCatalogue()).map(item => ({ href: item.href, title: item.short,
    img: item.image, intro: item.desc + ' ' + item.price + '。', resource: true })),
];
async function emit(name, value) {
  if (!check) return writeFile(file(name), value);
  const seen = (await readFile(file(name), 'utf8')).replaceAll('\r\n', '\n');
  if (seen !== value) throw Error('Refresh ' + name + ' with node scripts/generate-share.mjs');
}
if (!check) await mkdir(file('share/'), { recursive: true });
const urls = new Set([origin + '/', origin + '/rss']);
for (const { href, title, intro, img, resource } of items) {
  if (!/^#\/(news|weekly|store)\/[a-z0-9-]+$/.test(href) ||
      !/^\/(assets\/)?[a-z0-9-]+\.(jpg|png|webp)$/.test(img)) throw Error(href);
  await access(file(img.slice(1)));
  const path = 'share/' + href.slice(2).replace('/', '-');
  const url = origin + '/' + path;
  if (urls.has(url)) throw Error('Repeated ' + href);
  urls.add(url);
  const data = { '@context': 'https://schema.org', '@type': resource ? 'CreativeWork' : 'Article',
    url, name: title, headline: title, description: intro, image: origin + img, inLanguage: 'zh-CN',
    publisher: { '@type': 'Organization', name: 'HLGDW 个人工作室', url: origin + '/' } };
  const metadata = JSON.stringify(data).replaceAll('<', '\\u003c');
  const page = template
    .replace(/<title>.*?<\/title>/, () => '<title>' + esc(title) + ' · HLGDW</title>')
    .replace(/(<meta name="description" content=")[^"]+/, (_, attr) => attr + esc(intro))
    .replace(/(<link rel="canonical" href=")[^"]+/, (_, attr) => attr + url)
    .replace(/  <meta property="og:image:(?:width|height)".*\n/g, '')
    .replace(/(<meta property="og:([^"]+)" content=")([^"]*)/g, (_, attr, prop, value) =>
      attr + esc(({ title, description: intro, image: origin + img, 'image:alt': title,
        url, type: resource ? 'website' : 'article' })[prop] ?? value))
    .replace(/(<script type="application\/ld\+json">).*?<\/script>/, (_, start) => start + metadata + '</script>')
    .replace('<body>', '<body data-entry="' + href + '">')
    .replace(/<noscript>.*?<\/noscript>/, () => '<noscript><article class="wrap"><h1>' + esc(title) +
      '</h1><p>' + esc(intro) + '</p><img src="' + img + '" alt=""><a href="/' + href +
      '">启用 JavaScript 后打开完整内容</a> · <a href="/rss.html">阅读订阅目录</a></article></noscript>');
  await emit(path + '.html', page);
}
await emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...urls].map(url => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n');
console.log(items.length + ' share pages ' + (check ? 'verified' : 'written'));
