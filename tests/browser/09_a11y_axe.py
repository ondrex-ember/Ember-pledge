import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
OPEN_ROWS = "document.querySelectorAll('details.fold-row').forEach(d => { d.open = true; })"
URL='http://localhost:8090/'
AXE=open(AXE_PATH).read()
SEED="""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
 for (let n=0;n<4;n++) await d.saveCheckin(c,{id:'a'+n,date:s.addDays(t,-n),abstinent:true,mood:3,symptoms:[{name:'třes',severity:2}]});
 await d.saveProfile(c,{avatar_name:'Sova',age:35,sex:'male',weight_kg:80,height_cm:180,settings:{relapse_mode:'reset_streak',unit_preference:'metric',warnings:{enabled:true,streak_enabled:true,risk_day_enabled:true,threshold_days:[7]}}});
 c.close();})()"""
ROUTES=['#/dnes','#/zaznamy','#/pokrok/uspora','#/pokrok/milniky','#/pokrok/telo','#/svet','#/profil','#/dotaznik','#/o-aplikaci']
THEMES=['dark','light']
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8090'],cwd=ROOT); time.sleep(1)
    total=0
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(bypass_csp=True, viewport={'width':390,'height':800}); page=await ctx.new_page()
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#streak-days')
            await page.evaluate(SEED)
            for theme in THEMES:
                for r in ROUTES:
                    await page.goto(URL+r); await page.evaluate(f"localStorage.setItem('ember.theme','{theme}')"); await page.reload(); await page.wait_for_timeout(700)
                    assert await page.evaluate('document.documentElement.dataset.theme')==theme
                    if r=='#/pokrok/uspora':
                        # make drinks + an entry to audit tiles and chart
                        if await page.locator('#bar-presets').count(): await page.click('#bar-presets'); await page.wait_for_selector('#bar-add'); await page.click('#bar-add'); await page.wait_for_timeout(300)
                    if r=='#/profil':
                        await page.evaluate(OPEN_ROWS); await page.click('#goals-add'); await page.click('#history-add')
                    await page.add_script_tag(content=AXE)
                    # a sticky bar over the content makes the target-size rule depend on the scroll position: audit with the bar in the flow
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position='static'})()")
                    res=await page.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.slice(0,3).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').split('\\n').slice(1,3).join(' | '))})))")
                    await page.evaluate("(()=>{const n=document.querySelector('.shell-nav'); if(n) n.style.position=''})()")
                    print('==',theme,r,'violations:',len(res)); total+=len(res)
                    for v in res: print(' ',v['impact'],v['id'],v['help']); [print('     ',n) for n in v['nodes']]
            await b.close()
    finally:
        srv.terminate()
    print('TOTAL',total)
    if total: print('FAIL axe violations')
asyncio.run(main())
