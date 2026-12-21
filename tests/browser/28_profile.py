"""Profil (MRD 4.1, 12.40, build 33): a header with the mark, the name and the world label; the four parts of the profile and the
settings are rows that open in place; one form with one Save button; a value that cannot be saved opens its own row and is never
echoed; the open state survives a save; currency and units share one row; the disclaimer stays permanently visible; the last row
is the link to O aplikaci. Svět no longer opens with the disclaimer card."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8128/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def is_open(page, sel): return await page.evaluate("(s) => document.querySelector(s).open === true", sel)
PROFILE_JS = """(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const p=await d.getProfile(c);c.close();return p})()"""
SETTINGS_ROWS = ['set-language', 'set-appearance', 'set-units', 'set-warnings', 'set-backup', 'set-privacy']
PROFILE_ROWS = ['profile-personal', 'profile-goals', 'profile-history', 'profile-health']

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8128'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
            page = await ctx.new_page()
            errors = []; outside = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('request', lambda r: outside.append(r.url) if not (r.url.startswith(URL) or r.url.startswith('data:') or r.url.startswith('blob:')) else None)

            # ---- header: no name yet
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#profile-head')
            check('header without a name: placeholder, flame mark, world label', await text(page, '#profile-name') == 'Zatím bez jména' and await page.locator('#profile-head .profile-avatar svg').count() == 1 and await text(page, '#profile-mode') == 'Medieval' and 'Svět' in await text(page, '#profile-head'), await text(page, '#profile-head'))
            check('the mark is decorative', await page.get_attribute('#profile-head .profile-avatar', 'aria-hidden') == 'true')
            check('the header has no control for the world (only the label)', await page.locator('#profile-head button, #profile-head select, #profile-head input, #profile-head a').count() == 0)

            # ---- rows: first state
            check('the four profile parts are rows of one form', await page.evaluate("(ids) => ids.every(i => document.querySelector('#profile-form #' + i + '.fold-row'))", PROFILE_ROWS) and await page.locator('#profile-form').count() == 1 and await page.locator('#profile-save').count() == 1)
            check('personal data open by default, the others closed', await is_open(page, '#profile-personal') and not any([await is_open(page, '#profile-goals'), await is_open(page, '#profile-history'), await is_open(page, '#profile-health')]))
            names = await page.evaluate("PROFILE => PROFILE.map(i => document.querySelector('#' + i + ' summary h3').textContent)", PROFILE_ROWS)
            check('row names', names == ['Osobní údaje', 'Cíle abstinence', 'Historie pití', 'Zdravotní údaje'], names)
            order = await page.evaluate("() => [...document.querySelectorAll('#settings-heading ~ details.fold-row')].map(d => d.id)")
            check('settings rows in order under the Nastavení heading', order == SETTINGS_ROWS, order)
            check('all settings rows closed at first', not any([await is_open(page, '#' + i) for i in SETTINGS_ROWS]))
            check('the units row shows its value in the summary', await text(page, '#set-units .fold-row-value') == 'Metrické · CZK', await text(page, '#set-units .fold-row-value'))
            check('the language row shows the current language in the summary', await text(page, '#set-language .fold-row-value') == 'Čeština', await text(page, '#set-language .fold-row-value'))
            check('the appearance row shows its value in the summary', await text(page, '#set-appearance .fold-row-value') == 'Tmavé', await text(page, '#set-appearance .fold-row-value'))

            # ---- the disclaimer and the About link
            check('disclaimer permanently visible: not in a row, not collapsed', await page.locator('#disclaimer-settings-slot').is_visible() and await page.evaluate("() => !document.querySelector('#disclaimer-settings-slot').closest('details')"))
            last = await page.evaluate("() => { const v = document.querySelector('#view'); const k = [...v.children]; return k[k.length - 1].className + ' ' + (k[k.length - 1].querySelector('a')||{}).id }")
            check('the last element is the About link row', 'link-rows' in last and 'about-link' in last, last)
            check('About link text has version and build', 'verze' in (await text(page, '#about-link')).lower() or 'build' in (await text(page, '#about-link')).lower(), await text(page, '#about-link'))

            # ---- rows open in place: by click and by keyboard
            await page.click('#profile-goals > summary')
            check('a click opens the row in place (same page, same hash)', await is_open(page, '#profile-goals') and page.url.endswith('#/profil'))
            await page.click('#profile-goals > summary')
            check('a second click closes it', not await is_open(page, '#profile-goals'))
            await page.focus('#profile-health > summary'); await page.keyboard.press('Enter')
            check('Enter on the summary opens the row', await is_open(page, '#profile-health'))
            await page.keyboard.press('Space')
            check('Space on the summary closes the row', not await is_open(page, '#profile-health'))
            check('the summary has a visible focus ring', await page.evaluate("() => { document.querySelector('#profile-health > summary').focus(); return getComputedStyle(document.querySelector('#profile-health > summary')).outlineStyle !== 'none' }"))

            # ---- one save, name goes to the header
            await page.fill('input[name=avatar_name]', 'Sova'); await page.fill('input[name=age]', '35')
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            check('saved: the header shows the name and its initial', await text(page, '#profile-name') == 'Sova' and await text(page, '#profile-head .profile-avatar') == 'S' and await page.locator('#profile-head .profile-avatar svg').count() == 0)
            prof = await page.evaluate(PROFILE_JS)
            check('stored with one save', prof['avatar_name'] == 'Sova' and prof['age'] == 35, prof)

            # ---- an unsaveable value opens its own row, is never echoed, changes nothing
            await page.click('#profile-history > summary'); await page.click('#history-add')
            await page.fill('input[name=abv]', '4,8'); await page.fill('input[name=volume]', '500'); await page.fill('input[name=frequency]', '7')
            await page.click('#profile-history > summary')
            check('(history row closed again with an incomplete row inside)', not await is_open(page, '#profile-history'))
            await page.fill('input[name=avatar_name]', 'Zxqvy')
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('nepodařilo')")
            msg = await text(page, '#settings-message')
            check('the message names the section', 'Historie pití' in msg, msg)
            check('the row with the bad value opened and its summary has the focus', await is_open(page, '#profile-history') and await page.evaluate("() => document.activeElement === document.querySelector('#profile-history > summary')"))
            check('values are not echoed in the message', 'Zxqvy' not in msg and '4,8' not in msg and 'Sova' not in msg, msg)
            check('stored profile unchanged after the rejection', (await page.evaluate(PROFILE_JS))['avatar_name'] == 'Sova')
            check('the header did not take the unsaved name', await text(page, '#profile-name') == 'Sova')

            # ---- fix it: the open state survives the save
            await page.fill('input[name=price]', '40')
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            check('after the save the opened rows stay open', await is_open(page, '#profile-history') and await is_open(page, '#profile-personal') and not await is_open(page, '#profile-goals'))
            prof = await page.evaluate(PROFILE_JS)
            check('history stored', prof['avatar_name'] == 'Zxqvy' and prof['drinking_history'][0]['price'] == 40, prof)
            check('the header shows the new name', await text(page, '#profile-name') == 'Zxqvy' and await text(page, '#profile-head .profile-avatar') == 'Z')

            # ---- the status line stays on screen while the view is long
            await page.evaluate("() => document.querySelector('#profile-save').scrollIntoView({ block: 'end' })")
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            box = await page.evaluate("() => { const r = document.querySelector('#settings-message').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight] }")
            check('the status line is on screen after a save at the end of a long form', box[0] >= 0 and box[1] <= box[2], box)

            # ---- Jednotky a měna: one row, currency moved here from Úspora
            await page.click('#set-units > summary')
            check('the row holds the unit radios and the currency select', await page.locator('#set-units #unit-metric').count() == 1 and await page.locator('#set-units #unit-imperial').count() == 1 and await page.locator('#set-units #settings-currency').count() == 1)
            await page.select_option('#settings-currency', 'EUR'); await page.wait_for_selector("#settings-message:has-text('Měna uložena')")
            check('summary shows the new value', await text(page, '#set-units .fold-row-value') == 'Metrické · EUR', await text(page, '#set-units .fold-row-value'))
            check('price label follows the currency', '(EUR)' in await text(page, '#profile-history'), await text(page, '#profile-history'))
            check('the currency is stored', ((await page.evaluate(PROFILE_JS)).get('settings') or {}).get('currency') == 'EUR')
            check('the note says the currency only relabels', 'nepřepočít' in await text(page, '#set-units'), await text(page, '#set-units'))
            await page.goto(URL + '#/pokrok/uspora'); await page.wait_for_selector('#bar-editor'); await page.click('#bar-editor summary')
            check('Úspora has only a note and a link, no select', await page.locator('#bar-currency').count() == 0 and 'EUR' in await text(page, '#bar-currency-note') and await page.get_attribute('#bar-currency-link', 'href') == '#/profil')

            # ---- Záloha a obnova and Soukromí a úložiště
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#set-backup')
            await page.click('#set-backup > summary'); await page.click('#set-privacy > summary')
            check('backup row: export and import', await page.locator('#set-backup #export-button').is_visible() and await page.locator('#set-backup #import-file').count() == 1)
            check('privacy row: storage and deletion', await page.locator('#set-privacy #storage-button').is_visible() and await page.locator('#set-privacy #delete-start').is_visible())
            check('rows open independently', await is_open(page, '#set-backup') and await is_open(page, '#set-privacy') and not await is_open(page, '#set-units'))

            # ---- About link opens the page
            await page.click('#about-link'); await page.wait_for_selector('#about-version')
            check('the last row leads to O aplikaci', page.url.endswith('#/o-aplikaci'))

            # ---- Svět starts with the home, not with the disclaimer card
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#avatar-card')
            check('Svět: no disclaimer card, the home picture follows the heading', await page.locator('#body-disclaimer').count() == 0 and await page.evaluate("() => document.querySelector('#avatar-card').getBoundingClientRect().top - document.querySelector('#view h2').getBoundingClientRect().bottom < 40"))
            check('Svět keeps the help action and the test badge', await page.locator('#test-badge').count() == 1)

            # ---- 320 px: no horizontal scroll with every row open
            await page.set_viewport_size({'width': 320, 'height': 700})
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#profile-head')
            await page.evaluate("() => document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })")
            await page.evaluate("() => { const a = document.querySelector('#goals-add'); if (a) a.click(); const h = document.querySelector('#history-add'); if (h) h.click() }")
            fit = await page.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
            check('320 px with all rows open: no horizontal scroll', fit[0] <= fit[1] + 1, fit)

            check('no style attributes (CSP)', await page.locator('[style]').count() == 0)
            check('no console errors', not errors, errors[:3])
            check('no requests outside the origin', not outside, outside[:3])
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
