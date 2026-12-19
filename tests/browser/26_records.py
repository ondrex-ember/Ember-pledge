"""Záznamy (MRD 12.38, build 31): Kalendář (month grid with a shape and a text for every day, the form under the grid, the
Včerejší záznam link), Chutě (start or return, retro entry, statistics, help), Pocity (the moment form open, the hourly history
moved from Historie, works without an anchor) and the restyled running craving (#/chut: back chevron, big time, intensity as
segments, two ways out). Both themes under axe; nothing is stored by merely looking."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8126/'
fails = []
THEME = 'dark'
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def until(fn, seconds=4):
    # polling in Python: the page runs under its own CSP, which forbids wait_for_function(string)
    end = time.time() + seconds
    while time.time() < end:
        if await fn(): return True
        await asyncio.sleep(0.1)
    return False
ALL = """async(store)=>{const d=await import('/src/data/db.js');const db=await d.openDb();const r=await d.getAll(db,store);db.close();return r}"""
DAYS = """(async()=>{const s=await import('/src/domain/streak.js');const t=s.localDate(new Date());const [y,m,d]=t.split('-').map(Number);
  return {today:t, day:d, month:t.slice(0,7), last:new Date(y,m,0).getDate(), d1:s.addDays(t,-1), d2:s.addDays(t,-2), d3:s.addDays(t,-3), d4:s.addDays(t,-4)}})()"""
SEED = """(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
  await d.saveCheckin(c,{id:'a',date:s.addDays(t,-3),abstinent:true,mood:4,symptoms:[],notes:'klidný večer'});
  await d.saveCheckin(c,{id:'b',date:s.addDays(t,-2),abstinent:false,mood:null,symptoms:[]});
  c.close();})()"""
AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
async def axe(page, label):
    if AXE is None: return
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; ')))")
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.removeAttribute('style')})()")
    check(f'axe [{THEME}] ' + label, not res, res)
async def new_page(b, width=390):
    ctx = await b.new_context(service_workers='block', viewport={'width': width, 'height': 844}); page = await ctx.new_page()
    await ctx.add_init_script(f"try {{ localStorage.setItem('ember.theme','{THEME}') }} catch (e) {{}}")
    if AXE is not None: await ctx.add_init_script(AXE)  # injected by the browser, so the page keeps its strict CSP
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
    return ctx, page, errors
async def main():
    global THEME
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8126'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            for THEME in ('dark', 'light'):
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED)
                dd = await page.evaluate(DAYS)
                inm = lambda date: date.startswith(dd['month'])

                # ---------------- Kalendář
                await page.goto(URL + '#/zaznamy'); await page.reload(); await page.wait_for_selector('#cal-grid')
                subs = await page.evaluate("[...document.querySelectorAll('.shell-subnav a')].map(a => a.textContent.trim())")
                check('Kalendář: sub-navigation Kalendář, Chutě, Pocity with Kalendář current', subs == ['Kalendář', 'Chutě', 'Pocity'] and await page.evaluate("document.querySelector('.shell-subnav a[aria-current=page]').textContent.trim()") == 'Kalendář', subs)
                check('Kalendář: the title of the page and the heading', await page.evaluate("document.querySelector('#view h2').textContent.trim()") == 'Kalendář' and 'Kalendář' in await page.title(), await page.title())
                heads = await page.evaluate("[...document.querySelectorAll('#cal-grid thead th')].map(th => [th.getAttribute('scope'), th.getAttribute('abbr')])")
                check('grid is a table with seven column headers, Monday first, long names in abbr', len(heads) == 7 and all(h[0] == 'col' for h in heads) and heads[0][1] == 'pondělí' and heads[6][1] == 'neděle', heads)
                check('grid has a caption with the month for screen readers', len((await page.evaluate("document.querySelector('#cal-grid caption').textContent")).strip()) > 4)
                cells = await page.evaluate("[...document.querySelectorAll('#cal-grid tbody tr')].map(tr => tr.children.length)")
                check('every week has seven cells', len(cells) >= 4 and all(n == 7 for n in cells), cells)
                days = await page.locator('#cal-grid .cal-num').count()
                check('one cell for each day of the month', days == dd['last'], (days, dd['last']))
                buttons = await page.locator('#cal-grid button.cal-day').count()
                check('every past day is a button, today and the future are not', buttons == dd['day'] - 1, (buttons, dd['day']))
                check('today: a ring, state "open", not a button, the text says it is still open', await page.locator('#cal-grid .cal-today[data-status=open]').count() == 1 and await page.locator('#cal-grid button.cal-today[data-status=open]').count() == 0 and 'zatím otevřený' in await page.evaluate("document.querySelector('#cal-grid .cal-today').textContent"))
                check('future days are plain cells with their own state', await page.locator('#cal-grid span.cal-day[data-status=future]').count() == dd['last'] - dd['day'])
                for date, status, word in ((dd['d3'], 'confirmed', 'Bez alkoholu'), (dd['d2'], 'lapse', 'Neabstinentní den')):
                    if not inm(date): continue
                    cell = page.locator(f'#cal-grid button[data-day="{date}"]')
                    check(f'{date}: state {status} as a shape (data-status) and as text for screen readers', await cell.get_attribute('data-status') == status and word in await cell.evaluate('e => e.textContent') and await cell.locator(f'.cal-mark[data-status={status}]').count() == 1)
                check('the marks are never the only carrier: every button has a readable name with its date', await page.evaluate("[...document.querySelectorAll('#cal-grid button')].every(b => b.querySelector('.sr-only') && b.querySelector('.sr-only').textContent.includes(':'))"))
                check('legend lists the four states', await page.locator('.cal-legend li').count() == 4)
                check('the hourly history is no longer on Kalendář', await page.locator('#history-hours').count() == 0)
                check('the list of the days below the grid is still there with the filter and the counts', await page.locator('.day-row').count() == dd['day'] and await page.locator('#history-filter').count() == 1 and 'Za měsíc' in await text(page, '#history-counts'))

                # a day opens the form right under the grid; the same form as before
                if inm(dd['d3']):
                    await page.click(f'#cal-grid button[data-day="{dd["d3"]}"]'); await page.wait_for_selector('#history-body form')
                    order = await page.evaluate("(() => { const kids = [...document.querySelector('#history-body').children]; const at = (s) => kids.findIndex(k => k.matches(s) || k.querySelector(s)); return [at('#cal-grid'), at('form'), at('#history-counts')] })()")
                    check('the form sits under the grid and above the list', order[0] < order[1] < order[2], order)
                    check('the open day is marked (aria-pressed) and the form is pre-filled', await page.get_attribute(f'#cal-grid button[data-day="{dd["d3"]}"]', 'aria-pressed') == 'true' and await page.evaluate("document.querySelector('input[value=yes]').checked"))
                    await page.click('text=Zavřít'); await page.locator('#history-body form').wait_for(state='detached')
                    check('closing the form clears the mark', await page.get_attribute(f'#cal-grid button[data-day="{dd["d3"]}"]', 'aria-pressed') == 'false')
                    await page.focus(f'#cal-grid button[data-day="{dd["d3"]}"]'); await page.keyboard.press('Enter'); await page.wait_for_selector('#history-body form')
                    check('a day opens with the keyboard (Enter on the focused cell)', await page.locator('#history-body form').count() == 1)
                    await axe(page, 'Kalendář with the day form')
                    await page.click('text=Zavřít'); await page.locator('#history-body form').wait_for(state='detached')

                # Včerejší záznam: only while yesterday waits, and it leads to Dnes
                check('"Včerejší záznam" is offered while yesterday has no record, and goes to Dnes', await page.locator('#history-yesterday').count() == 1 and await page.get_attribute('#history-yesterday', 'href') == '#/dnes')
                await axe(page, 'Kalendář')
                await page.click('#history-yesterday'); await page.wait_for_selector('#streak-days')
                check('the link opens Dnes (where yesterday is answered with one tap)', page.url.endswith('#/dnes'))
                if inm(dd['d1']):
                    await page.goto(URL + '#/zaznamy'); await page.wait_for_selector('#cal-grid')
                    await page.click(f'#cal-grid button[data-day="{dd["d1"]}"]'); await page.wait_for_selector('#history-body form')
                    check('back-fill form for an unrecorded day starts unanswered', await page.evaluate("document.querySelectorAll('input[name=abstinent]:checked').length") == 0)
                    await page.check('input[name=abstinent][value=yes]'); await page.click('button[type=submit]')
                    await page.wait_for_selector("#history-message:has-text('Uloženo.')")
                    check('the cell turns confirmed and the link to Dnes is gone', await page.get_attribute(f'#cal-grid button[data-day="{dd["d1"]}"]', 'data-status') == 'confirmed' and await page.locator('#history-yesterday').count() == 0)
                # month navigation
                check('next month is disabled in the current month', await page.is_disabled('#history-next'))
                label_now = await text(page, '#history-month')
                await page.click('#history-prev')
                async def moved(): return (await text(page, '#history-month')) != label_now
                await until(moved)
                prev_days = await page.locator('#cal-grid .cal-num').count()
                check('the previous month: its own grid, no ring for today, next month enabled', 28 <= prev_days <= 31 and await page.locator('#cal-grid .cal-today').count() == 0 and not await page.is_disabled('#history-next'), prev_days)
                check('every day of the previous month is a button', await page.locator('#cal-grid button.cal-day').count() == prev_days)
                await page.click('#history-next')
                async def back(): return (await text(page, '#history-month')) == label_now
                await until(back)
                check('and back in this month', await page.locator('#cal-grid .cal-today').count() == 1)
                check('Kalendář: no console errors, no style attributes', not errors and await page.locator('[style]').count() == 0, errors[:3])

                # ---------------- Pocity (no anchor yet)
                await page.click('.shell-subnav a[href="#/zaznamy/pocity"]'); await page.wait_for_selector('#moment-form')
                check('Pocity: the moment card is open by default and Pocity is the current sub-tab', await page.evaluate("document.querySelector('#moment-card').open") and await page.evaluate("document.querySelector('.shell-subnav a[aria-current=page]').textContent.trim()") == 'Pocity')
                check('Pocity without an anchor: no hourly run, the empty text points at the form above', 'Zatím tu nic není' in await text(page, '#history-hours-empty'), await page.locator('#history-hours').count())
                await axe(page, 'Pocity (empty)')
                await page.select_option('#moment-mood', '4'); await page.fill('#moment-symptom', 'únava'); await page.click('#moment-save')
                await page.wait_for_selector("#moment-message:has-text('Zápis uložen.')")
                await page.wait_for_selector('#history-loose li')
                check('a feeling is saved without an anchor, listed as outside a run, and the form keeps its confirmation', await page.locator('#history-loose li').count() == 1 and 'nálada 4/5' in await text(page, '#history-loose') and 'Zápis uložen.' in await text(page, '#moment-message'))
                await axe(page, 'Pocity (one entry)')
                rows = await page.evaluate(ALL, 'body_moments')
                check('exactly one moment stored', len(rows) == 1, rows)
                await page.click('#history-loose button'); await page.wait_for_selector("#feelings-message:has-text('Zápis smazán.')")
                check('delete removes the entry and says so', await page.locator('#history-loose').count() == 0 and len(await page.evaluate(ALL, 'body_moments')) == 0)
                check('Pocity: no console errors', not errors, errors[:3])

                # ---------------- Chutě
                await page.click('.shell-subnav a[href="#/zaznamy/chute"]'); await page.wait_for_selector('#craving-start-card')
                check('Chutě: the start card, the retro card, the statistics and the help link', await page.locator('#craving-start').count() == 1 and await page.locator('#craving-retro').count() == 1 and await page.locator('#craving-stats').count() == 1 and await page.get_attribute('#craving-help', 'href') == '#/dotaznik')
                check('Chutě: the card says a craving changes no day, streak or milestone', 'neovlivní tvoje dny' in await page.evaluate("document.querySelector('#view').textContent"))
                await page.click('#craving-retro summary')
                await page.check('input[name=when][value=h3]'); await page.check('input[name=bucket]:first-of-type') if False else None
                await page.evaluate("document.querySelector('#craving-retro-form input[name=bucket]').click()")
                await page.click('#craving-retro-save'); await page.wait_for_selector('#cravings-message:not(:empty)')
                check('Chutě: a retro craving is stored and counted without leaving the page', len(await page.evaluate(ALL, 'craving_episodes')) == 1 and page.url.endswith('#/zaznamy/chute'))
                await axe(page, 'Chutě (idle, one retro entry)')
                await page.click('#craving-start'); await page.wait_for_selector('#craving-timer')
                check('"Mám chuť" on Chutě opens the running craving', page.url.endswith('#/chut'))

                # ---------------- #/chut restyled
                check('#/chut: heading "Chuť právě teď", the label "Uplynulý čas" and the timer', await page.evaluate("document.querySelector('#view h2').textContent.includes('Chuť právě teď')") and await text(page, '#craving-h') == 'Uplynulý čas' and (await text(page, '#craving-timer')).startswith('Trvá:'))
                check('#/chut: no promise, no "odezní"', 'odezní' not in (await text(page, '#craving-card')).lower())
                seg = await page.evaluate("[...document.querySelectorAll('#craving-intensity .segment')].map(l => { const r = l.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), l.querySelector('input').value] })")
                check('#/chut: intensity is five segments and "neuvádím", every one at least 44 px high', [s[2] for s in seg] == ['1', '2', '3', '4', '5', ''] and all(s[1] >= 44 for s in seg), seg)
                await page.click('#craving-intensity .segment:nth-of-type(3)')
                await page.wait_for_timeout(250)
                running = [r for r in await page.evaluate(ALL, 'craving_episodes') if 'outcome' not in r and r.get('source') == 'live']
                check('#/chut: a click on a segment stores the intensity and the radio stays checked', len(running) == 1 and running[0].get('peak_intensity') == 3 and await page.is_checked('input[name=intensity][value="3"]'), running)
                await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab')  # back into the group from the keyboard: the checked radio takes the focus
                outline = await page.evaluate("getComputedStyle(document.activeElement.nextElementSibling).outlineStyle")
                check('#/chut: the focused segment shows a focus outline', outline != 'none' and await page.evaluate("document.activeElement.name") == 'intensity', outline)
                boxes = await page.evaluate("['#craving-passed', '#craving-drank'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width), Math.round(r.height)] })")
                check('#/chut: the two ways out are side by side, each at least 44 px high', boxes[0][0] == boxes[1][0] and all(x[2] >= 44 for x in boxes), boxes)
                order = await page.evaluate("(() => { const q = (s) => document.querySelector(s).getBoundingClientRect().top; return [q('#craving-card'), q('#craving-passed'), q('#craving-help')] })()")
                check('#/chut: timer, then the two exits, the help link last', order[0] < order[1] < order[2], order)
                check('#/chut: the back link has a name and a safe default', await text(page, '#craving-return') == 'Zpět' and await page.get_attribute('#craving-return', 'href') == '#/zaznamy/chute')
                await axe(page, '#/chut running')
                await page.click('#craving-passed'); await page.wait_for_selector('#craving-close-form'); await axe(page, '#/chut close form')
                await page.click('#craving-passed')  # closes nothing, only keeps the page steady
                check('#/chut: no console errors, no style attributes', not errors and await page.locator('[style]').count() == 0, errors[:3])
                await ctx.close()

                # ---------------- the back chevron goes where the person came from
                ctx, page, errors = await new_page(b)
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-start')
                await page.click('#craving-start'); await page.wait_for_selector('#craving-timer')
                await page.click('#craving-return'); await page.wait_for_selector('#streak-days')
                check('back from #/chut goes to Dnes when the craving was started there', page.url.endswith('#/dnes'), page.url)
                await page.goto(URL + '#/zaznamy/chute'); await page.wait_for_selector('#craving-open')
                check('Chutě shows the running craving with a link instead of a second start button', await page.locator('#craving-start').count() == 0 and await page.get_attribute('#craving-open', 'href') == '#/chut')
                await page.click('#craving-open'); await page.wait_for_selector('#craving-timer'); await page.click('#craving-return'); await page.wait_for_selector('#craving-open')
                check('back from #/chut goes to Chutě when it was opened from there', page.url.endswith('#/zaznamy/chute'), page.url)
                await page.goto(URL + '#/chut'); await page.reload(); await page.wait_for_selector('#craving-timer')
                await page.click('#craving-return'); await page.wait_for_selector('#craving-open')
                check('after a reload (nothing to go back to) the chevron falls back to Chutě', page.url.endswith('#/zaznamy/chute'), page.url)
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
