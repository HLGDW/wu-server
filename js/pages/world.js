import { esc, safeURL, copyText, publicLink, toast } from '../utils.js';
import { readPassport, toggleStamp } from '../space/passport.js';
import { cityCount, eventsForCity } from '../x/world-season.js';
import { eventLink } from '../v2/motion/season.js';
import { cityPhotos } from '../data/city-photos.js';
import { nodes } from '../world/nodes.js';
import { local, utcOffset, daylight, distance } from '../world/clock.js';
import { guideFor } from '../world/guides.js';

const origin = nodes[0];
const bySlug = slug => nodes.find(c => c.slug === slug);
const tiers = { L3: '原点', L2: '焦点', L1: '指南', L0: '时钟' };
const tabs = { overview: '概览', venues: '场馆', events: '赛事', stories: '故事' };
const regions = [...new Set(nodes.map(c => c.area))];
const featured = ['hefei', 'fuyang', 'tokyo', 'berlin', 'eugene', 'nairobi'].map(bySlug);
const guides = nodes.filter(c => c.guide);
const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s’'_-]/g, '');
function searchCities(query) {
  const q = normalize(query);
  return q ? nodes.filter(c => [c.slug, c.name, c.en, c.zone].some(s => normalize(s).includes(q))) : nodes;
}
const coords = c => `${Math.abs(c.lat).toFixed(2)}°${c.lat < 0 ? 'S' : 'N'}  ${Math.abs(c.lon).toFixed(2)}°${c.lon < 0 ? 'W' : 'E'}`;
const point = c => `#/world/cities/${c.slug}`;
const atlas = (c, flat) => `#/world?city=${c.slug}${flat ? '&view=flat' : ''}`;
const external = (url, name) => `<a target="_blank" rel="noopener noreferrer" href="${esc(safeURL(url))}">${esc(name)} ↗</a>`;
const option = (id, name, active) => `<option value="${esc(id)}"${active === id ? ' selected' : ''}>${esc(name)}</option>`;
const caption = (en, title) => `<header class="world-head"><div><p class="world-eye">${en}</p><h2>${title}</h2></div></header>`;
const credit = photo => `<span class="world-credit">摄影 ${external(photo.url, photo.author)} · ${external(photo.licenseUrl, photo.license)}</span>`;
const picture = photo => `<img src="${esc(photo.hero)}" srcset="${esc(photo.srcset)}" sizes="(max-width: 1200px) 100vw, 1200px" alt="${esc(photo.alt)}" width="1200" height="675" loading="eager" decoding="async">`;
const stamp = c => `<button class="world-soft" data-stamp="${c.slug}" aria-pressed="false">收集城市印章</button>`;
const dateLine = t => t ? `${t.date.replaceAll('-', '.')}　${utcOffset(t.offset)}` : '设备暂不支持该时区';
const delta = minutes => minutes === 0 ? '与合肥同一时刻' :
  `比合肥${minutes > 0 ? '快' : '慢'} ${Math.floor(Math.abs(minutes) / 60)} 小时${Math.abs(minutes) % 60 ? ' 30 分钟' : ''}`;
const duration = mins => `${Math.floor(mins / 60)} 小时 ${String(mins % 60).padStart(2, '0')} 分`;
function metadata(city) {
  const g = city && guideFor(city.slug);
  return `<details class="world-meta"><summary>数据说明${g ? '与' + city.name + '资料来源' : ''}</summary>
    ${g ? `<p>资料核对 ${esc(g.verifiedAt)}</p>
      ${g.sources.map(item => `<div>${external(item.url, item.name)} ${esc(item.publishedAt || '')}</div>`).join('')}` : ''}
    <p>城市点位为近似位置。点阵陆地只作浏览示意，不显示国界和行政界线。平面图在高纬度有变形。距合肥按两城坐标间的大圆距离估算，不代表实际路程。</p>
    <p>${external('https://www.naturalearthdata.com/about/terms-of-use/', 'Natural Earth · 公有领域')}　陆地 1:110m v4.1.0，城市 1:10m v5.1.2。2027-01-01 整理。</p>
    <p>各地时间按设备时区数据库推算，夏令时随日期变化。日出和日落按太阳中心低于地平线 0.833° 估算，实际光照受地形和天气影响。${external('https://gml.noaa.gov/grad/solcalc/calcdetails.html', 'NOAA 日照计算说明')}</p>
    <p>城市印章由你手动收集，只保存在当前浏览器，不读取定位，也不代表真实到访。</p></details>`;
}

function meetRows(rows) {
  return `<div class="world-meets">${rows.map(event => {
    const short = event.startDate.slice(5).replace('-', '.') +
      (event.startDate === event.endDate ? '' : ' – ' + event.endDate.slice(5).replace('-', '.'));
    return `<div><a href="${eventLink(event)}"><time datetime="${event.startDate}">${short}</time>
      <span>${esc(event.name)}</span></a></div>`;
  }).join('')}</div>`;
}

function bindGuides(page, signal) {
  const input = page.querySelector('[data-city-query]');
  const results = page.querySelector('.world-guide-list');
  const status = page.querySelector('[data-guide-status]');
  const more = page.querySelector('[data-all-cities]');
  const saved = history.state?.worldSearch;
  if (typeof saved === 'string') input.value = saved.slice(0, 60);
  function filter() {
    const query = input.value.trim();
    const matches = query ? searchCities(query) : featured;
    const rows = matches.slice(0, featured.length);
    status.textContent = !query ? '编辑选读 · 从安徽到世界，六座城市的跑道故事。' :
      !matches.length ? '没有匹配的城市，请换个关键词。' :
      matches.length > rows.length ? `找到 ${matches.length} 座城市，显示前 ${rows.length} 座。` : `找到 ${matches.length} 座城市。`;
    results.innerHTML = rows.map(c =>
      `<a href="${point(c)}"><span><strong>${c.name}</strong> <small>${c.en}</small></span>
        <span>${esc(guideFor(c.slug)?.tagline || c.zone)}</span>
        <time data-clock="${c.slug}">${local(c.zone)?.time || '—'}</time></a>`).join('');
    const filtered = query && matches.length > rows.length;
    more.href = '#/world/cities' + (filtered ? '?' + new URLSearchParams({q: query}) : '');
    more.textContent = filtered ? `查看全部 ${matches.length} 个结果 →` : `全部 ${nodes.length} 城 →`;
  }
  input.addEventListener('input', () => {
    history.replaceState({ ...history.state, worldSearch: input.value }, '');
    filter();
  }, { signal });
  filter();
}

function hub(city, flat) {
  return `<header class="world-nav"><h1 class="world-eye">WORLD ATLAS<span>全球城市</span></h1>
      <nav aria-label="地图视图"><a data-mode="globe" href="${atlas(city)}" ${!flat ? 'aria-current="page"' : ''}>地球</a>
      <a data-mode="flat" href="${atlas(city, true)}" ${flat ? 'aria-current="page"' : ''}>平面</a></nav></header>
    <section class="world-hero">
      <div class="world-readout">
        <div class="world-choose"><h2 aria-live="polite">${city.name}</h2><span>切换城市 ↓</span>
          <select aria-label="切换城市">${nodes.map(c => option(c.slug, c.name + ' · ' + c.en, city.slug)).join('')}</select></div>
        <div data-dial></div>
        <div class="world-actions"><a class="world-go" data-depart href="${point(city)}">从${city.name}出发</a>
          <a class="world-guides" href="#/world/cities?tier=guides">${guides.length} 份城市指南</a></div>
      </div>
      <div class="world-stage${flat ? ' is-flat' : ''}">
        <canvas aria-hidden="true"></canvas>
        <div class="world-controls" ${flat ? 'hidden' : ''}>
          <button data-turn="-15" aria-label="向西旋转 15 度">←</button>
          <button data-turn="0">居中</button><button data-spin>自转</button>
          <button data-turn="15" aria-label="向东旋转 15 度">→</button>
        </div>
        <p class="world-fallback" hidden>地图暂不可用。<a href="#/world/cities">浏览城市列表 →</a></p>
      </div>
    </section>
    <div class="world-hint"><span>${flat ? '点选城市，或用城市菜单切换。' : '横向拖动地球，点选城市。'} 图示不含国界。</span><a href="#/my?tab=passport">我的城市护照 →</a></div>
    <section class="world-section" aria-labelledby="guide-title">
      <header class="world-head"><div><h2 id="guide-title">城市指南</h2>
        <p class="world-note" data-guide-status role="status"></p></div>
        <input type="search" data-city-query maxlength="60" aria-label="搜索全部城市" placeholder="搜索 ${nodes.length} 城、英文名或时区"></header>
      <div class="world-guide-list"></div>
      <nav class="world-hint" aria-label="更多城市与赛事"><a href="#/world/cities" data-all-cities>全部 ${nodes.length} 城 →</a><a href="#/track/calendar">2027 田径赛历 →</a></nav>
    </section>`;
}

function dial(c, now, isHub) {
  const here = local(c.zone, now), hefei = local(origin.zone, now), sun = daylight(c, now);
  return `<p class="world-eye">${isHub ? c.en.toUpperCase() + '　/　' + coords(c) : '当地时间　/　' + c.zone}</p>
    <time class="world-time">${here?.time || '—'}</time>
    <p class="world-date">${dateLine(here)}${sun ? '　·　' + sun.state : ''}</p>
    <p class="world-sun">${sun ? `日出约 ${sun.sunrise}　日落约 ${sun.sunset}` : ''}${here && hefei && c !== origin ? '　' + delta(here.offset - hefei.offset) : ''}</p>`;
}

function indexPage(params) {
  const tier = params.get('tier'), region = params.get('region');
  return `<header class="world-nav"><a class="world-eye" href="#/world">← WORLD ATLAS</a><a href="#/my?tab=passport">我的城市护照 ↗</a></header>
    <section class="world-opening">
      <figure>
        <a href="#/world/cities/hefei" class="world-window">
          ${picture(cityPhotos.hefei)}
          <div><span class="world-eye">01　/　HEFEI · CHINA</span>
            <h1>城市巡礼</h1><p>从合肥出发，沿着赛历去看世界。<span aria-hidden="true">↗</span></p></div>
        </a>
        <figcaption>${credit(cityPhotos.hefei)}</figcaption>
      </figure>
      <nav aria-label="赛季焦点城市" class="world-stops">
        <span class="world-eye">TRACK　/　2027</span>
        ${['doha','paris','beijing'].map(slug => {
          const city = bySlug(slug), event = eventsForCity(slug)[0];
          return `<a href="${point(city)}"><span>${city.en.toUpperCase()}</span><span>${city.name}
            <small>${event ? event.startDate.slice(5).replace('-', '.') + ' · ' + (event.series === 'world' ? '世锦赛' : '钻石联赛') : '城市时钟'}</small></span></a>`;
        }).join('')}
        <a class="world-all" href="#/track/calendar">2027 田径赛历 →</a>
      </nav>
    </section>
    <nav class="world-shortcuts" aria-label="城市与探索">
      <a href="#/goods">好物与探索</a><a href="#/region">经典城市</a>
      <a href="#/region/hefei?tab=venues">合肥场地</a><a href="#/world">地球视图</a>
    </nav>
    <h2 class="world-title">城市索引<span>${nodes.length}</span></h2>
    <div class="world-filters" role="search">
      <input type="search" maxlength="60" value="${esc((params.get('q') || '').slice(0, 60))}" placeholder="搜索城市、英文名或时区" aria-label="搜索城市">
      <select name="region" aria-label="按地区筛选">${option('', '所有地区')}${regions.map(v => option(v, v, region)).join('')}</select>
      <select name="tier" aria-label="按内容筛选">${option('', '所有内容')}${option('hosts', '赛历城市 · ' + cityCount, tier)}${option('guides', '全部指南', tier)}
        ${Object.entries(tiers).map(([id, name]) => option(id, name, tier)).join('')}</select>
      <button class="world-soft" data-clear>清空筛选</button>
    </div>
    <p class="world-note" data-results role="status"></p>
    <div class="world-index"></div>`;
}

function bindIndex(page, signal) {
  const search = page.querySelector('input'), region = page.querySelector('[name=region]'), tier = page.querySelector('[name=tier]');
  function filter(save = true) {
    const results = searchCities(search.value).filter(c =>
      (!region.value || c.area === region.value) &&
      (!tier.value || (tier.value === 'hosts' ? eventsForCity(c.slug).length : tier.value === 'guides' ? c.guide : c.tier === tier.value)));
    const count = results.filter(c => c.guide).length;
    page.querySelector('[data-results]').textContent = !results.length ? '没有符合条件的城市，试试清空筛选。' :
      `${results.length} 座城市　/　${count} 份田径指南　·　显示当地时间`;
    page.querySelector('.world-index').innerHTML = results.map(c => {
      const photo = cityPhotos[c.slug];
      const meets = eventsForCity(c.slug).length;
      const meta = meets ? '2027 · ' + meets + ' 场' : c.area + ' · ' + tiers[c.tier];
      return `<a href="${point(c)}" class="${photo ? 'world-tile' : ''}" data-focus-key="world-${c.slug}">
        ${photo ? `<img loading="lazy" decoding="async" width="480" height="270" src="/${esc(photo.thumb)}" alt="${esc(photo.alt)}" title="${esc(photo.author + ' · ' + photo.license)}">` : ''}
        <span><strong>${c.name}</strong><small>${c.en}</small></span>
        <span><time data-clock="${c.slug}">${local(c.zone)?.time || '—'}</time><small>${meta}</small></span></a>`;
    }).join('');
    if (save) {
      const query = new URLSearchParams();
      if (search.value.trim()) query.set('q', search.value.trim());
      if (region.value) query.set('region', region.value);
      if (tier.value) query.set('tier', tier.value);
      history.replaceState(history.state, '', '#/world/cities' + (query.size ? '?' + query : ''));
    }
  }
  filter(false);
  page.querySelector('.world-filters').addEventListener('input', () => filter(), { signal });
  page.querySelector('[data-clear]').addEventListener('click', () => {
    search.value = region.value = tier.value = '';
    filter();
    search.focus();
  }, { signal });
}

function cityRoutes(c) {
  return `<nav class="world-shortcuts" aria-label="${c.name}相关入口">
    ${c.slug === 'hefei' ? '<a href="#/region/hefei?tab=venues">合肥场地</a><a href="#/region/hefei?tab=events">合肥赛历</a>' : ''}
    ${c.slug === 'paris' ? '<a href="#/trace/paris">TRACE · 巴黎百米决赛 ↗</a>' : ''}
    ${cityPhotos[c.slug] ? `<a href="#/region/${c.slug}">${c.name}经典指南</a>` : ''}
    <a href="#/track/calendar">全球赛历</a><a href="#/world/cities?tier=hosts">赛历城市</a>
  </nav>`;
}

function detailBody(c, g, tab) {
  const cityEvents = eventsForCity(c.slug);
  if (tab === 'stories') return `<article class="world-story">
    ${caption('FIELD NOTES　/　' + c.en.toUpperCase(), esc(g.tagline))}
    <p class="world-note">HLGDW 个人工作室　·　资料核对 ${esc(g.verifiedAt)}</p>
    ${g.story.split(/\n+/).map(s => `<p>${esc(s)}</p>`).join('')}
    <a class="world-go" href="${point(c)}?tab=events">查看${c.name}赛事 ↗</a></article>`;
  if (tab === 'venues' || tab === 'events') {
    const venue = tab === 'venues';
    const records = venue ? [g.venue, g.org].filter(Boolean) : [g?.event].filter(Boolean);
    return `${caption(venue ? 'VENUE　/　ARCHIVE' : 'EVENTS　/　ARCHIVE', venue ? '场馆与机构' : '赛事索引')}
      ${venue ? '<p class="world-note">下列资料不代表日常开放安排，入场前请向场馆确认。</p>' : ''}
      ${records.map(item => `<div class="world-source"><div><h3>${esc(item.name)}</h3><p>${esc(item.note)}</p></div>${external(item.url, '官方资料')}</div>`).join('')}
      ${!venue && cityEvents.length ? `<p class="world-note">2027 年 · 比赛当地日期</p>${meetRows(cityEvents)}` : ''}
      <a class="world-soft" href="#/track/calendar">前往全球赛历 →</a>`;
  }
  return `<div class="world-overview">
    <section><div data-dial></div><div class="world-note" data-day></div>
      <p class="world-note">${c === origin ? '合肥 · HLGDW 城市原点' : '距合肥约 ' + distance(origin, c).toLocaleString('zh-CN') + ' 公里'}</p></section>
    <section class="world-plan"><h2>观赛对时</h2><p class="world-note">沿时间轴向前或向后，查看同一刻的本地时间。</p>
      <label>对照城市<select data-against>${nodes.filter(other => other !== c).map(other =>
        option(other.slug, other.name + ' · ' + other.en, c === origin ? 'london' : origin.slug)).join('')}</select></label>
      <div data-duo></div>
      <input aria-label="与当前时刻相差的分钟数" data-shift type="range" min="-720" max="1440" step="15" value="0">
      <div class="world-reset"><output data-delay></output><button data-now>回到现在</button></div>
    </section></div>
    ${g ? `<a class="world-tease" href="${point(c)}?tab=stories"><span>阅读城市故事</span><strong>${esc(g.tagline)} ↗</strong></a>` : ''}
    ${cityEvents.length ? `<p class="world-note">2027 年 · 比赛当地日期</p>${meetRows(cityEvents)}` : ''}`;
}

function detail(c, params) {
  const g = guideFor(c.slug);
  const allowed = g ? Object.keys(tabs) : ['overview', ...(eventsForCity(c.slug).length ? ['events'] : [])];
  const active = allowed.includes(params.get('tab')) ? params.get('tab') : 'overview';
  return `<header class="world-nav"><a class="world-eye" data-return-list href="#/world/cities">← 返回城市列表</a>
      <nav aria-label="城市操作"><a href="${atlas(c)}">在地球上看</a><a href="#/my?tab=passport">我的护照</a></nav></header>
    <div class="world-cover ${g?.photo ? 'has-photo' : ''}">
      ${g?.photo ? picture(g.photo) : `<span aria-hidden="true" class="world-letter">${c.en.toUpperCase()}</span>`}
      <div><p class="world-eye">${c.en.toUpperCase()}　/　${coords(c)}</p><h1>${c.name}</h1>
        <p>${esc(g?.tagline || c.area + '　/　' + c.zone)}</p></div>
      <div class="world-actions">${stamp(c)}<button class="world-soft" data-copy>复制链接</button></div>
    </div>
    ${g?.photo ? credit(g.photo) : ''}
    ${cityRoutes(c)}
    <nav class="world-tabs" aria-label="${c.name}内容">${allowed.map(t => `<a href="${point(c)}?tab=${t}" ${t === active ? 'aria-current="page"' : ''}>${tabs[t]}</a>`).join('')}</nav>
    <section class="world-panel">${detailBody(c, g, active)}</section>`;
}

function updateShift(page, city, now) {
  const shift = page.querySelector('[data-shift]');
  if (!shift) return;
  const minutes = Number(shift.value);
  const at = now + minutes * 60000;
  const label = !minutes ? '现在' : `${Math.abs(minutes) / 60} 小时${minutes < 0 ? '前' : '后'}`;
  shift.setAttribute('aria-valuetext', label);
  page.querySelector('[data-delay]').textContent = label;
  const target = bySlug(page.querySelector('[data-against]').value) || origin;
  page.querySelector('[data-duo]').innerHTML = [city, target].map(c => {
    const t = local(c.zone, at);
    return `<div>${c.name}<strong>${t?.time || '—'}</strong><small>${t ? t.date + ' · ' + utcOffset(t.offset) : '设备不支持此时区'}</small></div>`;
  }).join('');
}

function updateStamps(page) {
  const marked = new Set(readPassport().cities.map(s => s.slug));
  page.querySelectorAll('[data-stamp]').forEach(button => {
    const active = marked.has(button.dataset.stamp);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? '已盖章 · 移除' : '收集城市印章';
  });
}

export default async function render(page, { hash, params, signal }) {
  const view = params.get('view');
  const flat = view === 'flat' || view === 'map';
  const isHub = hash === '#/world' && view !== 'list';
  const isIndex = hash === '#/world/cities' || (hash === '#/world' && view === 'list');
  let city = isHub ? bySlug(params.get('city')) || origin : bySlug(hash.split('/')[3]);
  if (!city && !isIndex) {
    page.innerHTML = '<section class="error-state"><h1>未找到这座城市</h1><a class="world-go" href="#/world/cities">打开城市索引 →</a></section>';
    return;
  }
  const content = isHub ? hub(city, flat) : isIndex ? indexPage(params) : detail(city, params);
  page.innerHTML = `<div class="world">${content}${metadata(isHub || isIndex ? null : city)}</div>`;
  if (isIndex) bindIndex(page, signal);

  function refresh() {
    const now = Date.now();
    const clock = page.querySelector('[data-dial]');
    if (clock) clock.innerHTML = dial(city, now, isHub);
    const day = page.querySelector('[data-day]');
    if (day) {
      const sun = daylight(city, now);
      day.textContent = sun ? `预计白昼 ${duration(sun.minutes)}　太阳正午 ${sun.noon}` : '';
    }
    const times = new Map();
    page.querySelectorAll('[data-clock]').forEach(t => {
      const zone = bySlug(t.dataset.clock).zone;
      if (!times.has(zone)) times.set(zone, local(zone, now)?.time || '—');
      t.textContent = times.get(zone);
    });
    updateShift(page, city, now);
  }
  let timeout;
  function tick() {
    clearTimeout(timeout);
    if (!document.hidden) {
      refresh();
      timeout = setTimeout(tick, 60010 - Date.now() % 60000);
    }
  }
  signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
  document.addEventListener('visibilitychange', tick, { signal });
  window.addEventListener('hlgdw:passport', () => updateStamps(page), { signal });
  window.addEventListener('storage', () => updateStamps(page), { signal });
  page.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-copy')) copyText(publicLink(point(city) + (Object.hasOwn(tabs, params.get('tab')) ? '?tab=' + params.get('tab') : '')), button);
    if (button.hasAttribute('data-now')) {
      page.querySelector('[data-shift]').value = '0';
      updateShift(page, city, Date.now());
    }
    if (button.hasAttribute('data-stamp') && city) {
      const result = toggleStamp(city.slug);
      toast(result === 'added' ? city.name + '印章已收进本机护照' :
        result === 'removed' ? '已移除' + city.name + '印章' : '无法保存，请检查浏览器本地存储权限');
    }
  }, { signal });
  page.addEventListener('input', e => {
    if (e.target.matches('[data-against], [data-shift]')) updateShift(page, city, Date.now());
  }, { signal });
  const hideImage = img => {
    const tile = img.closest('.world-tile');
    if (tile) tile.classList.remove('world-tile');
    else {
      const author = page.querySelector('.world-credit');
      if (author) author.hidden = true;
    }
    img.remove();
  };
  page.addEventListener('error', event => {
    if (event.target.matches?.('.world img')) hideImage(event.target);
  }, { signal, capture:true });
  for (const img of page.querySelectorAll('.world img')) {
    if (img.complete && !img.naturalWidth && img.loading === 'eager') hideImage(img);
  }
  if (isHub) {
    const selector = page.querySelector('.world-choose select');
    const stage = page.querySelector('.world-stage');
    let center;
    function choose(next, save = true) {
      if (!next) return;
      city = next;
      if (save) {
        history.replaceState(history.state, '', atlas(next, flat));
        center?.(next);
        refresh();
      }
      selector.value = city.slug;
      page.querySelector('.world-choose h2').textContent = city.name;
      const departure = page.querySelector('[data-depart]');
      departure.href = point(city);
      departure.textContent = '从' + city.name + '出发';
      page.querySelector('[data-mode=globe]').href = atlas(city);
      page.querySelector('[data-mode=flat]').href = atlas(city, true);
    }
    bindGuides(page, signal);
    choose(city, false);
    selector.addEventListener('change', () => choose(bySlug(selector.value)), { signal });
    import('../world/atlas.js').then(({ mountAtlas }) => {
      if (!signal.aborted) center = mountAtlas(stage, city, flat, choose, signal);
    }).catch(() => {
      stage.querySelector('canvas').hidden = true;
      stage.querySelector('.world-controls').hidden = true;
      stage.querySelector('.world-fallback').hidden = false;
    });
  }
  updateStamps(page);
  tick();
}
