// True Chromium regression. Install dev-only Playwright + Chromium before use.
// W4_BASE_URL=http://127.0.0.1:8000 W4_VIDEO=1 W4_SOAK_SECONDS=600 node tools/wave4-browser-qa.mjs
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const base=process.env.W4_BASE_URL||'http://127.0.0.1:8000/',stamp=new Date().toISOString().replace(/[:.]/g,'-');
let commit=process.env.W4_REVISION||'unresolved';try{commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{}
const dir=resolve('qa-output/v2.1-beta1',commit,stamp);
const checkpoints=[0,1.25,2.5,4,5.8,7.3,8.8,10.8,13,16,17,18,19.5,22,25,26.3,28,29,30,7.3,22,30];
const cases=[['T01',1440,900,'high'],['T02',1920,1080,'high'],['T03',1000,1000,'car'],['T04',1000,1100,'car'],['T05',1000,1100,'safe'],['T06',390,844,'balanced'],['T07',1920,540,'high'],['LITE',1000,1100,'lite'],['MOBILE-SAFE',390,844,'safe']];
const report={commit,stamp,base,environment:{platform:process.platform,arch:process.arch,node:process.version,softwareGL:process.env.W4_SOFTWARE_GL==='1'},cases:[],status:'INCOMPLETE'};
await mkdir(dir,{recursive:true});
let browser;
const save=()=>writeFile(dir+'/report.json',JSON.stringify(report,null,2));
const diag=p=>p.evaluate(()=>window.NOEL_DIAG);
const state=p=>p.evaluate(()=>window.NOEL_REVIEW.inspect());
const settle=(p,t)=>p.evaluate(t=>window.NOEL_REVIEW.settle(t),t);
const screenshot=(p,d,n)=>p.screenshot({path:d+'/'+n+'.png'});
const launchArgs=['--enable-webgl'];if(report.environment.softwareGL)launchArgs.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader');
try{
 browser=await chromium.launch({headless:true,args:launchArgs,...(process.env.W4_CHROMIUM?{executablePath:process.env.W4_CHROMIUM}:{})});report.environment.browser=browser.version();
 for(const [id,width,height,quality] of cases){
  const d=dir+'/'+id,entry={id,width,height,quality,checks:[],errors:[],status:'INCOMPLETE'};report.cases.push(entry);await mkdir(d,{recursive:true});
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,...(process.env.W4_VIDEO==='1'?{recordVideo:{dir:d}}:{})});
  const track=p=>{p.on('pageerror',e=>entry.errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')entry.errors.push('console: '+m.text())});p.on('requestfailed',r=>entry.errors.push('request failed: '+r.url()+' '+r.failure()?.errorText));};
  let page;
  try{
   page=await context.newPage();track(page);
   const url=new URL(base);url.searchParams.set('quality',quality);url.searchParams.set('review','1');
   await page.goto(url.href);await page.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);
   const init=await diag(page);entry.initial=init;assert.equal(init.version,'2.1-beta1-w4-r2');assert.equal(init.profile,quality);assert.equal(init.renderer,quality==='safe'?'Canvas 2D':'WebGL 1');
   for(const [i,t] of checkpoints.entries()){
    const before=(await state(page)).renderSerial,st=await settle(page,t);assert.ok(st.renderSerial>before,'stale render frame');assert.equal(st.showTime,t);assert.equal(st.glErrors,0);assert.equal(st.galaxyLayers.length,4);assert.ok(st.galaxyLayers.every(v=>v>0));assert.ok(Object.values(st.festiveActual).reduce((a,b)=>a+b,0)<=st.festiveBudget.cap);
    if(t===17)assert.equal(st.festival.cues.length,2);
    if(t>=25)assert.equal(st.brushCursor,st.brushTotal);
    if(t>=29){assert.equal(st.wordCacheReady,true);for(const r of st.signatureMorph.words)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+1&&r.y+r.h<=height+1);assert.equal(st.occlusion,quality==='safe'?'attenuation':'depth-proxy');assert.equal(st.glass,['high','balanced'].includes(quality)?'shader-refraction':'canvas-sample');}
    await screenshot(page,d,String(i).padStart(2,'0')+'-'+t);entry.checks.push({type:'checkpoint',t,state:st});
   }
   if(['T01','T03','T04'].includes(id)){
    if(process.env.W4_BASELINE_URL){
     const baseline=await context.newPage();track(baseline);try{
      const b=new URL(process.env.W4_BASELINE_URL);b.searchParams.set('review','1');b.searchParams.set('quality',quality);b.searchParams.set('layout',width/height<1.28?'square':'wide');
      await baseline.goto(b.href);await baseline.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);const bdiag=await diag(baseline);assert.equal(bdiag.renderer,init.renderer);assert.equal(bdiag.profile,quality);
      for(const t of [2.5,4,7.3,8.8,17,25,30]){await baseline.evaluate(async t=>{const r=window.NOEL_REVIEW;if(r.settle)await r.settle(t);else{r.seek(t);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))) }},t);await screenshot(baseline,d,'alpha-baseline-'+t)}
      entry.baseline={status:'CAPTURED',diag:bdiag};
     }finally{await baseline.close()}
    }else entry.baseline={status:'NOT_RUN',reason:'W4_BASELINE_URL not provided'};
    for(const variant of width/height<1.28?['legacy','square-center','square-left']:['legacy','wide-left']){
     await page.evaluate(v=>window.NOEL_REVIEW.setDock(v),variant);await settle(page,30);await screenshot(page,d,'layout-'+variant);
    }
    await page.evaluate(()=>window.NOEL_REVIEW.setDock('auto'));
    await settle(page,30);
    for(let i=0;i<12;i++){const ambient=30+i*2*Math.PI/.075/12,st=await page.evaluate(t=>window.NOEL_REVIEW.settleAmbient(t),ambient);assert.equal(st.showTime,30);await screenshot(page,d,'ornament-angle-'+i)}
    for(const ambient of [45,60]){await page.evaluate(t=>window.NOEL_REVIEW.settleAmbient(t),ambient);await screenshot(page,d,'ambient-'+ambient)}
    for(const layer of ['none','ribbon','energy','fireworks','foreground']){
     await page.evaluate(layer=>window.NOEL_REVIEW.setLayers(Object.fromEntries(['ribbon','energy','fireworks','foreground'].map(k=>[k,k===layer]))),layer);
     const st=await settle(page,17);for(const [k,n] of Object.entries(st.festiveActual))if(k!==layer)assert.equal(n,0);await screenshot(page,d,'layer-'+layer);
    }
   }
   // Real wall-clock playback from UI; don't test it with seek or simulated timers.
   const natural=await context.newPage();track(natural);url.searchParams.delete('review');await natural.goto(url.href);await natural.waitForFunction(()=>window.NOEL_DIAG);assert.equal(await natural.evaluate(()=>typeof window.NOEL_REVIEW),'undefined');
   const begun=Date.now();await natural.click('#start');await natural.waitForFunction(()=>window.NOEL_DIAG?.finished,{},{timeout:65000});const wallMs=Date.now()-begun,terminal=await diag(natural);
   assert.ok(wallMs>=27000&&wallMs<=45000,'wall clock '+wallMs);assert.equal(terminal.profile,quality);assert.equal(terminal.glErrors,0);assert.equal(terminal.events.length,3);assert.ok(terminal.frameIntervals.samples>0);entry.natural={wallMs,terminal};entry.performance={basis:terminal.frameIntervals.basis,threshold:quality==='high'?{p50:20,p95:33.3}:quality==='car'?{p50:36,p95:50}:null,deviceGate:'NOT_NT2'};if(entry.performance.threshold){const f=terminal.frameIntervals;entry.performance.measuredWithinTarget=f.p50Ms!==null&&f.p50Ms<=entry.performance.threshold.p50&&f.p95Ms<=entry.performance.threshold.p95}await screenshot(natural,d,'natural-terminal');
   // 60s native terminal activity, optional longer soak on Car-shaped case.
   if(['T01','T04'].includes(id)){
    const duration=id==='T04'?Math.max(60,Number(process.env.W4_SOAK_SECONDS||60)):60,samples=[];
    for(let t=0;t<duration;t+=5){await natural.waitForTimeout(5000);const q=await diag(natural);assert.equal(q.showTime,30);assert.equal(q.events.length,3);assert.equal(q.glErrors,0);assert.ok(q.pools.comets<=10&&q.pools.sparks<=q.effectsBudget&&q.pools.ripples<=3);samples.push(q);}
    entry.soak={seconds:duration,samples};await screenshot(natural,d,'soak-terminal');
   }
   // Interactions: reveal chrome by clicking a neutral stage position; synthetic text only.
   await natural.mouse.click(width*.08,height*.53);await natural.click('#pause');await natural.waitForFunction(()=>window.NOEL_DIAG?.paused);let held=await diag(natural);await natural.waitForTimeout(600);assert.equal((await diag(natural)).showTime,held.showTime);
   await natural.click('#replay');await natural.waitForFunction(()=>window.NOEL_DIAG?.showTime<5&&window.NOEL_DIAG?.paused===false);await natural.mouse.click(width*.15,height*.65);await natural.mouse.move(width*.12,height*.58);await natural.mouse.down();await natural.mouse.move(width*.87,height*.58);await natural.mouse.up();
   await natural.mouse.move(width*.17,height*.62);await natural.mouse.down();await natural.waitForTimeout(850);await natural.mouse.up();
   await natural.click('#wish');await natural.fill('#message','QA synthetic wish');await natural.click('#send');assert.match(await natural.locator('#toast').innerText(),/愿望已送入星河/);
   const toastBox=await natural.locator('#toast').boundingBox();
   assert.ok(toastBox.height<70&&toastBox.y>height*.6,'wish status must remain a compact bubble');
   assert.equal(await natural.locator('#formPanel').isHidden(),true);
   await natural.click('#greet');await natural.fill('#name','QA');await natural.fill('#message','Synthetic greeting');await natural.click('#send');assert.match(new URL(natural.url()).hash,/message=Synthetic/);
   await natural.mouse.click(width*.08,height*.45);await natural.click('#audio');assert.equal(await natural.getAttribute('#audio','aria-pressed'),'false');
   await natural.click('#settings');await natural.selectOption('#layout','wide');if(quality!=='safe'){
    const secondary=quality==='lite'?'car':'lite';await natural.selectOption('#quality',secondary);await natural.waitForFunction(q=>window.NOEL_DIAG?.profile===q,secondary);await natural.selectOption('#quality',quality);await natural.waitForFunction(q=>window.NOEL_DIAG?.profile===q,quality);
   }await natural.setViewportSize({width:height,height:width});await natural.waitForFunction(()=>window.NOEL_DIAG?.layout==='wide');await natural.click('#closePanel');
   await natural.waitForFunction(()=>window.NOEL_DIAG?.gestureCount>0&&window.NOEL_DIAG?.fireCount>=2,{},{timeout:10000});entry.interactions=await diag(natural);
   if(quality!=='safe'){
    // Real EXT context-loss injection; no simulated mock WebGL.
    await natural.evaluate(()=>{const g=document.querySelector('#stage').getContext('webgl');const ext=g.getExtension('WEBGL_lose_context');if(!ext)throw Error('WEBGL_lose_context unavailable');ext.loseContext()});
    await natural.waitForFunction(()=>window.NOEL_DIAG?.renderer==='Canvas 2D'&&window.NOEL_DIAG?.contextLosses===1);entry.fallback=await diag(natural);assert.equal(entry.fallback.requestedProfile,quality);await screenshot(natural,d,'context-loss');
   }
   assert.deepEqual(entry.errors,[]);entry.status='PASS';
  }catch(e){entry.status='FAIL';entry.failure=String(e.stack||e);if(page)await screenshot(page,d,'failure').catch(()=>{});console.error(id,entry.failure)}
  finally{await context.close();await save()}
 }
 // Standalone file:// on offline browser context, with no network requests.
 const ctx=await browser.newContext({offline:true,viewport:{width:1000,height:1100}});try{const p=await ctx.newPage(),requests=[];p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});await p.goto(pathToFileURL(resolve('index.html')).href+'?review=1&quality=safe');await p.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);const st=await settle(p,30);assert.equal(st.renderer,'Canvas 2D');assert.deepEqual(requests,[]);await screenshot(p,dir,'offline-terminal');report.offline={status:'PASS',state:st,requests}}finally{await ctx.close()}
 report.status=report.cases.every(c=>c.status==='PASS')?'PASS_BROWSER_FUNCTIONAL':'FAIL';
}catch(e){report.status=browser?'FAIL':'BLOCKED_BROWSER_LAUNCH';report.failure=String(e.stack||e);console.error(report.failure)}
finally{await browser?.close();await save();console.log('Report:',dir+'/report.json',report.status);if(report.status!=='PASS_BROWSER_FUNCTIONAL')process.exitCode=1}
