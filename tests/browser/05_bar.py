import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8094/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8094'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]; outside=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('request',lambda r: outside.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') else None)
            await page.goto(URL+'#/bar'); await page.wait_for_selector('#bar-presets')
            t=await text(page,'#bar-body')
            check('no "undefined" in the view', 'undefined' not in t, t[:200])
            check('empty state offers presets', await page.locator('#bar-add').count()==0)
            check('BAC pending card', await page.locator('#bac-pending').count()==1)
            await page.click('#bar-presets'); await page.wait_for_selector('#bar-add')
            check('4 preset tiles', await page.locator('.beer-type').count()==4)
            check('one tile active', await page.locator('.beer-type.active').count()==1)
            # select another and add 3 portions
            await page.click('.beer-type:has-text("Speciálek")')
            await page.wait_for_selector('.beer-type.active:has-text("Speciálek")')
            for i in range(3):
                await page.click('#bar-add'); await page.wait_for_selector(f"#bar-message:has-text('Přidáno')")
                await page.wait_for_timeout(50)
            stats=await text(page,'#bar-stats')
            check('stats show portions', '3' in stats, stats)
            money=await text(page,'#bar-money')
            check('money 3×40 = 120 in all windows', money.count('120')>=5, money)
            await page.wait_for_selector('#bar-undo'); await page.click('#bar-undo')
            await page.wait_for_selector("#bar-message:has-text('byl vrácen')")
            check('undo reduces to 2 → 80', '80' in await text(page,'#bar-money'), await text(page,'#bar-money'))
            check('chart rendered, role=img', await page.locator('svg.chart[role=img]').count()==1 and await page.locator('svg.chart rect').count()==7)
            check('no style attributes (CSP)', await page.locator('[style]').count()==0)
            # currency
            # build 33: the currency is chosen in Profil > Jednotky a měna; the editor of Úspora shows a note with a link to it
            await page.click('#bar-editor summary')
            check('editor shows the currency note and a link to Profil, no select', await page.locator('#bar-currency').count()==0 and 'CZK' in await text(page,'#bar-currency-note') and await page.get_attribute('#bar-currency-link','href')=='#/profil', await text(page,'#bar-currency-note'))
            await page.click('#bar-currency-link'); await page.wait_for_selector('#set-units'); await page.click('#set-units > summary')
            await page.select_option('#settings-currency','EUR'); await page.wait_for_selector("#settings-message:has-text('Měna uložena')")
            await page.goto(URL+'#/pokrok/uspora'); await page.wait_for_selector('#bar-money')
            await page.click('#bar-editor summary')
            check('the note follows the saved currency', 'EUR' in await text(page,'#bar-currency-note'), await text(page,'#bar-currency-note'))
            check('currency applied to money', 'EUR' in await text(page,'#bar-money') or '€' in await text(page,'#bar-money'), await text(page,'#bar-money'))
            prof=await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const p=await d.getProfile(c);c.close();return p&&p.settings&&p.settings.currency})()""")
            check('currency persisted in profile', prof=='EUR', prof)
            # delete blocked for a used drink
            await page.click('#bar-editor summary') if not await page.locator('#bar-editor[open]').count() else None
            await page.click('[data-remove]:near(:text("Speciálek"))') if False else None
            ids=await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const l=await d.getAll(c,'bar_consumption_log');const r=await d.getAll(c,'bar_drinks');c.close();return {used:l[0].drink_id,all:r.map(x=>x.id)}})()""")
            await page.click(f'[data-remove="{ids["used"]}"]'); await page.wait_for_selector("#bar-message:has-text('nejde smazat')")
            check('delete of a used drink is blocked', await page.locator(f'[data-remove="{ids["used"]}"]').count()==1)
            unused=[i for i in ids['all'] if i!=ids['used']][0]
            await page.click(f'[data-remove="{unused}"]'); await page.wait_for_selector("#bar-message:has-text('byl smazán')")
            check('unused drink deleted', await page.locator('.beer-type').count()==3)
            # add new drink
            await page.click('#bar-new-drink'); await page.wait_for_selector('#bar-drink-form')
            await page.fill('#name','Test pivo'); await page.fill('#abv_percent','4,5'); await page.fill('#volume_ml','330'); await page.fill('#price','49,5')
            await page.click('#bar-drink-form button[type=submit]'); await page.wait_for_selector("#bar-message:has-text('Nápoj uložen')")
            check('new drink saved (comma decimals)', await page.locator('.beer-type:has-text("Test pivo")').count()==1)
            # invalid
            await page.click('#bar-new-drink'); await page.wait_for_selector('#bar-drink-form')
            await page.fill('#name','X'); await page.fill('#abv_percent','200'); await page.fill('#volume_ml','330'); await page.fill('#price','1')
            await page.click('#bar-drink-form button[type=submit]'); await page.wait_for_selector("#bar-message:has-text('Nepodařilo')")
            check('invalid abv rejected, no value echoed', '200' not in await text(page,'#bar-message'))
            # reload persistence, offline
            await page.reload(); await page.wait_for_selector('#bar-add')
            check('selection + data persist', await page.locator('.beer-type').count()==4)
            await page.wait_for_timeout(500)
            await ctx.set_offline(True); await page.reload(); await page.wait_for_selector('#bar-add')
            check('works offline', True)
            check('no console errors', not errors, errors)
            check('no outside requests', not outside, outside)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
