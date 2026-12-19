import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAUNCH = {'executable_path': os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}
AXE_PATH = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
_sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf8').read()
SHELL = re.search(r"SHELL_VERSION = '(shell-\d+)'", _sw).group(1)
PRECACHE_COUNT = len(re.findall(r"^  '\./", _sw, re.M))
import asyncio, json, subprocess, sys, time
from playwright.async_api import async_playwright

URL = 'http://localhost:8099/'
results = []
def check(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra) if extra and not cond else ''))

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox'], **LAUNCH)
        ctx = await browser.new_context()
        page = await ctx.new_page()
        console_errors, requests_out = [], []
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: console_errors.append('pageerror: ' + str(e)))
        page.on('request', lambda r: requests_out.append(r.url))
        await page.goto(URL)
        await page.wait_for_selector('nav a[aria-current="page"]')
        check('shell renders, default route = Dnes', await page.inner_text('.shell-nav a[aria-current="page"]') == 'Dnes')
        check('title set', (await page.title()).startswith('Dnes'))
        # service worker
        await page.wait_for_function("navigator.serviceWorker.ready.then(()=>true)")
        await page.reload()
        await page.wait_for_function("!!navigator.serviceWorker.controller")
        cache_keys = await page.evaluate("""async()=>{const n=await caches.keys();const c=await caches.open(n[0]);const k=await c.keys();return {names:n,count:k.length,urls:k.map(r=>new URL(r.url).pathname)}}""")
        check('cache name', cache_keys['names'] == [f'pledge-shell-{SHELL}'], cache_keys['names'])
        check('precache count matches sw.js', cache_keys['count'] == PRECACHE_COUNT, cache_keys['count'])
        check('no user data files in cache', not any('export' in u and 'sample' in u for u in cache_keys['urls']))
        # db structure
        info = await page.evaluate("""async()=>{
          const {openDb}=await import('/src/data/db.js');
          const db=await openDb();
          const out={name:db.name,version:db.version,stores:[...db.objectStoreNames].sort()};
          const tx=db.transaction(['daily_checkins','bar_consumption_log','profile','metadata','achievements_unlocked'],'readonly');
          const c=tx.objectStore('daily_checkins');
          out.date_unique=c.index('date').unique; out.checkin_key=c.keyPath;
          const b=tx.objectStore('bar_consumption_log');
          out.drink_idx=[...b.indexNames]; out.drink_unique=b.index('drink_id').unique;
          out.profile_key=tx.objectStore('profile').keyPath; out.meta_key=tx.objectStore('metadata').keyPath; out.ach_key=tx.objectStore('achievements_unlocked').keyPath;
          db.close(); return out;}""")
        check('db name/version', info['name']=='abstinence-local' and info['version']==4, info)
        check('11 stores', info['stores']==sorted(['profile','daily_checkins','risk_day_questionnaires','relapse_events','achievements_unlocked','bar_drinks','bar_consumption_log','body_moments','care_actions','craving_episodes','metadata']), info['stores'])
        check('date index unique', info['date_unique'] is True)
        check('drink_id index non-unique', info['drink_idx']==['drink_id'] and info['drink_unique'] is False)
        check('key paths', info['checkin_key']=='id' and info['profile_key'] is None and info['meta_key']=='key' and info['ach_key']=='id', info)
        # data-layer behaviour with the REAL validator configured by main.js
        beh = await page.evaluate("""async()=>{
          const dbm=await import('/src/data/db.js'); const v=await import('/src/data/validate.js');
          const sample=await (await fetch('/sample_export.json')).json();
          const db=await dbm.openDb(); const r={};
          await dbm.clearAllData(db);
          r.configured=v.isValidatorConfigured();
          const ck={id:'a1',date:'2026-12-01',abstinent:true,mood:3,symptoms:[]};
          // invalid write refused with a ValidationError carrying no values
          try{await dbm.saveCheckin(db,{...ck,mood:9});r.invalid_refused=false}catch(e){r.invalid_refused=e.name==='ValidationError'&&e.errors[0].keyword==='maximum'&&!JSON.stringify(e.errors).includes('9')}
          r.nothing_written=(await dbm.getAll(db,'daily_checkins')).length===0;
          await dbm.saveCheckin(db,ck);
          const again=await dbm.saveCheckin(db,{...ck,id:'zzz',mood:5});
          const all=await dbm.getAll(db,'daily_checkins');
          r.dedupe = all.length===1 && all[0].id==='a1' && all[0].mood===5 && again.id==='a1';
          r.unique_error = await new Promise(res=>{const tx=db.transaction('daily_checkins','readwrite');tx.objectStore('daily_checkins').add({id:'b2',date:'2026-12-01'}).onerror=e=>{res(e.target.error.name);e.preventDefault();};});
          try{await dbm.putRecord(db,'daily_checkins',ck);r.guard=false}catch(e){r.guard=/saveCheckin/.test(e.message)}
          await dbm.saveProfile(db,sample.profile);
          await dbm.putRecord(db,'bar_drinks',sample.bar.drinks[0]);
          await dbm.putRecord(db,'bar_consumption_log',sample.bar.consumption_log[0]);
          // atomic import rollback: invalid item AFTER valid ones => validated up front, nothing changes
          const before=JSON.stringify(await dbm.readSnapshot(db));
          const dupe={profile:sample.profile,records:{...sample.records,daily_checkins:[sample.records.daily_checkins[0],{...sample.records.daily_checkins[0],id:'other'}]},bar:sample.bar};
          try{await dbm.replaceSnapshot(db,dupe);r.import_rejected=false}catch(e){r.import_rejected=e.name}
          r.rollback = JSON.stringify(await dbm.readSnapshot(db))===before;
          const invalidItem={profile:null,records:{...sample.records,daily_checkins:[{id:'q',date:'nope',abstinent:true,mood:null,symptoms:[]}]},bar:sample.bar};
          try{await dbm.replaceSnapshot(db,invalidItem);r.invalid_import=false}catch(e){r.invalid_import=e.name}
          r.rollback2 = JSON.stringify(await dbm.readSnapshot(db))===before;
          // full round trip of the sample export
          const snap={profile:sample.profile,records:{...sample.records,body_moments:[],care_actions:[],craving_episodes:[]},bar:sample.bar};
          await dbm.replaceSnapshot(db,snap);
          const back=await dbm.readSnapshot(db);
          const norm=(x)=>JSON.stringify(x,(k,val)=>Array.isArray(val)?[...val].sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1):val);
          r.roundtrip = norm(back)===norm(snap);
          await dbm.setMeta(db,'k',1); await dbm.replaceSnapshot(db,snap); r.meta_kept=(await dbm.getMeta(db,'k'))===1;
          await dbm.clearAllData(db);
          const s2=await dbm.readSnapshot(db);
          r.cleared = s2.profile===null && Object.values(s2.records).every(a=>a.length===0) && s2.bar.drinks.length===0 && (await dbm.getMeta(db,'k'))===null;
          db.close(); return r;}""")
        check('validator configured at boot from precached schemas', beh['configured'])
        check('invalid write refused, no values in errors, nothing stored', beh['invalid_refused'] and beh['nothing_written'], beh)
        check('same-day check-in is replaced in place, no duplicate', beh['dedupe'], beh)
        check('unique index throws ConstraintError', beh['unique_error']=='ConstraintError', beh['unique_error'])
        check('putRecord refuses daily_checkins', beh['guard'])
        check('import with duplicate date: ConstraintError, data untouched', beh['import_rejected']=='ConstraintError' and beh['rollback'], beh)
        check('import with schema-invalid item: ValidationError, data untouched', beh['invalid_import']=='ValidationError' and beh['rollback2'], beh)
        check('sample_export round trip through IndexedDB', beh['roundtrip'])
        check('import keeps metadata', beh['meta_kept'])
        check('clearAllData wipes every store', beh['cleared'])
        # export / import end-to-end in the browser (real crypto.subtle, real IndexedDB)
        ex = await page.evaluate("""async()=>{
          const dbm=await import('/src/data/db.js'); const exm=await import('/src/data/export.js');
          const text=await (await fetch('/sample_export.json')).text(); const sample=JSON.parse(text);
          const db=await dbm.openDb(); const r={};
          await dbm.clearAllData(db);
          await exm.importExport(db,text);
          const snap=await dbm.readSnapshot(db);
          r.imported = snap.records.daily_checkins.length===sample.records.daily_checkins.length && snap.profile.avatar_name===sample.profile.avatar_name;
          const built=await exm.buildExport(db,{appVersion:'t',now:new Date('2026-12-08T12:00:00Z')});
          const again=await exm.parseExport(exm.serializeExport(built));
          const norm=(x)=>JSON.stringify(x,(k,val)=>Array.isArray(val)?[...val].sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1):val);
          r.roundtrip = norm({p:again.profile,r:again.records,b:again.bar})===norm({p:sample.profile,r:{...sample.records,body_moments:[],care_actions:[],craving_episodes:[]},b:sample.bar});
          r.checksum_matches_sample = (await exm.computeChecksum(sample)).value===sample.checksum.value;
          const before=JSON.stringify(await dbm.readSnapshot(db));
          const tampered=text.replace('Fiktivní záznam.','Upraveno');
          try{await exm.importExport(db,tampered);r.tamper=false}catch(e){r.tamper=e.code}
          try{await exm.importExport(db,'{bad');r.badjson=false}catch(e){r.badjson=e.code}
          r.untouched=JSON.stringify(await dbm.readSnapshot(db))===before;
          await dbm.clearAllData(db); db.close(); return r;}""")
        check('browser: sample_export imports through crypto.subtle checksum', ex['imported'] and ex['checksum_matches_sample'], ex)
        check('browser: export -> parse round trip', ex['roundtrip'], ex)
        check('browser: tampered / broken file rejected, data untouched', ex['tamper']=='checksum_mismatch' and ex['badjson']=='invalid_json' and ex['untouched'], ex)
        # adapter
        ad = await page.evaluate("""async()=>{const a=await import('/src/core-adapter.js');
          const t=a.barEntryTotals({count:2,volumeMl:500,abvPercent:5,price:45});
          let err=null; try{a.barEntryTotals({count:-1,volumeMl:500,abvPercent:5,price:1})}catch(e){err=e.name}
          return {t, bac:a.BAC_UI_ENABLED, keys:Object.keys(a).sort(), err}}""")
        expected_g = 500*0.05*0.789*2
        check('adapter bar totals', abs(ad['t']['gramsAlcoholVirtual']-expected_g)<1e-9 and ad['t']['moneySaved']==90, ad)
        check('adapter hides BAC functions', ad['keys']==['BAC_UI_ENABLED','barEntryTotals'] and ad['bac'] is False and ad['err']=='RangeError', ad['keys'])
        # navigation
        await page.click('.shell-nav a[href="#/pokrok/milniky"]'); await page.click('.shell-subnav a[href="#/pokrok/uspora"]')
        await page.wait_for_selector("#view h2:has-text('Virtuální úspora')")
        check('router: bar view', 'Virtuální úspora' in await page.inner_text('#view'))
        # offline reload
        await ctx.set_offline(True)
        await page.goto(URL)
        await page.wait_for_selector('.shell-nav a[aria-current="page"]')
        check('offline reload works (SW cache)', await page.inner_text('header h1')=='Ember Pledge')
        await ctx.set_offline(False)
        # privacy: only own origin
        foreign=[u for u in requests_out if not u.startswith('http://localhost:8099/')]
        check('no requests outside own origin', not foreign, foreign)
        check('no console errors', not console_errors, console_errors)
        await browser.close()
    failed=[r for r in results if not r[1]]
    print(f'\n{len(results)-len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
