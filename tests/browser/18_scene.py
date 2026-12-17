"""Dům (MRD 4.6e): the home of the first month on Tělo, the "never smaller" rule after a lapse, axe and reflow."""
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
            check('no anchor: no home card (the home needs a start)', await page.locator('#scene-card').count() == 0)
            await ctx.close()

            # ---- B: first hours: a teaser, no counts
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 5, '#hours-card')
            check('hourly mode: the card shows the first object after 48 hours', await text(page, '#scene-first') == 'Po 48 hodinách přibude první předmět: Polštář.', await text(page, '#scene-card'))
            check('hourly mode: no count and no list yet', await page.locator('#scene-count').count() == 0 and await page.locator('#scene-list').count() == 0)
            check('the card says it is text only and a working wording', 'Zatím jen text' in await text(page, '#scene-note'))
            check('the card promises nothing is taken away', 'Nic se neodebírá' in await text(page, '#scene-lead'))
            check('card follows the safety strip in hourly mode', await page.evaluate("(()=>{const s=document.querySelector('#hours-safety');const c=document.querySelector('#scene-card');return !s||(s.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)>0})()"))
            await ctx.close()

            # ---- C: day 3 = after 72 h: two objects, the newest arrived today
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 72, '#avatar-card')
            check('daily mode: two objects after three days', await text(page, '#scene-count') == 'V domě je 2 z 29 předmětů.', await text(page, '#scene-card'))
            check('newest object is announced as new, with its effect', await text(page, '#scene-latest') == 'Nově přibylo: Nástěnná police. První úložný prostor.' and await page.get_attribute('#scene-latest', 'data-arrived') == 'true', await text(page, '#scene-latest'))
            check('next object and the days to go', await text(page, '#scene-next') == 'Další předmět: Lucerna za 1 den.', await text(page, '#scene-next'))
            await page.click('#scene-list summary')
            check('the list names exactly what is there', await page.evaluate("[...document.querySelectorAll('#scene-list li')].map(l=>l.dataset.item)") == ['pillow', 'wall_shelf'])
            check('card sits after the needs card', await page.evaluate("(()=>{const n=document.querySelector('#needs-card');const c=document.querySelector('#scene-card');return (n.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)>0})()"))
            check('the best progress is remembered locally (3 days)', await page.evaluate(META, 'scene_best_days') == 3, await page.evaluate(META, 'scene_best_days'))
            exported = await page.evaluate(EXPORT_KEYS)
            check('the remembered value is not part of the export', 'scene_best_days' not in exported)
            await ctx.close()

            # ---- D: a lapse takes nothing away
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 20 * 24, '#avatar-card')
            check('20 days: 19 objects', await text(page, '#scene-count') == 'V domě je 19 z 29 předmětů.', await text(page, '#scene-count'))
            await page.evaluate(PUT, ['relapse_events', [{'id': 'r1', 'occurred_at': await page.evaluate(ISO, 1)}]])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#hours-card')
            check('after a lapse the flame starts again (hourly mode)', await page.locator('#hours-card').count() == 1)
            check('after a lapse the home is as big as before', await text(page, '#scene-count') == 'V domě je 19 z 29 předmětů.', await text(page, '#scene-card'))
            check('after a lapse the list still has every object', await page.locator('#scene-list li').count() == 19, await page.locator('#scene-list li').count())
            check('the remembered progress is 20 days', await page.evaluate(META, 'scene_best_days') == 20)
            await ctx.close()

            # ---- E: the first month complete
            ctx, page = await fresh(b); watch(page)
            await open_tab(page, 32 * 24, '#avatar-card')
            check('after 32 days all 29 objects are there', await text(page, '#scene-count') == 'V domě je 29 z 29 předmětů.' and await text(page, '#scene-complete') == 'Dům má všech 29 předmětů prvního měsíce.', await text(page, '#scene-card'))
            check('no "next object" when complete', await page.locator('#scene-next').count() == 0)
            await ctx.close()

            # ---- F: a new day of progress redraws only the home card (clock moved forward)
            ctx, page = await fresh(b); watch(page)
            await page.clock.install()
            await open_tab(page, 71.9, '#avatar-card')
            check('just before day 3: 1 object', await text(page, '#scene-count') == 'V domě je 1 z 29 předmětů.', await text(page, '#scene-card'))
            await page.evaluate("document.querySelector('#needs-card').dataset.mark = 'kept'")
            await page.clock.fast_forward('00:10:00')
            await page.wait_for_function("document.querySelector('#scene-count') && document.querySelector('#scene-count').textContent.includes('2 z 29')", timeout=8000)
            check('a new day adds the next object without reloading the view', await text(page, '#scene-latest') == 'Nově přibylo: Nástěnná police. První úložný prostor.', await text(page, '#scene-card'))
            check('only the home card is redrawn, the rest of the view stays as it was', await page.get_attribute('#needs-card', 'data-mark') == 'kept')
            await ctx.close()

            # ---- G: accessibility and reflow
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page(); watch(page)
            await open_tab(page, 12 * 24, '#avatar-card')
            await page.click('#scene-list summary')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% with the home card open', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))")
                    check('axe ' + label, not res, res)
                await axe('Tělo with the home card (daily mode, list open)')
            await ctx.close()
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page(); watch(page)
            await open_tab(page, 5, '#hours-card')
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
