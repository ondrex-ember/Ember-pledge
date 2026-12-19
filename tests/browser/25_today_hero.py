"""Dnes (MRD 4.2, 4.6, 12.36, build 29): the hero (date, flame, confirmed days, time since the start, or the hour block of the
first 48 hours), the quick actions, the static miniature of the world, the order of the notices, the timers and the clock. Checks: no start /
first hours / days (with confirmed days that differ from the series), the number always is the confirmed days, one-tap confirmation moves it,
the miniature leads to Svět and agrees with its count and has no frame loop of its own, the actions, the 155/112 strip before the picture,
the disclaimer with the hour block, a new date at midnight, axe and reflow in both themes."""
import os, datetime
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, re, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8114/'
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
TIMERS = """(() => {
  const realSet = window.setInterval.bind(window), realClear = window.clearInterval.bind(window);
  window.__alive = new Set();
  window.setInterval = (fn, ms, ...rest) => { const id = realSet(fn, ms, ...rest); window.__alive.add(id); return id; };
  window.clearInterval = (id) => { window.__alive.delete(id); realClear(id); };
})()"""
LIGHT = "try { localStorage.setItem('ember.theme', 'light') } catch (e) {}"
# starts a run `h` hours ago (the profile's abstinence start), as the "Série" button would
START = """async(h)=>{const d=await import('/src/data/db.js');const t=await import('/src/domain/today.js');const db=await d.openDb();
  const now=Date.now();await d.saveProfile(db,{...(await d.getProfile(db)),avatar_name:'Ema'});
  await d.saveProfile(db,t.profileWithAbstinenceStart(await d.getProfile(db),now-h*3600e3,now));db.close()}"""
# confirmed days: `offsets` are days back from today (1 = yesterday)
CONFIRM = """async(offsets)=>{const d=await import('/src/data/db.js');const t=await import('/src/domain/today.js');const s=await import('/src/domain/streak.js');
  const db=await d.openDb();const today=s.localDate(new Date());
  for(const o of offsets){const day=s.localDate(new Date(Date.now()-o*86400e3));
    await d.saveCheckin(db,t.buildCheckin({date:day,abstinent:true,mood:null,symptoms:[],notes:''},{existing:null,newId:()=>crypto.randomUUID(),today}))}
  db.close()}"""
DATE_LINE = re.compile(r'^(Pondělí|Úterý|Středa|Čtvrtek|Pátek|Sobota|Neděle) (\d{1,2})\. (\S+) (\d{4})$')
async def alive(page): return await page.evaluate('window.__alive.size')
async def number(page): return int(await text(page, '#today-confirmed-number'))

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8114'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None

            async def fresh(**kwargs):
                ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, **kwargs)
                await ctx.add_init_script(TIMERS)
                if AXE: await ctx.add_init_script(AXE)
                page = await ctx.new_page()
                errors = []
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
                return ctx, page, errors

            async def axe(page, label):
                if not AXE: return
                await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; ')))")
                await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                check('axe ' + label, not res, res)

            # ---- no start: the hero has the date, the flame and 0 confirmed days; nothing of the first hours, no disclaimer (no body content)
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero[data-mode="none"]')
            line = await text(page, '#today-date'); m = DATE_LINE.match(line)
            check('the date line: weekday, day, month and year of today', m is not None and int(m.group(2)) == datetime.date.today().day and int(m.group(4)) == datetime.date.today().year, line)
            check('no start: flame, 0 confirmed days, no hour block, no "since" line, no disclaimer, no 155/112 strip', await page.locator('#today-flame svg.avatar').count() == 1 and await number(page) == 0 and await text(page, '#today-confirmed-label') == 'potvrzených dní' and await page.locator('#hours-card, #today-since, #body-disclaimer, #hours-safety').count() == 0)
            check('the hero comes first on the page, under the heading', await page.evaluate("(()=>{const h=document.querySelector('#view h2'),x=document.querySelector('#today-hero');return !!(h.compareDocumentPosition(x)&4)&&document.querySelector('#today-body').firstElementChild===x})()"))
            check('the summary card, the streak line and the old ids stay', await page.locator('#streak-days, #confirmed-days, #today-status, #series-card, #risk-card, #slip-card').count() == 6)
            check('the miniature is there from the start, a link to Svět', await page.get_attribute('#world-portal', 'href') == '#/svet' and 'Můj svět' in await text(page, '#world-portal'))
            check('no start: the spark has no flame sprite yet, so only the tick timer runs; the miniature never has a loop', await alive(page) == 1 and await page.locator('svg.avatar').count() == 2 and await page.locator('.flame-sprite').count() == 0, [await alive(page), await page.locator('svg.avatar').count()])
            check('the miniature is decoration: picture hidden from assistive technology, no animation', await page.evaluate("(()=>{const s=document.querySelector('#world-portal svg.scene-stage');return s.getAttribute('aria-hidden')==='true'&&!s.hasAttribute('role')&&!s.hasAttribute('aria-label')&&[...document.querySelectorAll('#world-portal *')].every(e=>getComputedStyle(e).animationName==='none')})()"))
            check('no console errors and no style attributes', errors == [] and await page.locator('[style]').count() == 0, errors)
            await axe(page, 'Dnes (no start)')
            await ctx.close()

            # ---- first hours: the hour block is the hero, the strip 155/112 comes before the picture, the disclaimer is with it
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
            await page.evaluate(START, 5); await page.reload(); await page.wait_for_selector('#today-hero[data-mode="hours"]')
            check('first hours: the greeting, the hour block with the elapsed time, no big number', await text(page, '#avatar-greeting') == 'Ahoj, Ema.' and 'Od poslední sklenice: 5 h' in await text(page, '#hours-elapsed') and await page.locator('#today-hero-count').count() == 0)
            check('the disclaimer comes with the hour block and the strip with it too', await page.locator('#body-disclaimer').count() == 1 and await page.locator('#hours-safety').count() == 1)
            check('order: 155/112 strip, hero, home tile, quick actions, disclaimer, summary', await page.evaluate("(()=>{const ids=['#hours-safety','#today-hero','#world-portal','#today-actions','#body-disclaimer','#today-summary'];const n=ids.map(i=>document.querySelector(i));return n.every(Boolean)&&n.every((x,i)=>i===0||!!(n[i-1].compareDocumentPosition(x)&4))})()"))
            check('hour block: exactly one tick timer and the hero loop; the strip has 48 cells and the countdown names the next chapter', await alive(page) == 2 and await page.locator('#hour-strip rect').count() == 48 and 'Další kapitola' in await text(page, '#hours-next'), await alive(page))
            vb = lambda sel: page.evaluate("(s)=>{const e=document.querySelector(s+' .flame-sprite');return e?e.getAttribute('viewBox'):null}", sel)
            a0, p0 = await vb('#today-flame'), await vb('#world-portal')
            await page.wait_for_timeout(900)
            a1, p1 = await vb('#today-flame'), await vb('#world-portal')
            check('the hero flame animates, the flame of the miniature stands still', a0 is not None and a0 != a1 and p0 == p1, [a0, a1, p0, p1])
            portal = await text(page, '#world-portal-count')
            await page.click('#world-portal'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            world = await text(page, '#world-count') if await page.locator('#world-count').count() else ''
            m1, m2 = re.search(r'(\d+) z (\d+)', portal), re.search(r'(\d+) z (\d+)', world)
            check('the tile leads to Svět and its count (n of 365) equals the world card there', page.url.endswith('#/svet') and m1 and m2 and m1.groups() == m2.groups(), [portal, world])
            await ctx.close()

            # ---- days: confirmed days differ from the series; one tap confirms yesterday and moves the number
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
            await page.evaluate(START, 10 * 24 + 8); await page.evaluate(CONFIRM, [9, 8, 6]); await page.reload(); await page.wait_for_selector('#today-hero[data-mode="days"]')
            check('days: the big number is the three confirmed days, the line says 10 d 8 h since the start', await number(page) == 3 and await text(page, '#today-confirmed-label') == 'potvrzené dny' and await text(page, '#today-since') == '10 d 8 h od začátku', [await text(page, '#today-hero')])
            streak = await text(page, '#streak-days')
            check('the number is not the series: the series card keeps its own line and the confirmed total agrees with the number', 'Série' in streak and await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 3', [streak, await text(page, '#confirmed-days')])
            check('no hour block, no disclaimer of it, no strip (past 72 h)', await page.locator('#hours-card, #body-disclaimer, #hours-safety').count() == 0)
            check('yesterday is still open: the morning card comes right after the hero (one tap)', await page.locator('#morning-card').count() == 1 and await page.evaluate("document.querySelector('#today-hero').nextElementSibling.id==='morning-card'"))
            # build 30: the look of the open day, the big number, the row of yesterday and the two big actions
            check('while yesterday waits: the row is open, right under the hero, before the home tile, and says it waits', await page.evaluate("document.querySelector('#morning-row').open===true&&document.querySelector('#morning-card').nextElementSibling.id==='world-portal'") and 'čeká na zápis' in await text(page, '#morning-row > summary'))
            check('while yesterday waits the bar of the open day only says "Dnešní den" (an ordinal would be a guess)', await text(page, '#today-day-label') == 'Dnešní den')
            size = await page.evaluate("parseFloat(getComputedStyle(document.querySelector('#today-confirmed-number')).fontSize)")
            check('the big number is big (3 x the old 5 rem cap at 390 px: at least 96 px) and the flame stands beside it, not above', size >= 96 and await page.evaluate("(()=>{const f=document.querySelector('#today-flame').getBoundingClientRect(),n=document.querySelector('#today-confirmed-number').getBoundingClientRect();return f.right<=n.left+40&&Math.abs((f.top+f.bottom)/2-(n.top+n.bottom)/2)<f.height})()"), size)
            bar = await page.evaluate("(()=>{const b=document.querySelector('#today-day-bar');return {v:b.value,max:b.max,aria:b.getAttribute('aria-label'),tag:b.tagName}})()")
            expected = await page.evaluate("(()=>{const n=new Date(),s=new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime(),e=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1).getTime();return Math.floor((Date.now()-s)/(e-s)*100)})()")
            check('the bar of the open day is a <progress> with the share of the local day and a text alternative', bar['tag'] == 'PROGRESS' and bar['max'] == 100 and abs(bar['v'] - expected) <= 1 and 'do půlnoci' in bar['aria'], [bar, expected])
            await page.click('#morning-yes'); await until(page, "document.querySelector('#today-confirmed-number').textContent==='4'")
            check('answered yesterday: the row is closed, shows the short state, and the tile comes before it', await page.evaluate("document.querySelector('#morning-row').open===false&&document.querySelector('#world-portal').nextElementSibling.id==='morning-card'") and 'bez alkoholu' in await text(page, '#morning-row > summary'))
            check('with yesterday answered the bar names the day: "5. potvrzený den" (4 confirmed days + the open one)', await text(page, '#today-day-label') == '5. potvrzený den', await text(page, '#today-day-label'))
            await page.evaluate("document.querySelector('#morning-row').open = true")
            check('one tap confirms yesterday: 4 confirmed days, the card shows the state without buttons, the total agrees', await number(page) == 4 and await page.locator('#morning-yes').count() == 0 and 'zapsaný jako den bez alkoholu' in await text(page, '#morning-state') and await text(page, '#confirmed-days') == 'Potvrzené dny celkem: 4', [await number(page), await page.locator('#morning-yes').count(), await text(page, '#confirmed-days')])
            sprites = await page.locator('#today-flame .flame-sprite').count()
            check('days: the tick timer, plus one frame loop when the hero flame has a sprite (never one for the miniature)', await alive(page) == 1 + sprites and await page.locator('#world-portal .flame-sprite').count() <= 1, [await alive(page), sprites])
            # quick actions
            check('quick actions are there: Mám chuť, Dal/a jsem si, Potřebuju pomoc (155 / 112 and the questionnaire)', await text(page, '#craving-start') == 'Mám chuť' and await text(page, '#slip-open') == 'Dal/a jsem si' and await text(page, '#today-help') == 'Potřebuju pomoc' and await page.get_attribute('#today-help', 'href') == '#/dotaznik' and '155' in await text(page, '#today-actions'))
            layout = await page.evaluate("(()=>{const r=(s)=>document.querySelector(s).getBoundingClientRect();const c=r('#craving-start'),d=r('#slip-open'),h=r('#today-help');return {cTop:Math.round(c.top),dTop:Math.round(d.top),cH:Math.round(c.height),dH:Math.round(d.height),hTop:Math.round(h.top),hW:Math.round(h.width),cW:Math.round(c.width),dW:Math.round(d.width)}})()")
            check('two big buttons side by side (at least 80 px tall) and "Potřebuju pomoc" as a full-width row under them', layout['cTop'] == layout['dTop'] and layout['cH'] >= 80 and layout['dH'] >= 80 and layout['hTop'] > layout['cTop'] + layout['cH'] and layout['hW'] >= layout['cW'] + layout['dW'], layout)
            check('the buttons carry an icon that is hidden from readers (the text is the name)', await page.locator('#craving-start svg.glyph[aria-hidden="true"]').count() == 1 and await page.locator('#slip-open svg.glyph[aria-hidden="true"]').count() == 1)
            check('the old entry ids stay: #craving-card holds #craving-entry and #craving-start', await page.locator('#craving-card #craving-entry #craving-start').count() == 1)
            await page.click('#slip-open')
            check('"Dal/a jsem si" opens the form below and moves the focus to it', await page.evaluate("document.querySelector('#slip-card').open===true&&document.activeElement===document.querySelector('#slip-card summary')") and await page.is_visible('#slip-save'))
            await page.click('#craving-start'); await page.wait_for_selector('#craving-timer')
            check('"Mám chuť": one tap writes the craving and opens the craving screen', page.url.endswith('#/chut'))
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#craving-entry[data-state="running"]')
            check('a running craving is shown in the same cell with the way back (the flame still flickers)', await page.get_attribute('#craving-open', 'href') == '#/chut' and await page.get_attribute('#today-flame svg.avatar', 'data-phase') == 'flicker')
            await axe(page, 'Dnes (days, running craving)')
            await ctx.close()

            # ---- leaving Dnes stops its timers
            ctx, page, errors = await fresh()
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
            await page.evaluate(START, 30); await page.reload(); await page.wait_for_selector('#today-hero[data-mode="hours"]')
            for i in range(20):
                await page.evaluate('(h) => { location.hash = h }', ['#/svet', '#/dnes', '#/pokrok/telo'][i % 3]); await page.wait_for_timeout(15)
            await page.evaluate("location.hash = '#/profil'"); await page.wait_for_selector('#export-button'); await page.wait_for_timeout(1500)
            check('Profil after 20 quick switches: no interval is alive', await alive(page) == 0, await alive(page))
            await ctx.close()

            # ---- the date follows the clock: a new day at midnight redraws (and the morning card is about the day that just ended)
            tz = ZoneInfo('Europe/Prague')
            start = datetime.datetime(2026, 12, 18, 23, 58, tzinfo=tz)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, timezone_id='Europe/Prague')
            page = await ctx.new_page()
            await page.clock.install(time=start)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
            check('18. 12. 2026 late in the evening: the date line', (await text(page, '#today-date')) == 'Pátek 18. prosince 2026', await text(page, '#today-date'))
            await page.clock.fast_forward('00:03:00')
            await until(page, "document.querySelector('#today-date').textContent.includes('19. prosince')", 15)
            check('after midnight the date line says the new day', (await text(page, '#today-date')) == 'Sobota 19. prosince 2026', await text(page, '#today-date'))
            await ctx.close()

            # ---- the bar of the open day follows the clock and starts again at midnight (daily mode)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, timezone_id='Europe/Prague')
            page = await ctx.new_page()
            await page.clock.install(time=datetime.datetime(2026, 12, 18, 12, 0, tzinfo=tz))
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
            await page.evaluate(START, 10 * 24 + 8); await page.evaluate(CONFIRM, [1, 2, 3]); await page.reload(); await page.wait_for_selector('#today-hero[data-mode="days"]')
            check('noon: the bar of the open day is at 50 % and the label names the 4th confirmed day (3 confirmed + the open one)', await page.evaluate("document.querySelector('#today-day-bar').value") == 50 and await text(page, '#today-day-label') == '4. potvrzený den' and await text(page, '#today-day-percent') == '50 % dne', [await page.evaluate("document.querySelector('#today-day-bar').value"), await text(page, '#today-day-label')])
            await page.clock.fast_forward('06:00:00')
            await until(page, "document.querySelector('#today-day-bar').value===75", 15)
            check('six hours later (tick, no redraw): 75 % and the text alternative moved with it', await page.evaluate("document.querySelector('#today-day-bar').getAttribute('aria-label')") == 'Dnešní den: uplynulo 75 % do půlnoci' and await text(page, '#today-day-percent') == '75 % dne')
            await page.clock.fast_forward('06:01:00')
            await until(page, "document.querySelector('#today-date').textContent.includes('19. prosince')", 15)
            check('after midnight the bar starts again near 0 and yesterday (the 18th) waits, so the row only says "Dnešní den"', await page.evaluate("document.querySelector('#today-day-bar').value") <= 1 and await text(page, '#today-day-label') == 'Dnešní den', [await page.evaluate("document.querySelector('#today-day-bar').value"), await text(page, '#today-day-label')])
            await ctx.close()

            # ---- light theme, 320 px / 200 %: axe and reflow for Dnes in the first hours and in days
            for label, hours in (('first hours', 30), ('days', 10 * 24 + 8)):
                ctx = await b.new_context(service_workers='block', viewport={'width': 320, 'height': 800})
                await ctx.add_init_script(LIGHT)
                if AXE: await ctx.add_init_script(AXE)
                page = await ctx.new_page()
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero')
                await page.evaluate(START, hours); await page.reload(); await page.wait_for_selector('#today-hero[data-mode]')
                check(f'light theme: Dnes ({label}) is light', await page.evaluate("document.documentElement.getAttribute('data-theme')") == 'light')
                await axe(page, f'Dnes ({label}, light)')
                await page.evaluate("document.documentElement.style.fontSize='200%'")
                sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
                check(f'reflow 320px/200% Dnes ({label})', sw[0] <= sw[1] + 1, sw)
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
