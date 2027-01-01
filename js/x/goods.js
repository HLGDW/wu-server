import { cityPhotos } from '../data/city-photos.js';
import { nodes } from '../world/nodes.js';
import { esc } from '../utils.js';

const archive = [
  ['#/today', '今日', 'DAILY'],
  ['#/today/archive', '日刊归档', 'ARCHIVE'],
  ['#/journal', '工作室期刊', 'JOURNAL'],
  ['#/weekly', '历期周刊', 'WEEKLY'],
  ['#/ledger', '来源与更正', 'SOURCES'],
  ['/rss.xml', '订阅 RSS', 'RSS']
];

export default function render(view, {signal}) {
  const photo = cityPhotos.hefei;
  view.innerHTML = `<div class="xg">
    <header class="xg-head">
      <h1>好物与探索</h1>
      <span lang="en">GOODS &amp; WORLD</span>
    </header>
    <section class="xg-layout" aria-label="工作室精选">
      <a class="xg-cover" href="#/studio/collection">
        <img src="/assets/product-cap.webp" srcset="/assets/store/cap.webp 480w, /assets/product-cap.webp 1448w"
          sizes="(max-width:760px) 100vw, (max-width:1280px) 60vw, 740px"
          alt="黑色运动帽上的五色丝带绣标" width="1448" height="1086" fetchpriority="high">
        <div class="xg-copy">
          <span lang="en">01　/　COLLECTION</span>
          <h2>好物馆 <span aria-hidden="true">↗</span></h2>
          <p>工作室概念周边与免费下载</p>
        </div>
      </a>
      <div class="xg-side">
        <figure>
          <a class="xg-cover xg-cities" href="#/world/cities">
            <img src="/${esc(photo.hero)}" srcset="${esc(photo.srcset)}"
              sizes="(max-width:760px) 100vw, 40vw" width="1200" height="675" alt="${esc(photo.alt)}">
            <div class="xg-copy">
              <span lang="en">02　/　WORLD</span>
              <h2>城市巡礼 <span aria-hidden="true">↗</span></h2>
              <p>合肥出发 · ${nodes.length} 城当地时间与田径赛历</p>
            </div>
          </a>
          <figcaption>合肥　<a href="${esc(photo.url)}" target="_blank" rel="noopener noreferrer">${esc(photo.author)} ↗</a>
            · <a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)} ↗</a></figcaption>
        </figure>
        <a href="#/studio/posters" class="xg-posters">
          <div class="xg-copy">
            <span lang="en">03　/　POSTERS</span>
            <h2>海报馆 <span aria-hidden="true">↗</span></h2>
            <p>30 套横竖原图</p>
          </div>
          <img src="/assets/v2/posters/prints/signal-tall.png" alt="信号主题竖版海报" loading="lazy" width="1080" height="1920">
        </a>
      </div>
    </section>
    <section class="xg-archive">
      <div class="xg-copy"><span lang="en">04　/　PUBLICATIONS</span><h2>刊物归档</h2></div>
      <nav aria-label="刊物归档">${archive.map(([href, title, label]) =>
        `<a href="${href}"><span lang="en">${label}</span>${title} <i aria-hidden="true">↗</i></a>`).join('')}
      </nav>
    </section>
  </div>`;
  view.addEventListener('error', event => {
    const img = event.target;
    if (!img.matches?.('.xg img')) return;
    img.closest('figure')?.querySelector('figcaption')?.remove();
    img.remove();
  }, {signal, capture:true});
}
