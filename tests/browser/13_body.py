import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8096/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
SEED_JS="""(async(n)=>{
  const db=await import('/src/data/db.js'); const st=await import('/src/domain/streak.js');
  const c=await db.openDb(); const today=st.localDate(new Date());
  for (let i=1;i<=n;i++) await db.saveCheckin(c,{id:'b'+i,date:st.addDays(today,-i),abstinent:true,mood:null,symptoms:[]});
  c.close();})"""
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8096'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            page=await (await b.new_context()).new_page()
            errors=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            # Pokrok > Tělo (build 28): the overview of the systems moved here from Svět
            await page.goto(URL+'#/pokrok/telo'); await page.wait_for_selector('#body-systems')

            check('Pokrok tab is current, sub-tab Tělo', await text(page,'.shell-nav a[aria-current=page]')=='Pokrok' and await text(page,'.shell-subnav a[aria-current=page]')=='Tělo')
            check('disclaimer always visible', 'Orientační a neověřený obsah' in await text(page,'#body-disclaimer') and '155' in await text(page,'#body-disclaimer') and 'není lékařská rada' in (await text(page,'#body-disclaimer')).lower().replace('není to lékařská rada','není lékařská rada'))
            check('five systems', await page.locator('.body-system').count()==5)
            names=await page.evaluate("[...document.querySelectorAll('.body-system h3')].map(h=>h.textContent)")
            check('system names', names==['Játra','Mozek','Srdce a tlak','Střeva','Spánek'], names)
            check('empty start: first stage everywhere', await page.evaluate("[...document.querySelectorAll('.body-system')].every(s=>s.dataset.stage==='start')"))
            check('no series yet', 'Zatím nemáš aktuální sérii' in await text(page,'#body-streak'))
            check('no percentages in the view', '%' not in await text(page,'#body-systems-content'))

            # Svět keeps the flame and a link to the systems, holds no systems and (build 33) no disclaimer card: the home is on screen at once
            await page.goto(URL+'#/telo'); await page.wait_for_selector('#body-content svg.avatar')
            check('Svět tab is current (#/telo is an entry to Svět)', await text(page,'.shell-nav a[aria-current=page]')=='Svět')
            check('Svět has no disclaimer card and the home picture follows the heading directly', await page.locator('#body-disclaimer').count()==0 and 'Orientační a neověřený obsah' not in await text(page,'#view') and await page.evaluate("document.querySelector('#avatar-card').getBoundingClientRect().top - document.querySelector('#view h2').getBoundingClientRect().bottom < 40"))
            check('Svět no longer holds the systems', await page.locator('#body-systems').count()==0 and await page.locator('.body-system').count()==0)
            check('avatar is the spark', await page.get_attribute('svg.avatar','data-tier')=='spark' and 'Jiskra' in await text(page,'#avatar-name'))
            check('avatar has an accessible name', 'Plamen: Jiskra' == await page.get_attribute('svg.avatar','aria-label'))
            check('no percentages on Svět', '%' not in await text(page,'#body-content'))
            check('one link to Pokrok > Tělo', await page.locator('#body-systems-link a[href="#/pokrok/telo"]').count()==1 and await page.locator('a[href="#/pokrok/telo"]').count()==1)
            await page.click('#body-systems-link a'); await page.wait_for_selector('#body-systems')
            check('the link opens the systems', await page.locator('.body-system').count()==5 and await text(page,'.shell-subnav a[aria-current=page]')=='Tělo')

            # 40 confirmed days: month-1 stages, steady flame, sources are DOI links
            await page.evaluate(SEED_JS+"(40)")
            await page.reload(); await page.wait_for_selector('#body-systems')
            stages=await page.evaluate("Object.fromEntries([...document.querySelectorAll('.body-system')].map(s=>[s.id,s.dataset.stage]))")
            check('stages after 40 days', stages=={'body-liver':'month1','body-brain':'months','body-heart':'month1','body-gut':'weeks3','body-sleep':'month1'}, stages)
            await page.click('#body-liver > summary'); await page.click('#body-liver details summary')
            href=await page.get_attribute('#body-liver details a','href')
            check('source is a doi.org link, noopener', href=='https://doi.org/10.1136/bmjopen-2017-020673' and 'noopener' in (await page.get_attribute('#body-liver details a','rel')), href)
            await page.goto(URL+'#/pokrok/telo'); await page.reload(); await page.wait_for_selector('#body-systems')
            await page.click('#body-heart > summary'); await page.click('#body-heart details summary')
            check('abstract-only label shown for heart sources', 'prověřeno jen podle souhrnu' in await text(page,'#body-heart details'))
            await page.goto(URL+'#/svet'); await page.wait_for_selector('#body-content svg.avatar')
            check('flame grew with the milestone', await page.get_attribute('svg.avatar','data-tier')=='steady' and 'Stálý oheň' in await text(page,'#avatar-name'))

            # a relapse resets the body stages but the flame stays
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#morning-details', state='attached')
            await page.evaluate("document.querySelector('#morning-row').open = true")
            await page.click('#morning-details summary')
            await page.check('#morning-details input[name=abstinent][value=no]'); await page.click('#morning-details button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            await page.click('.shell-nav a[href="#/svet"]'); await page.wait_for_selector('#body-content svg.avatar')
            check('flame never shrinks', await page.get_attribute('svg.avatar','data-tier')=='steady')
            await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.click('.shell-subnav a[data-sub=body]'); await page.wait_for_selector('#body-systems')
            stages=await page.evaluate("[...document.querySelectorAll('.body-system')].map(s=>s.dataset.stage)")
            check('stages follow the current series', all(s=='start' for s in stages), stages)
            check('no console errors', errors==[], errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
