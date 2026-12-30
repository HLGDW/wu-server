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
  const section = route.replace(/^#\/?/, '') || 'home';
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
    check(copyrights === 1 && text('#gfoot')?.includes('©'), 'copyright count: ' + copyrights);
    check(!!one('#gfoot a[href="#/home"]'), 'missing footer home link');
    check(!one('#page .error-state'), 'route error');
    if (article) {
      requireVisible('#detailPage.open #dTitle');
      requireVisible('#dBody .article-copy p');
      check(text('#dTitle') === article, 'incorrect article title');
    } else if (section === 'home' || section === 'story') {
      requireVisible('main #home');
      if (section === 'story') requireVisible('main .matrix [data-surname]');
    } else {
      requireVisible('#page.show h1');
      if (product) {
        const detail = '.selected-product ';
        const save = detail + '.save-item[data-save="' + route + '"]';
        requireVisible(save);
        const title = text(detail + 'h1');
        check(!!title && title === one(save)?.dataset.title, 'incorrect product title');
        if (legacyName) check(title === legacyName, 'legacy name mismatch');
        requireVisible(detail + 'img[src="/assets/product-' + product + '.webp"]');
        if (download) {
          requireVisible(detail + 'a[download][href="/downloads/' + download + '"]');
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
          region: '#page a[href="#/region/hefei"]', 'region/hefei': '#page .region-event',
          notes: '#page[data-route="notes"] h1', privacy: '#page[data-route="privacy"] h1',
          standards: '#page[data-route="standards"] h1',
          track: '#page a[href^="#/news/"]', 'track-lab': '#page h1', changelog: '#page h1',
          space: '#spaceExport', pb: '#pbForm [name="seconds"]', tools: '#pace-distance',
          bib: '#bibName', workflows: '#wf-search', 'ai-assistant': '#assistMatches [data-recommend]',
        };
        requireVisible(markers[section]);
        if (section === 'store') {
          const links = all('#page a[href^="#/store/"]').filter(visible);
          const slugs = new Set(links.map(link => link.hash.slice('#/store/'.length)));
          check(slugs.size === catalogue.length, 'unexpected catalogue size ' + slugs.size);
          for (const slug of catalogue) check(slugs.has(slug), 'missing catalogue link ' + slug);
        }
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
    await delay(45);
  }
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
    check(loaded(probe), 'broken image: ' + imageName(img));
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
