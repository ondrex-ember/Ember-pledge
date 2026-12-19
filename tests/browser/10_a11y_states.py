import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time
from playwright.async_api import async_playwright
OPEN_ROWS = "document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })"
URL='http://localhost:8089/'
AXE=open(AXE_PATH).read()
fails=[]
THEME='dark'
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ')+name+(' :: '+str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
SEED="""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
 for (let n=1;n<4;n++) await d.saveCheckin(c,{id:'a'+n,date:s.addDays(t,-n),abstinent:true,mood:3,symptoms:[{name:'třes',severity:2}]});c.close();})()"""
async def axe(page,label):
    await page.add_script_tag(content=AXE)
    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
    res=await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; ')))")
    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
    check(f'axe [{THEME}] '+label, not res, res)
async def main():
    global THEME
    srv=subprocess.Popen(['node','scripts/serve.mjs','8089'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            for THEME in ('dark', 'light'):
                ctx=await b.new_context(bypass_csp=True, viewport={'width':390,'height':800}); page=await ctx.new_page()
                await ctx.add_init_script(f"try {{ localStorage.setItem('ember.theme','{THEME}') }} catch (e) {{}}")
                await page.goto(URL+'#/dnes'); await page.wait_for_selector('#streak-days'); await page.evaluate(SEED)
                await page.reload(); await page.wait_for_selector('#disclaimer-card'); await axe(page,'Dnes with disclaimer card (h2 fix)')
                await page.click('#disclaimer-accept'); await page.wait_for_selector('#disclaimer-card',state='detached')
                # history: edit panel
                await page.goto(URL+'#/zaznamy'); await page.reload(); await page.wait_for_selector('.day-row button')
                await page.click('.day-row button'); await page.wait_for_selector('form'); await axe(page,'history edit form')
                # bar: editor open + drink form
                await page.goto(URL+'#/pokrok/uspora'); await page.reload(); await page.wait_for_selector('#bar-presets'); await page.click('#bar-presets'); await page.wait_for_selector('#bar-add')
                await page.click('#bar-add'); await page.click('#bar-editor summary'); await page.click('#bar-new-drink'); await page.wait_for_selector('#bar-drink-form'); await axe(page,'bar editor + drink form')
                # settings: confirmations
                await page.goto(URL+'#/profil'); await page.reload(); await page.wait_for_selector('#profile-form'); await page.evaluate(OPEN_ROWS)
                await page.click('#delete-start'); await page.click('#profile-clear-start'); await axe(page,'settings with confirm panels')
                # questionnaire result states via keyboard only
                await page.goto(URL+'#/dotaznik'); await page.reload(); await page.wait_for_selector('#risk-form')
                await page.focus('#risk-form input[type=radio]')
                n=0
                while n<16:
                    name=await page.evaluate("document.activeElement.name")
                    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')  # yes->no->unknown
                    await page.keyboard.press('ArrowLeft')  # back to "no"
                    await page.keyboard.press('Tab'); n+=1
                    # after Tab from a radio group focus moves to the next group's checked/first radio
                ok=await page.evaluate("[...new Set([...document.querySelectorAll('#risk-form input:checked')].map(i=>i.name))].length")
                check('every question answerable with keyboard (16 groups)', ok==16, ok)
                await page.keyboard.press('Enter')
                await page.wait_for_selector('#risk-result')
                check('Enter submits; result gets focus', await page.evaluate("document.activeElement.id")=='risk-result')
                await axe(page,'questionnaire result')
                # tab order: skip link first
                await page.goto(URL+'#/dnes'); await page.reload(); await page.wait_for_selector('#streak-days')
                await page.keyboard.press('Tab')
                check('skip link is first tab stop', await page.evaluate("document.activeElement.className")=='skip-link')
                # text zoom 200%: no horizontal scroll
                await page.set_viewport_size({'width':320,'height':700})
                await page.evaluate("document.documentElement.style.fontSize='200%'")
                await page.goto(URL+'#/profil'); await page.reload(); await page.wait_for_selector('#profile-form'); await page.evaluate(OPEN_ROWS)
                await page.evaluate("document.documentElement.style.fontSize='200%'")
                check('no horizontal scroll at 320px + 200% text', await page.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"), await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]"))
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('FAILED: '+', '.join(fails) if fails else 'ALL PASSED')
asyncio.run(main())
