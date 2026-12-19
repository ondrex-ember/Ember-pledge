import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, json, subprocess, time, tempfile, os
from playwright.async_api import async_playwright
OPEN_ROWS = "document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })"

URL = 'http://localhost:8096/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

async def eventually(fn, timeout=4.0):
    end = time.time() + timeout
    value = await fn()
    while not value and time.time() < end:
        await asyncio.sleep(0.05)
        value = await fn()
    return value

async def eq(coro, expected): return (await coro) == expected
async def between(coro, lo, hi):
    v = await coro
    return lo <= v <= hi
async def nodis(page, sel): return not await page.is_disabled(sel)

async def text(page, sel): return (await page.inner_text(sel)).strip()
COUNT = """(async()=>{const m=await import('/src/data/db.js');const c=await m.openDb();
  const r={checkins:(await m.getAll(c,'daily_checkins')).length,relapses:(await m.getAll(c,'relapse_events')).length};c.close();return r})()"""

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8096'], cwd=ROOT)
    time.sleep(1)
    tmp = tempfile.mkdtemp()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx = await b.new_context(accept_downloads=True)
            page = await ctx.new_page()
            errors, outside = [], []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
            page.on('request', lambda r: outside.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') and not r.url.startswith('blob:') else None)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-status')

            today = await page.evaluate("(async()=>{const s=await import('/src/domain/streak.js');return s.localDate(new Date())})()")
            day = int(today[8:])
            assert day >= 6, 'run this test on day 6+ of a month'
            await page.evaluate("""(async()=>{
              const db=await import('/src/data/db.js'); const st=await import('/src/domain/streak.js');
              const c=await db.openDb(); const today=st.localDate(new Date());
              await db.saveCheckin(c,{id:'a',date:st.addDays(today,-3),abstinent:true,mood:4,symptoms:[{name:'spánek',severity:2}],notes:'klidný večer'});
              await db.saveCheckin(c,{id:'b',date:st.addDays(today,-2),abstinent:false,mood:null,symptoms:[]});
              await db.putRecord(c,'relapse_events',{id:'r1',occurred_at:st.addDays(today,-4)+'T20:00:00+01:00'});
              c.close();})()""")

            # ---------------- Záznamy > Kalendář (formerly Historie)
            await page.click('.shell-nav a[href="#/zaznamy"]'); await page.wait_for_selector('#history-month')
            rows = await page.locator('.day-row').count()
            check('lists every day of the month up to today', rows == day, (rows, day))
            check('month counts', f'1 bez alkoholu, 2 neabstinentních, {day-4} bez záznamu' in await text(page, '#history-counts'), await text(page, '#history-counts'))
            check('today is an open row without a button', await page.locator('.day-row[data-status=open]').count() == 1 and await page.locator(f'.day-row[data-status=open] button').count() == 0 and 'zatím otevřený' in await page.inner_text('.day-row[data-status=open]'))
            await page.select_option('#history-filter', 'lapse')
            check('filter: only lapse days', await eventually(lambda: eq(page.locator('.day-row').count(), 2)))
            await page.select_option('#history-filter', 'notes')
            check('filter: only days with notes/symptoms', await eventually(lambda: eq(page.locator('.day-row').count(), 1)))
            check('note excerpt is shown', 'klidný večer' in await page.inner_text('.day-row'))
            await page.select_option('#history-filter', 'all')

            # relapse-only day explains itself
            rel = await page.evaluate("(async()=>{const s=await import('/src/domain/streak.js');return s.addDays(s.localDate(new Date()),-4)})()")
            await page.click(f'button[data-date="{rel}"]')
            check('relapse day: explanatory note', 'zaznamenán relaps' in await page.inner_text('form'))
            await page.click('text=Zavřít')
            check('cancel closes the form', await eventually(lambda: eq(page.locator('form').count(), 0)))

            # back-fill an unrecorded day: nothing preselected, answer is chosen by the user
            yest = await page.evaluate("(async()=>{const s=await import('/src/domain/streak.js');return s.addDays(s.localDate(new Date()),-1)})()")
            await page.click(f'button[data-date="{yest}"]')
            check('back-fill form starts unanswered', await page.evaluate("document.querySelectorAll('input[name=abstinent]:checked').length") == 0)
            await page.check('input[name=abstinent][value=yes]')
            await page.click('button[type=submit]')
            await page.wait_for_selector("#history-message:has-text('Uloženo.')")
            check('back-fill saved and counted', f'2 bez alkoholu, 2 neabstinentních, {day-5} bez záznamu' in await text(page, '#history-counts'), await text(page, '#history-counts'))
            # edit existing
            await page.click('button[data-date="%s"]' % (await page.evaluate("(async()=>{const s=await import('/src/domain/streak.js');return s.addDays(s.localDate(new Date()),-3)})()")))
            await page.wait_for_selector('form input[value=yes]')
            check('edit pre-fills answer, mood and symptom', await page.evaluate("document.querySelector('input[value=yes]').checked") and await page.evaluate("document.querySelector('#mood').value") == '4' and await page.evaluate("document.querySelector('.symptom-row input[name=name]').value") == 'spánek')
            await page.click('text=Zavřít')
            n = (await page.evaluate(COUNT))['checkins']
            check('no duplicate check-ins after edits', n == 3, n)

            # month navigation
            check('next month disabled in the current month', await page.is_disabled('#history-next'))
            await page.click('#history-prev')
            check('previous month shows the whole month', await eventually(lambda: between(page.locator('.day-row').count(), 28, 31)))
            check('next month enabled again', await eventually(lambda: nodis(page, '#history-next')))
            await page.click('#history-next')
            check('back in current month', await eventually(lambda: eq(page.locator('.day-row').count(), day)))

            # streak on Dnes reflects back-filled day
            await page.click('nav a[href="#/dnes"]'); await page.wait_for_selector('#streak-days')
            check('Dnes uses back-filled data', 'Potvrzené dny celkem: 2' == await text(page, '#confirmed-days'), await text(page, '#confirmed-days'))

            # ---------------- Nastavení
            await page.click('.shell-nav a[href="#/profil"]'); await page.wait_for_selector('#profile-head'); await page.evaluate(OPEN_ROWS)
            check('storage status is shown', len(await text(page, '#storage-status')) > 5)
            async with page.expect_download() as info:
                await page.click('#export-button')
            download = await info.value
            path = os.path.join(tmp, 'backup.json'); await download.save_as(path)
            check('export file name', download.suggested_filename == f'pledge-export-{today}.json', download.suggested_filename)
            exported = open(path, encoding='utf-8').read()
            check('export parses and verifies in the app', await page.evaluate("""async (t)=>{const ex=await import('/src/data/export.js');await ex.parseExport(t);return true}""", exported))
            before = await page.evaluate(COUNT)

            # tampered import is refused, data unchanged
            doc = json.loads(exported); doc['records']['daily_checkins'][0]['mood'] = 1
            bad = os.path.join(tmp, 'bad.json'); json.dump(doc, open(bad, 'w'))
            await page.set_input_files('#import-file', bad)
            await page.wait_for_selector('#import-confirm')
            check('import asks for confirmation first', 'Opravdu nahradit' in await page.inner_text('#import-panel'))
            await page.click('#import-confirm')
            await page.wait_for_selector('#settings-message:not(:empty)')
            msg = await text(page, '#settings-message')
            check('tampered file rejected with a clear reason', 'Kontrolní součet' in msg and 'beze změny' in msg, msg)
            check('data unchanged after rejected import', await page.evaluate(COUNT) == before)

            # cancel
            await page.set_input_files('#import-file', path)
            await page.wait_for_selector('#import-confirm')
            await page.click('#import-panel button.secondary')
            check('cancel keeps data and closes panel', await page.locator('#import-confirm').count() == 0 and await page.evaluate(COUNT) == before)

            # delete: needs the acknowledgement
            await page.click('#delete-start')
            check('delete button disabled until acknowledged', await page.is_disabled('#delete-confirm'))
            await page.check('#delete-ack')
            check('delete button enabled after acknowledgement', not await page.is_disabled('#delete-confirm'))
            await page.click('#delete-confirm')
            await page.wait_for_selector("#settings-message:text-is('Všechna data v tomto zařízení byla smazána.')")
            check('all data deleted', await page.evaluate(COUNT) == {'checkins': 0, 'relapses': 0})

            # restore from the exported backup (the view was rebuilt after the deletion: open the rows again)
            await page.evaluate(OPEN_ROWS)
            await page.set_input_files('#import-file', path)
            await page.wait_for_selector('#import-confirm')
            await page.click('#import-confirm')
            await page.wait_for_selector("#settings-message:text-is('Import je dokončen.')")
            check('restored from backup', await page.evaluate(COUNT) == before, await page.evaluate(COUNT))
            await page.click('nav a[href="#/dnes"]'); await page.wait_for_selector('#confirmed-days')
            check('restored data visible in Dnes', await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 2')

            check('no console errors', not errors, errors)
            check('no requests outside origin', not outside, outside)
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
