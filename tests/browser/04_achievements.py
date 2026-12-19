import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8095/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8095'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            page=await (await b.new_context()).new_page()
            errors=[]; page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            await page.goto(URL+'#/uspechy'); await page.wait_for_selector('#unlocked-none')
            check('empty state', 'Zatím žádný milník' in await text(page,'#unlocked-none'))
            check('next milestones shown', '1. potvrzený den (ještě 1 den)' in await text(page,'#next-list') and 'počítá se od prvního potvrzeného dne' in await text(page,'#next-list'), await text(page,'#next-list'))
            await page.click('summary'); check('rules visible', 'Získané milníky zůstávají' in await page.inner_text('details'))

            # a series was started yesterday; the first confirmed day is yesterday, confirmed this morning
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const td=await import('/src/domain/today.js');
              const c=await db.openDb(); const now=Date.now();
              await db.saveProfile(c, td.profileWithAbstinenceStart(null, now-30*3600*1000, now)); c.close();})()""")
            await page.click('nav a[href="#/dnes"]'); await page.wait_for_selector('#morning-yes')
            check('today itself never earns a milestone: still none before the morning confirmation', await page.locator('#morning-card[data-status=unrecorded]').count() == 1)
            await page.click('#morning-yes')
            await page.wait_for_selector("#today-message:has-text('Nový milník: 1. potvrzený den.')")
            check('confirming yesterday reports the new milestone', True)
            await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.wait_for_selector('#unlocked-list')
            check('milestone is listed', await page.locator('#unlocked-list li[data-id="days-1"]').count()==1)

            # seed 13 more confirmed days in the past + the first one a month+ ago -> several unlock at once
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const st=await import('/src/domain/streak.js');
              const c=await db.openDb(); const today=st.localDate(new Date());
              for (let n=1;n<=40;n++) await db.saveCheckin(c,{id:'s'+n,date:st.addDays(today,-n),abstinent:true,mood:null,symptoms:[]});
              c.close();})()""")
            await page.reload(); await page.wait_for_selector('#unlocked-list')
            ids=await page.evaluate("[...document.querySelectorAll('#unlocked-list li')].map(li=>li.dataset.id)")
            check('days up to 29 and the first calendar month unlocked', all(f'days-{n}' in ids for n in [1,7,14,20,29]) and 'month-1' in ids and 'month-3' not in ids, ids)
            check('next milestone is the 3-month one', 'Další' and '3 měsíce od začátku' in await text(page,'#next-list'), await text(page,'#next-list'))

            # a lapse never removes anything
            before=await page.evaluate("document.querySelectorAll('#unlocked-list li').length")
            await page.click('nav a[href="#/dnes"]'); await page.wait_for_selector('#morning-details', state='attached')
            await page.evaluate("document.querySelector('#morning-row').open = true")
            await page.click('#morning-details summary')
            await page.check('#morning-details input[name=abstinent][value=no]'); await page.click('#morning-details button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.wait_for_selector('#unlocked-list')
            after=await page.evaluate("document.querySelectorAll('#unlocked-list li').length")
            check('lapse does not remove milestones', after==before, (before,after))

            # Bar: pending notice, no numbers
            await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.click('.shell-subnav a[href="#/pokrok/uspora"]'); await page.wait_for_selector('#bac-pending')
            t=await text(page,'#bac-pending')
            check('bar shows the clinical-review notice', 'Čeká se na klinickou revizi' in t and not any(ch.isdigit() for ch in t), t)
            check('no console errors', not errors, errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
