# Writes server/data/*.json: the road, obstacles, junctions and vehicle sizes each race needs, taken from the running game.
# Usage: serve site/ on port 8123, then  python3 tools/bake.py server/data   (needs playwright)
import asyncio, json, sys, os
from playwright.async_api import async_playwright
A = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
JS = """async([id,gfx,time])=>{const g=__rr.game;__rr.manual(true);__rr.prog.d.set.gfx=gfx;g.setQuality(__rr.prog.d.set);g.q={...g.q,dens:1};g.key=null;const R=await import('./js/routes.js');await g.load(R.routeById(id),{time},()=>{});const w=g.world,t=g.track;while(w.ci<w.nc)w.chunk(w.ci++);w.obstacles.sort((a,b)=>a.s-b.s);
const f=a=>{const u=new Uint8Array(new Float32Array(a).buffer);let s='';for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s)},r=v=>Math.round(v*100)/100;const {TrafficSignalSystem}=await import('./js/signals.js');const sg=new TrafficSignalSystem({world:w,track:t,scene:g.scene,time:0,headless:true});
let br=[],on=false;for(let s=0;s<=t.len;s+=2){const b=w.isBridge(s);if(b!==on){br.push(s);on=b}}
return JSON.stringify({id,n:t.n,len:t.len,start:t.start,finish:t.finish,raceLen:t.raceLen,origin:t.origin,arr:Object.fromEntries(['X','Z','TX','TZ','K','Y','W','M','B'].map(k=>[k,f(t[k])])),islands:t.islands.map(i=>({s:i.s,r:i.r})),bridge:br,ob:w.obstacles.map(o=>[r(o.s),r(o.x),r(o.r),o.kind]),chowks:w.chowks.map(c=>({s:c.s,en:c.en,up:!!c.up})),stops:w.stops,thela:w.thela,sites:w.sites.map((c,i)=>({n:c.n,key:c.key,en:c.en,hi:c.hi,s:c.s,off:c.off,line:c.line,race:c.race,paths:c.race?sg.paths(sg.list[i]).map(p=>({arm:c.arms.indexOf(p.arm),exit:p.exit,len:p.len,hold:p.hold,x:[...p.x].map(r),y:[...p.y].map(r),z:[...p.z].map(r),s:[...p.s].map(r),k:[...p.k].map(r)})):[]}))})}"""
async def main(out, only):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=A); pg = await b.new_page(); pg.set_default_timeout(600000); pg.on('pageerror', lambda e: print('ERR', e))
        await pg.goto('http://localhost:8123/'); await pg.wait_for_function('window.__rr')
        if only:  # check that picture quality and time of day do not move a single obstacle
            for id in ['bariatu', 'main~', 'kanke']:
                a = [json.loads(await pg.evaluate(JS, [id, q, t])) for q, t in [('low', 'day'), ('high', 'night'), ('medium', 'rain')]]
                print(id, len(a[0]['ob']), 'obstacles, identical at every quality and time:', a[0]['ob'] == a[1]['ob'] == a[2]['ob'], a[0]['sites'] == a[1]['sites'], a[0]['arr'] == a[1]['arr']); 
            return
        os.makedirs(out, exist_ok=True)
        dims = await pg.evaluate("""async()=>{const T=await import('./js/traffic.js');const o={};for(const k of T.KINDS)for(let i=0;i<T.variants(k);i++){const u=T.model(k,i).userData;o[k+i]={hw:u.hw,hl:u.hl,h:u.h}}return o}"""); json.dump(dims, open(out + '/vehicles.json', 'w'))
        for id in await pg.evaluate("import('./js/routes.js').then(R=>R.ROUTES.flatMap(r=>[r.id,r.id+'~']))"):
            s = await pg.evaluate(JS, [id, 'low', 'day']); open(f"{out}/{id.replace('~', '_back')}.json", 'w').write(s); d = json.loads(s); print(id, len(s) // 1024, 'KB', len(d['ob']), 'obstacles', len([c for c in d['sites'] if c['race']]), 'signals', d['thela'])
        await b.close()
asyncio.run(main(sys.argv[1], len(sys.argv) > 2))
