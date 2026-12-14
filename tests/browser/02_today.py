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
            check('empty state: nothing recorded', 'zatím není zapsaný' in await text(page, '#today-status'))
            check('empty state: streak message', 'Nová série začne' in await text(page, '#streak-days'))
            check('no answer preselected', await page.evaluate("document.querySelectorAll('input[name=abstinent]:checked').length") == 0)

            # required answer blocks the submit
            await page.click('button[type=submit]')
            check('unanswered form is not saved', await page.evaluate("""(async()=>{const m=await import('/src/data/db.js');return (await m.getAll(await m.openDb(),'daily_checkins')).length})()""") == 0)

            # seed history: 3 days ago and 2 days ago confirmed, yesterday not recorded
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const st=await import('/src/domain/streak.js');
              const conn=await db.openDb(); const today=st.localDate(new Date());
              for (const n of [3,2]) await db.saveCheckin(conn,{id:'seed'+n,date:st.addDays(today,-n),abstinent:true,mood:null,symptoms:[]});
              conn.close();})()""")
            await page.reload(); await page.wait_for_selector('#today-status')
            check('seed: streak counts days up to the last confirmed day', await text(page, '#streak-days') == 'Série: 2 dny', await text(page, '#streak-days'))

            # answer yes with mood, a symptom and a note containing markup
            await page.check('input[name=abstinent][value=yes]')
            await page.select_option('#mood', '4')
            await page.click('text=Přidat příznak')
            await page.fill('.symptom-row input[name=name]', 'neklid')
            await page.select_option('.symptom-row select[name=severity]', '3')
            await page.fill('#notes', '<b>poznámka</b>')
            await page.click('button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            check('saved: streak with one unrecorded day', await text(page, '#streak-days') == 'Série: 4 dny', await text(page, '#streak-days'))
            check('saved: unrecorded day explained', 'Z toho 1 den bez záznamu' in await page.inner_text('#today-body'))
            check('saved: confirmed counter', await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 3', await text(page, '#confirmed-days'))
            check('notes are text, not markup', await page.evaluate("document.querySelector('#notes').value") == '<b>poznámka</b>' and await page.evaluate("document.querySelectorAll('#today-body b').length") == 0)

            await page.reload(); await page.wait_for_selector('#today-status')
            check('persists after reload (edit form pre-filled)',
                  await page.evaluate("document.querySelector('input[value=yes]').checked") and await page.evaluate("document.querySelector('.symptom-row input[name=name]').value") == 'neklid')

            # edit same day -> lapse; still exactly one check-in for today
            await page.check('input[name=abstinent][value=no]')
            await page.click('button[type=submit]')
            await page.wait_for_selector("#today-message:has-text('Uloženo.')")
            count = await page.evaluate("""(async()=>{const m=await import('/src/data/db.js');const c=await m.openDb();const n=(await m.getAll(c,'daily_checkins')).length;c.close();return n})()""")
            check('editing today does not duplicate the check-in', count == 3, count)
            check('lapse: gentle status text', 'Nic se neodebírá' in await text(page, '#today-status'))
            check('lapse: streak restarts, confirmed days kept', (await text(page, '#confirmed-days')) == 'Potvrzené dny celkem: 2', await text(page, '#confirmed-days'))
            check('lapse: reset mode shows no streak', 'Nová série začne' in await text(page, '#streak-days'), await text(page, '#streak-days'))

            # switch mode -> log_lapse keeps the streak and reports the lapse
            await page.click('summary:has-text("Jak se počítá série")')
            await page.check('input[name=relapse_mode][value=log_lapse]')
            await page.wait_for_selector("#today-message:text-is('Nastavení uloženo.')")
            check('log_lapse: streak continues with the lapse reported', await text(page, '#streak-days') == 'Série: 4 dny' and 'zapsané jako neabstinentní' in await page.inner_text('#today-body'), await text(page, '#streak-days'))
            await page.reload(); await page.wait_for_selector('#today-status')
            check('mode persists', await text(page, '#streak-days') == 'Série: 4 dny')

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
