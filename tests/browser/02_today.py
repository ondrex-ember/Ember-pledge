import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright

URL = 'http://localhost:8097/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

async def text(page, sel):
    return (await page.inner_text(sel)).strip()

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8097'], cwd=ROOT)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            page = await (await b.new_context()).new_page()
            errors, outside = [], []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
            page.on('request', lambda r: outside.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') else None)
            await page.goto(URL)
            await page.wait_for_selector('#today-status')
            check('empty state: today is open, not a record', 'zatím otevřený' in await text(page, '#today-status'), await text(page, '#today-status'))
            check('empty state: streak message', 'Série začne' in await text(page, '#streak-days'))
            check('empty state: no check-in form for today', await page.locator('input[name=abstinent]').count() == 0)
            check('empty state: nobody is asked about yesterday yet', await page.locator('#morning-card').count() == 0)
            check('empty state: series card offers a start', await page.locator('#series-start').count() == 1 and 'zatím neběží' in await text(page, '#series-state'))

            # seed history: 4 days ago and 2 days ago confirmed; 3 days ago and yesterday not recorded
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const st=await import('/src/domain/streak.js');
              const conn=await db.openDb(); const today=st.localDate(new Date());
              for (const n of [4,2]) await db.saveCheckin(conn,{id:'seed'+n,date:st.addDays(today,-n),abstinent:true,mood:null,symptoms:[]});
              conn.close();})()""")
            await page.reload(); await page.wait_for_selector('#today-status')
            check('seed: streak counts days up to the last confirmed day', await text(page, '#streak-days') == 'Série: 3 dny', await text(page, '#streak-days'))
            check('seed: yesterday is asked about, nothing preselected', await page.locator('#morning-card[data-status=unrecorded]').count() == 1 and await page.evaluate("document.querySelectorAll('input[name=abstinent]:checked').length") == 0)
            check('seed: older unrecorded day points to the history', 'Další 1 den před včerejškem' in await text(page, '#morning-older'), await text(page, '#morning-older'))

            # one tap: "Bez alkoholu" for yesterday
            await page.click('#morning-yes')
            await page.wait_for_selector("#today-message:has-text('Včerejšek je zapsaný')")
            check('yesterday confirmed: streak with one unrecorded day', await text(page, '#streak-days') == 'Série: 4 dny', await text(page, '#streak-days'))
            check('yesterday confirmed: unrecorded day explained', 'Z toho 1 den bez záznamu' in await page.inner_text('#today-body'))
            check('yesterday confirmed: confirmed counter', await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 3', await text(page, '#confirmed-days'))
            check('yesterday confirmed: today is still open', 'zatím otevřený' in await text(page, '#today-status'))
            await page.evaluate("document.querySelector('#morning-row').open = true");  # an answered yesterday is a closed row (build 30)
            check('yesterday confirmed: card shows the state, no buttons', 'zapsaný jako den bez alkoholu' in await text(page, '#morning-state') and await page.locator('#morning-yes').count() == 0)

            # add mood, a symptom and a note containing markup to yesterday
            await page.evaluate("document.querySelector('#morning-row').open = true")  # an answered yesterday is a closed row (build 30)
            await page.click('#morning-details summary')
            check('details form is pre-filled with the answer', await page.evaluate("document.querySelector('#morning-details input[value=yes]').checked"))
            await page.select_option('#mood', '4')
            await page.click('text=Přidat příznak')
            await page.fill('.symptom-row input[name=name]', 'neklid')
            await page.select_option('.symptom-row select[name=severity]', '3')
            await page.fill('#notes', '<b>poznámka</b>')
            await page.click('#morning-details button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            check('notes are text, not markup', await page.evaluate("document.querySelector('#notes').value") == '<b>poznámka</b>' and await page.evaluate("document.querySelectorAll('#today-body b').length") == 0)

            await page.reload(); await page.wait_for_selector('#today-status')
            await page.evaluate("document.querySelector('#morning-row').open = true")
            await page.click('#morning-details summary')
            check('persists after reload (edit form pre-filled)',
                  await page.evaluate("document.querySelector('#morning-details input[value=yes]').checked") and await page.evaluate("document.querySelector('.symptom-row input[name=name]').value") == 'neklid')

            # correct yesterday to a lapse; still exactly one check-in for it
            await page.check('#morning-details input[name=abstinent][value=no]')
            await page.click('#morning-details button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            count = await page.evaluate("""(async()=>{const m=await import('/src/data/db.js');const c=await m.openDb();const n=(await m.getAll(c,'daily_checkins')).length;c.close();return n})()""")
            check('editing yesterday does not duplicate the check-in', count == 3, count)
            await page.evaluate("document.querySelector('#morning-row').open = true");
            check('lapse: gentle status text', 'Nic se neodebírá' in await text(page, '#morning-state'))
            check('lapse: streak restarts, confirmed days kept', (await text(page, '#confirmed-days')) == 'Potvrzené dny celkem: 2', await text(page, '#confirmed-days'))
            check('lapse: reset mode shows no streak', 'Série začne' in await text(page, '#streak-days'), await text(page, '#streak-days'))

            # build 36 (MRD 12.43): there is no mode switch; the rule is stated on the summary card
            check('no streak-mode switch any more', await page.locator('input[name=relapse_mode]').count() == 0 and 'Jak se počítá série' not in await page.inner_text('#today-body'))
            check('the streak rule is stated under the series', 'Neabstinentní den sérii ukončí' in await text(page, '#streak-rule'), await text(page, '#streak-rule'))

            # a profile from before build 36 may still say log_lapse: nobody reads it, the streak stays reset
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const c=await db.openDb();
              await db.saveProfile(c,{settings:{relapse_mode:'log_lapse',unit_preference:'metric',warnings:{enabled:false,streak_enabled:false,risk_day_enabled:false,threshold_days:[]}}});
              c.close();})()""")
            await page.reload(); await page.wait_for_selector('#today-status')
            check('legacy log_lapse is ignored: the streak stays reset', 'Série začne' in await text(page, '#streak-days'), await text(page, '#streak-days'))
            check('legacy log_lapse is ignored: no lapse is folded into a streak', 'zapsané jako neabstinentní' not in await page.inner_text('#today-body'))

            # export round trip with the settings-only profile
            ok = await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const ex=await import('/src/data/export.js');
              const c=await db.openDb(); const env=await ex.buildExport(c); const text=ex.serializeExport(env);
              await ex.parseExport(text); c.close(); return true})()""")
            check('export of data created by the view parses back', ok)

            # offline reload still shows the view
            await page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            await page.context.set_offline(True)
            await page.reload(); await page.wait_for_selector('#today-status')
            check('works offline', await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 2')
            await page.context.set_offline(False)

            check('no console errors', not errors, errors)
            check('no requests outside origin', not outside, outside)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
