"""Pokrok (MRD 12.39, build 32): Milníky (the big number of confirmed days with the next milestone, the timeline with the latest five and
"Zobrazit všechny", links to Tělo and Úspora), Tělo (rows that open in place, the disclaimer always visible, "Zdroje a metodika") and
Úspora (the amount of the last 30 days first, then the chart, then the add card; a long amount still fits). Both themes under axe with the
rows open; no horizontal scroll at 320 px; no style attributes; nothing is stored by merely looking."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8127/'
fails = []
THEME = 'dark'
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
async def axe(page, label):
    if AXE is None: return
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.removeAttribute('style')})()")
    check(f'axe [{THEME}] ' + label, not res, res)
async def new_page(b, width=390):
    ctx = await b.new_context(service_workers='block', viewport={'width': width, 'height': 844}); page = await ctx.new_page()
    await ctx.add_init_script(f"try {{ localStorage.setItem('ember.theme','{THEME}') }} catch (e) {{}}")
    if AXE is not None: await ctx.add_init_script(AXE)  # injected by the browser, so the page keeps its strict CSP
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
    return ctx, page, errors
# Twelve confirmed days in a row, ending yesterday: twelve milestones (days 1-12), the next one is day 13.
SEED_DAYS = """(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
  for(let n=1;n<=12;n++) await d.saveCheckin(c,{id:'c'+n,date:s.addDays(t,-n),abstinent:true,mood:4,symptoms:[]});
  c.close();})()"""
# Preset drinks and one log entry per given age in days (the first preset; `big` makes one entry with a huge price).
SEED_BAR = """(async(o)=>{const d=await import('/src/data/db.js');const b=await import('/src/domain/bar.js');const c=await d.openDb();const id=()=>crypto.randomUUID();
  const drinks=b.presetDrinks(id); for(const x of drinks) await d.putRecord(c,'bar_drinks',x);
  for(const days of o.days){const e=b.buildLogEntry({drink:drinks[0],now:new Date(Date.now()-days*86400e3),newId:id});await d.putRecord(c,'bar_consumption_log',e);}
  if(o.big){const e=b.buildLogEntry({drink:{...drinks[0],price:o.big},now:new Date(),newId:id});await d.putRecord(c,'bar_consumption_log',e);}
  c.close();})"""
COUNT = """async(store)=>{const d=await import('/src/data/db.js');const db=await d.openDb();const r=await d.getAll(db,store);db.close();return r.length}"""
TOP = "(sel)=>document.querySelector(sel).getBoundingClientRect().top"
NO_SCROLL = "()=>document.documentElement.scrollWidth<=window.innerWidth"
THIRTY = "()=>{const i=[...document.querySelectorAll('#bar-money .stat-item')].find(i=>i.querySelector('.stat-label').textContent==='30 dní');return i.querySelector('.stat-number').textContent}"
YEAR = "()=>{const i=[...document.querySelectorAll('#bar-stats .stat-item')].find(i=>i.querySelector('.stat-label').textContent==='365 dní');return i.querySelector('.stat-number').textContent}"
async def main():
    global THEME
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8127'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            for THEME in ('dark', 'light'):
                # ---------------- Milníky
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED_DAYS)
                await page.goto(URL + '#/pokrok/milniky'); await page.reload(); await page.wait_for_selector('#milestone-hero'); await page.wait_for_selector('#unlocked-list')
                check('Milníky: the page and the tab are called Milníky', 'Milníky' in await page.title() and await text(page, 'main h2') == 'Milníky' and await text(page, '.shell-subnav a[aria-current=page]') == 'Milníky', await page.title())
                check('the hero holds the number of confirmed days and its label', await text(page, '#milestone-confirmed-number') == '12' and await text(page, '#milestone-confirmed-label') == 'potvrzených dní', await text(page, '#milestone-hero'))
                nxt = await text(page, '#next-list')
                check('the next milestone is in the hero', await page.locator('#milestone-hero #next-list').count() == 1 and '13. potvrzený den (ještě 1 den)' in nxt and 'Další milník' in await text(page, '#milestone-hero'), nxt)
                total = await page.locator('#unlocked-list li').count()
                visible = await page.locator('#unlocked-list li:not([hidden])').count()
                check('twelve milestones, the latest five are shown', total == 12 and visible == 5, (total, visible))
                check('the timeline is a list with a dot and a date for each milestone', await page.locator('#unlocked-list li .timeline-dot').count() == 12 and all(' 20' in x for x in await page.evaluate("[...document.querySelectorAll('#unlocked-list li .timeline-text .muted')].map(e=>e.textContent)")))
                check('milestones unlocked together stay in catalog order, newest (highest) first', await page.evaluate("[...document.querySelectorAll('#unlocked-list li')].map(li=>li.dataset.id)") == ['days-%d' % n for n in range(12, 0, -1)])
                check('the toggle says how many there are and starts closed', await text(page, '#unlocked-toggle') == 'Zobrazit všechny (12)' and await page.get_attribute('#unlocked-toggle', 'aria-expanded') == 'false')
                await page.click('#unlocked-toggle')
                check('show all: every milestone is visible, the toggle offers fewer', await page.locator('#unlocked-list li:not([hidden])').count() == 12 and await text(page, '#unlocked-toggle') == 'Zobrazit méně' and await page.get_attribute('#unlocked-toggle', 'aria-expanded') == 'true')
                await axe(page, 'Milníky, timeline expanded')
                await page.click('#unlocked-toggle')
                check('show fewer: back to five', await page.locator('#unlocked-list li:not([hidden])').count() == 5)
                check('the rules stay visible', await page.locator('details.card summary:has-text("Jak se milníky odemykají")').count() == 1)
                check('links to Tělo and Úspora', await page.get_attribute('#milestone-link-body', 'href') == '#/pokrok/telo' and await page.get_attribute('#milestone-link-savings', 'href') == '#/pokrok/uspora')
                await axe(page, 'Milníky')
                await page.click('#milestone-link-body'); await page.wait_for_selector('#body-systems')
                check('the Tělo link opens Tělo', await text(page, '.shell-subnav a[aria-current=page]') == 'Tělo')
                await page.go_back(); await page.wait_for_selector('#milestone-hero')
                await page.click('#milestone-link-savings'); await page.wait_for_selector('#bar-hero')
                check('the Úspora link opens Úspora', await text(page, '.shell-subnav a[aria-current=page]') == 'Úspora')
                await page.goto(URL + '#/pokrok/milniky'); await page.wait_for_selector('#milestone-hero')
                check('Milníky: no style attributes, no console errors', await page.locator('[style]').count() == 0 and not errors, errors[:3])
                await ctx.close()

                # ---------------- Milníky at 320 px, empty: no horizontal scroll, the hero says 0
                ctx, page, errors = await new_page(b, 320)
                await page.goto(URL + '#/pokrok/milniky'); await page.wait_for_selector('#milestone-hero')
                check('empty Milníky: zero days, no timeline, no toggle, no horizontal scroll at 320 px', await text(page, '#milestone-confirmed-number') == '0' and await page.locator('#unlocked-none').count() == 1 and await page.locator('#unlocked-toggle').count() == 0 and await page.evaluate(NO_SCROLL))
                await ctx.close()

                # ---------------- Tělo
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED_DAYS)
                await page.goto(URL + '#/pokrok/telo'); await page.reload(); await page.wait_for_selector('#body-systems')
                check('Tělo: heading and subtitle', await text(page, '#body-systems .body-heading') == 'Co se v těle mění' and await text(page, '#body-subtitle') == 'Obecné informace, nikoli diagnóza')
                check('five rows plus the sources row, all closed', await page.locator('.body-system.body-row').count() == 5 and await page.locator('.body-row').count() == 6 and await page.locator('.body-row[open]').count() == 0)
                check('row names unchanged', await page.evaluate("[...document.querySelectorAll('.body-system h3')].map(h=>h.textContent)") == ['Játra', 'Mozek', 'Srdce a tlak', 'Střeva', 'Spánek'])
                check('each closed row names its period', all(x for x in await page.evaluate("[...document.querySelectorAll('.body-system > summary .body-row-stage')].map(e=>e.textContent.trim())")))
                check('the disclaimer is visible and above the first row', await page.locator('#body-disclaimer').is_visible() and await page.evaluate(TOP, '#body-disclaimer') < await page.evaluate(TOP, '#body-liver'))
                check('the text of a closed row is not visible', not await page.locator('#body-liver .body-text').is_visible())
                await page.click('#body-liver > summary')
                check('a click opens the row in place (same route)', await page.get_attribute('#body-liver', 'open') is not None and await page.locator('#body-liver .body-text').is_visible() and page.url.endswith('#/pokrok/telo'))
                check('an open row keeps the evidence line and the sources', 'Podložení:' in await text(page, '#body-liver') and await page.locator('#body-liver details summary').count() == 1)
                check('the disclaimer stays visible with a row open', await page.locator('#body-disclaimer').is_visible())
                await page.focus('#body-brain > summary'); await page.keyboard.press('Enter')
                check('the keyboard opens a row (Enter on the summary)', await page.get_attribute('#body-brain', 'open') is not None)
                await page.keyboard.press('Enter')
                check('and closes it again', await page.get_attribute('#body-brain', 'open') is None)
                await page.click('#body-sources > summary')
                refs = await page.evaluate("import('/src/domain/body.js').then(m=>Object.values(m.REFERENCES).map(r=>r.fullText))")
                items = await page.locator('#body-reference-list li').count()
                marked = await page.evaluate("[...document.querySelectorAll('#body-reference-list li')].filter(li=>li.textContent.includes('prověřeno jen podle souhrnu')).length")
                check('the sources row lists every reference, abstract-only ones marked', items == len(refs) and marked == len([r for r in refs if not r]), (items, marked, len(refs)))
                check('every reference is a doi.org link that opens safely', await page.evaluate("[...document.querySelectorAll('#body-reference-list a')].every(a=>a.href.startsWith('https://doi.org/')&&a.rel.includes('noopener'))"))
                check('the legend lists the four levels of evidence', await page.locator('#body-evidence-legend li').count() == 4)
                check('the method note is there and makes no claim about the body', 'neříkají, co se děje v tvém těle' in await text(page, '#body-method') and 'Pracovní znění' in await text(page, '#body-sources'))
                await page.evaluate("document.querySelectorAll('details.body-row').forEach(d=>d.open=true)")
                check('no percentages anywhere in the open rows', '%' not in await text(page, '#body-systems-content'))
                check('Tělo: no style attributes, no console errors', await page.locator('[style]').count() == 0 and not errors, errors[:3])
                await axe(page, 'Tělo, every row open')
                await page.evaluate("document.querySelectorAll('details.body-row').forEach(d=>d.open=false)")
                await axe(page, 'Tělo, rows closed')
                await ctx.close()
                ctx, page, errors = await new_page(b, 320)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED_DAYS)
                await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
                await page.evaluate("document.querySelectorAll('details.body-row').forEach(d=>d.open=true)")
                check('Tělo at 320 px with every row open: no horizontal scroll', await page.evaluate(NO_SCROLL))
                await ctx.close()

                # ---------------- Tělo in the first 48 hours: the note replaces the rows, the disclaimer stays
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
                await page.evaluate("(async()=>{const d=await import('/src/data/db.js');const t=await import('/src/domain/today.js');const c=await d.openDb();const now=Date.now();await d.saveProfile(c,t.profileWithAbstinenceStart(await d.getProfile(c),now-10*3600e3,now));c.close();})()")
                await page.goto(URL + '#/pokrok/telo'); await page.reload(); await page.wait_for_selector('#body-systems-note')
                check('first 48 hours: no rows, the note and the disclaimer', await page.locator('.body-row').count() == 0 and await page.locator('#body-disclaimer').is_visible() and await page.locator('#body-systems-hours-link').count() == 1)
                await ctx.close()

                # ---------------- Úspora, empty
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/pokrok/uspora'); await page.wait_for_selector('#bar-hero')
                check('Úspora: the page is called Virtuální úspora', 'Virtuální úspora' in await page.title() and await text(page, 'main h2') == 'Virtuální úspora', await page.title())
                check('empty: the hero shows zero crowns and zero portions, the presets are offered', '0' in await text(page, '#bar-hero-money') and 'Kč' in await text(page, '#bar-hero-money') and await text(page, '#bar-hero-portions') == '0 virtuálních porcí' and await page.locator('#bar-presets').count() == 1 and await page.locator('#bar-add').count() == 0)
                check('the hero says it is the last 30 days and that it is not a verified saving', '30 dní' in await text(page, '#bar-hero-h') and 'není ověřenou úsporou' in await text(page, '#bar-hero-note'))
                await axe(page, 'Úspora, empty')
                await ctx.close()

                # ---------------- Úspora with entries: the last 30 days, the order of the cards, a long amount
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
                await page.evaluate(SEED_BAR + "({days:[0.05,0.05,2,5,40]})")
                await page.goto(URL + '#/pokrok/uspora'); await page.reload(); await page.wait_for_selector('#bar-add')
                check('the hero counts only the last 30 days (4 of 5 entries)', await text(page, '#bar-hero-portions') == '4 virtuální porce', await text(page, '#bar-hero-portions'))
                check('the hero equals the 30-day tile of the money grid', await text(page, '#bar-hero-money') == await page.evaluate(THIRTY), (await text(page, '#bar-hero-money'), await page.evaluate(THIRTY)))
                check('the 365-day tile still counts all five', await page.evaluate(YEAR) == '5')
                check('order: hero, chart, add card, period grids', await page.evaluate(TOP, '#bar-hero') < await page.evaluate(TOP, '.chart') < await page.evaluate(TOP, '#bar-add-card') < await page.evaluate(TOP, '#bar-stats'))
                check('the drink tiles are kept (a radio group) with the big add button', await page.locator('.beer-selector[role=radiogroup] button[role=radio]').count() >= 2 and await text(page, '#bar-add') == 'Přidat porci (virtuálně)')
                before = await text(page, '#bar-hero-money')
                await page.click('#bar-add')
                await page.wait_for_selector('#bar-message:has-text("Přidáno")')
                check('adding a portion moves the hero at once', await text(page, '#bar-hero-portions') == '5 virtuálních porcí' and await text(page, '#bar-hero-money') != before)
                await page.click('#bar-undo'); await page.wait_for_selector('#bar-message:has-text("vrácen")')
                check('undo moves it back', await text(page, '#bar-hero-portions') == '4 virtuální porce' and await text(page, '#bar-hero-money') == before, (await text(page, '#bar-hero-portions'), await text(page, '#bar-hero-money'), before))
                check('the intro sits with the add card', 'motivační přepočet' in await text(page, '#bar-add-card'))
                check('Úspora: no style attributes, no console errors', await page.locator('[style]').count() == 0 and not errors, errors[:3])
                await axe(page, 'Úspora')
                await ctx.close()

                # A large amount gets a smaller size so that it fits the hero at 320 px (the period grids below are the existing ones).
                ctx, page, errors = await new_page(b, 320)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
                await page.evaluate(SEED_BAR + "({days:[0.05], big:1234.5})")
                await page.goto(URL + '#/pokrok/uspora'); await page.reload(); await page.wait_for_selector('#bar-add')
                check('a large amount gets the medium size and the page does not scroll sideways at 320 px', await page.get_attribute('#bar-hero-money', 'data-size') == 'm' and await page.evaluate(NO_SCROLL), (await text(page, '#bar-hero-money'), await page.get_attribute('#bar-hero-money', 'data-size')))
                await axe(page, 'Úspora, large amount at 320 px')
                await ctx.close()
                ctx, page, errors = await new_page(b, 320)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
                await page.evaluate(SEED_BAR + "({days:[0.05], big:1234567.5})")
                await page.goto(URL + '#/pokrok/uspora'); await page.reload(); await page.wait_for_selector('#bar-add')
                check('an extreme amount gets the small size and still fits inside the hero', await page.get_attribute('#bar-hero-money', 'data-size') == 's' and await page.evaluate("()=>{const h=document.querySelector('#bar-hero'),m=document.querySelector('#bar-hero-money');return m.scrollWidth<=h.clientWidth}"), await text(page, '#bar-hero-money'))
                await ctx.close()

                # ---------------- nothing is stored by merely looking
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/pokrok/uspora'); await page.wait_for_selector('#bar-hero')
                n1 = await page.evaluate(COUNT, 'bar_consumption_log')
                await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems'); await page.click('#body-liver > summary')
                await page.goto(URL + '#/pokrok/milniky'); await page.wait_for_selector('#milestone-hero')
                check('looking stores nothing', n1 == 0 and await page.evaluate(COUNT, 'bar_consumption_log') == 0 and await page.evaluate(COUNT, 'daily_checkins') == 0)
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
