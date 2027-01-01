// Only request assets matched to a public, known initial route.
// No location parameters, draft identifiers or form data leave the browser.
(() => {
  const path = location.hash.split('?')[0].replace(/^#\/?/, '');
  if (location.pathname.startsWith('/share/')) return;
  function hint(href, as) {
    const node = document.createElement('link');
    node.href = href;
    node.rel = as ? 'preload' : 'modulepreload';
    if (as) node.as = as;
    if (as === 'image') node.fetchPriority = 'high';
    document.head.append(node);
  }
  const mobile = matchMedia('(max-width:600px)').matches;
  if (['','home','now'].includes(path)) {
    hint('/css/v2/rail.css','style');
    hint('/css/v2/current.css','style');
    for (const mod of ['front','rail','feed']) hint('/js/v2/' + mod + '.js');
  } else if (['ai','track'].includes(path) && !location.hash.includes('?')) {
    hint('/js/v2/' + path + '.js');
    hint('/css/v2/' + (path === 'ai' ? 'signal' : 'track') + '.css', 'style');
  } else if (['story','v1','reaction'].includes(path)) {
    const reaction = path === 'reaction';
    hint(reaction ? '/css/reaction.css' : '/css/v1.css', 'style');
    hint(reaction ? '/js/reaction.js' : '/js/pages/v1.js');
  } else if (['race-lab','ai/real-test','studio','region','track-mode','track','ai','region/hefei','pace'].includes(path)) {
    const name = path === 'ai/real-test' ? 'real-test' : path.split('/')[0];
    const deps = {
      'race-lab':['race/compare','pages/track-lab','data/city-photos'],
      'real-test':['pages/ai','data/real-test-tasks','real-test/report','data/real-test-results','data/real-test-editorial','decision','ranks'],
      'region':['city/index','data/city-photos','data/cities-cn','data/cities-world','regions','pages/track','pages/contact','data/calendar','data/sports'],
      'pace':['pace-card','training-log','pages/track','data/calendar','data/sports','data/city-photos'],
      'studio':['studio/registry','studio/drafts'], 'track-mode':['training-log']
    };
    // Secondary views can be reopened offline without the cover of their parent.
    const hasQuery = location.hash.includes('?');
    if (name === 'region' && !hasQuery) hint('/assets/cities/hefei-' + (path === 'region' || mobile ? 'sm' : 'md') + '.webp', 'image');
    if (name === 'real-test' && !hasQuery) hint('/assets/hero-ai2-960.webp', 'image');
    if (name === 'pace') {
      hint('/css/pb.css', 'style');
      hint('/assets/store/labs-start.webp', 'image');
    }
    if (name === 'real-test') hint('/css/ai.css', 'style');
    hint('/css/' + name + '.css', 'style');
    for (const mod of ['pages/' + name, ...(deps[name] || [])]) hint('/js/' + mod + '.js');
  }
})();
