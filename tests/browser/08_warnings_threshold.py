import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8091/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
PROF="""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const p=await d.getProfile(c);c.close();return p})()"""
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8091'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]; page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#set-warnings'); await page.click('#set-warnings > summary'); await page.wait_for_selector('#warn-streak')
            await page.fill('#warn-thresholds','3, 1, x'); await page.click('#warn-thresholds-save')
            await page.wait_for_selector("#settings-message:has-text('celá čísla')")
            check('invalid thresholds rejected with hint', (await page.evaluate(PROF)) is None)
            await page.fill('#warn-thresholds','3, 1'); await page.click('#warn-thresholds-save')
            await page.wait_for_selector("#settings-message:has-text('uloženo')")
            w=(await page.evaluate(PROF))['settings']['warnings']
            check('thresholds sorted + stored, notice switch off', w['threshold_days']==[1,3] and w['streak_enabled'] is False, w)
            await page.check('#warn-streak'); await page.wait_for_timeout(300)
            await page.check('#warn-enabled'); await page.wait_for_timeout(300)
            w=(await page.evaluate(PROF))['settings']['warnings']
            check('switches stored independently', w['streak_enabled'] and w['enabled'] and w['threshold_days']==[1,3], w)
            # profile name -> greeting; day 3 streak -> threshold note
            await page.fill('input[name=avatar_name]','Sova'); await page.click('#profile-save'); await page.wait_for_selector("#settings-message:has-text('Profil je uložen')")
            check('profile save keeps warnings', (await page.evaluate(PROF))['settings']['warnings']['threshold_days']==[1,3])
            await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');
              const c=await d.openDb();const t=s.localDate(new Date());
              for (let n=1;n<=3;n++) await d.saveCheckin(c,{id:'k'+n,date:s.addDays(t,-n),abstinent:true,mood:null,symptoms:[]});
              c.close();})()""")
            await page.goto(URL+'#/dnes'); await page.reload(); await page.wait_for_selector('#streak-days')
            check('greeting with avatar name', 'Sova' in await text(page,'#avatar-greeting'))
            check('threshold note on day 3 (neutral)', '3 dny' in await text(page,'#threshold-note'), await page.inner_text('main'))
            await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');
              const c=await d.openDb();const t=s.localDate(new Date());
              await d.saveCheckin(c,{id:'k4',date:s.addDays(t,-4),abstinent:true,mood:null,symptoms:[]});c.close();})()""")
            await page.reload(); await page.wait_for_selector('#streak-days')
            check('no note on day 4', await page.locator('#threshold-note').count()==0)
            # questionnaire delete
            await page.goto(URL+'#/dotaznik'); await page.wait_for_selector('#risk-form')
            ids=await page.evaluate("[...new Set([...document.querySelectorAll('#risk-form input[type=radio]')].map(i=>i.name))]")
            for i in ids: await page.check(f'#risk-form input[name={i}][value={"yes" if i=="support_available" else "no"}]')
            await page.click('#risk-submit'); await page.wait_for_selector('#risk-history-list li')
            await page.click('#risk-history-list [data-remove]'); await page.click('#risk-history-list [data-confirm]')
            await page.wait_for_selector('#risk-history-empty')
            check('record deleted after confirmation', True)
            check('no console errors', not errors, errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
