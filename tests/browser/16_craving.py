"""Craving (Chuť): one-tap entry, running screen, close and "drank" flows, retro entry, statistics, game link."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8098/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
LOCAL = """(h)=>{const d=new Date(Date.now()-h*3600e3);const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}"""
ALL = """async(store)=>{const d=await import('/src/data/db.js');const db=await d.openDb();const r=await d.getAll(db,store);db.close();return r}"""
# Seeds records straight through the data layer (validated like any other write).
PUT = """async([store,records])=>{const d=await import('/src/data/db.js');const db=await d.openDb();
  for(const r of records) await d.putRecord(db,store,r);db.close()}"""
def ago(minutes):  # RFC 3339 with the local offset, built in the page
    return minutes
ISO = """(m)=>{const d=new Date(Date.now()-m*60000);const p=(n,w=2)=>String(n).padStart(w,'0');const o=-d.getTimezoneOffset();
  const s=o>=0?'+':'-';const a=Math.abs(o);
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(),3)}${s}${p(Math.floor(a/60))}:${p(a%60)}`}"""
async def seed_live(page, specs):
    """specs: list of (id, started_minutes_ago, length_minutes) closed live cravings that passed."""
    records = []
    for sid, started, length in specs:
        records.append({'id': sid, 'started_at': await page.evaluate(ISO, started), 'ended_at': await page.evaluate(ISO, started - length), 'outcome': 'passed', 'source': 'live'})
    await page.evaluate(PUT, ['craving_episodes', records])
async def set_start(page, hours_ago):
    await page.fill('#start-input', await page.evaluate(LOCAL, hours_ago))
    await page.click('#start-save')
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8098'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx = await b.new_context(); page = await ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))

            # ---- A: no anchor. One tap on Dnes saves a running craving and opens the screen
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-start')
            check('Dnes has the entry card with "Mám chuť"', (await text(page, '#craving-start')) == 'Mám chuť')
            check('entry card promises nothing about duration', 'odezní' not in (await text(page, '#craving-card')).lower())
            await page.click('#craving-start'); await page.wait_for_selector('#craving-timer')
            check('one tap opens the craving screen', page.url.endswith('#/chut'))
            rows = await page.evaluate(ALL, 'craving_episodes')
            check('one running live craving stored, nothing else asked', len(rows) == 1 and rows[0]['source'] == 'live' and 'outcome' not in rows[0] and 'ended_at' not in rows[0] and set(rows[0]) == {'id', 'started_at', 'source'}, rows)
            t1 = await text(page, '#craving-timer'); await page.wait_for_timeout(2300); t2 = await text(page, '#craving-timer')
            check('timer counts UP (never a countdown)', t1.startswith('Trvá: 0 min') and t1 != t2, [t1, t2])
            body = await text(page, '#craving-body')
            check('no promise of an end and no prediction', not any(w in body.lower() for w in ['odezní za', 'za 15', 'brzy', 'předpověď']), body[:300])
            check('no anchor: needs are plain text, extras are check boxes', await page.locator('#craving-try input[data-need]').count() == 0 and await page.locator('#craving-try input[data-extra]').count() == 2 and await page.locator('#craving-try-noanchor').count() == 1)
            check('help link is always there; no safety strip without an anchor', await page.get_attribute('#craving-help', 'href') == '#/dotaznik' and await page.locator('#craving-safety').count() == 0)
            check('soft card hidden under 60 minutes', not await page.is_visible('#craving-soft'))
            # closing it: the form, then the result (no anchor, no game)
            await page.click('#craving-passed'); await page.wait_for_selector('#craving-close-form')
            await page.click('#craving-close-save'); await page.wait_for_selector('#craving-result')
            check('result: duration and total, no superlatives', (await text(page, '#craving-result-text')) == 'Chuť trvala 1 min.' and (await text(page, '#craving-result-total')) == 'Přečkaných chutí celkem: 1.', await text(page, '#craving-result'))
            rows = await page.evaluate(ALL, 'craving_episodes')
            check('closed: ended_at + outcome passed, duration NOT stored', len(rows) == 1 and rows[0]['outcome'] == 'passed' and 'ended_at' in rows[0] and not any('duration' in k for k in rows[0]), rows)
            check('a craving touches no check-in', len(await page.evaluate(ALL, 'daily_checkins')) == 0 and len(await page.evaluate(ALL, 'achievements_unlocked')) == 0)

            # ---- B: anchor 1 h ago, the entry sits on the Strážce card
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form'); await set_start(page, 1); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('phase dim before any craving', await page.get_attribute('svg.avatar', 'data-phase') == 'dim')
            check('"Mám chuť" is on the Strážce card', await page.locator('#needs-card #craving-start').count() == 1)
            check('counter "Přečkané chutě: 1" is shown permanently', await text(page, '#needs-craving-count') == 'Přečkané chutě: 1', await text(page, '#needs-craving-count'))
            check('the earlier craving filled the sixth slot only if it was in this window: one lit coal', await page.locator('svg.avatar .coal-lit').count() == 1, await page.locator('svg.avatar .coal-lit').count())
            await page.click('#needs-card #craving-start'); await page.wait_for_selector('#craving-timer')
            check('needs are check boxes now and the safety strip is shown (hourly mode)', await page.locator('#craving-try input[data-need]').count() == 5 and 'Varovné příznaky' in await text(page, '#craving-safety') and '155' in await text(page, '#craving-safety'))
            await page.check('#craving-need-water'); await page.wait_for_timeout(300)
            acts = await page.evaluate(ALL, 'care_actions')
            check('a need ticked on the craving screen is a normal care action', len(acts) == 1 and acts[0]['need'] == 'water', acts)
            await page.check('input[name=intensity][value="3"]'); await page.wait_for_timeout(250)
            await page.check('input[name=intensity][value="2"]'); await page.wait_for_timeout(250)
            await page.check('#craving-extra-distract'); await page.wait_for_timeout(250)
            running = [r for r in await page.evaluate(ALL, 'craving_episodes') if 'outcome' not in r]
            check('highest intensity counts, extra saved into coping', len(running) == 1 and running[0]['peak_intensity'] == 3 and running[0]['coping'] == ['distract'], running)
            check('the radio shows the stored (highest) value', await page.is_checked('input[name=intensity][value="3"]'))

            # running craving is visible elsewhere and the flame flickers (no shrinking)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('Tělo: running craving shown with a way back, flame flickers', await text(page, '#craving-entry-h') == 'Ještě ti trvá chuť?' and await page.get_attribute('#craving-open', 'href') == '#/chut' and await page.get_attribute('svg.avatar', 'data-phase') == 'flicker')
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-card')
            check('Dnes: the same card with the way back', await page.get_attribute('#craving-open', 'href') == '#/chut')
            await page.click('#craving-open'); await page.wait_for_selector('#craving-timer')

            # close with prefilled coping, a trigger and a note
            await page.click('#craving-passed'); await page.wait_for_selector('#craving-close-form')
            check('what was tried is pre-filled from the care actions (water) and the extras (distract)', await page.is_checked('input[name=coping][value=water]') and await page.is_checked('input[name=coping][value=distract]') and not await page.is_checked('input[name=coping][value=food]'))
            check('intensity pre-filled with the highest value', await page.input_value('#craving-close-intensity') == '3')
            check('coping note says it does not claim relief', 'Neznamená, že to způsobilo úlevu' in await text(page, '#craving-close-form'))
            await page.check('input[name=trigger][value=stress]'); await page.fill('#craving-close-note', 'Po práci.')
            await page.click('#craving-close-save'); await page.wait_for_selector('#craving-result')
            check('result total is 2', (await text(page, '#craving-result-total')) == 'Přečkaných chutí celkem: 2.')
            rows = [r for r in await page.evaluate(ALL, 'craving_episodes') if r.get('triggers')]
            check('stored: trigger, coping, intensity, note', len(rows) == 1 and rows[0]['triggers'] == ['stress'] and rows[0]['coping'] == ['water', 'distract'] and rows[0]['peak_intensity'] == 3 and rows[0]['note'] == 'Po práci.', rows)

            # game link: caption, one burst, sixth slot
            await page.click('#craving-back'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('Tělo: "Chuť odezněla po 1 min." and the flame is calm again', await text(page, '#craving-passed-note') == 'Chuť odezněla po 1 min.' and await page.get_attribute('svg.avatar', 'data-phase') == 'dim')
            check('fuel: water + sixth slot (craving) = 2 lit coals, one spark burst', await page.locator('svg.avatar .coal-lit').count() == 2 and await page.locator('svg.avatar .coal-burst').count() == 3, await page.locator('svg.avatar .coal-lit').count())
            check('counter "Přečkané chutě: 2"', await text(page, '#needs-craving-count') == 'Přečkané chutě: 2')
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('burst does not replay when coming back', await page.locator('svg.avatar .coal-burst').count() == 0 and await page.locator('svg.avatar .coal-lit').count() == 2)
            check('needs card count is still about the five needs only', await text(page, '#needs-count') == 'Splněno 1 z 5', await text(page, '#needs-count'))

            # ---- C: "Dal/a jsem si" goes through the normal slip form
            await page.click('#needs-card #craving-start'); await page.wait_for_selector('#craving-timer')
            await page.click('#craving-drank'); await page.wait_for_selector('#slip-form')
            check('the slip form opens inside the craving screen', await page.is_visible('#craving-drank-card'))
            await page.check('input[name=when][value=h1]'); await page.click('#slip-save'); await page.wait_for_selector('#craving-result')
            check('result for a drink: no judgement, nothing taken away', 'Nic se neubírá' in await text(page, '#craving-result-text'), await text(page, '#craving-result-text'))
            rel = await page.evaluate(ALL, 'relapse_events'); rows = await page.evaluate(ALL, 'craving_episodes')
            drank = [r for r in rows if r.get('outcome') == 'drank']
            check('relapse event is the source of truth, craving only points to it', len(rel) == 1 and len(drank) == 1 and drank[0]['relapse_event_id'] == rel[0]['id'] and 'ended_at' in drank[0], [rel, drank])
            check('a drink never counts as a craving that passed', len([r for r in rows if r.get('outcome') == 'passed']) == 2)

            # ---- D: an unanswered craving (3 h) and a stale one (13 h)
            await page.evaluate(PUT, ['craving_episodes', [{'id': 'old3', 'started_at': await page.evaluate(ISO, 180), 'source': 'live'}]])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/chut'); await page.wait_for_selector('#craving-timer')
            check('3 h old craving is still running (not closed silently) and the soft card shows', await page.is_visible('#craving-soft') and 'Řekni to někomu' in await text(page, '#craving-soft'))
            check('soft card offers telling someone and the help link', await page.locator('#craving-tell').count() == 1 and await page.get_attribute('#craving-soft-help', 'href') == '#/dotaznik')
            await page.click('#craving-tell'); await page.wait_for_selector('#craving-soft-note:has-text("Zapsáno jako krok péče.")')
            check('"Říct to někomu" ticks the connection need', await page.is_checked('#craving-need-connection') and any(a['need'] == 'connection' for a in await page.evaluate(ALL, 'care_actions')))
            await page.evaluate("""async()=>{const d=await import('/src/data/db.js');const db=await d.openDb();await d.deleteById(db,'craving_episodes','old3');db.close()}""")
            await page.evaluate(PUT, ['craving_episodes', [{'id': 'old13', 'started_at': await page.evaluate(ISO, 13 * 60), 'source': 'live'}]])
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-card')
            stale = [r for r in await page.evaluate(ALL, 'craving_episodes') if r['id'] == 'old13'][0]
            check('after 12 h without an answer: "unknown", no end, never passed', stale.get('outcome') == 'unknown' and 'ended_at' not in stale, stale)
            check('Dnes shows the start button again (nothing is running)', await page.locator('#craving-start').count() == 1)

            # ---- E: retro entry, statistics with minimum counts
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/chut'); await page.wait_for_selector('#craving-start-card')
            check('idle screen: start, retro, stats and the help link', await page.locator('#craving-start').count() == 1 and await page.locator('#craving-retro').count() == 1 and await page.locator('#craving-stats').count() == 1 and await page.locator('#craving-help').count() == 1)
            check('stats: duration needs 5 measured cravings (2 so far)', 'Délku ukážu od 5 změřených chutí. Zatím jich je 2.' in await text(page, '#craving-durations-later'), await text(page, '#craving-stats'))
            await page.click('#craving-retro summary'); await page.click('#craving-retro-save')
            check('retro: asks for a start', 'Vyber, kdy chuť začala.' in await text(page, '#craving-retro-error'))
            await page.check('input[name=when][value=h3]'); await page.click('#craving-retro-save')
            check('retro: asks for a rough length', 'Vyber, jak dlouho zhruba trvala.' in await text(page, '#craving-retro-error'))
            await page.check('input[name=bucket][value="15to30"]'); await page.click('#craving-retro-save'); await page.wait_for_selector('#craving-message:has-text("Zapsáno zpětně.")')
            retro = [r for r in await page.evaluate(ALL, 'craving_episodes') if r['source'] == 'retro']
            check('retro stored: bucket, passed, no end, no measured duration', len(retro) == 1 and retro[0]['duration_bucket'] == '15to30' and retro[0]['outcome'] == 'passed' and 'ended_at' not in retro[0], retro)
            check('retro counts in the total (3) but not in the duration numbers', await text(page, '#craving-passed-total') == 'Přečkaných chutí celkem: 3.' and await page.locator('#craving-durations-later').count() == 1, await text(page, '#craving-passed-total'))
            await seed_live(page, [('s1', 3000, 4), ('s2', 3100, 9), ('s3', 3200, 14), ('s4', 3300, 22), ('s5', 3400, 40)])
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/chut'); await page.wait_for_selector('#craving-stats')
            dur = await text(page, '#craving-durations')
            check('with 5+ measured cravings: median and range, only measured live ones (2 earlier + 5 seeded = 7)', dur.startswith('Z 7 změřených chutí: typicky'), dur)
            stats_text = await text(page, '#craving-stats')
            check('stats wording: no judgement, no prediction, no percentages', not any(w in stats_text.lower() for w in ['lepší', 'horší', 'úspěšnost', 'riziko', '%']) and 'Nic z toho není předpověď ani hodnocení' in stats_text, stats_text[-400:])
            check('recent counts shown for 7 and 30 days', await page.locator('.craving-recent').count() == 2)

            # ---- F: export / import keeps the cravings
            rt = await page.evaluate("""async()=>{const e=await import('/src/data/export.js');const d=await import('/src/data/db.js');const db=await d.openDb();
              const before=(await d.getAll(db,'craving_episodes')).length;const doc=await e.buildExport(db);const text=e.serializeExport(doc);
              await e.importExport(db,text);const after=(await d.getAll(db,'craving_episodes')).length;db.close();
              return {before,after,version:doc.schema_version,inDoc:doc.records.craving_episodes.length}}""")
            check('export 1.5.0 carries craving_episodes and import restores them', rt['version'] == '1.5.0' and rt['before'] == rt['after'] == rt['inDoc'] and rt['before'] >= 9, rt)

            check('no console errors, strict CSP intact', not errors, errors[:3])
            await ctx.close()

            # ---- G: a11y and reflow
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page()
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form'); await set_start(page, 30); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            await seed_live(page, [('a1', 400, 12), ('a2', 500, 15)])
            await page.goto(URL + '#/chut'); await page.wait_for_selector('#craving-stats'); await page.click('#craving-retro summary')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% idle craving screen', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; ')))")
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                    check('axe ' + label, not res, res)
                await axe('Chuť idle (retro open)')
                await page.click('#craving-start'); await page.wait_for_selector('#craving-timer'); await axe('Chuť running')
                await page.click('#craving-passed'); await page.wait_for_selector('#craving-close-form'); await axe('Chuť close form')
                await page.click('#craving-drank'); await page.wait_for_selector('#slip-form'); await axe('Chuť slip form')
                await page.evaluate("document.documentElement.style.fontSize='200%'")
                sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
                check('reflow 320px/200% running craving screen', sw[0] <= sw[1] + 1, sw)
                await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]'); await axe('Tělo with a running craving')
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-card'); await axe('Dnes with a running craving')
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
