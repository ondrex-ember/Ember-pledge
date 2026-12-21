"""Svět, the lines under the name of the flame (MRD 4.6, 12.41, build 34): the milestone of the run by day ("Šestý den je za tebou.", "Týden je
za tebou.", ...) and the one line about what really changed at the hearth that day. Checks: days 2 to 6 each name their own day and the object that
arrived, the week and the weeks after it, the day of a flame level (7, 30, 90, 365) names the growth, the day of the firewood / the bigger
fireplace / the stone platform names that, nothing is claimed on a day without a change, the number matches the "Uplynulo" line of the
picture, the first flame level keeps its own sentence without a run, and the lines follow a new day while the view stays open (in place, and
with a redraw when the day lifts the flame). A page of the Svět view is also checked for axe and reflow in both themes."""
import os, datetime, re
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8129/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
async def until(page, expr, seconds=8):
    """Polls `expr` with evaluate (wait_for_function would eval a string, which the page's CSP forbids)."""
    for _ in range(int(seconds * 20)):
        if await page.evaluate(expr): return True
        await page.wait_for_timeout(50)
    return False
async def text(page, sel): return (await page.inner_text(sel)).strip()
async def maybe(page, sel):
    return (await text(page, sel)) if await page.locator(sel).count() else None
LIGHT = "try { localStorage.setItem('ember.theme', 'light') } catch (e) {}"
# starts a run `h` hours ago (the profile's abstinence start), as the "Série" button would
START = """async(h)=>{const d=await import('/src/data/db.js');const t=await import('/src/domain/today.js');const db=await d.openDb();
  const now=Date.now();await d.saveProfile(db,{...(await d.getProfile(db)),avatar_name:'Ema'});
  await d.saveProfile(db,t.profileWithAbstinenceStart(await d.getProfile(db),now-h*3600e3,now));db.close()}"""
CONFIRM = """async(offsets)=>{const d=await import('/src/data/db.js');const t=await import('/src/domain/today.js');const s=await import('/src/domain/streak.js');
  const db=await d.openDb();const today=s.localDate(new Date());
  for(const o of offsets){const day=s.localDate(new Date(Date.now()-o*86400e3));
    await d.saveCheckin(db,t.buildCheckin({date:day,abstinent:true,mood:null,symptoms:[],notes:''},{existing:null,newId:()=>crypto.randomUUID(),today}))}
  db.close()}"""
# day -> (flame level name, first line, second line or None)
FLAME = lambda n: f'Plamen vyrostl na úroveň „{n}“.'
CASES = {
    2: ('Žhavé uhlíky', 'Druhý den je za tebou.', 'V domě přibylo: Polštář.'),
    3: ('Žhavé uhlíky', 'Třetí den je za tebou.', 'V domě přibylo: Nástěnná police.'),
    4: ('Žhavé uhlíky', 'Čtvrtý den je za tebou.', 'V domě přibylo: Lucerna.'),
    5: ('Žhavé uhlíky', 'Pátý den je za tebou.', 'V domě přibylo: Květináč s bylinkou.'),
    6: ('Žhavé uhlíky', 'Šestý den je za tebou.', 'V domě přibylo: Dřevěná postel.'),
    7: ('Plamínek', 'Týden je za tebou.', FLAME('Plamínek') + ' U krbu leží koš s dřívím.'),
    8: ('Plamínek', 'Týden a víc je za tebou.', 'V domě přibylo: Keramický džbán.'),
    13: ('Plamínek', 'Týden a víc je za tebou.', 'Krb je větší.'),
    14: ('Plamínek', 'Dva týdny jsou za tebou.', 'V domě přibylo: Psací stolek.'),
    15: ('Plamínek', 'Dva týdny a víc jsou za tebou.', 'V domě přibylo: Kožený deník a brk.'),
    21: ('Plamínek', 'Tři týdny jsou za tebou.', 'V domě přibylo: Dřevěné okenice.'),
    22: ('Plamínek', 'Tři týdny a víc jsou za tebou.', 'V domě přibylo: Hmoždíř s bylinkami.'),
    29: ('Plamínek', 'Tři týdny a víc jsou za tebou.', 'U krbu přibyla kamenná podesta.'),
    30: ('Stálý oheň', 'Měsíc je za tebou.', FLAME('Stálý oheň')),
    31: ('Stálý oheň', 'Měsíc a víc je za tebou.', None),
    60: ('Stálý oheň', 'Dva měsíce jsou za tebou.', None),
    90: ('Jasný oheň', 'Tři měsíce jsou za tebou.', FLAME('Jasný oheň')),
    150: ('Jasný oheň', 'Pět měsíců je za tebou.', None),
    365: ('Maják', 'Rok je za tebou.', FLAME('Maják')),
}

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8129'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None

            async def fresh(**kwargs):
                ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, **kwargs)
                if AXE: await ctx.add_init_script(AXE)
                page = await ctx.new_page()
                errors = []
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
                return ctx, page, errors

            async def open_svet(page, hours):
                await page.goto(URL + '#/svet'); await page.wait_for_selector('#body-content svg.avatar')
                await page.evaluate(START, hours)
                await page.reload(); await page.wait_for_selector('#avatar-card[data-mode="days"]'); await page.wait_for_selector('#avatar-run')

            # ---- every case: one fresh context, a run of N days and 2 hours
            for day, (flame, line, second) in CASES.items():
                ctx, page, errors = await fresh()
                await open_svet(page, day * 24 + 2)
                shown = await text(page, '#scene-days')
                check(f'day {day}: the picture says "Uplynulo: {day} ..." (the line follows the same number)', re.match(rf'^Uplynulo: {day} ', shown) is not None, shown)
                check(f'day {day}: flame level "{flame}"', await text(page, '#avatar-name') == flame, await text(page, '#avatar-name'))
                check(f'day {day}: first line "{line}"', await text(page, '#avatar-run') == line, await text(page, '#avatar-run'))
                got = await maybe(page, '#avatar-hearth')
                check(f'day {day}: second line {"«" + second + "»" if second else "none"}', got == second, got)
                check(f'day {day}: "První den" is not shown after the first day', 'První den' not in await text(page, '#avatar-card'))
                check(f'day {day}: no console errors', errors == [], errors)
                await ctx.close()

            # ---- no run yet: the sentence of the first level, no second line, no "Uplynulo"
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#body-content svg.avatar')
            check('no run: first flame level keeps its sentence', await text(page, '#avatar-run') == 'Začátek. Každý den přidává do ohně.' and await text(page, '#avatar-name') == 'Jiskra')
            check('no run: no hearth line', await page.locator('#avatar-hearth').count() == 0)
            check('no run: no "Uplynulo" line', await page.locator('#scene-days').count() == 0)
            # confirmed days without a run: the milestone of the flame is shown, but never a hearth claim
            await page.evaluate(CONFIRM, [1, 2, 3, 4, 5, 6, 7, 8]); await page.reload(); await page.wait_for_selector('#avatar-run')
            name = await text(page, '#avatar-name'); line = await text(page, '#avatar-run')
            check('confirmed days without a run: the line is a milestone of the run, not the sentence of the level', line.endswith('za tebou.') and 'Začátek' not in line, [name, line])
            check('confirmed days without a run: no hearth line', await page.locator('#avatar-hearth').count() == 0)
            await ctx.close()

            # ---- after a relapse the flame and the home keep their level: nothing is claimed that did not happen
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#body-content svg.avatar')
            await page.evaluate(CONFIRM, list(range(1, 41)))      # 40 confirmed days: steady flame, the home is at its end
            await page.evaluate(START, 3 * 24 + 2)               # a new run of 3 days
            await page.reload(); await page.wait_for_selector('#avatar-card[data-mode="days"]'); await page.wait_for_selector('#avatar-run')
            check('relapse: the flame keeps its level (Stálý oheň)', await text(page, '#avatar-name') == 'Stálý oheň', await text(page, '#avatar-name'))
            check('relapse: the first line is about the new run', await text(page, '#avatar-run') == 'Třetí den je za tebou.', await text(page, '#avatar-run'))
            check('relapse: no claim about the home (it did not change today)', await page.locator('#avatar-hearth').count() == 0, await maybe(page, '#avatar-hearth'))
            await ctx.close()

            # ---- the lines follow a new day while the view stays open
            tz = ZoneInfo('Europe/Prague')
            # (a) the day does not lift the flame: updated in place (day 7 -> 8, 2 minutes before the day turns)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, timezone_id='Europe/Prague')
            page = await ctx.new_page()
            await page.clock.install(time=datetime.datetime(2026, 12, 21, 12, 0, tzinfo=tz))
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#body-content svg.avatar')
            await page.evaluate(START, 7 * 24 + 23 + 58 / 60)
            await page.reload(); await page.wait_for_selector('#avatar-card[data-mode="days"]'); await page.wait_for_selector('#avatar-run')
            check('open view, day 7: "Týden je za tebou." and the growth line', await text(page, '#avatar-run') == 'Týden je za tebou.' and FLAME('Plamínek') in await text(page, '#avatar-hearth'))
            await page.evaluate("document.querySelector('#avatar-card').dataset.marker = 'kept'")
            await page.clock.fast_forward('00:03:00')
            ok = await until(page, "document.querySelector('#avatar-run').textContent === 'Týden a víc je za tebou.'", 15)
            check('three minutes later (tick): the first line moved on to day 8', ok, await text(page, '#avatar-run'))
            check('three minutes later: the second line names the object of day 8', await maybe(page, '#avatar-hearth') == 'V domě přibylo: Keramický džbán.', await maybe(page, '#avatar-hearth'))
            check('the card was updated in place (no redraw)', await page.evaluate("document.querySelector('#avatar-card').dataset.marker") == 'kept')
            check('the picture and the lines agree on the day', re.match(r'^Uplynulo: 8 ', await text(page, '#scene-days')) is not None, await text(page, '#scene-days'))
            await ctx.close()
            # (b) the day lifts the flame (day 6 -> 7): the card is redrawn with the growth line
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, timezone_id='Europe/Prague')
            page = await ctx.new_page()
            await page.clock.install(time=datetime.datetime(2026, 12, 21, 12, 0, tzinfo=tz))
            await page.goto(URL + '#/svet'); await page.wait_for_selector('#body-content svg.avatar')
            await page.evaluate(START, 6 * 24 + 23 + 58 / 60)
            await page.reload(); await page.wait_for_selector('#avatar-card[data-mode="days"]'); await page.wait_for_selector('#avatar-run')
            check('open view, day 6: "Šestý den je za tebou." under the embers', await text(page, '#avatar-run') == 'Šestý den je za tebou.' and await text(page, '#avatar-name') == 'Žhavé uhlíky')
            await page.clock.fast_forward('00:03:00')
            ok = await until(page, "document.querySelector('#avatar-run') && document.querySelector('#avatar-run').textContent === 'Týden je za tebou.'", 15)
            check('three minutes later: the week is behind you and the flame is the next level', ok and await text(page, '#avatar-name') == 'Plamínek', [await text(page, '#avatar-run'), await text(page, '#avatar-name')])
            check('three minutes later: growth and firewood lines', await maybe(page, '#avatar-hearth') == FLAME('Plamínek') + ' U krbu leží koš s dřívím.', await maybe(page, '#avatar-hearth'))
            await ctx.close()

            # ---- a11y and reflow: the Svět card with the two lines, in both themes, at 320 px / 200 %
            for theme in ('dark', 'light'):
                ctx, page, errors = await fresh()
                if theme == 'light': await page.add_init_script(LIGHT)
                await open_svet(page, 7 * 24 + 2)
                check(f'{theme}: day 7 has both lines', await page.locator('#avatar-run').count() == 1 and await page.locator('#avatar-hearth').count() == 1)
                if AXE:
                    res = await page.evaluate("axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length))")
                    check(f'axe: Svět day 7 ({theme}) has no violations', res == [], res)
                await page.set_viewport_size({'width': 320, 'height': 700})
                await page.evaluate("document.documentElement.style.fontSize='200%'")
                sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
                check(f'reflow 320 px / 200 %: Svět day 7 ({theme})', sw[0] <= sw[1] + 1, sw)
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
