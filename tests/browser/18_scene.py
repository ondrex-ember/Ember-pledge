"""Dům (MRD 4.6e, 4.6f) and its card Můj svět (4.6g): the home of the first month on Tělo as a painted picture with the flame inside and the card of the world,
the "never smaller" rule after a lapse, the widening view, the keeper, offline, axe and reflow."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8087/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def until(page, expr, seconds=8):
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
META = """async(key)=>{const d=await import('/src/data/db.js');const db=await d.openDb();const v=await d.getMeta(db,key);db.close();return v}"""
EXPORT_KEYS = """async()=>{const d=await import('/src/data/db.js');const e=await import('/src/data/export.js');const db=await d.openDb();const x=await e.buildExport(db);db.close();return JSON.stringify(x)}"""
async def set_start(page, hours_ago):
    await page.fill('#start-input', await page.evaluate(LOCAL, hours_ago))
    await page.click('#start-save')
async def fresh(b):
    ctx = await b.new_context(); page = await ctx.new_page()
    return ctx, page
async def open_tab(page, hours_ago, wait):
    await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form'); await set_start(page, hours_ago); await page.wait_for_selector(wait)
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8087'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            errors = []
            def watch(page):
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- A: no anchor, no card
            ctx, page = await fresh(b); watch(page)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form')
            check('no anchor: no world card (the home needs a start)', await page.locator('#world-card').count() == 0)
            await ctx.close()

            # ---- B: first hours: the straw bed and the base are there, the next object is announced in hours, other zones are locked
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 5, '#avatar-card[data-mode="hours"]')
            check('hourly mode: one object of 365 (the straw bed of day 1)', await text(page, '#world-count') == 'Ve světě je 1 z 365 předmětů.', await text(page, '#world-card'))
            check('hourly mode: the next object is announced in hours, no "newest" line yet', await text(page, '#world-next') == 'Po 24 hodinách přibude další předmět: Vlněná přikrývka.' and await page.locator('#world-latest').count() == 0, await text(page, '#world-card'))
            check('the house is open with the base, no extras yet', await page.evaluate("[...document.querySelectorAll('#world-base li')].map(l=>l.dataset.base)") == ['bench', 'fireplace', 'table', 'water_stand', 'cup', 'stool', 'door_mat'] and await page.locator('#world-extras').count() == 0 and await page.locator('#world-notes').count() == 0)
            check('the other three zones are one line each: locked, with the days to their first object', await page.evaluate("[...document.querySelectorAll('#world-card p.world-locked')].map(p=>p.textContent)") == ['Knihovna: zatím zamčeno, první předmět přibude za 33 dní.', 'Dílna: zatím zamčeno, první předmět přibude za 29 dní.', 'Zahrada: zatím zamčeno, první předmět přibude za 36 dní.'])
            check('the card says it is a working wording and points to the marker "V obrázku"', 'pracovní znění' in await text(page, '#world-note') and 'V obrázku' in await text(page, '#world-note'))
            check('the card promises nothing is taken away', 'Nic se neodebírá' in await text(page, '#world-lead'))
            check('card follows the safety strip in hourly mode', await page.evaluate("(()=>{const s=document.querySelector('#hours-safety');const c=document.querySelector('#world-card');return !s||(s.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)>0})()"))
            await ctx.close()

            # ---- C: day 3 = after 72 h: four objects, the shelf of the home is an extra
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 72, '#avatar-card')
            check('daily mode: four objects after three days', await text(page, '#world-count') == 'Ve světě je 4 z 365 předmětů.', await text(page, '#world-card'))
            check('newest object is announced as new (the spoon: no home counterpart, so no effect line)', await text(page, '#world-latest') == 'Nově přibylo: Dřevěná lžíce.' and await page.get_attribute('#world-latest', 'data-arrived') == 'true', await text(page, '#world-latest'))
            check('next object and the days to go', await text(page, '#world-next') == 'Další předmět: Lucerna z rohoviny za 1 den.', await text(page, '#world-next'))
            check('the house lists exactly what is there, three of them already in the picture', await page.evaluate("[...document.querySelectorAll('#world-card details[data-zone=\"house\"] li.world-item')].map(l=>l.dataset.item+':'+l.dataset.drawn)") == ['med_097:true', 'med_100:true', 'med_099:true', 'med_048:false'])
            check('the picture marker is text, not only a colour', await page.evaluate("[...document.querySelectorAll('li.world-item[data-drawn=\"true\"] .world-tag')].every(t=>t.textContent==='V obrázku')"))
            check('the shelf of the home (day 4) is an extra of the house, with its day', await page.evaluate("[...document.querySelectorAll('#world-extras li')].map(l=>l.dataset.extra+':'+l.textContent)") == ['wall_shelf:Nástěnná police (den 4)'])
            await page.click('#world-notes summary')
            check('what the objects do in the home: the drawn ones and the extra, in day order', await page.evaluate("[...document.querySelectorAll('#world-notes li')].map(l=>l.dataset.note)") == ['med_100', 'med_099', 'wall_shelf'] and await text(page, '#world-notes li:nth-child(3)') == 'Nástěnná police: První úložný prostor.')
            check('card sits after the needs card', await page.evaluate("(()=>{const n=document.querySelector('#needs-card');const c=document.querySelector('#world-card');return (n.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)>0})()"))
            check('the best progress is remembered locally (3 days)', await page.evaluate(META, 'scene_best_days') == 3, await page.evaluate(META, 'scene_best_days'))
            exported = await page.evaluate(EXPORT_KEYS)
            check('the remembered value is not part of the export', 'scene_best_days' not in exported)
            await ctx.close()

            # ---- D: a lapse takes nothing away
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 20 * 24, '#avatar-card')
            check('20 days: 21 objects, all in the house', await text(page, '#world-count') == 'Ve světě je 21 z 365 předmětů.' and ' '.join((await text(page, '#world-card details[data-zone="house"] summary')).split()) == 'Dům 21 z 170', await text(page, '#world-card'))
            await page.evaluate(PUT, ['relapse_events', [{'id': 'r1', 'occurred_at': await page.evaluate(ISO, 1)}]])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('after a lapse the flame starts again (hourly mode: the hour block is on Dnes, the home on Svět)', await page.locator('#avatar-card[data-mode="hours"]').count() == 1 and await page.locator('#hours-card').count() == 0)
            check('after a lapse the world is as big as before', await text(page, '#world-count') == 'Ve světě je 21 z 365 předmětů.', await text(page, '#world-card'))
            check('after a lapse the list still has every object (21 and the 3 extras)', await page.locator('#world-card li.world-item').count() == 21 and await page.locator('#world-extras li').count() == 3, await page.locator('#world-card li.world-item').count())
            check('the remembered progress is 20 days', await page.evaluate(META, 'scene_best_days') == 20)
            await ctx.close()

            # ---- E: the first month complete
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 13 * 24, '#avatar-card')
            await page.wait_for_selector('svg.scene-stage')
            # the very first paint after saving the start can still show the previous state for a moment, so poll instead of reading once
            check('visual day 14: the grand fireplace replaces the small hearth', await until(page, "document.querySelector('svg.scene-stage [data-layer=\"fireplace\"]')?.getAttribute('href') === 'assets/medieval/objects/fireplace_grand.webp'"))
            await ctx.close()

            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 32 * 24, '#avatar-card')
            check('after 32 days: 33 objects, 25 of them drawn, all six extras of the home, the workshop is open', await text(page, '#world-count') == 'Ve světě je 33 z 365 předmětů.' and await page.locator('#world-card li.world-item[data-drawn="true"]').count() == 25 and await page.locator('#world-extras li').count() == 6 and await page.locator('#world-card details[data-zone="workshop"]').count() == 1 and await page.locator('#world-card p.world-locked').count() == 2, await text(page, '#world-card'))
            check('the next object is announced in days', await text(page, '#world-next') == 'Další předmět: Obvazy z plátna za 1 den.', await text(page, '#world-next'))
            await ctx.close()

            # ---- F: a new day of progress redraws only the home card (clock moved forward)
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 71.9, '#avatar-card')
            check('just before day 3: 3 objects', await text(page, '#world-count') == 'Ve světě je 3 z 365 předmětů.', await text(page, '#world-card'))
            await page.evaluate("document.querySelector('#needs-card').dataset.mark = 'kept'")
            await page.clock.fast_forward('00:10:00')
            await page.wait_for_function("document.querySelector('#world-count') && document.querySelector('#world-count').textContent.includes('4 z 365')", timeout=8000)
            check('a new day adds the next object without reloading the view', await text(page, '#world-latest') == 'Nově přibylo: Dřevěná lžíce.', await text(page, '#world-card'))
            check('only the world card is redrawn, the rest of the view stays as it was', await page.get_attribute('#needs-card', 'data-mark') == 'kept')
            check('the picture moves on to the next day with the card (day 4: the shelf)', await page.get_attribute('svg.scene-stage', 'data-visual-day') == '4' and await page.locator('svg.scene-stage [data-layer="wall_shelf"]').count() == 1 and await page.locator('svg.scene-stage svg.avatar').count() == 1)
            await ctx.close()

            # ---- H: the painted home (4.6f)
            ctx, page = await fresh(b); watch(page)
            requests = []
            page.on('request', lambda r: requests.append(r.url))
            await open_tab(page, 5, '#avatar-card[data-mode="hours"]')
            await page.wait_for_selector('svg.scene-stage')
            layers = lambda: page.evaluate("[...document.querySelectorAll('svg.scene-stage [data-layer]')].map(n=>n.getAttribute('data-layer'))")
            check('day 1: the room, eight objects of the shelter, the keeper, and the flame on the hearth spot', sorted(await layers()) == sorted(['room', 'bed', 'bench', 'water_station', 'water_cup', 'dining_table', 'food_bread', 'food_bowl', 'dining_stool', 'keeper', 'fireplace', 'door_mat', 'fire']) and await page.locator('svg.scene-stage svg.avatar').count() == 1, await layers())
            check('day 1: the picture is a close-up, 4:3', await page.evaluate("(()=>{const v=document.querySelector('svg.scene-stage').viewBox.baseVal;return v.width<1448&&Math.abs(v.width/v.height-4/3)<0.01})()"))
            check('day 1: keeper in linen', await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sit_linen')
            check('the picture has one description and the decorative layers are hidden from assistive technology', 'Domov: zatím jen základní přístřešek' in await page.get_attribute('svg.scene-stage', 'aria-label') and await page.locator('svg.scene-stage > image:not([aria-hidden="true"])').count() == 0)
            check('every image of the picture loads (200, image/webp)', await page.evaluate("Promise.all([...document.querySelectorAll('svg.scene-stage > image')].map(i=>fetch(i.getAttribute('href')).then(r=>r.ok&&r.headers.get('content-type')==='image/webp'))).then(a=>a.length>9&&a.every(Boolean))"))
            check('the flame fits the aperture and is anchored to the calibrated small fireplace', await page.evaluate("(async()=>{const {fireSpot}=await import('/src/domain/scene-art.js');const a=document.querySelector('svg.scene-stage svg.avatar');const f=fireSpot(a.dataset.tier,1,a.dataset.mode);const k=+a.getAttribute('width')/a.viewBox.baseVal.width;return Math.abs(k*+a.getAttribute('data-brazier-w')-f.width)<1&&Math.abs((+a.getAttribute('x')+k*+a.getAttribute('data-foot-x'))-f.at[0])<1&&a.closest('.scene-fire').querySelector('clipPath polygon')!==null})()"))
            await page.wait_for_timeout(300)
            check('only same-origin requests and no failed image request', all(u.startswith(URL) or u.startswith('data:') or 'accounts.google' in u for u in requests), [u for u in requests if not u.startswith(URL)][:3])
            # build 21: everything stands on the floor: contact shadows, the keeper sits on the bench
            check('day 1: a contact shadow under each of the six pieces that stand (bed, bench, table, stool, wash stand, fireplace)', await page.locator('svg.scene-stage > g.scene-shadows > ellipse').count() == 6, await page.locator('svg.scene-stage > g.scene-shadows > ellipse').count())
            check('the shadows lie on the floor by its own projection and are drawn below what stands', await page.evaluate("(()=>{const s=document.querySelector('svg.scene-stage');const g=s.querySelector(':scope > g.scene-shadows');const z=n=>+n.getAttribute('data-z');return g.getAttribute('transform')==='matrix(1 0.55 -1 0.58 735 283)'&&[...s.querySelectorAll(':scope > image[data-layer]')].filter(i=>['bed','bench','dining_table','dining_stool','water_station'].includes(i.dataset.layer)).every(i=>z(i)>z(g))})()"))
            check('the keeper is drawn just over the bench he sits on', await page.evaluate("(()=>{const s=document.querySelector('svg.scene-stage');const z=n=>+n.getAttribute('data-z');return Math.abs(z(s.querySelector('.scene-keeper'))-z(s.querySelector('[data-layer=\"bench\"]'))-1)<1e-9})()"))
            check('no inline styles and the shadow gradient is defined in the picture', await page.locator('svg.scene-stage [style]').count() == 0 and await page.locator('svg.scene-stage defs radialGradient#scene-shadow').count() == 1)
            # a need moves the keeper to its place, once; a reload does not replay it
            await page.check('#need-food')
            assert await until(page, "document.querySelectorAll('svg.scene-stage .scene-keeper').length===1 && document.querySelector('svg.scene-stage .scene-keeper').getAttribute('href').endsWith('/eat.webp')"), 'keeper image swap'
            check('food: the keeper eats at the table; the room was not redrawn', await page.get_attribute('svg.scene-stage', 'data-keeper') == 'eat' and await page.locator('svg.scene-stage .scene-room').count() == 1)
            await page.reload(); await page.wait_for_selector('svg.scene-stage')
            check('after a reload he is still at the table and nothing replays (no spark burst)', await page.get_attribute('svg.scene-stage', 'data-keeper') == 'eat' and await page.locator('svg.avatar .coal-burst').count() == 0 and await page.locator('svg.avatar .coal-lit').count() == 1)
            await page.uncheck('#need-food')
            assert await until(page, "document.querySelector('svg.scene-stage').getAttribute('data-keeper')==='sit_linen'", 8), 'keeper back'
            check('un-ticking sends him back to the fire', await page.locator('svg.scene-stage .scene-keeper').count() == 1)
            await page.check('#need-connection')
            assert await until(page, "document.querySelectorAll('svg.scene-stage .scene-keeper').length===1 && document.querySelector('svg.scene-stage .scene-keeper').getAttribute('href').endsWith('/offer_mug.webp')"), 'keeper image swap (connection)'
            check('connection: he stands on the floor and has a shadow of his own (seven shadows)', await page.locator('svg.scene-stage > g.scene-shadows > ellipse').count() == 7 and await page.locator('svg.scene-stage > g.scene-shadows > ellipse[data-shadow="keeper"]').count() == 1)
            await page.uncheck('#need-connection')
            assert await until(page, "document.querySelector('svg.scene-stage').getAttribute('data-keeper')==='sit_linen'", 8), 'keeper back (connection)'
            check('back at the bench the standing shadow is gone', await page.locator('svg.scene-stage > g.scene-shadows > ellipse').count() == 6)
            await page.check('#need-rest')
            assert await until(page, "document.querySelectorAll('svg.scene-stage .scene-keeper').length===1 && document.querySelector('svg.scene-stage .scene-keeper').getAttribute('href').endsWith('/sleep.webp')"), 'keeper image swap (rest)'
            check('rest: he lies along the right-wall bed (turned), just over it', await page.evaluate("(()=>{const s=document.querySelector('svg.scene-stage');const k=s.querySelector('.scene-keeper');const z=n=>+n.getAttribute('data-z');return /rotate\\(18 /.test(k.getAttribute('transform'))&&!k.getAttribute('transform').includes('scale(-1 1)')&&Math.abs(z(k)-z(s.querySelector('[data-layer=\"bed\"]'))-1)<1e-9})()"))
            await page.uncheck('#need-rest')
            assert await until(page, "document.querySelector('svg.scene-stage').getAttribute('data-keeper')==='sit_linen'", 8), 'keeper back (rest)'
            await ctx.close()

            for hours, day, extra in [(30, 2, None), (12 * 24, 13, None)]:
                ctx, page = await fresh(b); watch(page)
                await open_tab(page, hours, '#avatar-card[data-mode="hours"]' if hours < 48 else '#avatar-card[data-mode="days"]')
                await page.wait_for_selector('#world-card')
                await page.wait_for_selector('svg.scene-stage')
                if day == 2:
                    check('day 2: the woollen blanket lies on the bench (a variant of the bench, same place)', await page.evaluate("document.querySelector('svg.scene-stage [data-layer=\"bench\"]').getAttribute('href').endsWith('bench_blanket.webp')") and await page.locator('svg.scene-stage [data-layer]').count() == 13)
                    check('day 2: card and picture agree (2 objects: the straw bed and the blanket, both drawn)', await text(page, '#world-count') == 'Ve světě je 2 z 365 předmětů.' and await page.locator('#world-card li.world-item[data-drawn="true"]').count() == 2, await text(page, '#world-card'))
                else:
                    check('day 13 (12 days): wooden bed, dining table, vest on the keeper, firewood', await page.evaluate("(()=>{const h=n=>document.querySelector('svg.scene-stage [data-layer=\"'+n+'\"]').getAttribute('href');return h('bed').endsWith('/bed.webp')&&h('dining_table').endsWith('/table.webp')&&h('firewood').endsWith('firewood.webp')})()") and await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sit_vest')
                    check('day 13: the view is wider than on day 1 and still not the whole room', await page.evaluate("(()=>{const v=document.querySelector('svg.scene-stage').viewBox.baseVal;return v.width>937&&v.width<1448})()"))
                await ctx.close()

            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 13 * 24, '#avatar-card')
            await page.wait_for_selector('svg.scene-stage')
            # the very first paint after saving the start can still show the previous state for a moment, so poll instead of reading once
            check('visual day 14: the grand fireplace replaces the small hearth', await until(page, "document.querySelector('svg.scene-stage [data-layer=\"fireplace\"]')?.getAttribute('href') === 'assets/medieval/objects/fireplace_grand.webp'"))
            await ctx.close()

            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 32 * 24, '#avatar-card')
            await page.wait_for_selector('#world-card[data-days="32"]')
            check('day 31+: the whole room, armchair instead of bench and cushion, stone hearth, keeper in the jacket', await page.evaluate("(()=>{const s=document.querySelector('svg.scene-stage');const v=s.viewBox.baseVal;const h=n=>s.querySelector('[data-layer=\"'+n+'\"]');return v.x===0&&v.y===0&&v.width===1448&&v.height===1086&&h('bench').getAttribute('href').endsWith('armchair.webp')&&!h('cushion')&&!!h('hearth_base')&&h('fireplace').getAttribute('href').endsWith('fireplace_grand.webp')&&!!h('shutter_right')})()") and await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sit_jacket')
            check('the flame stands in front of the hearth platform and behind nothing of the room', await page.evaluate("(()=>{const s=document.querySelector('svg.scene-stage');const z=n=>+n.getAttribute('data-z');const hearth=s.querySelector('[data-layer=\"hearth_base\"]');return z(s.querySelector('svg.avatar'))>z(hearth)})()"))
            check('the day line says 32 days', await text(page, '#scene-days') == 'Uplynulo: 32 dní', await text(page, '#scene-days'))
            # offline: the pictures come from the cache
            await page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            await page.reload(); assert await until(page, "!!navigator.serviceWorker.controller"), 'service worker controls the page'
            # the world card below the room warms its own cache after the view; go offline only once that is done
            await page.wait_for_function("caches.open('pledge-catalog-v1').then(c=>c.keys()).then(k=>k.length>=33)", timeout=15000)
            await ctx.set_offline(True)
            await page.reload(); await page.wait_for_selector('svg.scene-stage')
            check('offline: every image of the picture still loads', await page.evaluate("Promise.all([...document.querySelectorAll('svg.scene-stage > image')].map(i=>fetch(i.getAttribute('href')).then(r=>r.ok))).then(a=>a.length>20&&a.every(Boolean))"))
            await ctx.set_offline(False)
            await ctx.close()

            # reduced motion: the picture is the same, the flame frames stand still
            ctx = await b.new_context(reduced_motion='reduce'); page = await ctx.new_page(); watch(page)
            await open_tab(page, 20 * 24, '#avatar-card'); await page.wait_for_selector('#world-count')
            vb0 = await page.evaluate("document.querySelector('.flame-sprite').getAttribute('viewBox')"); await page.wait_for_timeout(600)
            check('reduced motion: the flame frame does not change', vb0 == await page.evaluate("document.querySelector('.flame-sprite').getAttribute('viewBox')"))
            await ctx.close()

            # ---- G: accessibility and reflow
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page(); watch(page)
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.click('#world-notes summary')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% with the world card open', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))")
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                    check('axe ' + label, not res, res)
                await axe('Tělo with the home card (daily mode, list open)')
            await ctx.close()
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page(); watch(page)
            await open_tab(page, 5, '#avatar-card[data-mode="hours"]')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% with the home card in hourly mode', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            if AXE:
                await axe('Tělo with the home card (hourly mode)')
            await ctx.close()
            check('no console errors', not errors, errors[:3])
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
