"""Můj svět (MRD 4.6g): 365 objects, one for each day, in four zones. The card on Tělo, the zones (a locked zone is one line),
a new day in place, a zone that opens, the "never smaller" rule after a lapse, the picture cache of the service worker (own
cache, no early download, offline), axe and reflow."""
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
OPEN_ZONES = "[...document.querySelectorAll('#world-card details.world-zone')].filter(d=>d.open).map(d=>d.dataset.zone)"
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8088'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            errors = []
            quiet = [False]  # true while a request is meant to fail (offline test): the browser logs it as a console error
            def watch(page):
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not quiet[0] else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- A: the first hours: the card is there from the first moment, with the object of day 1
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 5, '#avatar-card[data-mode="hours"]')
            check('first hours: one world card, one object, the house open, three zones locked', await page.locator('#world-card').count() == 1 and await text(page, '#world-count') == 'Ve světě je 1 z 365 předmětů.' and await page.evaluate(OPEN_ZONES) == ['house'] and await page.locator('#world-card p.world-locked').count() == 3, await text(page, '#world-card'))
            check('the old cards are gone', await page.locator('#scene-card, #collection-card').count() == 0)
            await ctx.close()

            # ---- B: the second object arrives at 24 h in hourly mode, without a reload
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 23.9, '#avatar-card[data-mode="hours"]')
            check('23.9 h: one object, no "newest" line', await text(page, '#world-count') == 'Ve světě je 1 z 365 předmětů.' and await page.locator('#world-latest').count() == 0)
            await page.clock.fast_forward('00:10:00')
            check('after 24 h the card has two objects and says what the blanket does in the home', await until(page, "document.querySelector('#world-count').textContent.includes('2 z 365')") and await text(page, '#world-latest') == 'Nově přibylo: Vlněná přikrývka. Teplejší lavice u ohně.', await text(page, '#world-card'))
            await ctx.close()

            # ---- C: day 3 (72 h): four objects, only the house is open, the others are locked lines
            ctx, page = await fresh(b); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 72, '#avatar-card')
            await page.wait_for_selector('#world-card')
            check('three days: four objects of 365', await text(page, '#world-count') == 'Ve světě je 4 z 365 předmětů.', await text(page, '#world-card'))
            check('the newest is announced, with the next one and the days to go', await text(page, '#world-latest') == 'Nově přibylo: Dřevěná lžíce.' and await page.get_attribute('#world-latest', 'data-arrived') == 'true' and await text(page, '#world-next') == 'Další předmět: Lucerna z rohoviny za 1 den.')
            check('only the house is a zone with objects; the zone line has the count', await page.locator('#world-card details.world-zone').count() == 1 and ' '.join((await text(page, '#world-card details[data-zone="house"] summary')).split()) == 'Dům 4 z 170', await text(page, '#world-card details[data-zone="house"] summary'))
            check('the other zones are locked lines (no list, no picture, nothing to download early)', await page.evaluate("[...document.querySelectorAll('#world-card p.world-locked')].map(p=>p.dataset.zone)") == ['library', 'workshop', 'garden'] and await page.locator('#world-card p.world-locked img, #world-card p.world-locked li').count() == 0)
            check('the objects of the zone are in the order of their days, the first is the straw bed', await page.evaluate("(()=>{const d=[...document.querySelectorAll('#world-card details[data-zone=\"house\"] li.world-item')].map(l=>+l.dataset.day);return d.length===4&&d.every((x,i)=>i===0||x>d[i-1])&&d[0]===1})()"))
            check('what is in the picture is marked in text: the straw bed, the blanket and the pillow', await page.evaluate("[...document.querySelectorAll('li.world-item')].map(l=>l.textContent)") == ['SlamníkV obrázku', 'Vlněná přikrývkaV obrázku', 'PolštářV obrázku', 'Dřevěná lžíce'])
            check('the card sits after the needs card', await page.evaluate("(()=>{const n=document.querySelector('#needs-card');const c=document.querySelector('#world-card');return (n.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)>0})()"))
            await page.evaluate("document.querySelectorAll('#world-card img').forEach(i=>{i.loading='eager'})")
            loaded = await until(page, "(()=>{const a=[...document.querySelectorAll('#world-card img')];return a.length===4&&a.every(i=>i.complete&&i.naturalWidth>0)})()")
            check('the pictures are decoration (alt empty, lazy) and load (200, image/webp) at their own size', loaded and await page.evaluate("[...document.querySelectorAll('#world-card img')].every(i=>i.alt==='')") and await page.evaluate("Promise.all([...document.querySelectorAll('#world-card img')].map(i=>fetch(i.getAttribute('src')).then(r=>r.ok&&r.headers.get('content-type')==='image/webp'&&i.naturalWidth===+i.getAttribute('width')))).then(a=>a.length===4&&a.every(Boolean))"))
            await page.wait_for_timeout(300)
            sprites = {u.split('/')[-1] for u in requests if '/assets/medieval/catalog/' in u}
            check('only pictures of unlocked objects were requested (no early download)', sprites <= {'med_097.webp', 'med_100.webp', 'med_099.webp', 'med_048.webp'} and len(sprites) >= 1, sprites)
            check('the working note is there', 'pracovní znění' in await text(page, '#world-note'))
            exported = await page.evaluate(EXPORT_KEYS)
            check('the world adds nothing to the export', 'world' not in exported.lower() and 'sbirka' not in exported.lower() and 'med_097' not in exported)
            await ctx.close()

            # ---- D: a new day redraws only the world card; a zone that opens keeps the zones opened before
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 695.9, '#avatar-card')
            await page.wait_for_selector('#world-card')
            check('just before 29 days of progress: 29 objects, only the house is open, the workshop is a locked line', await text(page, '#world-count') == 'Ve světě je 29 z 365 předmětů.' and await page.evaluate(OPEN_ZONES) == ['house'] and await page.locator('#world-card p.world-locked[data-zone="workshop"]').count() == 1, await text(page, '#world-card'))
            await page.evaluate("document.querySelector('#needs-card').dataset.mark = 'kept'")
            await page.clock.fast_forward('00:10:00')
            check('the new day brings the workshop: the card shows 30 objects and the workshop zone', await until(page, "document.querySelector('#world-count').textContent.includes('30 z 365')") and await page.locator('#world-card details.world-zone[data-zone="workshop"]').count() == 1 and await page.locator('#world-card p.world-locked[data-zone="workshop"]').count() == 0, await text(page, '#world-card'))
            check('the zone opened before stays open and the zone of the newcomer opens', sorted(await page.evaluate(OPEN_ZONES)) == ['house', 'workshop'], await page.evaluate(OPEN_ZONES))
            check('only the card is redrawn, the rest of the view stays', await page.get_attribute('#needs-card', 'data-mark') == 'kept')
            await ctx.close()

            # ---- E: a lapse takes nothing away (hourly mode after the lapse still shows the whole world)
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 20 * 24, '#avatar-card')
            check('20 days: 21 objects', await text(page, '#world-count') == 'Ve světě je 21 z 365 předmětů.', await text(page, '#world-count'))
            await page.evaluate(PUT, ['relapse_events', [{'id': 'r1', 'occurred_at': await page.evaluate(ISO, 1)}]])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('after a lapse the flame starts again (hourly mode: the hour block is on Dnes, the home on Svět)', await page.locator('#avatar-card[data-mode="hours"]').count() == 1 and await page.locator('#hours-card').count() == 0)
            check('after a lapse the world is as big as before', await text(page, '#world-count') == 'Ve světě je 21 z 365 předmětů.' and await page.locator('#world-card li.world-item').count() == 21, await text(page, '#world-card'))
            await ctx.close()

            # ---- F: the whole year
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 400 * 24, '#avatar-card')
            await page.wait_for_selector('#world-complete')
            check('after a year all 365 are there and nothing is next', await text(page, '#world-complete') == 'Ve světě je všech 365 předmětů.' and await page.locator('#world-next').count() == 0 and await page.locator('#world-card li.world-item').count() == 365 and await page.locator('#world-card p.world-locked').count() == 0, await page.locator('#world-card li.world-item').count())
            check('the zones add up (170 + 75 + 53 + 67), each says it is complete', await page.evaluate("[...document.querySelectorAll('#world-card details.world-zone')].map(d=>d.querySelectorAll('li.world-item').length)") == [170, 75, 53, 67] and await page.locator('#world-card p.world-zone-next').count() == 4 and await page.evaluate("[...document.querySelectorAll('#world-card p.world-zone-next')].map(p=>p.textContent)") == ['Všech 170 předmětů je tady.', 'Všech 75 předmětů je tady.', 'Všech 53 předmětů je tady.', 'Všech 67 předmětů je tady.'])
            check('the base and the six extras of the house are still listed', await page.locator('#world-base li').count() == 7 and await page.locator('#world-extras li').count() == 6)
            await ctx.close()

            # ---- G: the picture cache of the service worker: its own cache, filled for the unlocked objects, offline
            ctx, page = await fresh(b); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            await page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            await page.reload(); assert await until(page, "!!navigator.serviceWorker.controller"), 'service worker controls the page'
            await page.wait_for_selector('#world-card')
            warmed = await until(page, "caches.open('pledge-catalog-v1').then(c=>c.keys()).then(k=>{window.__n=k.length;return k.length>=13})", 20)
            await page.wait_for_timeout(300)
            info = await page.evaluate("""async()=>{const names=await caches.keys();const out={names};const c=await caches.open('pledge-catalog-v1');const k=(await c.keys()).map(r=>new URL(r.url).pathname.split('/').pop());out.catalog=k;
              const shell=names.find(n=>n.startsWith('pledge-shell-'));out.shellHasPictures=(await (await caches.open(shell)).keys()).some(r=>r.url.includes('/assets/medieval/catalog/'));return out}""")
            check('12 days: the 13 unlocked pictures are in the catalog cache, and only those', warmed and len(info['catalog']) == 13 and 'med_097.webp' in info['catalog'], info)
            check('the catalog cache is separate from the shell cache and the shell cache holds no catalog picture', any(n.startswith('pledge-shell-') for n in info['names']) and 'pledge-catalog-v1' in info['names'] and not info['shellHasPictures'], info['names'])
            await ctx.set_offline(True)
            await page.reload(); await page.wait_for_selector('#world-card')
            await page.evaluate("document.querySelectorAll('#world-card details.world-zone').forEach(d=>d.open=true)")
            await page.wait_for_timeout(500)
            await page.evaluate("document.querySelectorAll('#world-card img').forEach(i=>{i.loading='eager'})")
            check('offline: every unlocked picture still loads from the cache', await until(page, "(()=>{const a=[...document.querySelectorAll('#world-card img')];return a.length===13&&a.every(i=>i.complete&&i.naturalWidth>0)})()", 10), await page.evaluate("[...document.querySelectorAll('#world-card img')].map(i=>i.complete+':'+i.naturalWidth)"))
            quiet[0] = True
            check('offline: a picture of an object that is not unlocked is not there', await page.evaluate("fetch('assets/medieval/catalog/sprites/med_365.webp').then(r=>r.status===200,()=>false)") is False)
            await page.wait_for_timeout(200); quiet[0] = False
            await ctx.set_offline(False)
            await ctx.close()

            # ---- H: accessibility and reflow
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx, page = await fresh(b, bypass_csp=True, viewport={'width': 320, 'height': 800}); watch(page)
            await open_tab(page, 30 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card')
            await page.evaluate("document.querySelectorAll('#world-card details').forEach(d=>d.open=true)")
            await page.wait_for_timeout(300)
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% with every zone open', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            check('names are not cut off: no name wider than its cell', await page.evaluate("[...document.querySelectorAll('#world-card .world-name')].every(n=>n.scrollWidth<=n.clientWidth+1)"))
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))")
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                    check('axe ' + label, not res, res)
                await axe('Tělo with the world card (30 days, every zone open)')
            await ctx.close()
            check('no console errors', not errors, errors[:3])
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
