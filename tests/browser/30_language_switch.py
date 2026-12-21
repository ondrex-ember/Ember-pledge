"""English and the language switch (MRD 8.4, 12.42, build 35, L1): the "Jazyk · Language" row of Profil (Czech and English, the
current one chosen), a change stores `ember.lang` and reloads, the choice is in neither the export nor the database, a blocked
storage leaves the language as it was and says so; in English every screen has no Czech letter left (the endonym "Čeština" is
the one exception), the safety numbers name the Czech region, the 365 names and the dates are English, nothing overflows at
320 px, axe finds nothing, no console errors and no style attributes; back to Czech works the same way."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
URL = 'http://localhost:8102/'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra)[:300] if extra and not cond else ''))
    if not cond: fails.append(name)
async def text(page, sel): return (await page.inner_text(sel)).strip()
OPEN_ROWS = "document.querySelectorAll('details.fold-row, details.world-zone, details.body-row').forEach(d => { d.open = true; })"
CZECH = re.compile(r'[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]')
LOCAL = """(h)=>{const d=new Date(Date.now()-h*3600e3);const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}"""
SEED = """(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
 for (let n=1;n<5;n++) await d.saveCheckin(c,{id:'a'+n,date:s.addDays(t,-n),abstinent:true,mood:3,symptoms:[{name:'tremor',severity:2}]});
 await d.saveProfile(c,{avatar_name:'Owl',age:35,sex:'male',weight_kg:80,height_cm:180,settings:{relapse_mode:'reset_streak',unit_preference:'metric',warnings:{enabled:true,streak_enabled:true,risk_day_enabled:true,threshold_days:[7]}}});
 c.close();})()"""
EXPORT = """async()=>{const d=await import('/src/data/db.js');const e=await import('/src/data/export.js');const db=await d.openDb();const x=await e.buildExport(db);db.close();return e.serializeExport(x)}"""
ROUTES = ['#/dnes', '#/svet', '#/zaznamy/kalendar', '#/zaznamy/chute', '#/zaznamy/pocity', '#/pokrok/milniky', '#/pokrok/telo', '#/pokrok/uspora',
          '#/profil', '#/dotaznik', '#/chut', '#/o-aplikaci']
async def visible_czech(page):
    """Czech letters in the visible text of the page (the endonym of Czech in the language row is allowed)."""
    body = await page.evaluate("document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label],[alt],[title],[placeholder]')].map(e => ['aria-label','alt','title','placeholder'].map(a => e.getAttribute(a) || '').join(' ')).join(' ') + ' ' + document.title")
    allowed = {'Čeština', 'Nicolás'}  # the endonym of Czech; an author of a cited study (Body, sources)
    return sorted({w for w in re.findall(r"\S*[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]\S*", body) if w.strip('.,;:()') not in allowed})

async def main():
    srv = subprocess.Popen(['node', 'scripts/serve.mjs', '8102'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            axe = open(AXE_PATH).read()

            # ---- A: the row and the switch (starts in Czech, the default)
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}); page = await ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errors.append(str(e)))
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED)
            await page.goto(URL + '#/profil'); await page.reload(); await page.wait_for_selector('#set-language')
            check('Czech: the row is "Jazyk · Language" and shows the current language', await text(page, '#language-h') == 'Jazyk · Language' and 'Čeština' in await text(page, '#set-language summary'))
            await page.evaluate(OPEN_ROWS)
            check('Czech: the row is the first of the settings', await page.evaluate("document.querySelector('#set-language').nextElementSibling.id") == 'set-appearance')
            check('Czech: two choices, Čeština chosen', await page.locator('#language-choice input').count() == 2 and await page.is_checked('#language-cs') and not await page.is_checked('#language-en'))
            check('Czech: the choices are named in their own language', await text(page, 'label[for="language-cs"]') == 'Čeština' and await text(page, 'label[for="language-en"]') == 'English')
            check('Czech: the note says the English is a working translation', 'pracovní překlad' in await text(page, '#set-language'))
            check('Czech: no language is stored yet', await page.evaluate("localStorage.getItem('ember.lang')") is None)

            await page.click('#language-en')
            for _ in range(100):
                if await page.evaluate("document.documentElement.lang") == 'en': break
                await page.wait_for_timeout(100)
            await page.wait_for_selector('#set-language')
            check('English: the page reloaded in English and the choice is stored', await page.evaluate("document.documentElement.lang") == 'en' and await page.evaluate("localStorage.getItem('ember.lang')") == 'en')
            labels = await page.evaluate("[...document.querySelectorAll('.shell-nav li a')].map(a => a.textContent.trim())")
            check('English: the five tabs', labels == ['Today', 'World', 'Records', 'Progress', 'Profile'], labels)
            check('English: title, skip link and badge', await text(page, '#view h2') == 'Profile and settings' and await text(page, '.skip-link') == 'Skip to content' and await text(page, '#test-badge') == 'Test version')
            check('English: the row is "Language · Jazyk" and shows English', await text(page, '#language-h') == 'Language · Jazyk' and 'English' in await text(page, '#set-language summary'))
            await page.evaluate(OPEN_ROWS)
            check('English: English is chosen and the endonym of Czech stays', await page.is_checked('#language-en') and await text(page, 'label[for="language-cs"]') == 'Čeština')
            exported = await page.evaluate(EXPORT)
            check('the language is in neither the export nor the database', 'ember.lang' not in exported and '"lang"' not in exported and '"language"' not in exported)
            check('English: no style attributes (CSP)', await page.locator('[style]').count() == 0)

            # ---- B: every screen in English
            for hash_ in ROUTES:
                await page.goto(URL + hash_); await page.reload(); await page.wait_for_selector('#view h2, #view h3'); await page.wait_for_timeout(250)
                await page.evaluate(OPEN_ROWS)
                left = await visible_czech(page)
                check(f'English {hash_}: no Czech letter on the screen', not left, left[:8])
            await page.goto(URL + '#/telo'); await page.reload(); await page.wait_for_selector('#start-form')
            await page.fill('#start-input', await page.evaluate(LOCAL, 100)); await page.click('#start-save'); await page.wait_for_selector('#avatar-card')
            await page.evaluate(OPEN_ROWS)
            world = await text(page, '#world-card')
            check('English: My world names its objects in English (Straw mattress, not Slamník)', 'Straw mattress' in world and 'Slamník' not in world, world[:300])
            check('English: the emergency numbers are named as the Czech ones', bool(re.search(r'155.*112', await text(page, '#view'), re.S)) and 'Czech' in await text(page, '#view'))
            left = await visible_czech(page)
            check('English: the world screen (days mode) has no Czech letter', not left, left[:8])
            await page.goto(URL + '#/zaznamy/kalendar'); await page.wait_for_selector('#history-month')
            check('English: the calendar month is an English month name', re.match(r'^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$', await text(page, '#history-month')) is not None, await text(page, '#history-month'))
            await page.goto(URL + '#/dotaznik'); await page.wait_for_selector('#risk-form')
            risk = await text(page, '#view')
            check('English: the questionnaire keeps 155 and 112 and names the Czech region', '155' in risk and '112' in risk and 'Czech' in risk)

            # ---- C: reflow at 320 px and axe in English
            await ctx.close()
            ctx = await b.new_context(service_workers='block', viewport={'width': 320, 'height': 700}, bypass_csp=True); page = await ctx.new_page()
            await page.add_init_script("localStorage.setItem('ember.lang', 'en')")
            await page.goto(URL + '#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED)
            wide = []
            audited = 0
            for hash_ in ['#/dnes', '#/svet', '#/zaznamy/kalendar', '#/pokrok/telo', '#/profil', '#/dotaznik']:
                await page.goto(URL + hash_); await page.reload(); await page.wait_for_selector('#view h2'); await page.wait_for_timeout(300)
                await page.evaluate(OPEN_ROWS)
                over = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                if over > 0: wide.append((hash_, over))
                await page.add_script_tag(content=axe)
                res = await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'; return axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(x=>x.target.join(' ')).join(' ; ')))})()")
                audited += 1
                check(f'English {hash_} at 320 px: axe finds nothing', not res, res)
            check('English at 320 px: nothing scrolls sideways', not wide, wide)
            await ctx.close()

            # ---- D: back to Czech, and a blocked storage
            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}); page = await ctx.new_page()
            # the init script runs on every load, so it seeds the choice once only (the reload after the click must keep the new one)
            await page.add_init_script("if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('ember.lang', 'en'); }")
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#set-language'); await page.evaluate(OPEN_ROWS)
            await page.click('#language-cs')
            for _ in range(100):
                if await page.evaluate("document.documentElement.lang") == 'cs': break
                await page.wait_for_timeout(100)
            await page.wait_for_selector('#set-language')
            check('back to Czech: the page reloaded in Czech and the choice is stored', await page.evaluate("localStorage.getItem('ember.lang')") == 'cs' and await text(page, '#view h2') == 'Profil a nastavení')
            await ctx.close()

            ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 844}); page = await ctx.new_page()
            await page.add_init_script("(()=>{const set=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='ember.lang') throw new Error('blocked'); return set.call(this,k,v) }})()")
            await page.goto(URL + '#/profil'); await page.wait_for_selector('#set-language'); await page.evaluate(OPEN_ROWS)
            await page.click('#language-en'); await page.wait_for_timeout(500)
            check('blocked storage: the language stays Czech, the choice goes back and the message says so', await page.evaluate("document.documentElement.lang") == 'cs' and await page.is_checked('#language-cs') and 'nepodařilo uložit' in await text(page, '#language-message'))
            await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('ALL PASSED' if not fails else 'FAILED: ' + ', '.join(fails))
    raise SystemExit(1 if fails else 0)
asyncio.run(main())
