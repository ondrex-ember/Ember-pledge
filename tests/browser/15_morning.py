import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
import asyncio, subprocess, time
from playwright.async_api import async_playwright

URL = 'http://localhost:8100/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

async def text(page, sel):
    return (await page.inner_text(sel)).strip()

ALL = """(async()=>{const m=await import('/src/data/db.js');const c=await m.openDb();
  const r={checkins:await m.getAll(c,'daily_checkins'),relapses:await m.getAll(c,'relapse_events'),profile:await m.getProfile(c)};c.close();return r})()"""
START_AGO = """async (hours)=>{const db=await import('/src/data/db.js');const td=await import('/src/domain/today.js');
  const c=await db.openDb();const now=Date.now();
  await db.saveProfile(c, td.profileWithAbstinenceStart(null, now-hours*3600*1000, now));c.close();}"""

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8100'], cwd=ROOT)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            page = await (await b.new_context()).new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))

            # ---------------- "Začít novou sérii": always available, asks first when a series runs
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#series-start')
            check('no series yet', 'zatím neběží' in await text(page, '#series-state'))
            await page.click('#series-start')
            await page.wait_for_selector("#today-message:has-text('Nová série začala')")
            check('series started: hours run from now', 'Hodiny běží od' in await text(page, '#series-state'), await text(page, '#series-state'))
            check('starting confirms no day', 'Potvrzené dny celkem: 0' == await text(page, '#confirmed-days') and await page.locator('#morning-card').count() == 0)
            check('profile holds the start time', (await page.evaluate(ALL))['profile']['abstinence_started_at'] is not None)
            await page.click('#series-start')
            check('a running series asks before restarting', await page.is_visible('#series-confirm') and not await page.is_visible('#series-start'))
            await page.click('#series-confirm-no')
            check('cancel keeps the series', await page.is_visible('#series-start') and not await page.is_visible('#series-confirm'))
            before = (await page.evaluate(ALL))['profile']['abstinence_started_at']
            await page.wait_for_timeout(1100)
            await page.click('#series-start'); await page.click('#series-confirm-yes')
            await page.wait_for_selector("#today-message:has-text('Nová série začala')")
            after = (await page.evaluate(ALL))['profile']['abstinence_started_at']
            check('restart moves the start to now, nothing else changes', after > before and (await page.evaluate(ALL))['checkins'] == [], (before, after))

            # ---------------- morning: "Pil/a jsem" for yesterday, with drinks
            await page.evaluate(START_AGO, 30)
            await page.reload(); await page.wait_for_selector('#morning-card')
            check('yesterday is asked about', await page.locator('#morning-card[data-status=unrecorded]').count() == 1)
            check('drink form is hidden until asked', not await page.is_visible('#morning-drinks'))
            await page.click('#morning-no')
            check('"Pil/a jsem" opens the drink form', await page.is_visible('#day-slip-form'))
            await page.click('#day-slip-save')
            check('a time is required (nothing is saved without it)', await page.evaluate("document.querySelector('#day-slip-time').validity.valueMissing") and (await page.evaluate(ALL))['relapses'] == [])
            await page.fill('#day-slip-time', '23:10')
            await page.click('#day-slip-drinks-add')
            await page.select_option('#day-slip-drinks-rows select[name=pick]', '__custom')
            await page.fill('#day-slip-drinks-rows input[name=name]', 'Pivo doma')
            await page.fill('#day-slip-drinks-rows input[name=count]', '3')
            await page.fill('#day-slip-drinks-rows input[name=volume]', '500')
            await page.fill('#day-slip-drinks-rows input[name=abv]', '4,8')
            await page.fill('#day-slip-note', 'oslava')
            await page.click('#day-slip-save')
            await page.wait_for_selector("#today-message:has-text('Zapsáno')")
            data = await page.evaluate(ALL)
            ev = data['relapses'][0]
            yesterday = await page.evaluate("(async()=>{const s=await import('/src/domain/streak.js');return s.addDays(s.localDate(new Date()),-1)})()")
            check('one relapse event on the date of yesterday', len(data['relapses']) == 1 and ev['occurred_at'].startswith(yesterday + 'T23:10:00'), ev)
            check('drinks are stored with the typed values',
                  ev['drinks'] == [{'name': 'Pivo doma', 'count': 3, 'volume_ml': 500, 'abv_percent': 4.8}] and ev['notes'] == 'oslava', ev)
            check('yesterday is a lapse: the closed row says so', await page.locator('#morning-card[data-status=lapse]').count() == 1 and not await page.evaluate("document.querySelector('#morning-row').open") and 'neabstinentní den' in await text(page, '#morning-row > summary'), await text(page, '#morning-row > summary'))
            await page.evaluate("document.querySelector('#morning-row').open = true")
            check('yesterday is a lapse with the portions shown', '3 porce' in await text(page, '#morning-card'), await text(page, '#morning-card'))
            check('a drink yesterday means nothing is confirmed', await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 0')
            check('today stays open', 'zatím otevřený' in await text(page, '#today-status'))
            check('hours restart from the drink', 'Hodiny běží od' in await text(page, '#series-state'))

            # ---------------- tonight: a drink today is a lapse at once; catalogue drink is copied
            await page.evaluate("""(async()=>{const db=await import('/src/data/db.js');const c=await db.openDb();
              await db.putRecord(c,'bar_drinks',{id:'d1',name:'Ležáček',type:'beer',abv_percent:4.8,volume_ml:500,price:30});c.close();})()""")
            await page.reload(); await page.wait_for_selector('#slip-card')
            await page.click('#slip-card summary')
            await page.check('input[name=when][value=h1]')
            await page.click('#slip-drinks-add')
            await page.select_option('#slip-drinks-rows select[name=pick]', 'd1')
            await page.fill('#slip-drinks-rows input[name=count]', '2')
            await page.click('#slip-save')
            await page.wait_for_selector("#today-message:has-text('Plamen se znovu rozhořívá')")
            data = await page.evaluate(ALL)
            today_ev = [e for e in data['relapses'] if e['id'] != ev['id']]
            check('catalogue drink stored as a copy', len(today_ev) == 1 and today_ev[0]['drinks'] == [{'drink_id': 'd1', 'name': 'Ležáček', 'count': 2, 'volume_ml': 500, 'abv_percent': 4.8}], today_ev)
            check('today is a lapse immediately', await page.locator('#today-status[data-status=lapse]').count() == 1)
            check('no check-in was needed or created', data['checkins'] == [])

            # a catalogue drink with an invalid count is refused with a reason, nothing is saved
            await page.click('#slip-card summary') if not await page.is_visible('#slip-form') else None
            await page.check('input[name=when][value=h1]')
            await page.click('#slip-drinks-add')
            await page.select_option('#slip-drinks-rows select[name=pick]', 'd1')
            await page.fill('#slip-drinks-rows input[name=count]', '0')
            await page.click('#slip-save')
            check('invalid count refused', 'Počet porcí' in await text(page, '#slip-error') and len((await page.evaluate(ALL))['relapses']) == 2, await text(page, '#slip-error'))

            # a day can be confirmed only after it is over: no way to do it for today
            ok = await page.evaluate("""(async()=>{const td=await import('/src/domain/today.js');
              try{td.buildCheckin({date:'2026-12-08',abstinent:true,mood:null,symptoms:[],notes:''},{existing:null,newId:()=>'x',today:'2026-12-08'});return 'accepted'}catch(e){return e.code}})()""")
            check('abstinence for today is refused by the domain', ok == 'not_closed', ok)
            check('no console errors', not errors, errors)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
