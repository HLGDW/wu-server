import { REGIONS, REGIONS_UPDATED } from '../regions.js';
import { esc } from '../utils.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CAA_BULLETIN = 'https://www.athletics.org.cn/bulletin/';
const TYPE_CLASS = new Map([
  ['官网', 'is-official'],
  ['官方栏目', 'is-column'],
  ['官方代证', 'is-proxy'],
  ['官方信息页', 'is-page']
]);

function externalURL(value) {
  try {
    const url = new URL(String(value ?? ''));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch { return ''; }
}

function hostOf(value) {
  const safe = externalURL(value);
  if (!safe) return '';
  return new URL(safe).hostname.replace(/^www\./, '');
}

function externalLink(value, label, className = 'region-out') {
  const url = externalURL(value);
  const host = hostOf(value);
  if (!url || !host) return '';
  return `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label || host)}<span aria-hidden="true"> ↗</span><span class="sr-only">（外部网站，新窗口打开）</span></a>`;
}

function todayShanghai() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function dayNumber(iso) {
  if (!DATE_RE.test(String(iso ?? ''))) return null;
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86400000;
}

function daysFromToday(iso) {
  const date = dayNumber(iso);
  const today = dayNumber(todayShanghai());
  if (date === null || today === null) return null;
  return date - today;
}

function dateCN(iso) {
  if (!DATE_RE.test(String(iso ?? ''))) return String(iso ?? '日期待公布');
  return `${Number(iso.slice(0, 4))} 年 ${Number(iso.slice(5, 7))} 月 ${Number(iso.slice(8, 10))} 日`;
}

function timeTag(iso, className = '') {
  const value = String(iso ?? '');
  const cls = className ? ` class="${className}"` : '';
  if (DATE_RE.test(value)) return `<time datetime="${esc(value)}"${cls}>${dateCN(value)}</time>`;
  return `<span${cls}>${esc(value || '日期待公布')}</span>`;
}

function verifiedTag(value) {
  return `<span class="region-verified">核实：${timeTag(value || REGIONS_UPDATED)}</span>`;
}

function splitEvents(events) {
  const today = dayNumber(todayShanghai());
  const upcoming = [];
  const past = [];
  const undated = [];
  for (const event of events) {
    const day = dayNumber(event.date);
    if (day === null) undated.push(event);
    else if (today !== null && day >= today) upcoming.push(event);
    else past.push(event);
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  past.sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past, undated };
}

function eventCard(event, { upcoming = false } = {}) {
  const days = daysFromToday(event.date);
  let badge = '<span class="region-badge is-past">已结束</span>';
  if (days === null) {
    badge = '<span class="region-badge is-page">日期待官方公布</span>';
  } else if (upcoming) {
    const label = days <= 0 ? '今天开赛' : days === 1 ? '明天开赛' : `距开赛 ${days} 天`;
    badge = `<span class="region-badge is-live">${esc(label)}</span>`;
  }
  const host = hostOf(event.url);
  const source = event.sourceName ? `来源：${esc(event.sourceName)}` : `来源：${esc(host || '官方页面')}`;
  return `<article class="region-event${upcoming ? ' is-upcoming' : ''}">
    <div class="region-event-top">${badge}${timeTag(event.date, 'region-event-date')}</div>
    <h3>${esc(event.name)}</h3>
    <p class="region-event-place">地点：${esc(event.location || '待官方公布')}</p>
    ${event.note ? `<p class="region-event-note">${esc(event.note)}</p>` : ''}
    <div class="region-event-foot">
      <span class="region-source">${source}</span>
      ${externalLink(event.url, host || '查看来源')}
    </div>
    <p class="region-event-verified">${verifiedTag(event.verifiedAt)}</p>
  </article>`;
}

function orgCard(org) {
  const typeClass = TYPE_CLASS.get(org.type) || 'is-page';
  return `<article class="region-org">
    <div class="region-org-head">
      <span class="region-badge ${typeClass}">${esc(org.type)}</span>
      ${verifiedTag(org.verifiedAt)}
    </div>
    <h3>${esc(org.name)}</h3>
    <p>${esc(org.note)}</p>
    <div class="region-org-foot">${externalLink(org.url, hostOf(org.url))}</div>
  </article>`;
}

function venueCard(venue) {
  const facts = [];
  if (venue.operator) facts.push(`<div><dt>运营 / 归属</dt><dd>${esc(venue.operator)}</dd></div>`);
  facts.push(`<div><dt>田径依据</dt><dd>${esc(venue.athleticsEvidence)}</dd></div>`);
  if (venue.note) facts.push(`<div><dt>说明</dt><dd>${esc(venue.note)}</dd></div>`);
  return `<article class="region-venue" id="venue-${esc(venue.id)}">
    <div class="region-venue-head">
      <div>
        <span class="region-badge is-kind">${esc(venue.kind)}</span>
        <h3>${esc(venue.name)}</h3>
      </div>
      ${verifiedTag(venue.verifiedAt)}
    </div>
    <dl class="region-venue-facts">${facts.join('')}</dl>
    <div class="region-venue-foot">
      <span class="region-source">官方来源：${esc(hostOf(venue.url) || '官方页面')}</span>
      ${externalLink(venue.url, hostOf(venue.url))}
    </div>
  </article>`;
}

function regionCounts(region) {
  const { upcoming } = splitEvents(region.events);
  return { official: region.official.length, venues: region.venues.length, events: region.events.length, upcoming: upcoming.length };
}

function renderIndex(page) {
  const latest = REGIONS.reduce((max, region) => region.verifiedAt > max ? region.verifiedAt : max, REGIONS_UPDATED);
  const cityCards = REGIONS.map(region => {
    const counts = regionCounts(region);
    return `<article class="region-city-card">
      <div class="region-city-main">
        <p class="eyebrow2">已上线地区 · ${esc(region.code)}</p>
        <h2>${esc(region.name)}</h2>
        <p class="region-city-sub">${esc(region.province)} · ${esc(region.timezone)}</p>
        <p class="region-city-copy">${esc(region.intro)}</p>
      </div>
      <dl class="region-counts" aria-label="${esc(region.name)}已核实数据">
        <div><dt>已核实机构 / 栏目</dt><dd>${counts.official}<span>条</span></dd></div>
        <div><dt>已核实场馆</dt><dd>${counts.venues}<span>处</span></dd></div>
        <div><dt>已核实赛事</dt><dd>${counts.events}<span>条</span></dd></div>
        <div><dt>最近核实日期</dt><dd class="is-date">${timeTag(region.verifiedAt)}</dd></div>
      </dl>
      <div class="region-city-actions">
        <a class="btn primary" href="#/region/${esc(region.slug)}">查看地区详情<span aria-hidden="true"> →</span></a>
        <span class="region-city-note">其中待赛赛事 ${counts.upcoming} 场；外部事实均附官方来源与核实日期。</span>
      </div>
    </article>`;
  }).join('');

  page.innerHTML = `<div class="region-page region-index">
    <header class="region-hero">
      <p class="eyebrow2">地区资料</p>
      <div class="region-hero-row">
        <div>
          <h1>地区</h1>
          <p class="region-lead">只列已核实信息，先做好一座城市。</p>
        </div>
        <dl class="region-stamp">
          <div><dt>覆盖城市</dt><dd>${REGIONS.length} 座</dd></div>
          <div><dt>最近核实</dt><dd>${timeTag(latest)}</dd></div>
        </dl>
      </div>
      <p class="region-intro">按城市整理体育主管部门、田径协会代证、公共田径场地与已核实赛事。每条记录都附官方来源、链接与核验日期；找不到官方依据的内容，宁可不写。</p>
    </header>

    <section class="region-section" aria-labelledby="regionChannelsTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">继续浏览</p><h2 id="regionChannelsTitle">田径相关入口</h2></div>
        <p>地区页只是入口，战报、资料与赛历在田径频道查看。</p>
      </div>
      <div class="region-channel-grid">
        <a class="region-channel" href="#/track">
          <span class="region-channel-kicker">田径频道</span>
          <strong>战报与田径内容</strong>
          <span>查看田径频道的战报、栏目与页面入口。</span>
          <span class="region-channel-go">前往田径频道 <span aria-hidden="true">→</span></span>
        </a>
        <a class="region-channel" href="#/track-desk">
          <span class="region-channel-kicker">田径资料台</span>
          <strong>官方来源与资料索引</strong>
          <span>集中查看田径资料、信源与核实入口。</span>
          <span class="region-channel-go">前往田径资料台 <span aria-hidden="true">→</span></span>
        </a>
        <a class="region-channel" href="#/track">
          <span class="region-channel-kicker">2027 赛历</span>
          <strong>可导入日历的赛历</strong>
          <span>在田径页查看 2027 赛历与日历导入方式。</span>
          <span class="region-channel-go">查看 2027 赛历 <span aria-hidden="true">→</span></span>
        </a>
      </div>
    </section>

    <section class="region-section" aria-labelledby="regionCitiesTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">已上线</p><h2 id="regionCitiesTitle">已核实地区</h2></div>
        <p>记录数量由数据自动统计。</p>
      </div>
      ${cityCards || '<div class="region-empty"><p class="region-empty-title">暂无已上线地区。</p></div>'}
    </section>

    <section class="region-section" aria-labelledby="regionSoonTitle">
      <div class="region-soon">
        <div>
          <p class="eyebrow2">范围说明</p>
          <h2 id="regionSoonTitle">更多城市筹备中</h2>
        </div>
        <div class="region-soon-copy">
          <p>首期只上线合肥。其他城市在没有完成官方来源、场馆与赛事逐条核实之前，不会出现在地区列表里，也不会用占位数据或“即将上线”的空页凑数。</p>
          <p>如果你掌握可核验的官方来源线索，欢迎通过纠错入口提交。</p>
          <a class="btn ghost" href="#/contact">提交线索或纠错<span aria-hidden="true"> →</span></a>
        </div>
      </div>
    </section>

    <section class="region-section region-notes" aria-labelledby="regionSourceTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">数据说明</p><h2 id="regionSourceTitle">数据来源与更新日期</h2></div>
      </div>
      <dl class="region-meta-grid">
        <div><dt>数据来源</dt><dd>安徽省体育局官网、中国田径协会官网，以及两者公开发布的附件与公示。</dd></div>
        <div><dt>更新日期</dt><dd>${timeTag(latest)}</dd></div>
        <div><dt>核实节奏</dt><dd>机构与场馆基础资料每季度复核；赛事、赛历与官方公告发布后及时复核。</dd></div>
        <div><dt>纠错入口</dt><dd>前往 <a class="region-text-link" href="#/contact">联系与反馈</a>，分类选择“意见反馈”。</dd></div>
      </dl>
      <p class="region-disclaimer">地区页不提供开放时间、收费或报名状态的承诺；确有需要请以官方最新公告为准。未核实到官方依据的内容一律不收录。</p>
    </section>
  </div>`;
}

function renderRegion(page, region) {
  const { upcoming, past, undated } = splitEvents(region.events);
  const officialCards = region.official.map(orgCard).join('');
  const venueCards = region.venues.map(venueCard).join('');
  const upcomingHTML = upcoming.length
    ? `<div class="region-event-grid">${upcoming.map(event => eventCard(event, { upcoming: true })).join('')}</div>`
    : `<div class="region-empty">
        <p class="region-empty-title">暂无已核实的近期赛事。</p>
        <p>最近核查日期：${timeTag(region.verifiedAt)}。截至核查日，没有找到日期未到、且可在官方页面核实的${esc(region.name)}本地赛事。可以先去田径频道查看 2027 赛历，或到中国田径协会官方公告留意后续赛程。</p>
        <div class="region-empty-actions">
          <a class="btn primary" href="#/track">查看 2027 赛历</a>
          ${externalLink(CAA_BULLETIN, 'athletics.org.cn')}
        </div>
      </div>`;
  const historyEvents = [...past, ...undated];
  const historyHTML = historyEvents.length
    ? `<section class="region-section" aria-labelledby="regionPastTitle">
        <div class="region-section-head">
          <div><p class="eyebrow2">历史记录</p><h2 id="regionPastTitle">已核实的历史与其他赛事</h2></div>
          <p>已结束赛事与日期待公布的赛事留档备查，不计入“近期赛事”。</p>
        </div>
        <div class="region-event-grid">${historyEvents.map(event => eventCard(event)).join('')}</div>
      </section>`
    : '';

  page.innerHTML = `<div class="region-page region-detail">
    <nav class="region-crumbs" aria-label="面包屑">
      <a href="#/region">地区</a><span aria-hidden="true">/</span><span aria-current="page">${esc(region.name)}</span>
    </nav>
    <header class="region-hero region-detail-hero">
      <div class="region-hero-row">
        <div>
          <p class="eyebrow2">地区详情 · ${esc(region.code)}</p>
          <h1>${esc(region.name)}</h1>
          <p class="region-lead">${esc(region.province)} · ${esc(region.timezone)}</p>
        </div>
        <dl class="region-stamp">
          <div><dt>最近核实</dt><dd>${timeTag(region.verifiedAt)}</dd></div>
          <div><dt>待赛赛事</dt><dd>${upcoming.length} 场</dd></div>
        </dl>
      </div>
      <p class="region-intro">${esc(region.intro)}</p>
      <ul class="region-quickfacts" aria-label="${esc(region.name)}概览">
        <li><span>所在省份</span><strong>${esc(region.province)}</strong></li>
        <li><span>地区类型</span><strong>${region.kind === 'city' ? '城市' : esc(region.kind)}</strong></li>
        <li><span>时区</span><strong>${esc(region.timezone)}</strong></li>
        <li><span>最近核实</span><strong>${esc(region.verifiedAt)}</strong></li>
      </ul>
    </header>

    <section class="region-section" id="events" aria-labelledby="regionEventsTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">赛事</p><h2 id="regionEventsTitle">近期赛事</h2></div>
        <p>只显示日期未到的已核实赛事；已结束赛事留在下方备查。</p>
      </div>
      ${upcomingHTML}
    </section>

    ${historyHTML}

    <section class="region-section" id="officials" aria-labelledby="regionOfficialsTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">官方机构</p><h2 id="regionOfficialsTitle">官方机构</h2></div>
        <p>共 ${region.official.length} 条记录：含官网、官方栏目与官方代证；每条附来源域名与核实日期。</p>
      </div>
      <div class="region-org-grid">${officialCards}</div>
    </section>

    <section class="region-section" id="venues" aria-labelledby="regionVenuesTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">场馆</p><h2 id="regionVenuesTitle">场馆</h2></div>
        <p>共 ${region.venues.length} 处：只收录有官方田径场地依据的公共体育场与体育中心，不写开放时间与收费承诺。</p>
      </div>
      <div class="region-venue-list">${venueCards}</div>
    </section>

    <section class="region-section region-notes" id="notes" aria-labelledby="regionNotesTitle">
      <div class="region-section-head">
        <div><p class="eyebrow2">数据说明</p><h2 id="regionNotesTitle">核实说明与免责声明</h2></div>
      </div>
      <ul class="region-note-list">${region.notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
      <div class="region-review">
        <div><h3>核实节奏</h3><p>${esc(region.coverage.reviewCycle)}</p></div>
        <div><h3>收录边界</h3><p>${esc(region.coverage.excludes)}</p></div>
        <div><h3>发现错误？</h3><p>请附上条目名称与可核验的官方来源链接，并选择“意见反馈”。</p><a class="region-text-link" href="#/contact">前往联系与反馈<span aria-hidden="true"> →</span></a></div>
      </div>
    </section>

    <footer class="region-foot">
      <a class="region-back" href="#/region"><span aria-hidden="true">‹</span> 返回地区</a>
      <span class="region-foot-note">数据更新于 ${timeTag(region.verifiedAt)} · ${esc(region.coverage.scope)}</span>
    </footer>
  </div>`;
}

function renderNotFound(page, slug) {
  const fallback = REGIONS[0]?.slug;
  const shown = String(slug ?? '').slice(0, 80);
  page.innerHTML = `<section class="error-state lost region-404" role="alert">
    <p>404</p>
    <h1>没有找到这个地区</h1>
    <p>${shown ? `“${esc(shown)}”不在已核实地区列表中。` : '这个地址没有对应的地区。'}目前只上线了合肥，其他城市仍在筹备中，不用占位数据凑数。</p>
    <div>
      <a class="btn primary" href="#/region">返回地区</a>
      ${fallback ? `<a class="btn ghost" href="#/region/${esc(fallback)}">查看合肥</a>` : ''}
    </div>
  </section>`;
}

export default function render(page, { key = '', hash = '' } = {}) {
  const raw = String(key || hash.replace(/^#\//, '')).split('?')[0];
  const path = raw.replace(/\/+$/, '');
  const [root, first, ...rest] = path.split('/');
  if (root !== 'region' || rest.length > 0) {
    renderNotFound(page, first || path);
    return;
  }
  if (!first) {
    renderIndex(page);
    return;
  }
  let slug = first;
  try { slug = decodeURIComponent(first); } catch { /* 保留原值，交给查找与 404。 */ }
  const region = REGIONS.find(item => item.slug === slug);
  if (!region) {
    renderNotFound(page, slug);
    return;
  }
  renderRegion(page, region);
}
