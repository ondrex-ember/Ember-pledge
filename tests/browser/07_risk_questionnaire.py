import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL='http://localhost:8092/'
fails=[]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
ALL="""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const r=await d.getAll(c,'risk_day_questionnaires');const p=await d.getProfile(c);c.close();return {r,p}})()"""
async def answer(page, ids_yes=(), ids_unknown=()):
    ids=await page.evaluate("[...new Set([...document.querySelectorAll('#risk-form input[type=radio]')].map(i=>i.name))]")
    for i in ids:
        v='yes' if i in ids_yes else 'unknown' if i in ids_unknown else ('yes' if i=='support_available' else 'no')
        await page.check(f'#risk-form input[name={i}][value={v}]')
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8092'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(); page=await ctx.new_page()
            errors=[]; outside=[]
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None); page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('request',lambda r: outside.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') else None)
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#risk-card')
            check('Dnes always has a link to the questionnaire', await page.locator('#risk-link').count()==1)
            check('card is not highlighted by default (warnings off)', await page.locator('#risk-card.notice').count()==0)
            check('nav still has 5 tabs (questionnaire is not a tab)', await page.locator('.shell-nav a').count()==5)
            await page.click('#risk-link'); await page.wait_for_selector('#risk-form')
            check('emergency numbers on top', '155' in await text(page,'#risk-emergency') and '112' in await text(page,'#risk-emergency'))
            check('test badge + test note', 'Testovací verze' in await text(page,'h2') and 'neprošly lékařskou revizí' in await text(page,'main'))
            check('16 questions x 3 answers', await page.locator('#risk-form input[type=radio]').count()==48)
            # incomplete -> nothing saved
            await page.check('#risk-form input[name=tremor][value=no]'); await page.click('#risk-submit')
            await page.wait_for_selector("#risk-message:has-text('Odpověz prosím na všechny otázky')")
            check('incomplete form is not saved', len((await page.evaluate(ALL))['r'])==0)
            # all no
            await answer(page); await page.click('#risk-submit'); await page.wait_for_selector('#risk-result')
            t=await text(page,'#risk-result')
            check('all "no": no doctor recommendation, not "safe", says care not excluded', 'nevylučuje potřebu péče' in t and 'bezpečn' not in t.lower(), t)
            r=(await page.evaluate(ALL))['r']
            check('record saved', len(r)==1 and r[0]['doctor_recommendation'] is False and len(r[0]['responses'])==16, r)
            check('record has disclaimer', 'Orientační' in r[0]['disclaimer'])
            # symptom -> contact
            await answer(page, ids_yes=['tremor']); await page.click('#risk-submit')
            await page.wait_for_selector("#risk-result-text:has-text('kontaktovat lékaře ještě dnes')")
            check('symptom -> contact doctor today', await page.locator('#risk-result.result-contact').count()==1)
            # red flag -> urgent role alert
            await answer(page, ids_yes=['seizure']); await page.click('#risk-submit')
            await page.wait_for_selector('#risk-result.result-urgent')
            check('red flag -> urgent, role=alert', await page.locator('#risk-result.result-urgent[role=alert]').count()==1)
            # unknown never "no"
            await answer(page, ids_unknown=['tremor']); await page.click('#risk-submit')
            await page.wait_for_selector("#risk-result.result-contact")
            check('"Nevím" raises the level', True)
            # self harm shows the crisis line
            await answer(page, ids_yes=['self_harm']); await page.click('#risk-submit')
            await page.wait_for_selector("#risk-result-text:has-text('116 123')")
            check('self-harm answer adds crisis line', True)
            data=await page.evaluate(ALL)
            check('5 records, history lists them', len(data['r'])==5 and await page.locator('#risk-history-list li').count()==5)
            check('questionnaire does not touch check-ins', await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const c=await d.openDb();const r=await d.getAll(c,'daily_checkins');c.close();return r.length})()""")==0)
            check('answers not echoed in messages', 'self_harm' not in await text(page,'#risk-message'))

            # warnings off by default; switch on in settings; prompt appears on day 1-3 only
            await page.goto(URL+'#/nastaveni'); await page.wait_for_selector('#set-warnings'); await page.click('#set-warnings > summary'); await page.wait_for_selector('#warn-enabled')
            check('warnings default off', not await page.is_checked('#warn-enabled') and not await page.is_checked('#warn-risk-day'))
            await page.check('#warn-enabled'); await page.wait_for_selector("#settings-message:has-text('upozornění je uloženo')")
            await page.check('#warn-risk-day'); await page.wait_for_timeout(300)
            w=(await page.evaluate(ALL))['p']['settings']['warnings']
            check('warnings stored, thresholds untouched', w['enabled'] and w['risk_day_enabled'] and w['threshold_days']==[] and w['streak_enabled'] is False, w)
            # run day 2: lapse yesterday-1, confirmed yesterday and today
            await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');
              const c=await d.openDb();const t=s.localDate(new Date());
              await d.saveCheckin(c,{id:'l',date:s.addDays(t,-2),abstinent:false,mood:null,symptoms:[]});
              await d.saveCheckin(c,{id:'a',date:s.addDays(t,-1),abstinent:true,mood:null,symptoms:[]});
              c.close();})()""")
            await page.goto(URL+'#/dnes'); await page.reload(); await page.wait_for_selector('#risk-card')
            check('prompt shown in run day 2 (highlighted card)', await page.locator('#risk-card.notice').count()==1 and 'prvních dnech' in await text(page,'#risk-card'))
            await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');
              const c=await d.openDb();const t=s.localDate(new Date());
              await d.saveCheckin(c,{id:'l',date:s.addDays(t,-6),abstinent:false,mood:null,symptoms:[]});
              for (let n=1;n<=5;n++) await d.saveCheckin(c,{id:'x'+n,date:s.addDays(t,-n),abstinent:true,mood:null,symptoms:[]});
              c.close();})()""")
            await page.reload(); await page.wait_for_selector('#risk-card')
            check('no prompt after day 3, link still there', await page.locator('#risk-card.notice').count()==0 and await page.locator('#risk-link').count()==1)
            check('no style attributes (CSP)', await page.locator('[style]').count()==0)
            await ctx.set_offline(True); await page.goto(URL+'#/dotaznik'); await page.reload(); await page.wait_for_selector('#risk-form')
            check('works offline', True)
            check('no console errors', not errors, errors)
            check('no outside requests', not outside, outside)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
