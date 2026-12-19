"""Pokrok > Tělo (MRD 12.35, build 28): the overview of the body systems moved from Svět. Checks: the content in each mode (no start,
first 48 h, days), the disclaimer / safety invariant on every view that shows hour chapters or system cards, the sub-navigation,
the links between Svět, Dnes and Pokrok > Tělo (the hour chapter moved to Dnes in build 29), and the timers (no interval is left
behind after 20 quick switches between Svět, Pokrok > Tělo and Dnes)."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8112/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
LOCAL = """(h)=>{const d=new Date(Date.now()-h*3600e3);const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}"""
# Counts the intervals that are alive: every setInterval id until its clearInterval.
TIMERS = """(() => {
  const realSet = window.setInterval.bind(window), realClear = window.clearInterval.bind(window);
  window.__alive = new Set();
  window.setInterval = (fn, ms, ...rest) => { const id = realSet(fn, ms, ...rest); window.__alive.add(id); return id; };
  window.clearInterval = (id) => { window.__alive.delete(id); realClear(id); };
})()"""
# Safety invariant: hour chapters (on Dnes) or system cards (on Pokrok > Tělo) are never on screen without the permanent disclaimer.
INVARIANT = "()=>{const shows=!!document.querySelector('#hours-card, .body-system'); return !shows || !!document.querySelector('#body-disclaimer')}"
SAFETY_DUE = "()=>!!document.querySelector('#hours-safety')"

async def set_start(page, hours_ago):
    if await page.locator('#start-card summary').count(): await page.click('#start-card summary')
    await page.fill('#start-input', await page.evaluate(LOCAL, hours_ago))
    await page.click('#start-save')

async def alive(page): return await page.evaluate('window.__alive.size')

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8112'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx = await b.new_context()
            await ctx.add_init_script(TIMERS)
            page = await ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- no start time: the day-based overview
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('title of the page and the heading', 'Tělo – ' in await page.title() and await text(page, '#view h2') == 'Tělo', await page.title())
            check('the disclaimer comes first, before any system', await page.evaluate("(() => { const d = document.querySelector('#body-disclaimer'); const s = document.querySelector('.body-system'); return !!(d && s && (d.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING)); })()"))
            check('the disclaimer is a plain section: not hidden, not collapsed, no close button', await page.evaluate("(() => { const d = document.querySelector('#body-disclaimer'); return d.tagName === 'SECTION' && !d.closest('details') && !d.hidden && d.querySelectorAll('button').length === 0; })()"))
            check('five systems with an evidence line and sources each', await page.locator('.body-system').count() == 5 and await page.locator('.body-system .evidence').count() == 5 and await page.locator('.body-system details').count() == 5)
            check('heading and the series line', await text(page, '#body-systems .body-heading') == 'Co se v těle mění' and await text(page, '#body-subtitle') == 'Obecné informace, nikoli diagnóza' and 'Zatím nemáš aktuální sérii' in await text(page, '#body-streak'))
            subs = await page.evaluate("[...document.querySelectorAll('.shell-subnav a')].map(a => a.textContent.trim())")
            check('sub-navigation: Milníky, Tělo, Úspora; Tělo is current', subs == ['Milníky', 'Tělo', 'Úspora'] and await text(page, '.shell-subnav a[aria-current=page]') == 'Tělo' and await text(page, '.shell-nav a[aria-current=page]') == 'Pokrok', subs)
            check('invariant (no start)', await page.evaluate(INVARIANT))
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#start-form')
            check('Svět (no start): flame home, start card, link to Pokrok > Tělo, no systems', await page.locator('#avatar-card svg.avatar').count() == 1 and await page.locator('#body-systems-link a[href="#/pokrok/telo"]').count() == 1 and await page.locator('.body-system').count() == 0)
            check('invariant on Svět (no start)', await page.evaluate(INVARIANT))

            # ---- first 48 hours: the chapter is on Dnes (build 29), Svět keeps the home, Pokrok > Tělo says so
            await set_start(page, 30); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('Svět (30 h): the home card, no hour block, no disclaimer card (build 33), safety strip, link to Pokrok > Tělo and to Dnes', await page.locator('#hours-card').count() == 0 and await page.locator('#hours-today-link a[href="#/dnes"]').count() == 1 and await page.locator('#body-disclaimer').count() == 0 and await page.evaluate(SAFETY_DUE) and await page.locator('#body-systems-link a').count() == 1)
            check('invariant on Svět (30 h)', await page.evaluate(INVARIANT))
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems-note')
            check('Pokrok > Tělo (30 h): note and link to Dnes instead of systems; disclaimer and strip stay', await page.locator('.body-system').count() == 0 and await page.locator('#body-systems').count() == 0 and await page.get_attribute('#body-systems-hours-link', 'href') == '#/dnes' and await page.locator('#body-disclaimer').count() == 1 and await page.evaluate(SAFETY_DUE))
            check('the note does not show chapters or percentages', await page.locator('#hours-card').count() == 0 and '%' not in await text(page, '#body-systems-content'))
            await page.click('#body-systems-hours-link'); await page.wait_for_selector('#hours-card')
            check('the link opens Dnes with the hour block, the disclaimer and the strip', await text(page, '.shell-nav a[aria-current=page]') == 'Dnes' and await page.locator('#body-disclaimer').count() == 1 and await page.evaluate(SAFETY_DUE) and await page.evaluate(INVARIANT))

            # ---- 60 h: days mode, the strip is still due; 80 h: the strip is gone
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            await set_start(page, 60); await page.wait_for_selector('#avatar-card[data-mode="days"]')
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('Pokrok > Tělo (60 h): systems, day line, safety strip, disclaimer', await page.locator('.body-system').count() == 5 and '2 dny' in await text(page, '#body-streak') and await page.evaluate(SAFETY_DUE) and await page.evaluate(INVARIANT), await text(page, '#body-streak'))
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#avatar-card')
            await set_start(page, 80); await page.wait_for_selector("#scene-days:has-text('3 dny')")
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('Pokrok > Tělo (80 h): the strip is gone, day line 3 days', not await page.evaluate(SAFETY_DUE) and '3 dny' in await text(page, '#body-streak') and await page.evaluate(INVARIANT), await text(page, '#body-streak'))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card')
            check('Svět (80 h): no systems, no disclaimer card, the flame card stays on its ids', await page.locator('.body-system, #body-systems, #body-streak').count() == 0 and await page.locator('#body-disclaimer').count() == 0 and await page.locator('#avatar-card #scene-days').count() == 1 and await page.locator('#needs-card').count() == 1 and await page.locator('#world-card').count() == 1 and await page.locator('#moment-card').count() == 1)

            # ---- the invariant on every address that can show the content, in the current mode
            for h in ('#/svet', '#/telo', '#/svet/dum', '#/pokrok/telo', '#/pokrok/milniky', '#/dnes'):
                await page.goto(URL + h); await page.wait_for_selector('#view h2')
                await page.wait_for_timeout(250)
                check(f'invariant on {h}', await page.evaluate(INVARIANT))

            # ---- timers: back to the first 48 h (the hour card and the flame loop are the most timer-heavy), then 20 quick switches
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#avatar-card')
            await set_start(page, 30); await page.wait_for_selector('#avatar-card[data-mode="hours"]'); await page.wait_for_timeout(300)
            on_world = await alive(page); avatars = await page.locator('svg.avatar').count()
            check('Svět: one tick timer and at most one frame loop for each flame', 1 <= on_world <= 1 + avatars, [on_world, avatars])
            order = ['#/svet', '#/pokrok/telo', '#/dnes']
            for i in range(20):
                await page.evaluate('(h) => { location.hash = h }', order[i % 3])
                await page.wait_for_timeout(35 if i % 2 else 5)
            await page.evaluate("location.hash = '#/dnes'")
            await page.wait_for_selector('#streak-days'); await page.wait_for_timeout(1500)
            # Dnes in the first 48 h: the tick of the view and the frame loop of the hero flame; the flame of the miniature of the world has none
            check('Dnes after 20 quick switches: exactly the tick and the one frame loop of the hero (the miniature has none)', await alive(page) == 2 and await page.locator('svg.avatar').count() == 2, [await alive(page), await page.locator('svg.avatar').count()])
            await page.evaluate("location.hash = '#/pokrok/telo'"); await page.wait_for_selector('#body-systems-content > *'); await page.wait_for_timeout(300)
            check('Pokrok > Tělo: exactly one interval (the day check)', await alive(page) == 1, await alive(page))
            await page.evaluate("location.hash = '#/svet'"); await page.wait_for_selector('#avatar-card[data-mode="hours"]'); await page.wait_for_timeout(300)
            check('Svět again: the same count as before the switches', await alive(page) == on_world, [await alive(page), on_world])
            for _ in range(10):
                for h in ('#/pokrok/telo', '#/svet'):
                    await page.evaluate('(h) => { location.hash = h }', h); await page.wait_for_timeout(10)
            await page.evaluate("location.hash = '#/profil'"); await page.wait_for_selector('#profile-head'); await page.wait_for_timeout(1500)
            check('Profil after more quick switches: no interval is alive', await alive(page) == 0, await alive(page))

            check('no style attributes (CSP)', await page.locator('[style]').count() == 0)
            check('no console errors', errors == [], errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
