"""Hourly mode (the hour block on Dnes since build 29, the home on Svět), slip with a time, moment log, Historie hours and the v1/v2/v3 -> v4 migrations."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, re, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8097/'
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
LOCAL = """(h)=>{const d=new Date(Date.now()-h*3600e3);const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}"""
LEGACY = """async()=>{
  await new Promise((res,rej)=>{const r=indexedDB.open('abstinence-local',1);
    r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('profile');
      const c=db.createObjectStore('daily_checkins',{keyPath:'id'});c.createIndex('date','date',{unique:true});
      db.createObjectStore('risk_day_questionnaires',{keyPath:'id'});db.createObjectStore('relapse_events',{keyPath:'id'});
      db.createObjectStore('achievements_unlocked',{keyPath:'id'});db.createObjectStore('bar_drinks',{keyPath:'id'});
      const b=db.createObjectStore('bar_consumption_log',{keyPath:'id'});b.createIndex('drink_id','drink_id',{unique:false});
      db.createObjectStore('metadata',{keyPath:'key'});};
    r.onsuccess=()=>{const db=r.result;const tx=db.transaction(['daily_checkins','profile'],'readwrite');
      tx.objectStore('daily_checkins').put({id:'old1',date:'2026-12-01',abstinent:true,mood:null,symptoms:[]});
      tx.objectStore('profile').put({avatar_name:'Stará'},'current');
      tx.oncomplete=()=>{db.close();res()};tx.onerror=()=>rej(tx.error)};r.onerror=()=>rej(r.error)})}"""
LEGACY2 = """async()=>{
  await new Promise((res,rej)=>{const r=indexedDB.open('abstinence-local',2);
    r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('profile');
      const c=db.createObjectStore('daily_checkins',{keyPath:'id'});c.createIndex('date','date',{unique:true});
      db.createObjectStore('risk_day_questionnaires',{keyPath:'id'});db.createObjectStore('relapse_events',{keyPath:'id'});
      db.createObjectStore('achievements_unlocked',{keyPath:'id'});db.createObjectStore('bar_drinks',{keyPath:'id'});
      const b=db.createObjectStore('bar_consumption_log',{keyPath:'id'});b.createIndex('drink_id','drink_id',{unique:false});
      db.createObjectStore('metadata',{keyPath:'key'});
      const m=db.createObjectStore('body_moments',{keyPath:'id'});m.createIndex('occurred_at','occurred_at',{unique:false});};
    r.onsuccess=()=>{const db=r.result;const tx=db.transaction(['body_moments','profile'],'readwrite');
      tx.objectStore('body_moments').put({id:'m-old',occurred_at:'2026-12-01T10:00:00+01:00',mood:3});
      tx.objectStore('profile').put({avatar_name:'Dvojka'},'current');
      tx.oncomplete=()=>{db.close();res()};tx.onerror=()=>rej(tx.error)};r.onerror=()=>rej(r.error)})}"""
LEGACY3 = """async()=>{
  await new Promise((res,rej)=>{const r=indexedDB.open('abstinence-local',3);
    r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('profile');
      const c=db.createObjectStore('daily_checkins',{keyPath:'id'});c.createIndex('date','date',{unique:true});
      db.createObjectStore('risk_day_questionnaires',{keyPath:'id'});db.createObjectStore('relapse_events',{keyPath:'id'});
      db.createObjectStore('achievements_unlocked',{keyPath:'id'});db.createObjectStore('bar_drinks',{keyPath:'id'});
      const b=db.createObjectStore('bar_consumption_log',{keyPath:'id'});b.createIndex('drink_id','drink_id',{unique:false});
      db.createObjectStore('metadata',{keyPath:'key'});
      const m=db.createObjectStore('body_moments',{keyPath:'id'});m.createIndex('occurred_at','occurred_at',{unique:false});
      const a=db.createObjectStore('care_actions',{keyPath:'id'});a.createIndex('occurred_at','occurred_at',{unique:false});};
    r.onsuccess=()=>{const db=r.result;const tx=db.transaction(['care_actions','profile'],'readwrite');
      tx.objectStore('care_actions').put({id:'a-old',need:'water',occurred_at:'2026-12-01T10:00:00.000+01:00'});
      tx.objectStore('profile').put({avatar_name:'Trojka'},'current');
      tx.oncomplete=()=>{db.close();res()};tx.onerror=()=>rej(tx.error)};r.onerror=()=>rej(r.error)})}"""
READ = """async()=>{const d=await import('/src/data/db.js');const db=await d.openDb();
  const out={version:db.version,stores:[...db.objectStoreNames].sort(),
    checkins:(await d.getAll(db,'daily_checkins')).length,profile:(await d.getProfile(db))?.avatar_name,
    moments:(await d.getAll(db,'body_moments')).length,actions:(await d.getAll(db,'care_actions')).length,
    cravings:(await d.getAll(db,'craving_episodes')).length,relapses:await d.getAll(db,'relapse_events')};db.close();return out}"""
async def set_start(page, hours_ago):
    await page.fill('#start-input', await page.evaluate(LOCAL, hours_ago))
    await page.click('#start-save')
async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8097'], cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)

            # ---- migration v1 -> v2 keeps data
            ctx = await b.new_context(); page = await ctx.new_page()
            await page.goto(URL + 'manifest.webmanifest'); await page.evaluate(LEGACY)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#body-content')
            info = await page.evaluate(READ)
            check('migration v1 -> v4: version 4, body_moments, care_actions and craving_episodes created', info['version'] == 4 and 'body_moments' in info['stores'] and 'care_actions' in info['stores'] and 'craving_episodes' in info['stores'], info)
            check('migration: v1 data intact', info['checkins'] == 1 and info['profile'] == 'Stará' and info['moments'] == 0 and info['actions'] == 0 and info['cravings'] == 0, info)
            await ctx.close()

            # ---- migration v2 -> v3 keeps data
            ctx = await b.new_context(); page = await ctx.new_page()
            await page.goto(URL + 'manifest.webmanifest'); await page.evaluate(LEGACY2)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#body-content')
            info = await page.evaluate(READ)
            check('migration v2 -> v4: version 4, care_actions and craving_episodes created', info['version'] == 4 and 'care_actions' in info['stores'] and 'craving_episodes' in info['stores'], info)
            check('migration v2 -> v4: moments and profile intact', info['moments'] == 1 and info['profile'] == 'Dvojka' and info['actions'] == 0 and info['cravings'] == 0, info)
            await ctx.close()

            # ---- migration v3 -> v4 keeps data
            ctx = await b.new_context(); page = await ctx.new_page()
            await page.goto(URL + 'manifest.webmanifest'); await page.evaluate(LEGACY3)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#body-content')
            info = await page.evaluate(READ)
            check('migration v3 -> v4: version 4, craving_episodes created', info['version'] == 4 and 'craving_episodes' in info['stores'], info)
            check('migration v3 -> v4: care actions and profile intact', info['actions'] == 1 and info['profile'] == 'Trojka' and info['cravings'] == 0, info)
            await ctx.close()

            # ---- hourly flows (strict CSP, no bypass)
            ctx = await b.new_context(); page = await ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form')
            check('no anchor: start card, no hour card, systems no longer on Svět', await page.locator('.body-system').count() == 0 and await page.locator('#hours-card').count() == 0)
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('no anchor: day-based systems under Pokrok > Tělo, with the disclaimer', await page.locator('.body-system').count() == 5 and await page.locator('#body-disclaimer').count() == 1 and await page.locator('#hours-card').count() == 0)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form')
            check('start card asks for the last drink', 'Kdy byla tvoje poslední sklenice?' in await text(page, '#start-card'))
            await set_start(page, 8); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('Svět (8 h): the home card names the chapter and links to Dnes; the hour block is not on Svět', await text(page, '#avatar-name') == 'Bouře' and await page.locator('#hours-card, #hour-strip, #hours-elapsed, #hours-next').count() == 0 and await page.get_attribute('#hours-today-link a', 'href') == '#/dnes')
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#hours-card')
            check('8 h -> chapter Bouře (2/5)', await text(page, '#hours-chapter') == 'Bouře' and 'Kapitola 2 z 5' in await text(page, '#hours-chapter-no'))
            check('elapsed shows 8 h', 'Od poslední sklenice: 8 h' in await text(page, '#hours-elapsed'), await text(page, '#hours-elapsed'))
            check('countdown to next chapter', 'Dlouhá noc' in await text(page, '#hours-next'), await text(page, '#hours-next'))
            check('no separate progress bar, one strip only', await page.locator('#hours-progress, progress').count() == 0 and await page.locator('#hour-strip').count() == 1)
            check('strip caption shows 8 / 48 h', (await page.text_content('#hour-strip-caption')).strip() == '8 / 48 h', await page.text_content('#hour-strip-caption'))
            xs = await page.evaluate("[...document.querySelectorAll('#hour-strip rect')].map(r=>+r.getAttribute('x'))")
            gaps = [round(xs[i+1]-xs[i], 1) for i in range(47)]
            check('wider gap before chapters at 6, 12, 24 and 36 h', [i+1 for i,g in enumerate(gaps) if g > 12.5] == [6, 12, 24, 36], gaps)
            check('flame flickers in the storm (the hero flame of Dnes)', await page.get_attribute('#today-flame svg.avatar', 'data-phase') == 'flicker')
            check('no body systems in hourly mode', await page.locator('.body-system').count() == 0)
            check('hour chapters carry the disclaimer (safety invariant)', await page.locator('#hours-card').count() == 1 and await page.locator('#body-disclaimer').count() == 1)
            check('the hour block is the hero of Dnes: inside the hero card, after the date and the flame, no big confirmed-days number', await page.locator('#today-hero #hours-card').count() == 1 and await page.locator('#today-hero-count').count() == 0 and await page.evaluate("(()=>{const d=document.querySelector('#today-date'),f=document.querySelector('#today-flame'),b=document.querySelector('#hours-card');return !!(d.compareDocumentPosition(f)&4)&&!!(f.compareDocumentPosition(b)&4)})()"))
            safety = await text(page, '#hours-safety')
            check('safety strip with 155/112 and questionnaire link', '155' in safety and '112' in safety and await page.get_attribute('#hours-risk-link', 'href') == '#/dotaznik', safety)
            check('the 155/112 strip comes before the illustration', await page.evaluate("(()=>{const s=document.querySelector('#hours-safety'),f=document.querySelector('#today-flame');return !!(s.compareDocumentPosition(f)&4)})()"))
            check('disclaimer still visible', await page.locator('#body-disclaimer').count() == 1)
            check('hour strip: 48 cells, 8 done at 8 h, one current', await page.locator('#hour-strip rect').count() == 48 and await page.locator('#hour-strip .hs-done').count() == 8 and await page.locator('#hour-strip .hs-current').count() == 1)
            check('hour strip has a text alternative', 'Uplynulo 8 z 48 hodin' in (await page.get_attribute('#hour-strip', 'aria-label')))
            check('hero flame sparks follow hours (8 h -> 1 spark); the miniature of the world has its own still flame', await page.locator('#today-flame svg.avatar .avatar-spark').count() == 1 and await page.locator('#world-portal svg.avatar').count() == 1 and await page.get_attribute('#world-portal', 'href') == '#/svet')
            check('quick actions: Mám chuť, Dal/a jsem si, Potřebuju pomoc', await page.locator('#craving-start').count() == 1 and await page.locator('#slip-open').count() == 1 and await page.get_attribute('#today-help', 'href') == '#/dotaznik')
            # Pokrok > Tělo during the first 48 h: no systems (the chapters replace them), the note, the disclaimer and the strip
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems-note')
            check('hours: Pokrok > Tělo shows the note instead of the systems, with disclaimer and strip', await page.locator('.body-system').count() == 0 and await page.locator('#body-systems').count() == 0 and await page.locator('#body-disclaimer').count() == 1 and await page.locator('#hours-safety').count() == 1 and await page.get_attribute('#body-systems-hours-link', 'href') == '#/dnes')
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            # geometry guard: the flame must sit inside its own SVG box in every phase (regression: CSS transform-box pushed it out); the box is then placed on the hearth
            BOX = "()=>{const s=document.querySelector('svg.avatar');const vb=s.viewBox.baseVal;const f=s.querySelector('.flame-sprite');const x=+f.getAttribute('x'),y=+f.getAttribute('y'),w=+f.getAttribute('width'),h=+f.getAttribute('height');const L=x+w*105/444,R=x+w*344/444,T=y+h*34/444,B=y+h*392/444;return {inside:L>=vb.x-1&&R<=vb.x+vb.width+1&&T>=vb.y-1&&B<=vb.y+vb.height+1,h:B-T,w:R-L}}"
            box = await page.evaluate(BOX)
            check('flame inside its SVG box (flicker phase)', box['inside'] and box['h'] > 10, box)
            check('day count line under the home picture in hourly mode (0 days)', (await page.text_content('#avatar-card #scene-days')).strip() == 'Uplynulo: 0 dní', (await page.text_content('#avatar-card #scene-days')).strip())
            check('flame sparks follow hours (8 h -> 1 spark)', await page.locator('svg.avatar .avatar-spark').count() == 1)
            scale8 = await page.evaluate("document.querySelector('.flame-sprite').getAttribute('data-scale')")
            vb0 = await page.evaluate("document.querySelector('.flame-sprite').getAttribute('viewBox')")
            await page.wait_for_timeout(700)
            vb1 = await page.evaluate("document.querySelector('.flame-sprite').getAttribute('viewBox')")
            check('flame frames advance (sprite animation)', vb0 != vb1, [vb0, vb1])
            check('no lit coals and no burst on load', await page.locator('svg.avatar .coal-lit').count() == 0 and await page.locator('svg.avatar .coal-burst').count() == 0)
            check('six coals in total', await page.locator('svg.avatar .coal').count() == 6)
            check('no percentages in hourly view', '%' not in await text(page, '#body-content'))
            check('needs card: five check boxes, none done, help link always there', await page.locator('#needs-card input[type=checkbox]').count() == 5 and 'Splněno 0 z 5' in await text(page, '#needs-count') and await page.get_attribute('#needs-help', 'href') == '#/dotaznik', await text(page, '#needs-card'))
            check('needs renew text shows the 6 h window', 'Potřeby se obnoví za' in await text(page, '#needs-renewal'), await text(page, '#needs-renewal'))
            check('the flame stands inside the painted home and the keeper sits by it at the start', await page.locator('svg.scene-stage svg.avatar').count() == 1 and await page.locator('svg.scene-stage .scene-keeper').count() == 1 and await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sit_linen' and await page.locator('svg.scene-stage .scene-room').count() == 1)
            await page.check('#need-water'); await page.wait_for_selector("#needs-count:has-text('Splněno 1 z 5')")
            check('need stays ticked in place (no re-render)', await page.is_checked('#need-water'))
            assert await until(page, "document.querySelectorAll('svg.scene-stage .scene-keeper').length===1 && document.querySelector('svg.scene-stage .scene-keeper').getAttribute('href').endsWith('/drink.webp')"), 'keeper image swap'
            check('keeper drinks after water, and the picture says so', await page.get_attribute('svg.scene-stage', 'data-keeper') == 'drink' and 'Strážce se občerstvuje u ohně' in await page.get_attribute('svg.scene-stage', 'aria-label'), await page.get_attribute('svg.scene-stage', 'aria-label'))
            scale_fuel = await page.evaluate("document.querySelector('.flame-sprite').getAttribute('data-scale')")
            check('a done need lights one coal and bursts once', await page.locator('svg.avatar .coal-lit').count() == 1 and await page.locator('svg.avatar .coal-burst').count() == 3)
            check('a done need makes the flame slightly bigger', scale_fuel != scale8, [scale8, scale_fuel])
            check('flame still inside its SVG box after re-render', (await page.evaluate(BOX))['inside'])
            await page.reload(); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('after reload the coal stays lit, no burst, need still ticked', await page.locator('svg.avatar .coal-lit').count() == 1 and await page.locator('svg.avatar .coal-burst').count() == 0 and await page.is_checked('#need-water'))
            await page.uncheck('#need-water'); await page.wait_for_selector("#needs-count:has-text('Splněno 0 z 5')")
            check('un-checking the need extinguishes the coal and the keeper sits again', await page.locator('svg.avatar .coal-lit').count() == 0 and await page.locator('svg.avatar .coal-burst').count() == 0 and await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sit_linen')
            await page.check('#need-water'); await page.wait_for_selector("#needs-count:has-text('Splněno 1 z 5')")
            await page.check('#need-rest'); await page.wait_for_selector("#needs-count:has-text('Splněno 2 z 5')")
            assert await until(page, "document.querySelectorAll('svg.scene-stage .scene-keeper').length===1 && document.querySelector('svg.scene-stage .scene-keeper').getAttribute('href').endsWith('/sleep.webp')"), 'keeper image swap'
            check('the newest need decides the place (rest -> he sleeps in the bed, in front of it)', await page.get_attribute('svg.scene-stage', 'data-keeper') == 'sleep' and 'Strážce odpočívá u ohně' in await page.get_attribute('svg.scene-stage', 'aria-label') and await page.locator('svg.avatar .coal-lit').count() == 2)
            stored_actions = (await page.evaluate(READ))['actions']
            check('care actions are stored as records', stored_actions == 2, stored_actions)
            await page.uncheck('#need-rest'); await page.wait_for_selector("#needs-count:has-text('Splněno 1 z 5')")
            check('painted atlases are served and decoded', await page.evaluate("async()=>{const out=[];for(const n of ['brazier','flame','effects']){const r=await fetch('assets/'+n+'-atlas.png');out.push(r.ok&&(await r.blob()).size>1000)}return out.every(Boolean)}"))

            # moment ("pocit")
            await page.click('#moment-card summary'); await page.select_option('#moment-mood', '2')
            await page.fill('#moment-symptom', 'třes rukou'); await page.fill('#moment-notes', 'těžká noc')
            await page.click('#moment-save'); await page.wait_for_selector("#moment-message:has-text('Zápis uložen.')")
            await page.click('#moment-save'); await page.wait_for_selector("#moment-message:has-text('Vyplň aspoň')")
            check('empty moment is refused with a message', 'Vyplň aspoň' in await text(page, '#moment-message'))
            check('a logged feeling lights a coal in place (need + feeling = 2) and the form keeps its message', await page.locator('svg.avatar .coal-lit').count() == 2 and 'hotovo' in await text(page, '#needs-feeling') and await page.locator('#moment-message').count() == 1, await text(page, '#needs-feeling'))
            await page.goto(URL + '#/dnes'); await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('logged mood lights the flame (data-mood 2)', await page.get_attribute('svg.avatar', 'data-mood') == '2' and await page.locator('svg.avatar .avatar-glow').count() == 1)

            # slip: 3 hours ago, reported now
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#slip-card')
            await page.click('#slip-card summary'); await page.click('#slip-save')
            check('slip needs a choice', 'Vyber, kdy to bylo.' in await text(page, '#slip-error'))
            await page.check('input[name=when][value=h3]'); await page.fill('#slip-note', 'noc')
            await page.click('#slip-save'); await page.wait_for_selector("#today-message:has-text('Plamen se znovu rozhořívá')")
            rel = (await page.evaluate(READ))['relapses']
            check('relapse event stored with the slip time and note', len(rel) == 1 and rel[0].get('notes') == 'noc' and 'T' in rel[0]['occurred_at'], rel)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#hours-card')
            check('anchor moved: back to Žhavé uhlíky, the hero flame dim', await text(page, '#hours-chapter') == 'Žhavé uhlíky' and await page.get_attribute('#today-flame svg.avatar', 'data-phase') == 'dim')
            check('elapsed ~3 h after the slip', 'Od poslední sklenice: 3 h' in await text(page, '#hours-elapsed'), await text(page, '#hours-elapsed'))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('Svět: the same chapter and a dim flame', await text(page, '#avatar-name') == 'Žhavé uhlíky' and await page.get_attribute('svg.avatar', 'data-phase') == 'dim')
            check('needs window restarts at the new anchor (a step done after it still counts)', await page.is_checked('#need-water') and 'Splněno 1 z 5' in await text(page, '#needs-count') and re.search(r'obnoví za [23] h', await text(page, '#needs-renewal')) is not None, await text(page, '#needs-renewal'))

            # slip earlier than the anchor warns first
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#slip-card')
            await page.click('#slip-card summary'); await page.check('input[name=when][value=exact]')
            await page.fill('#slip-exact', await page.evaluate(LOCAL, 20)); await page.click('#slip-save')
            await page.wait_for_selector('#slip-warning:not([hidden])')
            check('earlier-than-anchor shows a warning and a confirm button', 'Uložit přesto' in await text(page, '#slip-save'))
            await page.click('#slip-save'); await page.wait_for_selector("#today-message:has-text('Zapsáno')")
            rel = (await page.evaluate(READ))['relapses']
            check('confirmed earlier slip stored; anchor stays at the later one', len(rel) == 2)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#hours-card')
            check('anchor still the latest slip', 'Od poslední sklenice: 3 h' in await text(page, '#hours-elapsed'), await text(page, '#hours-elapsed'))

            # Záznamy > Pocity (formerly Historie): hours, chapters, moment, delete
            await page.goto(URL + '#/zaznamy/pocity'); await page.wait_for_selector('#history-hours')
            check('history lists reached chapters', await page.locator('#history-chapters li').count() == 1)
            check('history lists earlier run', await page.locator('#history-earlier li').count() >= 1)
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')

            # Pocity: delete a moment belonging to the current run
            # moment times are whole seconds and equal times keep storage (random id) order: wait so "first = newest" holds
            await page.wait_for_timeout(1100)
            await page.click('#moment-card summary'); await page.select_option('#moment-mood', '4'); await page.click('#moment-save')
            await page.wait_for_selector("#moment-message:has-text('Zápis uložen.')")
            await page.goto(URL + '#/zaznamy/pocity'); await page.wait_for_selector('#history-moments li')
            check('current-run moment listed with mood', 'nálada 4/5' in await text(page, '#history-moments'))
            await page.click('#history-moments button'); await page.wait_for_selector("#feelings-message:has-text('Zápis smazán.')")
            # the first moment was also written after the (back-dated) slip, so it stays in this run
            await page.wait_for_function("document.querySelectorAll('#history-moments li').length === 1")
            check('moment deleted, the other kept', await page.locator('#history-moments li').count() == 1 and 'nálada 4/5' not in await text(page, '#history-moments'))

            # a slip is the anchor now, so there is no start-time correction card
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            check('no start correction while a slip is the anchor', await page.locator('#start-card').count() == 0)
            await ctx.close()

            # >= 48 h switches to daily mode; strip until 72 h

            ctx = await b.new_context(); page = await ctx.new_page()
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form')
            await set_start(page, 50); await page.wait_for_selector("#scene-days:has-text('2 dny')")
            check('50 h: daily mode, no hour card', await page.locator('#hours-card').count() == 0 and '2 dny' in await text(page, '#scene-days'), await text(page, '#scene-days'))
            check('50 h: day count line under the home picture', (await page.text_content('#avatar-card #scene-days')).strip() == 'Uplynulo: 2 dny' and 'Uplynulo: 2 dny' in (await page.get_attribute('#avatar-card svg.scene-stage', 'aria-label')), (await page.text_content('#avatar-card #scene-days')).strip())
            check('50 h: brazier inside the flame box, the picture holds the flame and the day line is visible', await page.evaluate("()=>{const s=document.querySelector('#avatar-card svg.avatar');const vb=s.viewBox.baseVal;const b=s.querySelector('.art-brazier');const x=+b.getAttribute('x'),y=+b.getAttribute('y'),w=+b.getAttribute('width'),h=+b.getAttribute('height');const st=document.querySelector('#avatar-card svg.scene-stage').getBoundingClientRect();const c=document.querySelector('#avatar-card #scene-days').getBoundingClientRect();return x>=vb.x&&y>=vb.y&&x+w<=vb.x+vb.width&&y+h<=vb.y+vb.height&&c.width>0&&c.top>=st.bottom-1}"))
            check('50 h: daily phase entry is announced and days count as upgrades', 'Nová fáze: dny' in await text(page, '#avatar-phase') and 'Plamínek za 5 dní' in await text(page, '#avatar-next'), [await text(page, '#avatar-phase'), await text(page, '#avatar-next')])
            check('50 h: flame is visible in the daily phase (ember tier, sprite drawn)', await page.get_attribute('#avatar-card svg.avatar', 'data-tier') == 'ember' and await page.locator('#avatar-card .flame-sprite').count() == 1)
            check('50 h: safety strip still shown', await page.locator('#hours-safety').count() == 1)
            check('50 h: no systems on Svět', await page.locator('.body-system').count() == 0)
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#today-hero[data-mode="days"]')
            check('50 h: Dnes shows the confirmed days and the time since the start, no hour block', await page.locator('#hours-card').count() == 0 and await text(page, '#today-since') == '2 d 2 h od začátku' and await text(page, '#today-confirmed-number') == '0' and await text(page, '#today-confirmed-label') == 'potvrzených dní', [await text(page, '#today-since'), await text(page, '#today-confirmed-number')])
            check('50 h: the 155/112 strip is still due and comes before the illustration', await page.evaluate("(()=>{const s=document.querySelector('#hours-safety'),f=document.querySelector('#today-flame');return !!s&&!!(s.compareDocumentPosition(f)&4)})()"))
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('50 h: systems follow anchor days (day 2 = start stage), day line, strip and disclaimer under Pokrok > Tělo', await page.evaluate("[...document.querySelectorAll('.body-system')].every(s=>s.dataset.stage==='start')") and '2 dny' in await text(page, '#body-streak') and await page.locator('#hours-safety').count() == 1 and await page.locator('#body-disclaimer').count() == 1, await text(page, '#body-streak'))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-card')
            await page.click('#start-card summary'); await page.fill('#start-input', await page.evaluate(LOCAL, 80)); await page.click('#start-save')
            await page.wait_for_selector("#scene-days:has-text('3 dny')")
            check('80 h: day line follows the anchor (3 days)', (await page.text_content('#avatar-card #scene-days')).strip() == 'Uplynulo: 3 dny', (await page.text_content('#avatar-card #scene-days')).strip())
            check('80 h: next upgrade follows the days', 'za 4 dny' in await text(page, '#avatar-next'), await text(page, '#avatar-next'))
            check('80 h: strip gone', await page.locator('#hours-safety').count() == 0 and '3 dny' in await text(page, '#scene-days'), await text(page, '#scene-days'))
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems')
            check('80 h: strip gone under Pokrok > Tělo too, day line follows', await page.locator('#hours-safety').count() == 0 and '3 dny' in await text(page, '#body-streak'), await text(page, '#body-streak'))
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-card')
            await page.click('#start-card summary'); await page.fill('#start-input', await page.evaluate(LOCAL, 24 * 8 + 2)); await page.click('#start-save')
            await page.wait_for_selector("#scene-days:has-text('8 dní')")
            check('8 days: the flame tier went up by days alone', await page.get_attribute('#avatar-card svg.avatar', 'data-tier') == 'flame' and 'Stálý oheň za 22 dní' in await text(page, '#avatar-next'), await text(page, '#avatar-next'))
            await page.click('#start-card summary'); await page.fill('#start-input', await page.evaluate(LOCAL, 80)); await page.click('#start-save')
            await page.wait_for_selector("#scene-days:has-text('3 dny')")
            # a start time in the future is refused (browser max + domain check)
            await page.click('#start-card summary'); await page.fill('#start-input', await page.evaluate(LOCAL, -5)); await page.click('#start-save')
            check('future start not saved', '3 dny' in await text(page, '#scene-days'))
            check('no console errors (strict CSP)', errors == [], errors)
            await ctx.close()

            # ---- axe + reflow in hourly mode
            AXE = open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
            ctx = await b.new_context(bypass_csp=True, viewport={'width': 320, 'height': 800}); page = await ctx.new_page()
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#start-form'); await set_start(page, 30); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% hourly Svět', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#hours-card')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% hourly Dnes', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems-note')
            await page.evaluate("document.documentElement.style.fontSize='200%'")
            sw = await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
            check('reflow 320px/200% Pokrok > Tělo in the first 48 h', sw[0] <= sw[1] + 1, sw)
            await page.evaluate("document.documentElement.style.fontSize=''")
            await page.goto(URL + '#/telo'); await page.wait_for_selector('#avatar-card[data-mode="hours"]')
            if AXE:
                async def axe(label):
                    await page.add_script_tag(content=AXE)
                    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                    res = await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; ')))")
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                    check('axe ' + label, not res, res)
                await page.click('#moment-card summary'); await axe('Svět hourly (moment form open)')
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#hours-card'); await axe('Dnes hourly (hero, hour block, actions, miniature)')
                await page.goto(URL + '#/pokrok/telo'); await page.wait_for_selector('#body-systems-note'); await axe('Pokrok > Tělo hourly (note)')
                await page.goto(URL + '#/dnes'); await page.wait_for_selector('#slip-card'); await page.click('#slip-card summary'); await axe('Dnes slip form')
                await page.check('input[name=when][value=exact]'); await axe('Dnes slip form, exact time')
                await page.goto(URL + '#/zaznamy/pocity'); await page.wait_for_selector('#history-hours'); await axe('Pocity hourly (moment form open, history)')
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
