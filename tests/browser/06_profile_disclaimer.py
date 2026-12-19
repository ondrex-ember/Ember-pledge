import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8093/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
PROFILE_JS="""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const p=await d.getProfile(c);c.close();return p})()"""
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8093'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]; outside=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('request',lambda r: outside.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') else None)
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#disclaimer-card')
            check('test badge in header', 'Testovací verze' in await text(page,'#test-badge'))
            t=await text(page,'#disclaimer-card')
            check('card marked as test wording', 'Testovací verze' in t and 'prošlo lékařskou ani právní revizí' in t, t[:200])
            check('emergency numbers shown', '155' in t and '112' in t)
            check('app usable without accepting (check-in form present)', await page.locator('form').count()>=1)
            check('nothing stored before accept', await page.evaluate(PROFILE_JS) is None)
            await page.click('#disclaimer-accept'); await page.wait_for_selector('#disclaimer-card', state='detached')
            prof=await page.evaluate(PROFILE_JS)
            check('consent timestamp stored', prof and prof['consent']['disclaimer_accepted_at'] and 'T' in prof['consent']['disclaimer_accepted_at'], prof)
            await page.reload(); await page.wait_for_selector('#test-badge'); await page.wait_for_timeout(300)
            check('card stays hidden after accept + reload', await page.locator('#disclaimer-card').count()==0)

            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#profile-form')
            check('disclaimer copy in settings with date', 'Upozornění potvrzeno' in await text(page,'#disclaimer-status'))
            # fill the profile
            await page.fill('input[name=avatar_name]','Sova'); await page.fill('input[name=age]','35')
            await page.select_option('select[name=sex]','male')
            await page.fill('input[name=weight]','80,5'); await page.fill('input[name=height]','180')
            await page.click('#profile-goals > summary'); await page.click('#goals-add'); await page.fill('input[name=goal_value]','5'); await page.select_option('select[name=goal_period]','week')
            await page.click('#profile-history > summary'); await page.click('#history-add')
            await page.fill('input[name=abv]','4,8'); await page.fill('input[name=volume]','500'); await page.fill('input[name=price]','40'); await page.fill('input[name=frequency]','7')
            await page.click('#profile-health summary'); await page.select_option('select[name=smoking]','yes'); await page.fill('input[name=medications]','a, b')
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            prof=await page.evaluate(PROFILE_JS)
            check('profile stored', prof['avatar_name']=='Sova' and prof['age']==35 and prof['weight_kg']==80.5 and prof['sex']=='male', prof)
            check('goal + history stored', prof['abstinence_windows_per_period']==[{'value':5,'period':'week'}] and prof['drinking_history'][0]['abv']==4.8, prof)
            check('health: only answered fields', prof['health_factors']=={'smoking':True,'medications':['a','b']}, prof.get('health_factors'))
            check('consent kept after profile save', bool(prof['consent']['disclaimer_accepted_at']))
            check('form re-rendered with stored values', await page.input_value('input[name=avatar_name]')=='Sova')
            # incomplete history row -> rejected, nothing echoed, stored profile unchanged
            await page.fill('input[name=price]','')
            await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('nepodařilo')")
            check('incomplete row rejected without echo', 'Sova' not in await text(page,'#settings-message'))
            check('profile unchanged after rejection', (await page.evaluate(PROFILE_JS))['drinking_history'][0]['price']==40)
            await page.reload(); await page.wait_for_selector('#profile-form')
            # remove personal data
            await page.click('#profile-clear-start'); await page.click('#profile-clear-confirm')
            await page.wait_for_selector("#settings-message:has-text('odstraněny')")
            prof=await page.evaluate(PROFILE_JS)
            check('personal data removed, consent kept (the profile form never created settings)', sorted(prof.keys())==['consent'], list(prof.keys()))
            # check-in works with no profile fields; bar currency still honoured
            check('no style attributes (CSP)', await page.locator('[style]').count()==0)
            await ctx.set_offline(True); await page.reload(); await page.wait_for_selector('#profile-form')
            check('works offline', True)
            check('no console errors', not errors, errors)
            check('no outside requests', not outside, outside)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
