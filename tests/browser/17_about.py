import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8097/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
_v=open(os.path.join(ROOT,'src','version.js'),encoding='utf8').read()
VERSION=re.search(r"APP_VERSION = '([^']+)'",_v).group(1)
BUILD=re.search(r"BUILD = (\d+)",_v).group(1)
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8097'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#version-link')
            check('header h1 unchanged', await text(page,'header h1')=='Ember Pledge')
            check('header shows version and build', await text(page,'#version-link')==f'v{VERSION} · build {BUILD}', await text(page,'#version-link'))
            check('test badge still shown', await text(page,'#test-badge')=='Testovací verze')
            label=await page.get_attribute('#version-link','aria-label')
            check('aria-label contains the visible text (WCAG 2.5.3)', label.startswith(f'v{VERSION} · build {BUILD}'), label)
            await page.click('#version-link'); await page.wait_for_selector('#about-version')
            check('link opens #/o-aplikaci', page.url.endswith('#/o-aplikaci'), page.url)
            check('title is O aplikaci', (await page.title()).startswith('O aplikaci'), await page.title())
            check('no tab is marked current on About', await page.locator('nav a[aria-current="page"]').count()==0)
            check('about shows version', await text(page,'#about-version')==VERSION)
            check('about shows build', await text(page,'#about-build')==BUILD)
            n=await page.locator('.about-entry').count()
            check('history lists every version', n>=5, n)
            first=page.locator('.about-entry').first
            check('top entry is the current version', await first.get_attribute('data-version')==VERSION)
            check('current version is shown as working, without a date', 'Rozpracováno' in await first.inner_text() and 'Vydáno' not in await first.inner_text())
            released=await text(page,'.about-entry[data-version="0.1.0"]')
            check('released entry shows its date and build', 'Vydáno 14. 12. 2026' in released and 'build 13' in released, released)
            check('reused-label note shown', 'Štítek buildu 16' in await text(page,'.about-entry[data-version="0.4.0"]'))
            check('headings: one h1, view title is an h2', await page.locator('h1').count()==1 and await page.locator('main h2', has_text='O aplikaci').count()==1)
            check('no style attributes (CSP)', await page.locator('[style]').count()==0)
            # link from settings
            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#about-link')
            check('settings links to About', f'v{VERSION}, build {BUILD}' in await text(page,'#about-link'))
            await page.click('#about-link'); await page.wait_for_selector('#about-version')
            # export carries the version
            exp=await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const e=await import('/src/data/export.js');const c=await d.openDb();const x=await e.buildExport(c);c.close();return x.app_version})()""")
            check('export app_version has version and build', exp==f'{VERSION}+b{BUILD}', exp)
            check('no console errors', not errors, errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
