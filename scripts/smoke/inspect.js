// Evaluated by Playwright in a freshly loaded tab. No clicks, form submits or
// changes to the site's DOM, loading attributes, storage or API state.
(async ({ route, width, article, product, download, legacyName, catalogue, archived }) => {
  const errors = [];
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const visible = node => !!node?.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  const check = (ok, reason) => { if (!ok) errors.push(reason); };
  const requireVisible = selector => check(visible(one(selector)), 'not visible: ' + selector);
  const text = selector => one(selector)?.textContent.trim();
  const section = (archived || route).replace(/^#\/?/, '').split('?')[0] || 'home';
  const rss = route === '/rss.html';
  const html = document.documentElement;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  const seen = new Set();
  for (const { id } of all('[id]')) {
    check(id && !seen.has(id), 'duplicate or empty id: ' + id);
    seen.add(id);
  }

  const scene = ['trace/paris','trace/deepseek'].includes(section);
  const shared = scene && new URLSearchParams(route.split('?')[1]).get('view') === 'share';
  const pocket = visible(one('#pocketNav'));
  const dock = visible(one('.xt-dock'));
  const footers = all('footer');
  const copyrights = (document.body.textContent.match(/©/g) || []).length;
  if (rss) {
    requireVisible('#list .card a');
  } else {
    check(footers.length === 1 && footers[0].id === 'gfoot', 'footer count: ' + footers.length);
    check(copyrights === 1 && /©\s*\d{4}\s+HLGDW/.test(text('#gfoot')), 'copyright count: ' + copyrights);
    check(!!one('#gfoot a[href="#/home"]'), 'missing footer home link');
    check(!one('#page .error-state'), 'route error');
    if (archived) check(location.hash === archived, 'archive target ' + location.hash + ' expected ' + archived);
    check(html.hasAttribute('data-x-trace') === scene, 'unexpected TRACE state');
    check(html.hasAttribute('data-x-share') === shared, 'unexpected share mode');
    check(dock === scene, 'missing or misplaced TRACE dock');
    check(!(dock && pocket), 'TRACE dock overlaps pocket navigation');
    check(pocket === (width < 768 && !scene && !article), 'unexpected pocket navigation');
    if (scene) {
      check(getComputedStyle(one('.xt-dock')).position === (width < 768 ? 'fixed' : 'static'), 'TRACE dock position');
      requireVisible('#xt-slider');
      requireVisible('.xt-actions [data-share]');
      requireVisible('.xt-actions [data-pin]');
      requireVisible('.xt-actions [data-source]');
      const params = new URLSearchParams(route.split('?')[1]);
      if (section === 'trace/paris') {
        check(all('.xt-lane').length === 8, 'missing race lanes');
        check(text('.xt-distance') === (params.get('at') || '90m'), 'wrong race frame');
        if (params.has('compare')) for (const id of params.get('compare').split(',')) {
          requireVisible('[data-runner="' + id + '"][aria-pressed="true"]');
        }
      } else {
        const at = params.get('at') || 'v3';
        const dates = {v3:'2024-12-26',paper:'2024-12-27','open-r1':'2025-01-28'};
        check(text('.xt-caption')?.includes(dates[at]), 'wrong cost frame');
        check(text('.xt-invoice')?.includes('5,576,000'), 'missing V3 estimate');
      }
    }
    const stale = /^#\/(?:lab(?:\/(?!intelligence(?:[/?]|$))|$)|studio(?:\/(?!(?:posters|collection)(?:[/?]|$))|$)|labs(?:[/?]|$)|features\/verilog-carry)/;
    for (const a of all('a[href^="#/"]').filter(visible)) {
      check(!stale.test(a.hash), 'retired link: ' + a.hash);
    }
    check(!/计时链路|示波与信号|数字逻辑与电路|工程题库|模板创作台/.test(document.body.innerText), 'retired content in view');
    if (article) {
      requireVisible('#detailPage.open #dTitle');
      requireVisible('#dBody .article-copy p');
      check(text('#dTitle') === article, 'incorrect article title');
    } else if (section === 'story') {
      requireVisible('#page.show[data-route="v1"] h1');
      requireVisible('.v-tour .matrix [data-surname]');
      requireVisible('.v-tour .btn.primary[href="#/arena"]');
      requireVisible('.v-index a[href="#/journal/issues/001"]');
      check(all('.v-index a').filter(visible).map(a => a.hash.split(/[?\/]/)[1]).join() ===
        'arena,trace,world,studio,journal', 'V1 world list missing or out of order');
      const story = one('.v-tour .matrix');
      check(story?.contains(document.activeElement), 'story link did not transfer focus');
      const box = story?.getBoundingClientRect();
      check(box && box.bottom > 64 && box.top < innerHeight, 'story outside viewport');
    } else if (section === 'reaction') {
      requireVisible('#page.show h1');
      requireVisible('#page #reaction #reactionPad[data-state="idle"]');
      check(text('#reactionCount') === '0', 'reaction session should start empty');
      const box = one('#reactionPad')?.getBoundingClientRect();
      check(box && box.bottom > 64 && box.top < innerHeight, 'reaction pad outside viewport');
    } else if (section === 'home') {
      requireVisible('main #home.current-rail .cr-brand img.cr-logo[src="/assets/hlgdw-logo.svg"]');
      requireVisible('#home .cr-cta[href="#now"]');
      requireVisible('#home .cr-info[href^="#/studio/posters?p="]');
      requireVisible('#home [data-slide="0"][aria-current="true"]');
      check(all('#home [data-slide]').length === 5, 'poster rotation incomplete');
      requireVisible('#now .cur-mast a[href="#/ai"]');
      requireVisible('#now .cur-jumps a[href="#/today"]');
      requireVisible('#xLaunchRange');
      requireVisible('#xLaunchOpen[href="#/trace/paris?at=90m"]');
      requireVisible('.xf-cover[href="#/trace/deepseek"]');
      requireVisible('.xf-world a[href="#/world/cities"]');
      requireVisible('#now .cur-lead h3 a[href^="#/ai/item/"]');
      requireVisible('#now .cur-lead .cur-source[href^="#/ledger/"]');
      requireVisible('#now .cur-brief .cur-ai');
      requireVisible('.xf-track a[href="#/track/calendar"]');
      requireVisible('#now .cur-pulse a[href="#/ai/pulse"]');
      for (const menu of ['#gnav nav', '#pocketNav']) {
        check(all(menu + ' a[data-r]').map(a => a.hash).join() === '#/home,#/ai,#/track,#/trace,#/goods',
          menu + ' primary destinations missing or out of order');
      }
      const destinations = [
        'home', 'ai', 'track', 'trace', 'goods', 'my',
        'ai/latest', 'ai/pulse', 'ai/people', 'ai/companies', 'ai/models', 'ai/aa', 'ai/history', 'ai/primer',
        'ai/calendar', 'ai/insights', 'ai/following', 'track/calendar', 'track/records', 'track/athletes',
        'track/discussions', 'arena', 'race-lab', 'reaction', 'track-lab', 'training', 'pb', 'tools',
        'trace/paris', 'trace/deepseek', 'studio/collection', 'world/cities', 'world/cities/hefei', 'region',
        'studio/posters', 'journal', 'weekly', 'today', 'today/overnight', 'today/plate', 'today/archive',
        'today/recap', 'ledger', 'my/following', 'contact', 'sponsor', 'changelog', 'standards', 'credits', 'privacy'
      ].map(id => '#/' + id);
      for (const menu of ['#drawer', '#gToolList']) {
        const links = all(menu + ' .nav-directory a[data-r]');
        check(links.length === destinations.length, menu + ' expected ' + destinations.length + ' destinations');
        for (const href of destinations) {
          check(links.some(link => link.hash === href && link.dataset.r === href && link.textContent.trim()),
            menu + ' missing destination ' + href);
        }
      }
    } else {
      requireVisible('#page.show h1');
      if (product) {
        const detail = '.selected-product ';
        const save = detail + '.save-item[data-save="' + route + '"]';
        requireVisible(save);
        const title = text(detail + 'h1');
        check(!!title && title === one(save)?.dataset.title, 'incorrect product title');
        if (legacyName) check(title === legacyName, 'legacy name mismatch');
        const city = product.startsWith('city-') ? product.slice(5) : '';
        const cover = city ? 'cities/' + city + '-md' :
          download === product + '.zip' && !product.startsWith('wallpaper') ? 'store/' + product : 'product-' + product;
        requireVisible(detail + 'img[src="/assets/' + cover + '.webp"]');
        if (download) {
          requireVisible(detail + 'a[download][href="/downloads/' + download + '"]');
        } else if (city) {
          requireVisible(detail + 'a[href="#/world/cities/' + city + '"]');
        } else {
          requireVisible(detail + '[data-intent="' + product + '"]');
        }
      } else {
        const markers = {
          ai: '.sig-lead .sig-primary[href^="#/ai/item/"]', 'ai-ranking': '#bAA[aria-pressed="true"]',
          'ai/arena': '#bArena[aria-pressed="true"]', 'ai/aa': '#bAA[aria-pressed="true"]',
          trace:'.xt-directory', 'trace/paris':'.xt-race', 'trace/deepseek':'.xt-ai', goods:'.xg-cover',
          download:'.xd [data-apk][download][href]',
          'ai/people':'.sx-voice', 'ai/companies':'.sx-directory','ai/primer':'.sx-index',
          'ai/latest':'.sig-lines', 'ai/calendar':'.sx-dates', 'ai/pulse':'.sig-lines',
          'ai/models':'.sig-catalog', 'ai/history':'.sx-history', 'ai/insights':'.sig-reading',
          'ai/timeline':'.sig-editions', 'ai/radar':'.sig-boards','ai/following':'.sx-following',
          'track/calendar':'.mt-event','track/records':'.mt-result','track/athletes':'.mt-roster',
          'track/discussions':'.mt-topic','track/data':'.mt-tools','track/results':'.mt-result',
          'studio/posters':'.pg-grid','studio/collection':'.cl-grid','studio/collection/cap':'.cl-focus',
          arena:'.ar-board','race-lab':'.rl-board',world:'.world-hero','world/cities':'.world-opening',
          journal:'.jn-head',features:'.fo-index',today:'.ed-mast','today/archive':'.ed-calendar',
          ledger:'.sig-browser',my:'.my-wrap','my/following':'.cur-backup',
          contact: '#cform', join: '#ctype', sponsor: '#qrImg', weekly: '.wk-story',
          poll: '#pollBox [data-poll]', discuss: '#discuss [data-topic]',
          store: '.store-tabs [href="#/store"][aria-current="page"]',
          'track-desk/wind-legal': '.td-detail-foot a[data-route-back]',
          'track-desk/news/digest-wind-rounding': '.td-detail-foot a[data-route-back]',
          'track/event/doha-diamond-league-2027': '.td-detail-foot a[data-route-back]',
          'track-desk': '#page[data-route="track-desk"] h1',
          'ai-desk': '#page[data-route="ai-desk"] h1',
          region: '#city-card-hefei', 'region/hefei': '#page .region-event',
          notes: '#page[data-route="notes"] h1', privacy: '#page[data-route="privacy"] h1',
          standards: '#page[data-route="standards"] h1',
          track: '#page a[href^="#/news/"]', 'track-lab': '#page h1', changelog: '#page h1',
          space: '#spaceExport', pb: '#pbForm [name="seconds"]', tools: '#pace-distance',
          training: '#trainingForm [name="seconds"]', pace: '#pacePreview',
          credits: '.credits .credit-photos button[data-credit]',
          bib: '#bibName',
        };
        requireVisible(section.startsWith('world/cities/') ? '.world-overview' : markers[section]);
        if (section === 'track/calendar') {
          for (const path of ['world/cities','world/cities/beijing','world/cities/paris','world/cities/doha','world/cities/hefei','region']) {
            requireVisible('.mt-world a[href="#/' + path + '"]');
          }
        }
        if (section === 'goods') {
          for (const path of ['studio/collection','world/cities','studio/posters','journal']) {
            requireVisible('.xg a[href="#/' + path + '"]');
          }
        }
        if (section === 'studio/posters') {
          const expected = route.endsWith('?n=30') ? 30 : 12;
          const items = all('.pg-grid .pg-card').filter(visible);
          check(new Set(items.map(item => item.id)).size === expected, 'poster page count');
          check(text('.pg-count') === '共 30 张', 'poster catalogue size');
          check(visible(one('.pg-more')) === (expected < 30), 'poster pagination');
        }
        if (section === 'ai') {
          requireVisible('.sig-mast a[href="#/ai/radar"]');
          requireVisible('.sig-pulse a[href="#/ai/pulse"]');
          requireVisible('.sig-lines a[href^="#/ai/item/"]');
        }
        if (section === 'track') {
          requireVisible('.mt-lead[href^="#/meets/"]');
          requireVisible('.mt-title a[href="#/track/calendar"]');
          for (const path of ['race-lab','arena','reaction','track-lab','world/cities']) {
            requireVisible('.mt-world a[href="#/' + path + '"]');
          }
          requireVisible('.mt-end a[href="#/track/classic"]');
        }
        if (section === 'store' && !catalogue) {
          requireVisible('[data-all]');
          check(all('#storeShelf .store-entry').length === 12, 'first catalogue page');
        }
        if (section === 'store' && catalogue) {
          const links = all('#storeShelf a.store-more[href^="#/store/"]').filter(visible);
          const slugs = new Set(links.map(link => link.hash.slice('#/store/'.length)));
          check(slugs.size === catalogue.length, 'unexpected catalogue size ' + slugs.size);
          for (const slug of catalogue) check(slugs.has(slug), 'missing catalogue link ' + slug);
        }
        if (section === 'credits') {
          requireVisible('.credits a[href="/anton-OFL.txt"]');
          requireVisible('.credits a[href="#/store/mark-8k"]');
        }
        if (section === 'pace') {
          requireVisible('#paceDownload:not([disabled])');
          check(!text('#paceStatus'), 'pace card fallback: ' + text('#paceStatus'));
        }
        if (section === 'training') requireVisible('#trainingWeekly');
        if (section === 'join') check(one('#ctype')?.value === '加入共创', 'join intent');
        if (section === 'labs') requireVisible('#page [data-lab]');
        if (section === 'changelog') check(text('#page h1')?.includes('更新日志'), 'changelog');
        if (section === 'track-lab') check(!!one('#page input'), 'missing simulator controls');
      }
    }
  }

  await document.fonts.ready;
  const initial = html.scrollWidth;
  const images = Array.from(document.images);
  const loaded = img => img.complete && img.naturalWidth > 0;
  const lazy = images.filter(img => img.loading === 'lazy');
  // Scroll both horizontally scrolling galleries and long pages. A hidden
  // panel cannot be scrolled into view and is checked separately below.
  for (const img of lazy) {
    if (loaded(img) || !visible(img)) continue;
    img.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    // Keep each lazy row in view long enough for the browser to schedule it,
    // even during parallel runs. The final decode and fallback checks still apply.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // IntersectionObserver can run after both frames. decode() on a source-less
    // thumbnail rejects immediately, so wait for the actual lazy loader first.
    if (img.dataset.storeSrc && !img.src) {
      const pending = img.dataset.storeSrc;
      const until = performance.now() + 1500;
      while (!img.src && performance.now() < until) await delay(20);
      check(!!img.src, 'store thumbnail was never requested: ' + pending);
    }
    if (!loaded(img)) await Promise.race([img.decode().catch(() => {}), delay(1500)]);
  }
  check(!/\b(?:undefined|NaN)\b/.test(document.body.innerText), 'unresolved value in visible text');
  const hidden = [];
  const imageName = img => (img.currentSrc || img.src || img.id || '<no src>').slice(0, 160);
  await Promise.all(images.map(async img => {
    check(!img.hasAttribute('data-fallback'), 'fallback replaced image: ' + imageName(img));
    if (loaded(img)) return;
    let probe = img;
    if (!visible(img) && img.loading === 'lazy' && !img.complete && img.src) {
      // Verify the source without forcing the real hidden image to be eager.
      hidden.push(imageName(img));
      probe = new Image();
      probe.src = img.currentSrc || img.src;
    }
    await Promise.race([probe.decode().catch(() => {}), delay(8000)]);
    check(loaded(probe) && !img.hasAttribute('data-fallback'), 'broken image: ' + imageName(img));
  }));
  // Distinguish clipped text from a deliberately scrollable strip or table.
  const clipped = [];
  const range = document.createRange();
  const cutsText = (el, cutX, cutY) => {
    // A cropped decorative image can make the parent scrollable. Only real
    // glyphs outside the clipping box count. Ignore accessible-only text.
    const box = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement.closest('.sr-only,[aria-hidden=true]')) continue;
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        if (!line.width || !line.height) continue;
        if (cutX && (line.left < box.left - 1 || line.right > box.right + 1)) return true;
        if (cutY && (line.top < box.top - 1 || line.bottom > box.bottom + 1)) return true;
      }
    }
    return false;
  };
  let checkedText = 0;
  for (const el of all('h1,h2,h3,h4,p,a,button,small,b,strong,span,li,dt,dd,th,td,label,summary,time,figcaption')) {
    if (!visible(el) || !el.textContent.trim() || el.clientWidth <= 1 || el.clientHeight <= 1 ||
        el.closest('.sr-only,[aria-hidden=true], [inert]')) continue;
    checkedText++;
    if (el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1) continue;
    const css = getComputedStyle(el);
    const cutX = /hidden|clip/.test(css.overflowX) && el.scrollWidth > el.clientWidth + 1;
    const cutY = /hidden|clip/.test(css.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if ((cutX || cutY) && cutsText(el,cutX,cutY)) clipped.push((el.id || el.className || el.tagName) + ' ' +
      el.textContent.trim().slice(0,35) + ' ' + el.scrollWidth + '×' + el.scrollHeight +
      ' in ' + el.clientWidth + '×' + el.clientHeight);
  }
  check(!clipped.length, 'text clipping: ' + clipped.slice(0,4).join(' / '));
  const maxWidth = Math.max(initial, html.scrollWidth, document.body.scrollWidth);
  check(innerWidth === width, 'viewport ' + innerWidth + ' expected ' + width);
  check(maxWidth <= width, 'horizontal overflow: ' + maxWidth + ' > ' + width);
  if (article) {
    const dialog = one('#detailPage');
    check(dialog && dialog.scrollWidth <= dialog.clientWidth, 'article horizontal overflow');
  }
  return {
    hash: location.hash, heading: text(article ? '#dTitle' : '#page.show h1') || text('h1'),
    maxWidth, checkedText, clipped, pocket, dock, shared, footers: footers.length, copyrights, imageCount: images.length,
    lazyCount: lazy.length, loadedInDOM: images.filter(loaded).length,
    hiddenSourcesChecked: hidden, errors,
  };
})
