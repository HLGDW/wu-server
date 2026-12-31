import { cities, cityClock, findCity } from '../city/index.js';
import { REGIONS, REGIONS_UPDATED } from '../regions.js';
import { copyText, esc, publicLink } from '../utils.js';
import { calendarText } from './track.js';
import { openContact } from './contact.js';

// Keep filters with this visit when coming back from a correction or calendar.
// No search terms enter the URL, browser storage or the shared library.
const visits = new Map();

function externalLink(value, label) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return `<a class="region-out" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}<span aria-hidden="true">↗</span><span class="sr-only">（新窗口打开）</span></a>`;
  } catch { return ''; }
}

function timeTag(value, label = value) {
  return `<time datetime="${esc(value)}">${esc(label)}</time>`;
}

function verified(entry) {
  return `<span class="region-verified">资料核实 ${timeTag(entry.verifiedAt || REGIONS_UPDATED)}</span>`;
}

function correction(name, label = '纠错') {
  return `<a class="region-correction" href="#/contact" data-correction="${esc(name)}" aria-label="${esc(name)}，${esc(label)}">${esc(label)}</a>`;
}

function splitEvents(region) {
  // All local event dates are date-only. Include the last day of a multi-day meet.
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: region.timezone }).format(new Date());
  const upcoming = [];
  const past = [];
  for (const event of region.events) {
    if ((event.endDate || event.date) < today) past.push(event);
    else upcoming.push(event);
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  past.sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past, today };
}

function dateSpan(event) {
  const { date, endDate } = event;
  if (!endDate || endDate === date) return timeTag(date);
  const [year, month, day] = date.split('-').map(Number);
  const sameMonth = endDate.startsWith(date.slice(0, 7));
  const start = sameMonth ? `${year} 年 ${month} 月 ${day}` : date;
  const end = sameMonth ? Number(endDate.slice(8)) + ' 日' : endDate;
  return `${timeTag(date, start)} – ${timeTag(endDate, end)}`;
}

function eventCard(event, today, past = false) {
  const status = past ? '已结束' : event.date <= today ? '赛程当日' : '赛程计划';
  const suffix = event.discipline && '-' + event.discipline;
  const title = suffix && event.name.endsWith(suffix)
    ? `<span>${esc(event.name.slice(0, -suffix.length))}</span>${esc(event.discipline)}`
    : esc(event.name);
  return `<article class="region-event${past ? '' : ' is-upcoming'}">
    <div class="region-event-top">
      <span>${esc(status)} · ${esc(event.location)}</span>
      <span>${dateSpan(event)}</span>
    </div>
    <h3>${title}</h3>
    <p>${esc(event.note)}</p>
    <div class="region-event-source">
      ${externalLink(event.url, event.sourceName + (event.status ? ' · ' + event.status : ''))}
      ${event.publishedAt ? `<span>${timeTag(event.publishedAt)} 发布</span>` : ''}
      ${verified(event)}
    </div>
    <div class="region-event-foot">
      ${event.calendar ? `<button class="btn ghost" type="button" data-region-ics="${esc(event.slug)}" aria-label="下载${esc(event.name)}日历 .ics">下载本场 .ics</button>` : ''}
      ${correction(event.name, '赛事纠错')}
    </div>
  </article>`;
}

function schedule(region, events) {
  const { upcoming, today } = events;
  return `<section class="region-current" aria-label="${esc(region.name)}近期赛事">
    ${upcoming.length ? upcoming.map(event => eventCard(event, today)).join('') :
      `<div class="region-empty">
        <h3>暂无已核实的${esc(region.name)}近期赛事</h3>
        <p>了解后续赛程，请留意中国田协与省体育局公告。</p>
        ${correction(region.name + '赛事', '提供赛事线索')}
      </div>`}
  </section>`;
}

function venueCard(venue) {
  return `<article class="region-venue" id="venue-${esc(venue.id)}">
    <div class="region-venue-info">
      <span class="region-district">${esc(venue.area)}</span>
      <h3>${esc(venue.name)}</h3>
      <p>${esc(venue.address)}</p>
    </div>
    <div class="region-venue-spec">
      <strong>${esc(venue.track)}</strong>
      <p>${esc(venue.note)}</p>
    </div>
    <div class="region-actions">
      <button type="button" data-copy-address="${esc(venue.id)}" aria-label="复制${esc(venue.name)}地址">复制地址</button>
      ${correction(venue.name)}
    </div>
    <details>
      <summary>核实依据 <span>${verified(venue)}</span></summary>
      <p>${esc(venue.athleticsEvidence)}</p>
      <div class="region-links">
        ${externalLink(venue.url, venue.sourceLabel)}
        ${venue.moreSource ? externalLink(venue.moreSource.url, venue.moreSource.label) : ''}
      </div>
    </details>
  </article>`;
}

function venues(region) {
  const areas = new Set(region.venues.map(item => item.area));
  const notice = region.official.find(org => org.venueNotices);
  return `<section class="region-section" id="venues" aria-labelledby="regionVenuesTitle">
    <div class="region-section-head">
      <div>
        <h2 id="regionVenuesTitle" tabindex="-1">找田径场</h2>
        <p>出发前，先核对当天的开放时段和费用。</p>
      </div>
      ${notice ? externalLink(notice.url, '查省体育局开放公告') : ''}
    </div>
    <div class="region-filters" role="search" aria-label="查找场馆">
      <input type="search" data-region-search aria-label="搜索场馆、道路或跑道规格" placeholder="搜场馆、道路或跑道规格" maxlength="60" autocomplete="off">
      <select data-region-area aria-label="按区域筛选">
        <option value="">全部区域</option>
        ${[...areas].map(area => `<option>${esc(area)}</option>`).join('')}
      </select>
      <label class="region-distance"><input type="checkbox" data-region-400> 400 米跑道</label>
      <button type="button" data-region-reset>重置</button>
    </div>
    <p role="status" class="region-results"></p>
    <div class="region-venue-list">${region.venues.map(venueCard).join('')}</div>
    <div class="region-empty" data-region-empty hidden>
      <p>可以换个地名，或重置筛选后查看全部场地。</p>
      ${correction(region.name + '场馆', '补充场馆线索')}
    </div>
  </section>`;
}

function orgCard(org) {
  const label = org.type === '官方栏目' ? org.name.split(' · ').at(-1) :
    org.type === '官网' ? '机构官网' : org.purpose === '赛事承办' ? '新华社报道' : '省体育局公示';
  return `<article class="region-org">
    <h3>${esc(org.type === '官方栏目' ? org.purpose : org.name)}</h3>
    <p>${esc(org.note)}</p>
    <div class="region-org-links">
      ${externalLink(org.url, label)}
      <span>${esc(org.type === '官方代证' ? '机构信息佐证' : org.type)} · ${verified(org)}</span>
    </div>
  </article>`;
}

function officials(region) {
  const columns = region.official.filter(item => item.type === '官方栏目');
  const bodies = region.official.filter(item => item.type !== '官方栏目');
  return `<section class="region-section" id="officials" aria-labelledby="regionOfficialsTitle">
    <div class="region-section-head">
      <h2 id="regionOfficialsTitle" tabindex="-1">机构与公告</h2>
      ${correction(region.name + '机构与公告', '机构信息纠错')}
    </div>
    <div class="region-org-grid">
      <div><p>安徽省体育局栏目</p>${columns.map(orgCard).join('')}</div>
      <div><p>体育机构</p>${bodies.map(orgCard).join('')}</div>
    </div>
  </section>`;
}

function calendar(region, events) {
  const { past, today } = events;
  return `<section class="region-section" id="events" aria-labelledby="regionEventsTitle">
    <div class="region-section-head">
      <h2 id="regionEventsTitle" tabindex="-1">赛历与回顾</h2>
      <a href="#/track-desk">田径资料台 <span aria-hidden="true">→</span></a>
    </div>
    ${past.length ? `<details class="region-archive">
      <summary>${esc(region.name)}往届赛事 · ${past.length} 场</summary>
      <div>${past.map(event => eventCard(event, today, true)).join('')}</div>
    </details>` : ''}
    <div class="region-calendar">
      <div>
        <h3>2027 国际田径精选赛历</h3>
        <p>钻石联赛和北京世锦赛，单独收录，不计入${esc(region.name)}赛事。</p>
      </div>
      <div class="region-links">
        <a href="#/track">查看赛历</a>
        <a href="/downloads/calendar.ics" download="HLGDW-2027.ics">下载精选 .ics</a>
      </div>
    </div>
  </section>`;
}

const tabs = new Map([
  ['overview', '概览'], ['story', '故事'], ['venues', '场馆'], ['officials', '机构'],
  ['events', '赛事'], ['works', '作品'], ['passport', '护照']
]);

function credit(photo) {
  return `<figcaption class="city-credit">摄影 ${externalLink(photo.url, photo.author)}
    ${externalLink(photo.licenseUrl, photo.license)}<span>画面已裁切</span></figcaption>`;
}

function cityPhoto(city, preview = false) {
  const { photo, name, en, tagline, slug } = city;
  const label = `<span class="city-cover-name">${esc(en)}</span><span class="city-cover-line">${esc(name)} · ${esc(tagline)}</span>`;
  const image = `<picture><source media="(max-width:600px)" srcset="${esc(photo.thumb)}">
    <img src="${esc(preview ? photo.thumb : photo.hero || photo.src)}"
    width="${photo.width}" height="${photo.height}" alt="${esc(photo.alt)}" decoding="async" fetchpriority="high"></picture>`;
  const clock = `<span class="city-local">当地时间 <time data-zone="${esc(city.zone)}">${cityClock(city.zone).slice(5)}</time></span>`;
  return `<figure class="city-cover">
    ${preview ? `<a id="city-preview" href="#/region/${slug}" class="city-frame">${image}${clock}<span class="city-caption">${label}</span></a>`
      : `<div class="city-frame">${image}${clock}<h1 class="city-caption">${label}</h1></div>`}
    ${credit(photo)}
  </figure>`;
}

// Update the visible clocks at minute boundaries only. No timers while the tab is hidden.
function runClocks(page, signal) {
  let timer;
  function refresh() {
    clearTimeout(timer);
    if (document.hidden || signal.aborted) return;
    const date = new Date();
    for (const clock of page.querySelectorAll('[data-zone]')) {
      const local = cityClock(clock.dataset.zone, date);
      clock.dateTime = local.replace(' ', 'T');
      clock.textContent = local.slice(clock.hasAttribute('data-short') ? 11 : 5);
    }
    timer = setTimeout(refresh, 60000 - date.getTime() % 60000 + 50);
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  document.addEventListener('visibilitychange', refresh, { signal });
  refresh();
}

function renderIndex(page, signal) {
  const guide = REGIONS.find(region => region.slug === 'hefei');
  const start = findCity(history.state?.cityPreview) || cities[0];
  const classic = findCity('hefei') ? '' : `<div class="region-city-card"><a href="#/region/hefei">合肥田径指南 · ${guide.venues.length} 处场地 →</a></div>`;
  page.innerHTML = `<div class="region-page region-index">
    <header class="city-head">
      <h1>城市<span lang="en">CITY</span></h1>
      <a href="#/space?tab=passport">我的城市护照 <span aria-hidden="true">↗</span></a>
    </header>
    ${start ? `<div class="city-atlas">
      <nav class="city-shortcuts" aria-label="城市速查">${cities.map(city =>
        `<a href="#/region/${city.slug}" id="city-short-${city.slug}">${esc(city.name)}</a>`).join('')}</nav>
      <div class="city-feature">${cityPhoto(start, true)}</div>
      <section class="city-directory" aria-label="城市目录">
        <header><h2>${cities.length} 城田径指南</h2><span>当地时间</span></header>
        ${cities.map(city => `<article class="region-city-card" data-row="${city.slug}">
          <a href="#/region/${city.slug}" id="city-card-${city.slug}" data-focus-key="region:card:${city.slug}">
            <span>${esc(city.name)}</span> <span lang="en">${esc(city.en)}</span>
            <time data-zone="${esc(city.zone)}" data-short>${cityClock(city.zone).slice(11)}</time>
            <span aria-hidden="true">↗</span>
          </a>
          <button type="button" aria-pressed="${city === start}" data-preview="${city.slug}" aria-label="预览${esc(city.name)}照片">预览</button>
        </article>`).join('')}
      </section>
    </div>` : ''}
    ${classic}
    <details class="city-policy">
      <summary>城市收录与摄影说明</summary>
      <p>城市按专题编排。当地时间随设备时钟和城市所在时区换算，无需定位。</p>
      <p>每座城市收录可查证的体育机构、田径场地、赛事记录与原创故事。照片署名及许可见图下链接。场地开放情况请向场馆核实。</p>
    </details>
    <div class="region-links">
      <a href="#/track-desk">田径资料台</a>
      ${correction('城市田径指南', '提供线索或纠错')}
    </div>
  </div>`;
  if (!start) return;
  const feature = page.querySelector('.city-feature');
  const controls = page.querySelectorAll('[data-preview]');
  for (const button of controls) {
    button.addEventListener('click', () => {
      const item = findCity(button.dataset.preview);
      if (!item) return;
      history.replaceState({ ...history.state, cityPreview: item.slug }, '');
      for (const other of controls) other.setAttribute('aria-pressed', String(other === button));
      feature.innerHTML = cityPhoto(item, true);
      const rect = feature.getBoundingClientRect();
      if (rect.bottom < 160 || rect.top < -80) {
        feature.querySelector('a').focus({ preventScroll: true });
        feature.scrollIntoView({ block: 'center' });
      }
    }, { signal });
  }
  runClocks(page, signal);
}

function storySection(city, full) {
  const paragraphs = city.story.split(/\n+/).filter(Boolean);
  return `<section class="city-story">
    <header><h2>${esc(city.tagline)}</h2><p>HLGDW 个人工作室</p></header>
    <div>
      ${paragraphs.slice(0, full ? paragraphs.length : 1).map(text => `<p>${esc(text)}</p>`).join('')}
      ${full ? `<div class="city-sources"><h3>故事出处</h3>
        ${city.sources.map(item => `<div>${externalLink(item.url, item.name)} ${item.publishedAt ? timeTag(item.publishedAt) : ''}</div>`).join('')}
        ${verified(city)}</div>`
        : `<a href="#/region/${city.slug}?tab=story">阅读全文与出处 →</a>`}
    </div>
  </section>`;
}

function cityFact(city, id, heading) {
  const item = city[id];
  return `<article class="city-fact">
    <h2>${esc(heading)}</h2>
    <div>
      <h3>${esc(item.name)}</h3>
      <p>${esc(item.note)}</p>
      ${id === 'venue' ? '<p>开放时段、入场方式与费用请向场馆核实。</p>' : ''}
      <div class="region-links">
        ${externalLink(item.url, '查看原文')}
        ${verified({ verifiedAt: item.verifiedAt || city.verifiedAt })}
        ${correction(item.name)}
      </div>
    </div>
  </article>`;
}

function cityEditions(city) {
  return `<section class="city-editions">
    <h2>${esc(city.name)}限定作品</h2>
    <p>在创作台编辑并导出。均为非官方纪念作品。</p>
    <div>${city.works.map(work =>
      `<a href="${esc(work.href)}" data-work="${work.id}"><span>${work.name}</span><span>${work.size}</span><span aria-hidden="true">↗</span></a>`).join('')}
    </div>
  </section>`;
}

function passportPanel(city) {
  return `<section class="city-passport">
    <header><h2>城市护照</h2><p>在本机记录你去过的城市。无需定位，随时可以撤销。</p></header>
    <div>
      <strong lang="en">${esc(city.en)}</strong>
      <p role="status" data-city-status></p>
      <div class="region-links">
        <button class="btn primary" type="button" data-city-stamp></button>
        <a href="#/space?tab=passport">我的护照 →</a>
      </div>
    </div>
  </section>`;
}

async function bindPassport(page, city, signal) {
  const { readPassport, toggleStamp } = await import('../space/passport.js');
  if (signal.aborted) return;
  const button = page.querySelector('[data-city-stamp]');
  const status = page.querySelector('[data-city-status]');
  function update() {
    const stamp = readPassport().cities.find(item => item.slug === city.slug);
    button.setAttribute('aria-pressed', String(Boolean(stamp)));
    button.textContent = stamp ? '撤销到访' : '我去过' + city.name;
    status.textContent = stamp ? new Date(stamp.at).toLocaleDateString('zh-CN') + ' 记录到访' : '还没有到访记录';
  }
  button.addEventListener('click', () => {
    if (toggleStamp(city.slug) === 'error') {
      status.textContent = '无法更新到访记录，请检查本机存储权限与剩余空间。';
    } else update();
  }, { signal });
  window.addEventListener('hlgdw:passport', update, { signal });
  update();
}

async function renderCity(page, city, region, params, signal) {
  const tab = tabs.has(params.get('tab')) ? params.get('tab') : 'overview';
  const route = '#/region/' + city.slug;
  const events = region && splitEvents(region);
  const legacy = region && tab === 'overview';
  const duel = { berlin: 'bolt', tokyo: 'su' }[city.slug];
  const sections = {
    story: () => storySection(city, true),
    venues: () => cityFact(city, 'venue', '田径场地') + (region ? venues(region) : ''),
    officials: () => cityFact(city, 'org', '体育机构') + (region ? officials(region) : ''),
    events: () => cityFact(city, 'event', '赛事记录') + (region ? schedule(region, events) + calendar(region, events) : ''),
    works: () => cityEditions(city),
    passport: () => passportPanel(city),
    overview: () => storySection(city, false) +
      (legacy ? `<section class="city-local-meet"><h2>合肥赛历</h2>${schedule(region, events)}</section>
        ${venues(region)}
        ${calendar(region, events)}
        <details class="city-policy"><summary>机构与公告</summary>${officials(region)}</details>` :
      cityFact(city, 'event', '赛事记录') + cityFact(city, 'venue', '田径场地') + cityFact(city, 'org', '体育机构'))
  };
  page.innerHTML = `<div class="region-page region-detail city-detail">
    <header>
      <div class="city-toolbar">
        <a data-return-list href="#/region">← 全部城市</a>
        <div><button type="button" data-city-share>复制链接</button>
        <button type="button" class="save-item" data-save="${route}" data-kind="城市" data-title="${esc(city.name)}田径指南">收藏</button></div>
      </div>
      ${tab === 'overview' ? cityPhoto(city) : `<h1 class="city-mini">${esc(city.name)} <span>${esc(city.en)}</span></h1>`}
      <nav class="city-tabs" aria-label="城市章节">${[...tabs].map(([key, text]) =>
        `<a href="${route}${key === 'overview' ? '' : '?tab=' + key}" ${key === tab ? 'aria-current="page"' : ''}>${text}</a>`).join('')}</nav>
    </header>
    ${tab === 'overview' ? `<div class="region-links city-actions">
      <a class="btn primary" href="${route}?tab=works">制作城市纪念品</a>
      ${duel ? `<a href="#/race-lab?vs=${duel}">进入第九道 →</a>` : ''}
      <a href="${route}?tab=passport">记录到访 →</a>
    </div>` : ''}
    ${sections[tab]()}
    ${region && ['overview', 'venues', 'events', 'officials'].includes(tab) ? `<div class="region-note">
      <details id="notes"><summary>来源与核实说明</summary><ul>${region.notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul></details>
      ${correction(region.name + '田径指南', '提供线索或纠错')}
    </div>` : ''}
    <div class="region-links city-end">
      ${verified(city)}
      <a href="#/track">查看田径赛历</a>
      ${correction(city.name + '田径指南', '资料纠错')}
    </div>
  </div>`;
  page.querySelector('[data-city-share]').addEventListener('click', event => {
    // The local passport and venue filters are not part of a shared city guide.
    const section = tab === 'overview' || tab === 'passport' ? '' : '?tab=' + tab;
    copyText(publicLink(route) + section, event.currentTarget);
  }, { signal });
  if (tab === 'passport') await bindPassport(page, city, signal);
  if (tab === 'overview') runClocks(page, signal);
  if (region && (legacy || tab === 'venues')) bindFilters(page, region, signal, params);
}

function renderGuide(page, region, signal) {
  const events = splitEvents(region);
  page.innerHTML = `<div class="region-page region-detail">
    <header>
      <div class="region-hero">
        <a href="#/region" data-return-list><span aria-hidden="true">←</span> 地区指南</a>
        ${verified(region)}
      </div>
      <div class="region-spread">
        <div>
          <span class="region-word" aria-hidden="true">${esc(region.nameEn)}</span>
          <h1>${esc(region.name)}田径指南</h1>
          <nav class="region-jumps" aria-label="页内导航">
            <button type="button" data-region-jump="venues">找场地</button>
            <button type="button" data-region-jump="officials">查机构</button>
            <button type="button" data-region-jump="events">赛历与回顾</button>
          </nav>
        </div>
        ${schedule(region, events)}
      </div>
    </header>
    ${venues(region)}
    ${officials(region)}
    ${calendar(region, events)}
    <div class="region-note">
      <details id="notes">
        <summary>来源与核实说明</summary>
        <ul>${region.notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
      </details>
      ${correction(region.name + '田径指南', '提供线索或纠错')}
    </div>
  </div>`;
  bindFilters(page, region, signal);
}

function normalize(value) {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/(\d)m\b/g, '$1米');
}

function bindFilters(page, region, signal, params = new URLSearchParams()) {
  const search = page.querySelector('[data-region-search]');
  const area = page.querySelector('[data-region-area]');
  const distance = page.querySelector('[data-region-400]');
  const results = page.querySelector('.region-results');
  const empty = page.querySelector('[data-region-empty]');
  const cards = [...page.querySelectorAll('.region-venue')];
  const details = [...page.querySelectorAll('details')];
  const visit = history.state?.hlgdwVisit;
  const saved = visits.get(visit);
  if (!saved) {
    search.value = (params.get('q') || '').slice(0, 60);
    if (region.venues.some(venue => venue.area === params.get('area'))) area.value = params.get('area');
    distance.checked = params.get('track') === '400';
  }
  if (saved) {
    search.value = saved.search;
    area.value = saved.area;
    distance.checked = saved.distance;
    for (const i of saved.open) if (details[i]) details[i].open = true;
  }
  signal?.addEventListener('abort', () => {
    if (!visit) return;
    visits.set(visit, {
      search: search.value, area: area.value, distance: distance.checked,
      open: details.flatMap((item, i) => item.open ? [i] : [])
    });
    if (visits.size > 80) visits.delete(visits.keys().next().value);
  }, { once: true });
  const index = region.venues.map(v => normalize([v.name, v.area, v.kind, v.address, v.track, v.athleticsEvidence].join(' ')));
  function update() {
    const query = normalize(search.value);
    let count = 0;
    cards.forEach((card, i) => {
      const item = region.venues[i];
      const show = (!area.value || item.area === area.value) &&
        (!distance.checked || item.track.includes('400 米')) && index[i].includes(query);
      card.hidden = !show;
      if (show) count++;
    });
    empty.hidden = count > 0;
    results.textContent = count ? `找到 ${count} 处田径场` : '没有符合条件的场地';
  }
  search.addEventListener('input', update, { signal });
  area.addEventListener('change', update, { signal });
  distance.addEventListener('change', update, { signal });
  page.querySelector('[data-region-reset]').addEventListener('click', () => {
    search.value = area.value = '';
    distance.checked = false;
    update();
    search.focus({ preventScroll: true });
  }, { signal });
  update();
}

function downloadICS(event) {
  const content = calendarText([{
    englishName: event.slug, name: event.name, location: event.location,
    startDate: event.date, endDate: event.endDate || event.date,
    highlightNote: [event.status, event.note].filter(Boolean).join('。'), source: event.url
  }]);
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  link.href = url;
  link.download = 'HLGDW-' + event.slug + '.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default async function render(page, { key = '', hash = '', params = new URLSearchParams(), signal } = {}) {
  const path = (key || hash.replace(/^#\//, '')).split('?')[0].replace(/\/+$/, '');
  const region = REGIONS.find(item => path === 'region/' + item.slug);
  const city = path.startsWith('region/') ? findCity(path.slice(7)) : null;
  page.addEventListener('error', event => {
    const image = event.target;
    if (image.matches?.('.city-frame img')) image.remove();
  }, { capture: true, signal });
  if (path === 'region') renderIndex(page, signal);
  else if (city) await renderCity(page, city, region, params, signal);
  else if (region) renderGuide(page, region, signal);
  else {
    page.innerHTML = `<section class="error-state lost" role="alert">
      <p>404</p><h1>没有找到这个地区</h1>
      <p>这座城市尚未收录或资料正在复核。</p>
      <a class="btn primary" href="#/region">返回城市目录</a>
    </section>`;
    return;
  }

  page.addEventListener('click', event => {
    const target = event.target.closest('a, button');
    if (!target) return;
    const { correction, regionJump, copyAddress, regionIcs } = target.dataset;
    if (correction && !event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      openContact('意见反馈', `${city?.name || region?.name || '城市'}田径指南 · ${correction}\n需要更正的内容：\n官方来源链接：`);
    } else if (regionJump) {
      const heading = page.querySelector('#' + regionJump + ' h2');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
    } else if (copyAddress) {
      const venue = region?.venues.find(item => item.id === copyAddress);
      if (venue) copyText(venue.address, target);
    } else if (regionIcs) {
      const meet = region?.events.find(item => item.slug === regionIcs);
      if (meet) downloadICS(meet);
    }
  }, { signal });
}
