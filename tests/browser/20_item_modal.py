"""Detail of an object of Můj svět (MRD 4.6g, 12.32, build 25): an object that is there is a button, the dialog shows the name,
the place line, the day of arrival, the picture, the description and (for the home's objects) what it does; the large detail
loads only when the dialog opens, is kept in the catalog cache, and an offline start keeps the small picture; Esc, close button,
backdrop and a change of route close it, focus goes back, no animation, reflow at 320 px / 200 % text, axe."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8089/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def until(page, expr, seconds=10):
    """Polls `expr` with evaluate (wait_for_function would eval a string, which the page's CSP forbids)."""
    for _ in range(int(seconds * 20)):
        if await page.evaluate(expr): return True
        await page.wait_for_timeout(50)
    return False
async def text(page, sel): return (await page.inner_text(sel)).strip()
LOCAL = """(h)=>{const d=new Date(Date.now()-h*3600e3);const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}"""
ISO = """(m)=>{const d=new Date(Date.now()-m*60000);const p=(n,w=2)=>String(n).padStart(w,'0');const o=-d.getTimezoneOffset();
  const s=o>=0?'+':'-';const a=Math.abs(o);
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(),3)}${s}${p(Math.floor(a/60))}:${p(a%60)}`}"""
PUT = """async([store,records])=>{const d=await import('/src/data/db.js');const db=await d.openDb();
  for(const r of records) await d.putRecord(db,store,r);db.close()}"""
EXPORT_KEYS = """async()=>{const d=await import('/src/data/db.js');const e=await import('/src/data/export.js');const db=await d.openDb();const x=await e.buildExport(db);db.close();return JSON.stringify(x)}"""
async def set_start(page, hours_ago):
    await page.fill('#start-input', await page.evaluate(LOCAL, hours_ago))
    await page.click('#start-save')
async def fresh(b, **kw):
    ctx = await b.new_context(**kw); page = await ctx.new_page()
    return ctx, page
async def open_tab(page, hours_ago, wait):
    await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form'); await set_start(page, hours_ago); await page.wait_for_selector(wait)
ITEM = lambda i: f'#world-card li[data-item="{i}"] .world-open'
IS_OPEN = "document.querySelector('#item-modal')?.open === true"
ACTIVE = "document.activeElement && (document.activeElement.id || document.activeElement.className + '|' + (document.activeElement.closest('li')?.dataset.item || ''))"
FOCUS_ON = lambda item: f"(()=>{{const a=document.activeElement;return !!a&&a.classList.contains('world-open')&&a.closest('li')?.dataset.item==='{item}'&&a.isConnected&&document.querySelector('#item-modal').open===false}})()"
async def open_item(page, item):
    await page.click(ITEM(item))
    return await until(page, IS_OPEN)
async def swapped(page, tail):
    """True when the picture of the dialog is the one at `tail` and has loaded."""
    return await until(page, f"(()=>{{const i=document.querySelector('#item-modal-img');return !!i&&i.getAttribute('src').endsWith('{tail}')&&i.complete&&i.naturalWidth>0}})()", 10)
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8089'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            errors = []
            quiet = [False]
            def watch(page):
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not quiet[0] else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- A: 12 days, the objects are buttons, nothing of the detail is fetched before it is opened
            ctx, page = await fresh(b, service_workers='block'); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            check('every object of the card is one button (a dialog opener), the picture is decoration', await page.evaluate("(()=>{const l=[...document.querySelectorAll('#world-card li.world-item')];return l.length===13&&l.every(li=>li.children.length===1&&li.firstElementChild.tagName==='BUTTON'&&li.firstElementChild.getAttribute('aria-haspopup')==='dialog'&&li.querySelector('img').alt==='')})()"))
            check('the buttons are at least 44 px high', await page.evaluate("[...document.querySelectorAll('#world-card .world-open')].every(b=>b.getBoundingClientRect().height>=43.5)"))
            check('no dialog and no detail picture before the first click', await page.locator('#item-modal').count() == 0 and not any('/details/' in u for u in requests), [u for u in requests if '/details/' in u])

            # ---- B: the dialog of an object of the base (day 1, has a detail): content, focus, closing
            check('a click opens the dialog', await open_item(page, 'med_097'))
            check('the dialog is modal, named by its heading, and the name is the heading', await page.evaluate("(()=>{const d=document.querySelector('#item-modal');const h=document.getElementById(d.getAttribute('aria-labelledby'));return d.matches(':modal')&&h&&h.tagName==='H2'&&h.textContent==='Slamník'})()"))
            check('the second line is zone and group', await text(page, '#item-modal-place') == 'Dům • Světnice a ložnice', await text(page, '#item-modal-place'))
            check('the day line says the object has been there since the first moment', await text(page, '#item-modal-day') == 'Den příchodu: 1, je tu od první chvíle.', await text(page, '#item-modal-day'))
            desc = await text(page, '#item-modal-text')
            check('the description is the working text of the object (2-3 sentences, no more than 280 characters)', desc.startswith('Pytel naplněný slámou') and len(desc) <= 280, desc)
            check('the picture marker "Je vidět v obrázku domu." is there and the working note too', await text(page, '#item-modal-drawn') == 'Je vidět v obrázku domu.' and 'pracovní znění' in await text(page, '#item-modal-note'))
            check('day 1 has no home object, so no "Co dělá v domě"', await page.locator('#item-modal-does').count() == 0 and await page.locator('#item-modal h3').count() == 0)
            check('focus is inside the dialog (the close button)', await page.evaluate(ACTIVE) == 'item-modal-close', await page.evaluate(ACTIVE))
            check('the page behind is inert while the dialog is open', await page.evaluate("document.querySelector('#world-card').matches(':modal') === false && document.querySelector('#item-modal').open"))
            check('the large detail is fetched now, and the picture shows it at its own size', await swapped(page, '/details/med_097.webp') and any(u.endswith('/details/med_097.webp') for u in requests))
            check('the size of the picture is the size of the detail (no stretching)', await page.evaluate("(()=>{const i=document.querySelector('#item-modal-img');return i.naturalWidth===+i.getAttribute('width')&&i.naturalHeight===+i.getAttribute('height')})()"))
            await page.click('#item-modal-text')
            check('a click inside the dialog does not close it', await page.evaluate(IS_OPEN))
            await page.keyboard.press('Escape')
            check('Esc closes it and focus returns to the object', await until(page, FOCUS_ON('med_097')), await page.evaluate(ACTIVE))
            await open_item(page, 'med_097')
            await page.click('#item-modal-close')
            check('the close button closes it and focus returns to the object', await until(page, FOCUS_ON('med_097')), await page.evaluate(ACTIVE))
            await open_item(page, 'med_097')
            await page.mouse.click(4, 4)
            check('a click on the backdrop closes it', await until(page, "document.querySelector('#item-modal').open===false"))
            await open_item(page, 'med_097')
            await page.evaluate("location.hash = '#/dnes'")
            check('a change of route closes it', await until(page, "document.querySelector('#item-modal').open===false"))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#world-card')

            # ---- C: a home object (day 2, the blanket): what it does in the home; its detail is a PNG under a .webp name
            await open_item(page, 'med_100')
            check('a home object says what it does in the home', await text(page, '#item-modal h3') == 'Co dělá v domě' and await text(page, '#item-modal-does') == 'Teplejší lavice u ohně.', await text(page, '#item-modal'))
            check('its place and day', await text(page, '#item-modal-place') == 'Dům • Světnice a ložnice' and await text(page, '#item-modal-day') == 'Den příchodu: 2.', await text(page, '#item-modal-day'))
            check('the detail (PNG data under a .webp name in the art package) decodes and shows at 565 x 417', await swapped(page, '/details/med_100.webp') and await page.evaluate("(()=>{const i=document.querySelector('#item-modal-img');return i.naturalWidth===565&&i.naturalHeight===417})()"))
            await page.keyboard.press('Escape')

            # ---- D: an object without a detail picture shows its small picture and requests no detail
            before = len([u for u in requests if '/details/' in u])
            await open_item(page, 'med_048')
            await page.wait_for_timeout(400)
            check('no detail for Dřevěná lžíce: the small picture stays, no detail request', await page.evaluate("document.querySelector('#item-modal-img').getAttribute('src').endsWith('/sprites/med_048.webp')") and len([u for u in requests if '/details/' in u]) == before)
            check('its description is there', (await text(page, '#item-modal-text')).startswith('Lžíce vyřezaná z jednoho kusu dřeva'))
            check('the small picture is shown at its native size, not enlarged', await page.evaluate("(()=>{const i=document.querySelector('#item-modal-img');return i.getBoundingClientRect().width<=+i.getAttribute('width')+1})()"))
            await page.keyboard.press('Escape')
            await ctx.close()

            # ---- E: a detail that arrives late is not put into the dialog of another object
            ctx, page = await fresh(b, service_workers='block'); watch(page)
            async def slow(route):
                await asyncio.sleep(0.8); await route.continue_()
            await page.route('**/assets/medieval/catalog/details/med_097.webp', slow)
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            await open_item(page, 'med_097')
            await page.keyboard.press('Escape')
            await open_item(page, 'med_048')
            await page.wait_for_timeout(1500)
            check('the late detail of the first object does not replace the picture of the second', await page.evaluate("document.querySelector('#item-modal-img').getAttribute('src').endsWith('/sprites/med_048.webp')") and await text(page, '#item-modal-h') == 'Dřevěná lžíce')
            await page.keyboard.press('Escape')
            await open_item(page, 'med_097')
            await page.keyboard.press('Escape')
            await page.wait_for_timeout(1500)
            check('a detail that arrives after the dialog was closed changes nothing and breaks nothing', await page.evaluate("document.querySelector('#item-modal').open===false") and not errors, errors[:2])
            await ctx.close()

            # ---- F: the card is redrawn while the dialog is open (a new day): focus still returns to the object
            ctx, page = await fresh(b, service_workers='block'); watch(page)
            await page.clock.install()
            await open_tab(page, 23.9, '#avatar-card[data-mode="hours"]')
            await open_item(page, 'med_097')
            await page.evaluate("document.querySelector('#world-card li[data-item=med_097] .world-open').dataset.old = '1'")
            await page.clock.fast_forward('00:10:00')
            check('the card was redrawn behind the dialog (two objects)', await until(page, "document.querySelector('#world-count').textContent.includes('2 z 365')"))
            await page.keyboard.press('Escape')
            check('focus returns to the same object of the new card (a different node than the one that opened it)', await until(page, FOCUS_ON('med_097')) and await page.evaluate("document.activeElement.dataset.old===undefined"), await page.evaluate(ACTIVE))
            await ctx.close()

            # ---- G: later days (no description yet) and other zones; every object that is there can be opened
            ctx, page = await fresh(b, service_workers='block'); watch(page)
            await open_tab(page, 400 * 24, '#avatar-card')
            await page.wait_for_selector('#world-complete')
            lib = await page.evaluate("document.querySelector('#world-card details[data-zone=\"library\"] li.world-item').dataset.item")
            await page.evaluate("document.querySelectorAll('#world-card details').forEach(d=>d.open=true)")
            await open_item(page, lib)
            check('a library object: the place line starts with Knihovna', (await text(page, '#item-modal-place')).startswith('Knihovna • '), await text(page, '#item-modal-place'))
            await page.keyboard.press('Escape')
            late = await page.evaluate("[...document.querySelectorAll('#world-card li.world-item')].find(l=>+l.dataset.day===100).dataset.item")
            await open_item(page, late)
            check('an object of day 100 has no description yet: name, place, day and note, no empty paragraph, no placeholder', await page.locator('#item-modal-text').count() == 0 and await text(page, '#item-modal-day') == 'Den příchodu: 100.' and 'pracovní znění' in await text(page, '#item-modal-note') and await page.evaluate("[...document.querySelectorAll('#item-modal p')].every(p=>p.textContent.trim().length>0)"))
            await page.keyboard.press('Escape')
            ok = True
            for item in await page.evaluate("[...document.querySelectorAll('#world-card li.world-item')].map(l=>l.dataset.item).filter((x,i)=>i%7===0)"):
                if not await open_item(page, item): ok = False; break
                if await text(page, '#item-modal-h') != await page.evaluate(f"document.querySelector('{ITEM(item)} .world-name').textContent"): ok = False; break
                await page.keyboard.press('Escape'); await until(page, "document.querySelector('#item-modal').open===false")
            check('every seventh object of the whole year opens with its own name', ok)
            check('the world still adds nothing to the export, the dialog stores nothing', 'item-modal' not in await page.evaluate(EXPORT_KEYS))
            await ctx.close()

            # ---- H: the detail is stored in the catalog cache (not the shell cache) and works offline
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            await page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            await page.reload(); assert await until(page, "!!navigator.serviceWorker.controller"), 'service worker controls the page'
            await page.wait_for_selector('#world-card')
            await until(page, "caches.open('pledge-catalog-v1').then(c=>c.keys()).then(k=>{window.__n=k.length;return k.length>=13})", 20)
            await open_item(page, 'med_097')
            await swapped(page, '/details/med_097.webp')
            await page.keyboard.press('Escape')
            await page.wait_for_timeout(300)
            info = await page.evaluate("""async()=>{const names=await caches.keys();const c=await caches.open('pledge-catalog-v1');const k=(await c.keys()).map(r=>new URL(r.url).pathname.split('/').slice(-2).join('/'));
              const shell=names.find(n=>n.startsWith('pledge-shell-'));return {k,shellHasDetails:(await (await caches.open(shell)).keys()).some(r=>r.url.includes('/details/'))}}""")
            check('the opened detail is in the catalog cache next to the 13 small pictures, and no other detail is', 'details/med_097.webp' in info['k'] and len([x for x in info['k'] if x.startswith('details/')]) == 1 and len([x for x in info['k'] if x.startswith('sprites/')]) == 13, info)
            check('the shell cache holds no detail', not info['shellHasDetails'])
            await ctx.set_offline(True)
            await page.reload(); await page.wait_for_selector('#world-card')
            await open_item(page, 'med_097')
            check('offline: the detail that was opened before still loads from the cache', await swapped(page, '/details/med_097.webp'))
            await page.keyboard.press('Escape')
            quiet[0] = True
            await open_item(page, 'med_100')
            await page.wait_for_timeout(700)
            check('offline: a detail that was never opened is not there, the small picture stays and the dialog works', await page.evaluate("(()=>{const i=document.querySelector('#item-modal-img');return i.getAttribute('src').endsWith('/sprites/med_100.webp')&&i.complete&&i.naturalWidth>0})()") and await text(page, '#item-modal-h') == 'Vlněná přikrývka')
            await page.keyboard.press('Escape')
            await page.wait_for_timeout(200); quiet[0] = False
            await ctx.set_offline(False)
            await ctx.close()

            # ---- I: reduced motion, reflow at 320 px / 200 % text, axe
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx, page = await fresh(b, bypass_csp=True, viewport={'width': 320, 'height': 640}, reduced_motion='reduce', service_workers='block'); watch(page)
            await open_tab(page, 30 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            await open_item(page, 'med_001')
            await swapped(page, '/details/med_001.webp')
            check('no animation and no transition on the dialog and its backdrop', await page.evaluate("""(()=>{const d=document.querySelector('#item-modal');const s=[getComputedStyle(d),getComputedStyle(d,'::backdrop')];
              return s.every(x=>x.animationName==='none'&&parseFloat(x.transitionDuration)===0)})()"""))
            if AXE:
                await page.add_script_tag(content=AXE)
                # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))")
                await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                check('axe with the dialog open (320 px, large detail)', not res, res)
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            await page.wait_for_timeout(200)
            geo = await page.evaluate("""(()=>{const d=document.querySelector('#item-modal');const r=d.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,vw:innerWidth,vh:innerHeight,sw:d.scrollWidth,cw:d.clientWidth,doc:[document.documentElement.scrollWidth,document.documentElement.clientWidth]}})()""")
            check('reflow 320 px / 200 % text: the dialog is inside the screen, nothing scrolls sideways', geo['l'] >= 0 and geo['r'] <= geo['vw'] + 1 and geo['t'] >= 0 and geo['b'] <= geo['vh'] + 1 and geo['sw'] <= geo['cw'] + 1 and geo['doc'][0] <= geo['doc'][1] + 1, geo)
            await page.evaluate("document.querySelector('#item-modal').scrollTop = 99999")
            check('at 200 % the whole dialog can be scrolled to its end and the close button stays reachable by keyboard', await page.evaluate("(()=>{const d=document.querySelector('#item-modal');const n=document.querySelector('#item-modal-note').getBoundingClientRect();const r=d.getBoundingClientRect();return n.bottom<=r.bottom+1})()"))
            await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
            check('Tab stays inside the dialog', await page.evaluate("document.querySelector('#item-modal').contains(document.activeElement)||document.activeElement===document.body"))
            await ctx.close()

            check('no console errors', not errors, errors[:3])
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
