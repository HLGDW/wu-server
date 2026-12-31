// Evaluated by Playwright in a freshly loaded tab. No clicks, form submits or
// changes to the site's DOM, loading attributes, storage or API state.
(async ({ route, width, article, product, download, legacyName, catalogue }) => {
  const errors = [];
  const one = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const visible = node => !!node?.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  const check = (ok, reason) => { if (!ok) errors.push(reason); };
  const requireVisible = selector => check(visible(one(selector)), 'not visible: ' + selector);
  const text = selector => one(selector)?.textContent.trim();
  const section = route.replace(/^#\/?/, '').split('?')[0] || 'home';
  const rss = route === '/rss.html';
  const html = document.documentElement;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  const seen = new Set();
  for (const { id } of all('[id]')) {
    check(id && !seen.has(id), 'duplicate or empty id: ' + id);
    seen.add(id);
  }

  const footers = all('footer');
  const copyrights = (document.body.textContent.match(/©/g) || []).length;
  if (rss) {
    requireVisible('#list .card a');
  } else {
    check(footers.length === 1 && footers[0].id === 'gfoot', 'footer count: ' + footers.length);
    check(copyrights === 1 && /©\s*\d{4}\s+HLGDW/.test(text('#gfoot')), 'copyright count: ' + copyrights);
    check(!!one('#gfoot a[href="#/home"]'), 'missing footer home link');
    check(!one('#page .error-state'), 'route error');
    if (article) {
      requireVisible('#detailPage.open #dTitle');
      requireVisible('#dBody .article-copy p');
      check(text('#dTitle') === article, 'incorrect article title');
    } else if (['home', 'story', 'reaction'].includes(section)) {
      requireVisible('main #home');
      if (section === 'story') requireVisible('main .matrix [data-surname]');
      if (section === 'reaction') {
        requireVisible('main #reaction #reactionPad[data-state="idle"]');
        check(text('#reactionCount') === '0', 'reaction session should start empty');
        const box = one('main #reaction')?.getBoundingClientRect();
        check(box && box.bottom > 64 && box.top < innerHeight, 'reaction anchor outside viewport');
      }
      if (section === 'home') {
        requireVisible('main a[href="#/race-lab"]');
        requireVisible('main #lanePreview');
        const destinations = [
          'v1', 'arena', 'arena/baton', 'lab', 'lab/chrono', 'lab/intelligence',
          'world', 'studio/templates', 'studio/collection', 'journal', 'my', 'my?tab=tape',
          'race-lab', 'features', 'studio', 'ai/real-test', 'ai/real-test/blind', 'track?tab=athletes',
          'home', 'space', 'store', 'weekly', 'region', 'labs', 'track', 'track-desk', 'track-lab', 'tools',
          'training', 'pace', 'pb', 'bib', 'ai', 'ai-desk', 'ai-assistant', 'workflows', 'field-notes',
          'notes', 'contact', 'sponsor', 'changelog', 'standards', 'credits', 'privacy',
        ].map(id => '#/' + id);
        for (const menu of ['#drawer', '#gToolList']) {
          const links = all(menu + ' .nav-directory a[data-r]');
          check(links.length === destinations.length, menu + ' expected ' + destinations.length + ' destinations');
          for (const href of destinations) {
            check(links.some(link => link.hash === href && link.dataset.r === href && link.textContent.trim()),
              menu + ' missing destination ' + href);
          }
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
          for (const work of ['poster','bib','card','wallpaper']) {
            requireVisible(detail + 'a[href="#/studio/city?city=' + city + '&work=' + work + '"]');
          }
        } else if (product === 'workflows') {
          requireVisible(detail + 'a[href="#/workflows"]');
        } else {
          requireVisible(detail + '[data-intent="' + product + '"]');
        }
      } else {
        const markers = {
          ai: '#bAA[aria-pressed="true"]', 'ai-ranking': '#bAA[aria-pressed="true"]',
          'ai/arena': '#bArena[aria-pressed="true"]', 'field-notes': '#notesList .fn-card',
          contact: '#cform', join: '#ctype', sponsor: '#qrImg', weekly: '.wk-story',
          poll: '#pollBox [data-poll]', discuss: '#discuss [data-topic]',
          store: '.store-tabs [href="#/store"][aria-current="page"]',
          labs: '.store-tabs [href="#/labs"][aria-current="page"]',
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
          bib: '#bibName', workflows: '#wf-search', 'ai-assistant': '#assistMatches [data-recommend]',
        };
        requireVisible(markers[section]);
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
        if (section === 'field-notes') check(all('.fn-card').length === 15, 'field notes count');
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
  // The anchor routes share home. Let the preview import finish before the
  // hard reload, which would otherwise abort the request during image checks.
  if (['home', 'reaction', 'story'].includes(section) && !rss && !article) {
    one('#lanePreview')?.scrollIntoView({ block: 'center', behavior: 'instant' });
    for (let i=0; i<100 && !text('#homeMeters'); i++) await delay(50);
    check(text('#homeMeters') === '76.7 m' && text('#homeEstimate')?.includes('模拟'), 'invalid ninth lane preview');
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
  const maxWidth = Math.max(initial, html.scrollWidth, document.body.scrollWidth);
  check(innerWidth === width, 'viewport ' + innerWidth + ' expected ' + width);
  check(maxWidth <= width, 'horizontal overflow: ' + maxWidth + ' > ' + width);
  if (article) {
    const dialog = one('#detailPage');
    check(dialog && dialog.scrollWidth <= dialog.clientWidth, 'article horizontal overflow');
  }
  return {
    hash: location.hash, heading: text(article ? '#dTitle' : '#page.show h1') || text('h1'),
    maxWidth, footers: footers.length, copyrights, imageCount: images.length,
    lazyCount: lazy.length, loadedInDOM: images.filter(loaded).length,
    hiddenSourcesChecked: hidden, errors,
  };
})
