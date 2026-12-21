"""Colour theme (MRD 12.34, build 27): dark is the default, the choice (localStorage `ember.theme`) is set by theme-boot.js before the
first paint (also without the app's modules), the switcher in Profil applies at once without a reload and survives one, the browser colour
follows, an unknown value or a blocked storage gives dark, the local fonts load and nothing leaves the origin."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
async def appearance(page):
    """Opens the Vzhled row of Profil (build 33: the settings are rows that open in place) and waits for the group."""
    await page.wait_for_selector('#set-appearance')
    if not await page.evaluate("document.querySelector('#set-appearance').open"):
        await page.click('#set-appearance > summary')
    await page.wait_for_selector('#theme-choice')

URL = 'http://localhost:8102/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

BG = {'dark': 'rgb(21, 25, 24)', 'light': 'rgb(246, 247, 245)'}
ACCENT = {'dark': 'rgb(243, 163, 91)', 'light': 'rgb(31, 95, 91)'}
BROWSER_COLOR = {'dark': '#111513', 'light': '#1f5f5b'}
# remembers every value that data-theme takes and the theme at the moment of each paint
WATCH = """(() => {
  window.__themes = []; window.__paints = [];
  new MutationObserver(() => window.__themes.push(document.documentElement.getAttribute('data-theme')))
    .observe(document, { attributes: true, subtree: true, attributeFilter: ['data-theme'] });
  try { new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__paints.push(e.name + ':' + document.documentElement.getAttribute('data-theme')) }).observe({ type: 'paint', buffered: true }) } catch (e) {}
})()"""

async def state(page):
    return await page.evaluate("""(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      bg: getComputedStyle(document.body).backgroundColor,
      scheme: getComputedStyle(document.documentElement).colorScheme,
      meta: document.querySelector('meta[name=theme-color]').getAttribute('content'),
      stored: (() => { try { return localStorage.getItem('ember.theme') } catch (e) { return 'blocked' } })(),
    }))()""")

async def new_page(b, init=None, **kwargs):
    ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, **kwargs)
    await ctx.add_init_script(WATCH)
    if init: await ctx.add_init_script(init)
    page = await ctx.new_page()
    errors = []; requests = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    return ctx, page, errors, requests

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8102'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)

            # ---- default: dark, whatever the browser prefers
            for scheme in ('light', 'dark'):
                ctx, page, errors, requests = await new_page(b, color_scheme=scheme, locale='en-GB')
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
                s = await state(page)
                check(f'default is dark (browser prefers {scheme})', s['theme'] == 'dark' and s['bg'] == BG['dark'] and s['scheme'] == 'dark', s)
                check(f'default: the browser colour is the dark one (browser prefers {scheme})', s['meta'] == BROWSER_COLOR['dark'], s['meta'])
                check(f'default: nothing is stored (browser prefers {scheme})', s['stored'] is None, s['stored'])
                await ctx.close()

            # ---- stored light: set before the first paint, never dark in between
            ctx, page, errors, requests = await new_page(b, "try { localStorage.setItem('ember.theme', 'light') } catch (e) {}")
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            s = await state(page)
            check('stored light: light colours, scheme and browser colour', s['theme'] == 'light' and s['bg'] == BG['light'] and s['scheme'] == 'light' and s['meta'] == BROWSER_COLOR['light'], s)
            themes = await page.evaluate('window.__themes'); paints = await page.evaluate('window.__paints')
            check('stored light: data-theme never had another value (no flash)', themes and set(themes) == {'light'}, themes)
            check('stored light: every paint happened in the light theme', paints and all(x.endswith(':light') for x in paints), paints)
            check('stored light: the active tab is drawn in the light accent', await page.evaluate("getComputedStyle(document.querySelector('.shell-nav a[aria-current=page]')).color") == ACCENT['light'])
            check('stored light: no console errors', not errors, errors[:3])
            await ctx.close()

            # ---- the boot script alone is enough (the modules are cut off)
            ctx, page, errors, requests = await new_page(b, "try { localStorage.setItem('ember.theme', 'light') } catch (e) {}")
            await page.route('**/src/main.js', lambda route: route.abort())
            await page.goto(URL + '#/dnes'); await page.wait_for_timeout(500)
            s = await state(page)
            check('without the app modules the stored theme is still applied by theme-boot.js', s['theme'] == 'light' and s['bg'] == BG['light'] and s['meta'] == BROWSER_COLOR['light'], s)
            await ctx.close()

            # ---- unknown stored value and a blocked storage
            ctx, page, errors, requests = await new_page(b, "try { localStorage.setItem('ember.theme', 'sepia') } catch (e) {}")
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            s = await state(page)
            check('an unknown stored value gives dark', s['theme'] == 'dark' and s['bg'] == BG['dark'], s)
            check('an unknown stored value: no console errors', not errors, errors[:3])
            await ctx.close()

            ctx, page, errors, requests = await new_page(b, "Storage.prototype.getItem = () => { throw new Error('blocked') }; Storage.prototype.setItem = () => { throw new Error('blocked') }")
            await page.goto(URL + '#/profil'); await appearance(page)
            s = await state(page)
            check('blocked storage gives dark and the app starts', s['theme'] == 'dark' and s['bg'] == BG['dark'], s)
            await page.click('#theme-light')
            s = await state(page)
            check('blocked storage: the switcher still changes the theme for this visit', s['theme'] == 'light' and s['bg'] == BG['light'], s)
            check('blocked storage: no console errors', not errors, errors[:3])
            await ctx.close()

            # ---- the switcher
            ctx, page, errors, requests = await new_page(b)
            await page.goto(URL + '#/profil'); await appearance(page)
            check('Profil has the Vzhled section with two radio buttons (dark selected)', await page.locator('#theme-choice input[type=radio]').count() == 2 and await page.is_checked('#theme-dark') and not await page.is_checked('#theme-light'))
            check('the section has a heading and the group a legend', await page.inner_text('#appearance-h') == 'Vzhled' and await page.inner_text('#theme-choice legend') == 'Barevné téma')
            check('Vzhled is the row right after Jazyk, the first row under the Nastavení heading', await page.evaluate("[...document.querySelectorAll('#settings-heading ~ details.fold-row')].slice(0, 2).map(r => r.id).join()") == 'set-language,set-appearance')
            await page.evaluate('window.__marker = 1')
            await page.click('#theme-light')
            s = await state(page)
            check('choosing Světlé applies at once: colours, scheme, browser colour, stored value', s['theme'] == 'light' and s['bg'] == BG['light'] and s['scheme'] == 'light' and s['meta'] == BROWSER_COLOR['light'] and s['stored'] == 'light', s)
            check('no reload happened', await page.evaluate('window.__marker') == 1)
            check('the radio buttons follow', await page.is_checked('#theme-light') and not await page.is_checked('#theme-dark'))
            await page.reload(); await appearance(page)
            s = await state(page)
            check('the choice survives a reload (and the radio shows it)', s['theme'] == 'light' and await page.is_checked('#theme-light'), s)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days')
            check('the other views use it too', (await state(page))['theme'] == 'light')
            await page.goto(URL + '#/profil'); await appearance(page)
            await page.click('#theme-dark')
            s = await state(page)
            check('choosing Tmavé goes back', s['theme'] == 'dark' and s['bg'] == BG['dark'] and s['meta'] == BROWSER_COLOR['dark'] and s['stored'] == 'dark', s)
            await page.focus('#theme-dark'); await page.keyboard.press('ArrowDown')
            check('keyboard: ArrowDown on the radio group selects Světlé and applies it', (await state(page))['theme'] == 'light')
            check('the active tab is drawn in the light accent after the switch', await page.evaluate("getComputedStyle(document.querySelector('.shell-nav a[aria-current=page]')).color") == ACCENT['light'])
            check('the theme is not part of the export (it is not in IndexedDB)', 'ember.theme' not in await page.evaluate("""(async () => { const d = await import('/src/data/export.js'); const db = await (await import('/src/data/db.js')).openDb(); const text = d.serializeExport(await d.buildExport(db)); db.close(); return text })()"""))
            await ctx.close()

            # ---- without the database the switcher is still there
            ctx, page, errors, requests = await new_page(b, "Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })")
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#view h2')
            check('storage failure: Profil shows the alert and still the Vzhled section', await page.locator('#view [role=alert]').count() >= 1 and await page.locator('#theme-choice').count() == 1)
            await ctx.close()

            # ---- fonts: local WOFF2 only
            ctx, page, errors, requests = await new_page(b)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate('document.fonts.ready'); await page.wait_for_timeout(300)
            loaded = await page.evaluate("[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/\"/g, '') + ' ' + f.weight).sort()")
            check('DM Sans 400 and 700 are loaded from the local files', 'DM Sans 400' in loaded and 'DM Sans 700' in loaded, loaded)
            check('the body text is set in DM Sans', (await page.evaluate("getComputedStyle(document.body).fontFamily")).startswith('"DM Sans"'))
            fonts = [u for u in requests if u.endswith('.woff2')]
            check('font requests are local WOFF2 files', fonts and all(u.startswith(URL + 'assets/fonts/') for u in fonts), fonts)
            check('nothing leaves the origin', all(u.startswith(URL) or u.startswith('data:') or u.startswith('blob:') for u in requests), [u for u in requests if not u.startswith(URL)][:3])
            check('no style attributes (CSP)', await page.locator('[style]').count() == 0)
            check('no console errors (CSP violations are errors)', not errors, errors[:3])
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
