"""Read-only HLGDW X browser gate with V2 reader migration. No live writes. Output and screenshots stay outside the site."""
import argparse
from contextlib import nullcontext
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from routes import HEIGHTS, local_site

def check(p):
    p.wait_for_selector('html[data-ready="true"]',state='attached')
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
        ctx=browser.new_context(viewport={'width':width,'height':HEIGHTS.get(width,900)},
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
            metrics.update(width=width,key=key,hash=p.evaluate('location.hash'),errors=errors[:])
            expected='goods' if key in ('explore','v2','studio/versions','studio/resources') else key
            assert metrics['hash']=='#/'+expected, metrics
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
        assert p.locator('.xf-shelf a[href="#/world/cities"]').count()==1
        assert p.locator('#xf-voices strong').count()==1 and p.locator('#xf-discussions strong').count()==1
        assert p.locator('#pocketNav').is_visible()==(width<768)
        shot('home',True)
        launch=p.locator('#xLaunchRange')
        launch.focus()
        launch.press('ArrowRight')
        assert launch.input_value()=='10'
        launch.press('Escape')
        assert launch.input_value()=='0'
        rect=launch.bounding_box()
        def stroke(end):
            p.mouse.move(rect['x']+3,rect['y']+21)
            p.mouse.down()
            p.mouse.move(rect['x']+rect['width']*end,rect['y']+21,steps=8)
            p.mouse.up()
        stroke(.42)
        assert launch.input_value()=='0' and p.evaluate('location.hash')=='#/home'
        origin=p.evaluate('scrollY')
        stroke(.90)
        p.wait_for_selector('.xt-dock #xt-slider')
        assert p.locator('#xt-slider').input_value()=='90'
        assert p.evaluate('location.hash')=='#/trace/paris?at=90m'
        assert not p.locator('#pocketNav').is_visible()
        assert not p.locator('html[data-x-share]').count()
        p.locator('#gnav .nav-back').click()
        p.wait_for_selector('#xLaunchOpen:focus')
        assert abs(p.evaluate('scrollY')-origin)<=2
        assert p.locator('#pocketNav').is_visible()==(width<768)
        p.locator('#xLaunchSwitch').click()
        launch.press('Enter')
        p.wait_for_selector('.xt-dock #xt-slider')
        assert p.evaluate('location.hash')=='#/trace/deepseek'
        p.go_back()
        p.wait_for_selector('#xLaunchOpen:focus')
        assert p.locator('#xLaunchOpen').get_attribute('href')=='#/trace/deepseek'
        p.locator('#xLaunchSwitch').click()
        checks[-1].update(traceDrag='90m',traceKeyboard='deepseek',launchFocus=True)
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
        p.wait_for_selector('html[data-ready="true"]',state='attached')
        assert abs(p.evaluate('scrollY')-before)<=2
        assert p.evaluate('document.activeElement.getAttribute("href")')==href
        checks[-1]['backDelta']=p.evaluate('scrollY')-before
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('/prints/'))")
        for key in ['my/following','my/following?show=unread','today','ai','ai/pulse','track','trace',
                    'trace/paris?at=90m','trace/deepseek','goods','world/cities','world/cities/hefei',
                    'explore','studio/versions','studio/resources','studio/posters?p=signal','v2']:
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
            if key in ('today','ai','track','trace','goods'): shot(key)
            if key in ('explore','v2','studio/versions','studio/resources','goods'):
                assert p.locator('.xg-layout .xg-cover').count()==2
                assert p.locator('.xg-cities[href="#/world/cities"]').count()==1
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
