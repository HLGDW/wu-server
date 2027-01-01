"""Read-only V2 browser gate. No live writes. Output and screenshots stay outside the site."""
import argparse
from contextlib import nullcontext
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from routes import local_site

def check(p):
    p.wait_for_function("document.documentElement.dataset.ready === 'true'")
    p.evaluate("""async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getClientRects().length).map(i=>{i.loading='eager';return i.decode().catch(()=>{})}))}""")
    return p.evaluate("""() => {
       const visible=x=>x.getClientRects().length>0
       const bad=[...document.images].filter(i=>visible(i)&&(!i.complete||!i.naturalWidth))
       return {title:document.title, height:document.documentElement.scrollHeight, overflow:document.documentElement.scrollWidth-innerWidth,
         foot:document.querySelectorAll('footer#gfoot').length, headings:[...document.querySelectorAll('h1')].filter(visible).length,
         bad:bad.map(i=>i.getAttribute('src')), error:[...document.querySelectorAll('.error-state')].filter(visible).length}
    }""")

def run(base, browser, out, widths):
    checks=[]
    for width in widths:
        ctx=browser.new_context(viewport={'width':width,'height':844 if width<768 else 900},
            locale='zh-CN', timezone_id='Asia/Shanghai', reduced_motion='reduce', service_workers='block')
        p=ctx.new_page()
        p.set_default_timeout(22000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
        p.on('response',lambda r: errors.append([r.url,r.status]) if r.status>=400 else None)
        def visit(key):
            p.goto(base+'/#/'+key,wait_until='domcontentloaded')
            p.wait_for_timeout(120)
            metrics=check(p)
            metrics.update(width=width,key=key,errors=errors[:])
            metrics['ok']=metrics['foot']==1 and metrics['overflow']<=0 and not metrics['bad'] and metrics['headings']==1 and not metrics['error'] and not errors
            if not metrics['ok']: print(metrics,flush=True)
            checks.append(metrics)
            errors.clear()
            return metrics
        def shot(key,full=False):
            if width in (390,1440):
                p.screenshot(path=str(out/f'{width}-{key}.png'),full_page=full,animations='disabled')
        visit('home')
        assert p.locator('.cr-brand .cr-logo').is_visible()
        assert p.locator('.cur-brief li').count()==5 and p.locator('.cur-pulse li').count()==3
        shot('home',True)
        lead=p.locator('.cur-lead h3 a')
        href=lead.get_attribute('href')
        lead.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        before=p.evaluate('scrollY')
        lead.click()
        p.wait_for_selector('#page [data-sig-follow]')
        check(p)
        follow=p.locator('[data-sig-follow]').first
        follow.click()
        assert follow.get_attribute('aria-pressed')=='true'
        p.go_back()
        p.wait_for_selector('.cur-lead h3 a')
        p.wait_for_function('y=>Math.abs(y-scrollY)<=2',arg=before)
        assert p.evaluate('document.activeElement.getAttribute("href")')==href
        checks[-1]['backDelta']=p.evaluate('scrollY')-before
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('/prints/'))")
        for key in ['my/following','my/following?show=unread','today','ai','ai/pulse','track','explore','studio/versions','studio/resources','studio/posters?p=signal','v2']:
            visit(key)
            if key=='my/following':
                assert p.locator('.cur-read').count()>0
                p.locator('.cur-backup summary').click()
                with p.expect_download() as bk: p.locator('[data-backup]').click()
                data=json.loads(bk.value.path().read_text(encoding='utf8'))
                assert data['topics'] and data['read']
                p.locator('[data-unfollow]').first.click()
                p.locator('.cur-backup summary').click()
                p.locator('.cur-backup input').set_input_files(bk.value.path())
                p.locator('[data-unfollow]').first.wait_for()
                bk.value.delete()
            if key in ('today','ai','track','explore'): shot(key)
            if key.startswith('studio/posters'):
                assert p.locator('.pg-save').count()==2
                if width==390:
                    with p.expect_download() as dl: p.locator('.pg-save').first.click()
                    assert not dl.value.failure() and dl.value.path().read_bytes().startswith(b'\x89PNG')
                    dl.value.delete()
        ctx.close()
        print(width,'done',flush=True)
    return checks

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--out',required=True,type=Path)
    args.add_argument('--live',action='store_true')
    args.add_argument('--widths',default='390,1440,320,768,1024,1920')
    opt=args.parse_args()
    opt.out.mkdir(parents=True,exist_ok=True)
    with (nullcontext('https://hlgdw.pages.dev') if opt.live else local_site()) as base,sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        cases=run(base,browser,opt.out,[int(i) for i in opt.widths.split(',')])
        browser.close()
    (opt.out/'results.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2),encoding='utf8')
    print(f'{sum(c["ok"] for c in cases)}/{len(cases)}')
    raise SystemExit(0 if all(c['ok'] for c in cases) else 1)
