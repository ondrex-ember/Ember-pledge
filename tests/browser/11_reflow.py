import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
URL='http://localhost:8088/'
ROUTES=['#/dnes','#/zaznamy','#/zaznamy/chute','#/zaznamy/pocity','#/chut','#/bar','#/uspechy','#/telo','#/pokrok/telo','#/nastaveni','#/dotaznik','#/o-aplikaci']
FIND="""()=>{const W=document.documentElement.clientWidth;const out=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();if(r.right>W+1&&r.width>0){out.push(e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+'.'+(e.className&&e.className.baseVal===undefined?e.className:'')+' w='+Math.round(r.width)+' right='+Math.round(r.right))}}return out.slice(0,8)}"""
async def main():
    srv=subprocess.Popen(['node','scripts/serve.mjs','8088'],cwd=ROOT); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
            ctx=await b.new_context(bypass_csp=True, viewport={'width':320,'height':700}); page=await ctx.new_page()
            await page.goto(URL+'#/dnes'); await page.wait_for_selector('#streak-days')
            await page.evaluate("""(async()=>{const d=await import('/src/data/db.js');const s=await import('/src/domain/streak.js');const c=await d.openDb();const t=s.localDate(new Date());
              for (let n=0;n<4;n++) await d.saveCheckin(c,{id:'a'+n,date:s.addDays(t,-n),abstinent:true,mood:3,symptoms:[]});c.close();})()""")
            for r in ROUTES:
                await page.goto(URL+r); await page.reload(); await page.wait_for_timeout(600)
                if r=='#/bar' and await page.locator('#bar-presets').count(): await page.click('#bar-presets'); await page.wait_for_selector('#bar-add'); await page.click('#bar-add'); await page.wait_for_timeout(300)
                await page.evaluate("document.documentElement.style.fontSize='200%'"); await page.wait_for_timeout(200)
                sw=await page.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
                print(r,sw, 'OVERFLOW' if sw[0]>sw[1]+1 else 'ok')
                if sw[0]>sw[1]+1: print('   ',await page.evaluate(FIND))
            await b.close()
    finally: srv.terminate()
asyncio.run(main())
