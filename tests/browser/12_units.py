import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
OPEN_ROWS = "document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })"
URL='http://localhost:8094/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
PROFILE_JS="""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const p=await d.getProfile(c);c.close();return p})()"""
SEED_JS="""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();
 await d.saveProfile(c,{weight_kg:70,height_cm:177.8,drinking_history:[{type:'beer',abv:5,volume_ml:500,price:40,frequency_per_week:3}]});
 await d.putRecord(c,d.STORE.BAR_DRINKS,{id:'d1',name:'Test',type:'beer',abv_percent:5,volume_ml:500,price:40});c.close()})()"""
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8094'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#profile-form'); await page.evaluate(OPEN_ROWS)
            await page.evaluate(SEED_JS); await page.reload(); await page.wait_for_selector('#profile-form'); await page.evaluate(OPEN_ROWS); await page.wait_for_timeout(200)
            check('metric by default', await page.is_checked('#unit-metric') and await page.input_value('input[name=weight]')=='70')
            check('metric labels', 'Hmotnost (kg)' in await text(page,'#profile-form') and 'Výška (cm)' in await text(page,'#profile-form'))
            # unsaved edit in the form must survive the switch
            await page.fill('input[name=weight]','80')
            await page.click('#unit-imperial'); await page.wait_for_selector("#settings-message:has-text('Jednotky uloženy')")
            check('preference stored at once', (await page.evaluate(PROFILE_JS))['settings']['unit_preference']=='imperial')
            check('unsaved weight converted (80 kg -> 176.4 lb)', await page.input_value('input[name=weight]')=='176.4', await page.input_value('input[name=weight]'))
            check('height converted (177.8 cm -> 70 in)', await page.input_value('input[name=height]')=='70')
            check('volume converted (500 ml -> 16.9 fl oz)', await page.input_value('input[name=volume]')=='16.9')
            ft=await text(page,'#profile-form'); check('imperial labels', all(x in ft for x in ['Hmotnost (lb)','Výška (in)','Objem porce (fl oz)']))
            check('stored values untouched by switching', (await page.evaluate(PROFILE_JS))['weight_kg']==70)
            # save without touching height/volume: stored exactly, weight converted back
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            prof=await page.evaluate(PROFILE_JS)
            check('untouched fields keep exact canonical values', prof['height_cm']==177.8 and prof['drinking_history'][0]['volume_ml']==500, prof)
            check('edited weight stored in kg', abs(prof['weight_kg']-80)<0.05, prof['weight_kg'])
            # typing imperial values
            await page.fill('input[name=weight]','154'); await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            check('154 lb stored as 69.85 kg', (await page.evaluate(PROFILE_JS))['weight_kg']==69.85)
            check('form still shows what was typed', await page.input_value('input[name=weight]')=='154')
            # bar in imperial
            await page.goto(URL+'#/bar'); await page.wait_for_selector('.beer-type')
            check('bar tile in fl oz', '16,9 fl oz' in await text(page,'.beer-type'), await text(page,'.beer-type'))
            await page.click('#bar-editor summary')
            await page.wait_for_selector('#bar-new-drink'); await page.click('[data-edit="d1"]'); await page.wait_for_selector('#bar-drink-form')
            check('drink form label + value in fl oz', 'Objem porce (fl oz)' in await text(page,'#bar-drink-form') and await page.input_value('#volume_ml')=='16.9')
            await page.click('#bar-drink-form button[type=submit]'); await page.wait_for_selector("#bar-message:has-text('Nápoj uložen')")
            vol=await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const a=await d.getAll(c,d.STORE.BAR_DRINKS);c.close();return a[0].volume_ml})()""")
            check('saving an untouched drink keeps 500 ml', vol==500, vol)
            # back to metric
            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#profile-form'); await page.evaluate(OPEN_ROWS); await page.wait_for_timeout(200)
            check('imperial persisted', await page.is_checked('#unit-imperial'))
            await page.click('#unit-metric'); await page.wait_for_selector("#settings-message:has-text('Jednotky uloženy')")
            check('metric again: kg shown', await page.input_value('input[name=weight]')=='69.85', await page.input_value('input[name=weight]'))
            check('no style attributes (CSP)', await page.locator('[style]').count()==0)
            check('no console errors', not errors, errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
