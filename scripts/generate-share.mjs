/** Refresh static cards after shell edits. For new stories, photos or products,
 * first run python scripts/share-covers.py. Neither tool runs on the server. */
import { readFile, writeFile, mkdir, access, readdir } from 'node:fs/promises';
import { getShareManifest } from '../js/share-manifest.js';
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
const items = await getShareManifest();
async function emit(name, value) {
  if (!check) return writeFile(file(name), value);
  const seen = (await readFile(file(name), 'utf8')).replaceAll('\r\n', '\n');
  if (seen !== value) throw Error('Refresh ' + name + ' with node scripts/generate-share.mjs');
}
if (!check && !covers) await mkdir(file('share/'), { recursive: true });
const urls = new Set([origin + '/', origin + '/rss']);
const artwork = [];
for (const { key, href, title, intro, img, format, schema, about, credit, style, primary, secondary, caption, cover } of items) {
  if (img) {
    if (!/^\/(?:assets\/(?:(?:cities|store)\/)?)?[a-z0-9-]+\.(?:jpg|png|webp)$/.test(img)) throw Error(href);
    await access(file(img.slice(1)));
  }
  const path = 'share/' + key;
  const url = origin + '/' + path;
  if (urls.has(url)) throw Error('Repeated ' + href);
  urls.add(url);
  if (covers) {
    artwork.push({ key, title, img, format, cover, credit, style, primary, secondary, caption });
    continue;
  }
  await access(file(cover.slice(1)));
  const image = origin + cover;
  const data = { '@context': 'https://schema.org', '@type': schema,
    url, name: title, headline: title, description: intro, image, inLanguage: 'zh-CN',
    publisher: { '@type': 'Organization', name: 'HLGDW 个人工作室', url: origin + '/' } };
  if (about) data.about = about;
  let attribution = '';
  if (credit) {
    const { author, license, licenseUrl, source } = credit;
    if (![source, licenseUrl].every(s => new URL(s).protocol === 'https:')) throw Error('Photo source: ' + key);
    data.image = { '@type': 'ImageObject', url: image, width: 1200, height: 630,
      creditText: author + ' · ' + license, isBasedOn: source };
    attribution = '<p>摄影 <a href="' + esc(source) + '">' + esc(author) +
      '</a> · <a href="' + esc(licenseUrl) + '">' + esc(license) + '</a></p>';
  }
  const metadata = JSON.stringify(data).replaceAll('<', '\\u003c');
  const social = { title, description: intro, image, 'image:alt': 'HLGDW · ' + title,
    'image:width': '1200', 'image:height': '630', 'image:type': 'image/jpeg',
    url, type: schema === 'Article' ? 'article' : 'website' };
  const page = template
    .replace(/<title>.*?<\/title>/, () => '<title>' + esc(title) + ' · HLGDW</title>')
    .replace(/(<meta name="description" content=")[^"]+/, (_, attr) => attr + esc(intro))
    .replace(/(<link rel="canonical" href=")[^"]+/, (_, attr) => attr + url)
    .replace(/(<meta (?:property="og|name="twitter):([^"]+)" content=")([^"]*)/g, (_, attr, prop, value) =>
      attr + (Object.hasOwn(social, prop) ? esc(social[prop]) : value))
    .replace(/(<script type="application\/ld\+json">).*?<\/script>/, (_, start) => start + metadata + '</script>')
    .replace('<body>', '<body data-entry="' + href + '">')
    .replace(/<noscript>.*?<\/noscript>/, () => '<noscript><article class="wrap"><h1>' + esc(title) +
      '</h1><p>' + esc(intro) + '</p><img src="' + cover + '" width="1200" height="630" alt="">' + attribution + '<a href="/' + href +
      '">启用 JavaScript 后打开完整内容</a> · <a href="/rss.html">阅读订阅目录</a></article></noscript>');
  for (const required of ['data-entry="' + href + '"', 'rel="canonical" href="' + url + '"',
    'property="og:image" content="' + image + '"', 'name="twitter:card"', metadata]) {
    if (!page.includes(required)) throw Error('Missing share metadata in ' + path);
  }
  await emit(path + '.html', page);
}
if (covers) {
  console.log(JSON.stringify(artwork));
} else {
  const outputs = new Set(items.flatMap(row => ['share/' + row.key + '.html', row.cover.slice(1)]));
  for (const dir of ['share', 'assets']) {
    for (const name of await readdir(file(dir))) {
      if ((dir === 'share' ? name.endsWith('.html') : /^share-.*\.jpg$/.test(name)) &&
          !outputs.has(dir + '/' + name)) throw Error('Unlisted share file: ' + dir + '/' + name);
    }
  }
  await emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].map(url => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n');
  console.log(items.length + ' share pages ' + (check ? 'verified' : 'written'));
}
