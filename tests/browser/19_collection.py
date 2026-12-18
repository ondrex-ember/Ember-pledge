"""Sbírka (MRD 4.6g): 365 objects, one for each day. The card on Tělo, the groups, the empty places, a new day in place,
the "never smaller" rule after a lapse, the picture cache of the service worker (own cache, no early download, offline),
axe and reflow."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8088/'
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
OPEN_GROUPS = "[...document.querySelectorAll('#collection-card details.collection-group')].filter(d=>d.open).map(d=>d.dataset.group)"
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8088'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            errors = []
            quiet = [False]  # true while a request is meant to fail (offline test): the browser logs it as a console error
            def watch(page):
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not quiet[0] else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- A: the first 24 hours: no collection card (only the object of day 1 is there, it is no news)
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 5, '#hours-card')
            check('first hours: the home teaser is there, the collection card is not', await page.locator('#scene-card').count() == 1 and await page.locator('#collection-card').count() == 0)
            await ctx.close()

            # ---- B: the second object arrives at 24 h in hourly mode: the card appears after the home card, without a reload
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 23.9, '#hours-card')
            check('23.9 h: no collection card yet', await page.locator('#collection-card').count() == 0)
            await page.clock.fast_forward('00:10:00')
            check('after 24 h the card appears (hourly mode) with two objects', await until(page, "!!document.querySelector('#collection-count')") and await text(page, '#collection-count') == 'Ve sbírce je 2 z 365 předmětů.', await text(page, '#scene-card'))
            check('it follows the home card', await page.evaluate("document.querySelector('#scene-card').nextElementSibling===document.querySelector('#collection-card')"))
            await ctx.close()

            # ---- C: day 3 (72 h): four objects, the group of the newest is open, empty places show only the day
            ctx, page = await fresh(b); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 72, '#avatar-card')
            await page.wait_for_selector('#collection-card')
            check('three days: four objects of 365', await text(page, '#collection-count') == 'Ve sbírce je 4 z 365 předmětů.', await text(page, '#collection-card'))
            check('the newest is announced, with the next one and the days to go', await text(page, '#collection-latest') == 'Nově přibylo: Dřevěná lžíce.' and await page.get_attribute('#collection-latest', 'data-arrived') == 'true' and await text(page, '#collection-next') == 'Další předmět: Lucerna z rohoviny za 1 den.', await text(page, '#collection-card'))
            check('seven groups, only the group of the newest (kitchen and hearth) open', await page.locator('#collection-card details.collection-group').count() == 7 and await page.evaluate(OPEN_GROUPS) == ['hearth'], await page.evaluate(OPEN_GROUPS))
            check('the group line has the count', ' '.join((await text(page, '#collection-card details[data-group="hearth"] summary')).split()) == 'Kuchyň a ohniště 1 z 65', await text(page, '#collection-card details[data-group="hearth"] summary'))
            check('365 places: 4 objects and 361 empty places, the empty ones hidden from assistive technology', await page.locator('#collection-card li.collection-item').count() == 4 and await page.locator('#collection-card li.collection-locked').count() == 361 and await page.locator('#collection-card li.collection-locked:not([aria-hidden="true"])').count() == 0)
            check('an empty place shows only its day (no name, no picture)', await page.evaluate("[...document.querySelectorAll('#collection-card li.collection-locked')].every(l=>/^\\d+$/.test(l.textContent)&&l.children.length===0)"))
            check('the objects of a group are in the order of their days', await page.evaluate("(()=>{const d=[...document.querySelectorAll('#collection-card details[data-group=\"living\"] li')].map(l=>+l.dataset.day);return d.every((x,i)=>i===0||x>d[i-1])&&d[0]===1})()"))
            check('the card sits after the home card', await page.evaluate("document.querySelector('#scene-card').nextElementSibling===document.querySelector('#collection-card')"))
            await page.click('#collection-card details[data-group="living"] summary')
            check('opening a group shows its pictures, with their names as the text next to them (picture = decoration)', await page.locator('#collection-card details[data-group="living"] li.collection-item').count() == 3 and await page.evaluate("[...document.querySelectorAll('#collection-card details[data-group=\"living\"] li.collection-item')].map(l=>l.textContent)") == ['Slamník', 'Vlněná přikrývka', 'Polštář'] and await page.evaluate("[...document.querySelectorAll('#collection-card img')].every(i=>i.alt===''&&i.loading==='lazy')"))
            await page.evaluate("document.querySelectorAll('#collection-card img').forEach(i=>{i.loading='eager'})")
            loaded = await until(page, "(()=>{const a=[...document.querySelectorAll('#collection-card img')];return a.length===4&&a.every(i=>i.complete&&i.naturalWidth>0)})()")
            check('the pictures load (200, image/webp) at their own size', loaded and await page.evaluate("Promise.all([...document.querySelectorAll('#collection-card img')].map(i=>fetch(i.getAttribute('src')).then(r=>r.ok&&r.headers.get('content-type')==='image/webp'&&i.naturalWidth===+i.getAttribute('width')))).then(a=>a.length===4&&a.every(Boolean))"))
            await page.wait_for_timeout(300)
            sprites = {u.split('/')[-1] for u in requests if '/assets/medieval/catalog/' in u}
            check('only pictures of unlocked objects were requested (no early download)', sprites <= {'med_097.webp', 'med_100.webp', 'med_099.webp', 'med_048.webp'} and len(sprites) >= 1, sprites)
            check('the working note is there', 'pracovní znění' in await text(page, '#collection-note'))
            exported = await page.evaluate(EXPORT_KEYS)
            check('the collection adds nothing to the export', 'collection' not in exported and 'sbirka' not in exported.lower() and 'med_097' not in exported)
            await ctx.close()

            # ---- D: a new day redraws only the collection card, keeps the opened groups and opens the group of the newcomer
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 71.9, '#avatar-card')
            await page.wait_for_selector('#collection-card')
            check('just before day 3: three objects, the newest (Polštář) is in the living group', await text(page, '#collection-count') == 'Ve sbírce je 3 z 365 předmětů.' and await page.evaluate(OPEN_GROUPS) == ['living'], await text(page, '#collection-count'))
            await page.evaluate("document.querySelector('#needs-card').dataset.mark = 'kept'")
            await page.clock.fast_forward('00:10:00')
            check('a new day adds the next object', await until(page, "document.querySelector('#collection-count').textContent.includes('4 z 365')") and await text(page, '#collection-latest') == 'Nově přibylo: Dřevěná lžíce.', await text(page, '#collection-card'))
            check('the group opened before stays open and the group of the newcomer opens', sorted(await page.evaluate(OPEN_GROUPS)) == ['hearth', 'living'], await page.evaluate(OPEN_GROUPS))
            check('only the cards are redrawn, the rest of the view stays', await page.get_attribute('#needs-card', 'data-mark') == 'kept')
            await ctx.close()

            # ---- E: a lapse takes nothing away (hourly mode after the lapse still shows the whole collection)
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 20 * 24, '#avatar-card')
            check('20 days: 21 objects', await text(page, '#collection-count') == 'Ve sbírce je 21 z 365 předmětů.', await text(page, '#collection-count'))
            await page.evaluate(PUT, ['relapse_events', [{'id': 'r1', 'occurred_at': await page.evaluate(ISO, 1)}]])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#hours-card')
            check('after a lapse the flame starts again (hourly mode)', await page.locator('#hours-card').count() == 1)
            check('after a lapse the collection is as big as before', await text(page, '#collection-count') == 'Ve sbírce je 21 z 365 předmětů.' and await page.locator('#collection-card li.collection-item').count() == 21, await text(page, '#collection-card'))
            await ctx.close()

            # ---- F: the whole year
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 400 * 24, '#avatar-card')
            await page.wait_for_selector('#collection-complete')
            check('after a year all 365 are there and nothing is next', await text(page, '#collection-complete') == 'Ve sbírce je všech 365 předmětů.' and await page.locator('#collection-next').count() == 0 and await page.locator('#collection-card li.collection-item').count() == 365 and await page.locator('#collection-card li.collection-locked').count() == 0, await page.locator('#collection-card li.collection-item').count())
            check('the groups add up (30 + 65 + 55 + 50 + 65 + 50 + 50)', await page.evaluate("[...document.querySelectorAll('#collection-card details.collection-group')].map(d=>d.querySelectorAll('li').length)") == [30, 65, 55, 50, 65, 50, 50])
            await ctx.close()

            # ---- G: the picture cache of the service worker: its own cache, filled for the unlocked objects, offline
            ctx, page = await fresh(b); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.wait_for_selector('#collection-card')
            await page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            await page.reload(); assert await until(page, "!!navigator.serviceWorker.controller"), 'service worker controls the page'
            await page.wait_for_selector('#collection-card')
            warmed = await until(page, "caches.open('pledge-catalog-v1').then(c=>c.keys()).then(k=>{window.__n=k.length;return k.length>=13})", 20)
            await page.wait_for_timeout(300)
            info = await page.evaluate("""async()=>{const names=await caches.keys();const out={names};const c=await caches.open('pledge-catalog-v1');const k=(await c.keys()).map(r=>new URL(r.url).pathname.split('/').pop());out.catalog=k;
              const shell=names.find(n=>n.startsWith('pledge-shell-'));out.shellHasPictures=(await (await caches.open(shell)).keys()).some(r=>r.url.includes('/assets/medieval/catalog/'));return out}""")
            check('12 days: the 13 unlocked pictures are in the catalog cache, and only those', warmed and len(info['catalog']) == 13 and 'med_097.webp' in info['catalog'], info)
            check('the catalog cache is separate from the shell cache and the shell cache holds no catalog picture', any(n.startswith('pledge-shell-') for n in info['names']) and 'pledge-catalog-v1' in info['names'] and not info['shellHasPictures'], info['names'])
            await ctx.set_offline(True)
            await page.reload(); await page.wait_for_selector('#collection-card')
            await page.evaluate("document.querySelectorAll('#collection-card details.collection-group').forEach(d=>d.open=true)")
            await page.wait_for_timeout(500)
            await page.evaluate("document.querySelectorAll('#collection-card img').forEach(i=>{i.loading='eager'})")
            check('offline: every unlocked picture still loads from the cache', await until(page, "(()=>{const a=[...document.querySelectorAll('#collection-card img')];return a.length===13&&a.every(i=>i.complete&&i.naturalWidth>0)})()", 10), await page.evaluate("[...document.querySelectorAll('#collection-card img')].map(i=>i.complete+':'+i.naturalWidth)"))
            quiet[0] = True
            check('offline: a picture of an object that is not unlocked is not there', await page.evaluate("fetch('assets/medieval/catalog/sprites/med_365.webp').then(r=>r.status===200,()=>false)") is False)
            await page.wait_for_timeout(200); quiet[0] = False
            await ctx.set_offline(False)
            await ctx.close()

            # ---- H: accessibility and reflow
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx, page = await fresh(b, bypass_csp=True, viewport={'width': 320, 'height': 800}); watch(page)
            await open_tab(page, 30 * 24, '#avatar-card')
            await page.wait_for_selector('#collection-card')
            await page.evaluate("document.querySelectorAll('#collection-card details.collection-group').forEach(d=>d.open=true)")
            await page.wait_for_timeout(300)
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% with every group open', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            check('names are not cut off: no name wider than its cell', await page.evaluate("[...document.querySelectorAll('#collection-card .collection-name')].every(n=>n.scrollWidth<=n.clientWidth+1)"))
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))")
                    check('axe ' + label, not res, res)
                await axe('Tělo with the collection card (30 days, every group open)')
            await ctx.close()
            check('no console errors', not errors, errors[:3])
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
