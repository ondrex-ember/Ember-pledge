"""Language layer (MRD 8.4, 12.33, build 26; English complete since build 35): Czech is the default for everybody and the browser
language is not consulted; a stored choice (`localStorage` key `ember.lang`) sets <html lang>, the texts and the date format; an
unknown value, a blocked storage and an English browser all give Czech; the skip link text comes from the catalog; the app starts
without console errors. The switch itself and the English screens are in 30_language_switch.py."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8100/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
_v = open(os.path.join(ROOT, 'src', 'version.js'), encoding='utf8').read()
BUILD_DATE = re.search(r"BUILD_DATE = '(\d{4})-(\d{2})-(\d{2})'", _v).groups()
CZ_DATE = f'{int(BUILD_DATE[2])}. {int(BUILD_DATE[1])}. {BUILD_DATE[0]}'
async def text(page, sel): return (await page.inner_text(sel)).strip()

async def open_about(b, init=None, **ctx_kwargs):
    ctx = await b.new_context(service_workers='block', **ctx_kwargs)
    if init: await ctx.add_init_script(init)
    page = await ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(URL + '#/o-aplikaci'); await page.wait_for_selector('#about-version')
    return ctx, page, errors

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8100'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)

            ctx, page, errors = await open_about(b)
            check('default: <html lang> is cs', await page.evaluate('document.documentElement.lang') == 'cs')
            check('default: the skip link is the Czech text from the catalog', await text(page, '.skip-link') == 'Přeskočit na obsah')
            check('default: the build date is written day. month. year', CZ_DATE in await text(page, '.about-facts'), await text(page, '.about-facts'))
            check('default: released entry keeps its Czech date', 'Vydáno 14. 12. 2026' in await text(page, '.about-entry[data-version="0.1.0"]'))
            check('default: no language is stored', await page.evaluate("localStorage.getItem('ember.lang')") is None)
            check('default: no style attributes (CSP)', await page.locator('[style]').count() == 0)
            check('default: no console errors', not errors, errors[:3])
            await ctx.close()

            ctx, page, errors = await open_about(b, locale='en-GB')
            check('an English browser still gives Czech (no autodetection)', await page.evaluate('document.documentElement.lang') == 'cs' and CZ_DATE in await text(page, '.about-facts'))
            await ctx.close()

            ctx, page, errors = await open_about(b, "localStorage.setItem('ember.lang', 'en')")
            check('stored en: <html lang> is en', await page.evaluate('document.documentElement.lang') == 'en')
            en_date = await text(page, '.about-facts')
            check('stored en: the build date is written 18 Dec 2026', re.search(r'\b\d{1,2} [A-Z][a-z]{2,3} \d{4}\b', en_date) is not None, en_date)
            check('stored en: the navigation is English (new texts come in both languages)', await text(page, '.shell-nav a >> nth=0') == 'Today' and await text(page, '.shell-nav a >> nth=4') == 'Profile')
            check('stored en: the skip link is English', await text(page, '.skip-link') == 'Skip to content')
            check('stored en: the history lists every version with English texts', await page.locator('.about-entry').count() >= 5 and 'Released 14 Dec 2026' in await text(page, '.about-entry[data-version="0.1.0"]') and 'The foundation of the app' in await text(page, '.about-entry[data-version="0.1.0"]'))
            history = await text(page, '.about-history')
            check('stored en: no Czech letter in the whole history', not re.search(r'[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]', history), history[:200])
            check('stored en: the MRD reference to the appendix is English', 'Appendix A' in history and 'Příloha' not in history)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#view')
            check('stored en: the language survives a change of view', await page.evaluate('document.documentElement.lang') == 'en')
            check('stored en: no console errors', not errors, errors[:3])
            await ctx.close()

            ctx, page, errors = await open_about(b, "localStorage.setItem('ember.lang', 'xx')")
            check('an unknown stored language is Czech', await page.evaluate('document.documentElement.lang') == 'cs' and CZ_DATE in await text(page, '.about-facts'))
            check('an unknown stored language: no console errors', not errors, errors[:3])
            await ctx.close()

            ctx, page, errors = await open_about(b, "Storage.prototype.getItem = () => { throw new Error('blocked') }")
            check('blocked storage is Czech and the app starts', await page.evaluate('document.documentElement.lang') == 'cs' and CZ_DATE in await text(page, '.about-facts'))
            check('blocked storage: no console errors', not errors, errors[:3])
            await ctx.close()

            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
