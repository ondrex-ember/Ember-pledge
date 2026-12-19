"""Five-tab shell (MRD 12.34, build 27): the bottom navigation Dnes, Svět, Záznamy, Pokrok, Profil; sub-navigation only on Pokrok (Milníky, Tělo, Úspora since build 28);
canonical hashes and every older hash as an alias (the address bar is not rewritten); reload, Back / Forward, aria-current, focus;
hidden screens have no active tab; the bar and its tabs fit and stay reachable from 320 to 1440 px; no console errors, no style attributes."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
OPEN_ROWS = "document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })"
URL = 'http://localhost:8101/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()

TABS = [('#/dnes', 'Dnes'), ('#/svet', 'Svět'), ('#/zaznamy', 'Záznamy'), ('#/pokrok/milniky', 'Pokrok'), ('#/profil', 'Profil')]
# hash -> (tab label that is current, selector that proves the view is there, sub-tab current or None)
ROUTES = {
    '#/dnes': ('Dnes', '#streak-days', None),
    '#/svet': ('Svět', '#body-content, #start-form', None),
    '#/telo': ('Svět', '#body-content, #start-form', None),
    '#/svet/dum': ('Svět', '#body-content, #start-form', None),
    '#/zaznamy': ('Záznamy', '#history-month', 'Kalendář'),
    '#/historie': ('Záznamy', '#history-month', 'Kalendář'),
    '#/zaznamy/kalendar': ('Záznamy', '#history-month', 'Kalendář'),
    '#/zaznamy/chute': ('Záznamy', '#craving-start-card, #craving-card', 'Chutě'),
    '#/zaznamy/pocity': ('Záznamy', '#moment-form', 'Pocity'),
    '#/pokrok/milniky': ('Pokrok', '#unlocked-none, #unlocked-list', 'Milníky'),
    '#/uspechy': ('Pokrok', '#unlocked-none, #unlocked-list', 'Milníky'),
    '#/pokrok': ('Pokrok', '#unlocked-none, #unlocked-list', 'Milníky'),
    '#/pokrok/telo': ('Pokrok', '#body-systems-content', 'Tělo'),
    '#/pokrok/uspora': ('Pokrok', '#bar-presets, .beer-type, #bac-pending', 'Úspora'),
    '#/bar': ('Pokrok', '#bar-presets, .beer-type, #bac-pending', 'Úspora'),
    '#/profil': ('Profil', '#profile-head', None),
    '#/nastaveni': ('Profil', '#profile-head', None),
    '#/dotaznik': (None, '#risk-form', None),
    '#/chut': (None, '#view h2', None),
    '#/o-aplikaci': (None, '#about-version', None),
}

async def current_tabs(page):
    return await page.evaluate("[...document.querySelectorAll('.shell-nav a[aria-current=\"page\"]')].map(a => a.textContent.trim())")
async def current_subs(page):
    return await page.evaluate("[...document.querySelectorAll('.shell-subnav a[aria-current=\"page\"]')].map(a => a.textContent.trim())")

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8101'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}); page = await ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            await page.goto(URL); await page.wait_for_selector('.shell-nav a[aria-current="page"]')

            # ---- the bar
            labels = await page.evaluate("[...document.querySelectorAll('.shell-nav li a')].map(a => a.textContent.trim())")
            check('five tabs in order Dnes, Svět, Záznamy, Pokrok, Profil', labels == [t[1] for t in TABS], labels)
            hrefs = await page.evaluate("[...document.querySelectorAll('.shell-nav li a')].map(a => a.getAttribute('href'))")
            check('tabs link to the canonical hashes', hrefs == [t[0] for t in TABS], hrefs)
            check('every tab has a 24 px icon that is hidden from assistive technology', await page.evaluate("[...document.querySelectorAll('.shell-nav a')].every(a => { const s = a.querySelector('svg'); return s && s.getAttribute('aria-hidden') === 'true' && s.getBoundingClientRect().width === 24 })"))
            check('the navigation is a landmark with a label', await page.get_attribute('.shell-nav', 'aria-label') == 'Hlavní navigace')
            check('default route (empty hash) is Dnes and the address stays as it was', await current_tabs(page) == ['Dnes'] and page.url == URL, page.url)
            box = await page.evaluate("(() => { const r = document.querySelector('.shell-nav').getBoundingClientRect(); return [Math.round(r.bottom), innerHeight] })()")
            check('the bar sits at the bottom edge of the window', box[0] == box[1], box)
            check('every tab is at least 57 px high (and 44 px wide)', await page.evaluate("[...document.querySelectorAll('.shell-nav a')].every(a => { const r = a.getBoundingClientRect(); return r.height >= 57 && r.width >= 44 })"))
            check('viewport-fit=cover is set', 'viewport-fit=cover' in await page.get_attribute('meta[name=viewport]', 'content'))

            # ---- every hash, old and new, by direct entry and by reload
            for h, (tab, proof, sub) in ROUTES.items():
                await page.goto(URL + h); await page.reload(); await page.wait_for_selector('#view'); await page.wait_for_selector(proof, state='attached')
                tabs = await current_tabs(page); subs = await current_subs(page)
                check(f'{h}: the right tab is current', tabs == ([tab] if tab else []), tabs)
                check(f'{h}: sub-tab is {sub}', subs == ([sub] if sub else []), subs)
                check(f'{h}: the address is not rewritten', page.url.endswith(h), page.url)

            # ---- Záznamy (build 31): Kalendář, Chutě, Pocity
            await page.goto(URL + '#/zaznamy'); await page.wait_for_selector('.shell-subnav')
            subtabs = await page.evaluate("[...document.querySelectorAll('.shell-subnav a')].map(a => a.textContent.trim())")
            check('Záznamy has a sub-navigation with three links: Kalendář, Chutě, Pocity', subtabs == ['Kalendář', 'Chutě', 'Pocity'], subtabs)
            await page.click('.shell-subnav a[href="#/zaznamy/pocity"]'); await page.wait_for_selector('#moment-form')
            check('click on a Záznamy sub-tab keeps the tab and marks the sub-tab', await current_tabs(page) == ['Záznamy'] and await current_subs(page) == ['Pocity'])

            # ---- the sub-navigation of Pokrok, with its own label
            await page.goto(URL + '#/pokrok/milniky'); await page.wait_for_selector('.shell-subnav')
            check('Pokrok has a sub-navigation with three links: Milníky, Tělo, Úspora', await page.evaluate("[...document.querySelectorAll('.shell-subnav a')].map(a => a.textContent.trim())") == ['Milníky', 'Tělo', 'Úspora'], await page.evaluate("[...document.querySelectorAll('.shell-subnav a')].map(a => a.textContent.trim())"))
            check('the sub-navigation is a landmark with its own label', await page.get_attribute('.shell-subnav', 'aria-label') == 'Pokrok: oddíly', await page.get_attribute('.shell-subnav', 'aria-label'))
            for h in ('#/dnes', '#/svet', '#/profil', '#/dotaznik', '#/o-aplikaci'):
                await page.goto(URL + h); await page.wait_for_selector('#view')
                check(f'{h}: no sub-navigation (fewer than two contents)', await page.locator('.shell-subnav').count() == 0)

            # ---- clicking: tabs, sub-tabs, focus, history
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            await page.click('.shell-nav a[href="#/zaznamy"]'); await page.wait_for_selector('#history-month')
            check('click on a tab opens the view, address becomes the canonical hash', page.url.endswith('#/zaznamy') and await current_tabs(page) == ['Záznamy'])
            check('focus moves to the main region after a tab click', await page.evaluate("document.activeElement.id") == 'view')
            await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.wait_for_selector('.shell-subnav')
            await page.click('.shell-subnav a[href="#/pokrok/uspora"]'); await page.wait_for_selector('#bar-presets, .beer-type, #bac-pending')
            check('click on a sub-tab keeps the Pokrok tab and marks the sub-tab', await current_tabs(page) == ['Pokrok'] and await current_subs(page) == ['Úspora'])
            check('the title of the page follows the view', 'Virtuální úspora' in await page.title(), await page.title())
            await page.go_back(); await page.wait_for_selector('#unlocked-none, #unlocked-list')
            check('Back returns to the previous view and tab state', page.url.endswith('#/pokrok/milniky') and await current_subs(page) == ['Milníky'], page.url)
            await page.go_back(); await page.wait_for_selector('#history-month')
            check('Back again: Záznamy', await current_tabs(page) == ['Záznamy'])
            await page.go_forward(); await page.wait_for_selector('.shell-subnav')
            check('Forward: Pokrok again', await current_tabs(page) == ['Pokrok'])

            # ---- an in-app link to a hidden screen: no tab is active; the links we write ourselves are canonical
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#about-link')
            await page.click('#about-link'); await page.wait_for_selector('#about-version')
            check('About (hidden screen) has no active tab', await current_tabs(page) == [])
            await page.click('#version-link'); await page.wait_for_selector('#about-version')
            check('the version link of the header opens About', page.url.endswith('#/o-aplikaci'))

            # ---- keyboard: the tabs are reachable in order and activated with Enter
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            await page.focus('.shell-nav a[href="#/svet"]'); await page.keyboard.press('Enter')
            await page.wait_for_selector('#body-content, #start-form')
            check('Enter on a focused tab opens it', await current_tabs(page) == ['Svět'])
            await page.focus('.shell-nav a[href="#/svet"]')
            outline = await page.evaluate("getComputedStyle(document.querySelector('.shell-nav a[href=\"#/svet\"]')).outlineStyle")
            check('a focused tab shows a focus outline', outline != 'none', outline)

            # ---- the bar never hides the focused element (WCAG 2.4.11): walk the whole Profil view with the Tab key
            await page.set_viewport_size({'width': 390, 'height': 700})
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#profile-head'); await page.evaluate(OPEN_ROWS); await page.evaluate('window.scrollTo(0, 0)')
            hidden = []; seen = 0
            await page.focus('#profile-personal > summary')
            for _ in range(220):
                await page.keyboard.press('Tab')
                info = await page.evaluate("(() => { const a = document.activeElement; if (!a || a === document.body || a.closest('.shell-nav')) return null; const r = a.getBoundingClientRect(); const n = document.querySelector('.shell-nav').getBoundingClientRect(); return { id: a.id || a.tagName, bottom: Math.round(r.bottom), top: Math.round(r.top), navTop: Math.round(n.top), height: innerHeight, visible: r.height > 0 } })()")
                if info is None: break
                seen += 1
                if info['visible'] and info['bottom'] > info['navTop'] + 1 and info['top'] < info['height']: hidden.append(info)  # any overlap with the bar, partial or whole
            check('Tab through Profil: more than 20 controls visited', seen > 20, seen)
            check('Tab through Profil: no focused control is covered by the bottom bar', not hidden, hidden[:3])

            # ---- widths: the bar fits, no horizontal scroll, every label is whole or wraps inside its tab
            for width in (320, 360, 390, 430, 768, 1024, 1440):
                await page.set_viewport_size({'width': width, 'height': 844})
                for h in ('#/dnes', '#/svet', '#/zaznamy', '#/zaznamy/chute', '#/zaznamy/pocity', '#/pokrok/telo', '#/pokrok/uspora', '#/profil'):
                    await page.goto(URL + h); await page.wait_for_selector('#view'); await page.wait_for_timeout(120)
                    fit = await page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
                    check(f'{width}px {h}: no horizontal scroll', fit[0] <= fit[1] + 1, fit)
                nav = await page.evaluate("(() => { const links = [...document.querySelectorAll('.shell-nav a')]; const bar = document.querySelector('.shell-nav').getBoundingClientRect(); return { inside: links.every(a => { const r = a.getBoundingClientRect(); return r.left >= bar.left - 1 && r.right <= bar.right + 1 }), widths: links.map(a => Math.round(a.getBoundingClientRect().width)), bottom: Math.round(bar.bottom), h: innerHeight } })()")
                check(f'{width}px: five equal tabs inside the bar, bar at the bottom edge', nav['inside'] and max(nav['widths']) - min(nav['widths']) <= 1 and nav['bottom'] == nav['h'], nav)

            check('no style attributes anywhere (CSP)', await page.locator('[style]').count() == 0)
            check('no console errors', not errors, errors[:3])
            await ctx.close()

            # ---- 320 px with 200 % text: still no horizontal scroll, the bar still reachable
            ctx = await b.new_context(service_workers='block', viewport={'width': 320, 'height': 700}); page = await ctx.new_page()
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            await page.evaluate("document.documentElement.style.fontSize = '200%'"); await page.wait_for_timeout(200)
            fit = await page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
            check('320 px + 200 % text: no horizontal scroll', fit[0] <= fit[1] + 1, fit)
            await page.click('.shell-nav a[href="#/profil"]'); await page.wait_for_selector('#profile-head')
            check('320 px + 200 % text: a tab is still clickable', await current_tabs(page) == ['Profil'])
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
