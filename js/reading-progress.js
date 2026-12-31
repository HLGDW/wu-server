import { copyText, publicLink, reducedMotion, toast } from './utils.js';
import { readState, recordReading } from './library.js';

export function bindReader(page, item, params, signal) {
  const parts = [...page.querySelectorAll('[data-part]')];
  const toc = [...page.querySelectorAll('[data-toc]')];
  const progress = page.querySelector('progress');
  const toggle = page.querySelector('[data-done]');
  const end = page.querySelector('.fo-sources');
  const saved = readState(item.href);
  let done = Boolean(saved?.done);
  let pending, frame = 0, timer = 0;
  const share = publicLink(item.href);
  const link = (button, suffix = '') => copyText(share + suffix, button);
  page.querySelector('[data-share-feature]').addEventListener('click', e => link(e.currentTarget), {signal});
  page.querySelectorAll('[data-copy-section]').forEach((btn,i) =>
    btn.addEventListener('click', () => link(btn, '?chapter=' + (i+1)), {signal}));
  const go = (i, motion) => {
    const heading = parts[i].querySelector('h2');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start', behavior: motion && !reducedMotion() ? 'smooth' : 'instant'});
  };
  toc.forEach((btn,i) => btn.addEventListener('click', () => go(i,true), {signal}));
  const label = () => {
    toggle.textContent = done ? '标为未读' : '标为已读';
    toggle.setAttribute('aria-pressed', String(done));
  };
  const measure = () => {
    const edge = end.getBoundingClientRect().bottom + scrollY;
    const max = Math.max(1, edge - innerHeight + 72);
    const percent = Math.min(100,Math.max(0,Math.round(scrollY/max*100)));
    progress.value = percent;
    const anchor = parts.findLastIndex(part => part.getBoundingClientRect().top <= 116);
    toc.forEach((btn,i) => {
      if (i === Math.max(0,anchor)) btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    });
    return { href:item.href, title:item.title, done, percent:done ? 100 : percent,
      pixel:Math.max(0,Math.round(scrollY)), width:innerWidth, anchor,
      offset:anchor < 0 ? 0 : Math.round(116-parts[anchor].getBoundingClientRect().top) };
  };
  function save() {
    clearTimeout(timer);
    if (pending && !recordReading(pending)) toast('阅读记录未保存，请检查本机存储。');
    pending = null;
  }
  function changed() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      pending = measure();
      clearTimeout(timer);
      timer = setTimeout(save, 280);
    });
  }
  toggle.addEventListener('click', () => {
    done = !done;
    label();
    pending = measure();
    save();
  }, {signal});
  label();
  const chapter = Number(params?.get('chapter')) - 1;
  if (parts[chapter]) go(chapter,false);
  else if (saved?.pixel && !done) {
    const anchor = parts[saved.anchor];
    const top = innerWidth === saved.width || !anchor ? saved.pixel :
      anchor.getBoundingClientRect().top + scrollY - 116 + saved.offset;
    scrollTo({top,behavior:'instant'});
  }
  measure();
  window.addEventListener('scroll',changed,{passive:true,signal});
  window.addEventListener('resize',changed,{passive:true,signal});
  window.addEventListener('pagehide',save,{signal});
  signal.addEventListener('abort', () => { cancelAnimationFrame(frame);save(); }, {once:true});
}
