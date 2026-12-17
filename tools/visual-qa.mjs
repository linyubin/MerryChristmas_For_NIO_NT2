// Run from repo root with a separately started python -m http.server 8000.
// Install optional QA dependencies: npm install --no-save playwright; npx playwright install chromium
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),dir='qa-output/alpha3',reports=[];
await mkdir(dir,{recursive:true});
try{
for(const [quality,width,height,layout] of [['car',1000,1100,'square'],['high',1440,900,'wide'],['safe',800,900,'square']]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:8000/?review=1&quality='+quality+'&layout='+layout);
 await page.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);
 let index=0;
 for(const t of [0,2.8,4.3,5.8,8,10.5,14,17,20,23,27,30,20,30]){
  const state=await page.evaluate(t=>window.NOEL_REVIEW.settle(t),t);
  assert.ok(Math.abs(state.showTime-t)<.001);assert.equal(state.profile,quality);assert.ok(state.writing.left>=0&&state.writing.top>=0);assert.equal(state.decorParticles,quality==='high'?1944:quality==='car'?1296:648);
  if(t>=23)assert.equal(state.brushCursor,state.brushTotal);
  if(t===30&&quality==='high'){assert.equal(state.occlusion,'depth-proxy');assert.equal(state.glass,'shader-refraction')}
  if(t===30&&quality==='safe'){assert.equal(state.occlusion,'attenuation');assert.equal(state.glass,'canvas-sample')}
  await page.screenshot({path:dir+'/'+quality+'-'+String(index++).padStart(2,'0')+'-'+t.toFixed(1)+'.png'});reports.push({quality,t,state});
 }
 // Capture natural playback separately from seek-based frames; no mock timing.
 const natural=await context.newPage();natural.on('pageerror',e=>errors.push(String(e)));
 await natural.goto('http://127.0.0.1:8000/?quality='+quality+'&layout='+layout);
 await natural.click('#start');const begun=Date.now();await natural.waitForFunction(()=>window.NOEL_DIAG?.showTime>=30,{},{timeout:60000});
 const wallMs=Date.now()-begun;const diag=await natural.evaluate(()=>window.NOEL_DIAG);
 assert.equal(diag.profile,quality);assert.ok(wallMs>=27000&&wallMs<=45000,'natural playback duration '+wallMs);
 await natural.screenshot({path:dir+'/'+quality+'-natural-terminal.png'});
 await natural.click('#pause');await natural.click('#replay');await natural.waitForFunction(()=>window.NOEL_DIAG?.showTime<10);
 reports.push({quality,natural:true,wallMs,diag});assert.deepEqual(errors,[]);await context.close();
}
}finally{await browser.close();await writeFile(dir+'/report.json',JSON.stringify(reports,null,2))}
console.log('Checkpoint captures complete; human visual review and natural playback still required.');
