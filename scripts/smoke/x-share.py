"""Open all pre-rendered landing documents without an incoming fragment.
Only same-origin GET/HEAD requests are allowed. Reports stay outside the public tree.
"""
import argparse
import asyncio
from contextlib import nullcontext
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
from routes import local_site, ROOT

CHECK = r"""async () => {
  await document.fonts.ready;
  const visible = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const imgs = [...document.images].filter(i=>visible(i) && i.hasAttribute('src'));
  for (const img of imgs) img.loading = 'eager';
  await Promise.allSettled(imgs.map(i=>i.decode()));
  const root=document.documentElement;
  return {hash:location.hash, text:document.body.innerText.trim().length,
    width:root.scrollWidth-innerWidth, images:imgs.length, footer:document.querySelectorAll('footer').length,
    broken:imgs.filter(i=>!i.complete || !i.naturalWidth).map(i=>i.src),
    error:!![...document.querySelectorAll('.error-state')].find(visible),
    old:[...document.querySelectorAll('a[href^="#/"]')].filter(visible).map(a=>a.hash)
      .filter(h=>/^#\/(?:lab(?:$|\/(?!intelligence))|studio(?:$|\/(?!posters|collection))|ai\/real-test|workflows|ai-assistant|features\/verilog-carry)/.test(h)),
    at:document.querySelector('#xt-slider')?.value, title:document.querySelector('meta[property="og:title"]')?.content
  }
}"""


async def run(host, production, jobs):
    keys = [f.relative_to(ROOT).as_posix() for f in sorted((ROOT / 'share').rglob('*.html'))]
    if production:
        keys = [k for k in keys if k.startswith(('share/trace','share/v2/'))]
        keys += ['/', '/#/ai', '/#/ai/people', '/#/ai/history', '/#/track', '/#/track/calendar',
                 '/#/track/discussions','/#/trace','/#/goods','/#/world/cities/hefei',
                 '/#/studio/collection','/#/studio/posters','/#/my','/#/search?q=合肥',
                 '/#/trace/paris?at=58.7m&compare=jacobs,tebogo,kerley&view=share']
    addresses = [(k,w) for k in keys for w in ([390,1440] if production else [390])]
    results = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome')
        async def worker():
            ctx = await browser.new_context(reduced_motion='reduce',service_workers='block',locale='zh-CN')
            p = await ctx.new_page()
            p.set_default_timeout(35000 if production else 13000)
            errors=[]
            async def guard(route):
                r=route.request
                if r.method not in ('GET','HEAD') or urlsplit(r.url).netloc != urlsplit(host).netloc:
                    errors.append('blocked '+r.method)
                    return await route.abort()
                await route.continue_()
            await ctx.route('**/*',guard)
            p.on('pageerror',lambda e:errors.append(str(e)[:180]))
            p.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
            p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
            while addresses:
                key,w=addresses.pop()
                errors.clear()
                addr=host+'/'+(key.removesuffix('.html') if production else key).lstrip('/')
                row={'key':key,'viewport':w}
                try:
                    await p.set_viewport_size({'width':w,'height':844 if w==390 else 900})
                    if '#' in p.url and '/#/' in addr:
                        await p.goto('about:blank')
                    resp=await p.goto(addr,wait_until='domcontentloaded')
                    row['http']=resp.status if resp else None
                    if not key.startswith('share/v2/'):
                        await p.locator('html[data-ready="true"]').wait_for(state='attached')
                    if 'trace-paris' in key or 'trace-deepseek' in key or '58.7m' in key:
                        await p.locator('#xt-slider').wait_for()
                    await p.wait_for_timeout(150)
                    row.update(await p.evaluate(CHECK))
                    assert row['http']==200 and row['width']<=0 and row['text']>25, 'http, width, or text'
                    assert not row['old'] and not row['broken'] and not row['error'], 'unavailable or retired content'
                    assert row['footer']==1, 'footer'
                    if key.startswith('share/') and not key.startswith('share/v2/'):
                        assert row['title'] and row['hash'], 'missing OG or route'
                    for marker,at in [('40m.html','40'),('90m.html','90'),('100m.html','100'),
                                      ('deepseek-paper.html','1'),('58.7m','58.7')]:
                        if marker in key:
                            assert row['at']==at and 'view=share' in row['hash'], 'frame'
                    if '58.7m' in key:
                        assert 'jacobs,tebogo,kerley' in row['hash'], 'comparison'
                except Exception as exc:
                    errors.append(str(exc)[:250])
                row['errors']=errors[:]
                results.append(row)
                if errors: print('FAIL',key,w,errors[:3],flush=True)
            await ctx.close()
        await asyncio.gather(*(worker() for _ in range(jobs)))
        await browser.close()
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--production',action='store_true')
    parser.add_argument('--jobs',type=int,default=3)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    assert 1<=args.jobs<=6
    with (nullcontext('https://hlgdw.pages.dev') if args.production else local_site()) as host:
        rows=asyncio.run(run(host,args.production,args.jobs))
    args.output.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
    failed=sum(bool(r['errors']) for r in rows)
    print(f'{len(rows)-failed}/{len(rows)} passed')
    raise SystemExit(int(failed>0))
