// Run from repo root with a separately started python -m http.server 8000.
// Install optional QA dependencies: npm install --no-save playwright; npx playwright install chromium
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),dir='qa-output/v2.1-beta1-w3',reports=[];
await mkdir(dir,{recursive:true});
try{
for(const [quality,width,height,layout] of [['car',1000,1100,'square'],['high',1440,900,'wide'],['safe',800,900,'square']]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 if(quality==='safe')await page.addInitScript(()=>{
 const original=CanvasRenderingContext2D.prototype.drawImage;window.NOEL_STAGE_COORDS=[];
 CanvasRenderingContext2D.prototype.drawImage=function(...args){
  if(this.canvas.id==='stage'&&args.length===5){const [,x,y,w,h]=args;if([x,y,w,h].every(Number.isFinite))window.NOEL_STAGE_COORDS.push((y+h/2)/this.canvas.height);if(window.NOEL_STAGE_COORDS.length>30000)window.NOEL_STAGE_COORDS.splice(0,15000);}
  return original.apply(this,args);
 };
 });
 await page.goto('http://127.0.0.1:8000/?review=1&quality='+quality+'&layout='+layout);
 await page.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);
 const init=await page.evaluate(()=>window.NOEL_DIAG);assert.equal(init.profile,quality,'requested/actual profile mismatch: '+JSON.stringify(init));if(quality!=='safe')assert.equal(init.renderer,'WebGL 1','WebGL unexpectedly fell back: '+JSON.stringify(init));
 let index=0;
 for(const t of [0,1.25,2.5,4,5.8,7.3,8.8,10.8,13,16,16.6,17,18,19.5,22,25,25.65,26.3,26.31,27.5,28,29,30,7.3,22,30]){
  const state=await page.evaluate(async t=>{if(window.NOEL_STAGE_COORDS)window.NOEL_STAGE_COORDS.length=0;return window.NOEL_REVIEW.settle(t)},t);
  if(quality==='safe'){
   const ys=await page.evaluate(()=>window.NOEL_STAGE_COORDS.slice().sort((a,b)=>a-b));assert.ok(ys.length>100,'stage draw calls');
   assert.ok(ys[Math.floor(ys.length*.5)]>.1,'particle vertical collapse');
   assert.ok(ys.filter(y=>y<.01).length/ys.length<.2,'particles piled at top');
   if((t>=2.5&&t<=5.8)||t>=13)assert.ok(ys[Math.floor(ys.length*.95)]-ys[Math.floor(ys.length*.05)]>.12,'particle distribution too narrow');
  }
  assert.ok(Math.abs(state.showTime-t)<.001);assert.equal(state.profile,quality);assert.ok(state.galaxyLayers.length===4&&state.galaxyLayers.every(n=>n>0));assert.ok(state.writing.left>=0&&state.writing.top>=0);assert.equal(state.decorParticles,quality==='high'?1944:quality==='car'?1296:648);
  assert.ok(Object.values(state.festiveActual).reduce((a,b)=>a+b,0)<=state.festiveBudget.cap,'new effect cap');
  if(t===17){assert.equal(state.festival.cues.length,2);assert.ok(state.festiveActual.ribbon>0)}
  if(t>=25)assert.equal(state.brushCursor,state.brushTotal);
  if(t>=26.31){assert.equal(state.wordCacheReady,true);assert.equal(state.dockVariant,layout==='square'?'square-center':'wide-left');for(const r of state.signatureMorph.words)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+1&&r.y+r.h<=height+1);if(t>=29)assert.equal(state.signatureMorph.q,1)}
  if(t===30){const cached=await page.evaluate(()=>window.NOEL_REVIEW.inspect().brushPainted);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>window.NOEL_REVIEW.inspect().brushPainted),cached,'terminal brush repaint')}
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
 reports.push({quality,natural:true,wallMs,diag});for(const variant of (layout==='square'?['legacy','square-center','square-left']:['legacy','wide-left'])){
 await page.evaluate(async v=>{window.NOEL_REVIEW.setDock(v);return window.NOEL_REVIEW.settle(30)},variant);
 await page.screenshot({path:dir+'/'+quality+'-dock-'+variant+'.png'});
 }
 // Review controls: isolate layers without perturbing time and capture ambient events.
 await page.evaluate(async()=>{window.NOEL_REVIEW.setDock('auto');window.NOEL_REVIEW.setLayers({ribbon:false,energy:false,fireworks:false,foreground:false});return window.NOEL_REVIEW.settle(17)});
 const none=await page.evaluate(()=>window.NOEL_REVIEW.inspect());assert.ok(Object.values(none.festiveActual).every(n=>n===0));await page.screenshot({path:dir+'/'+quality+'-festival-off.png'});
 for(const layer of ['ribbon','energy','fireworks','foreground']){
  await page.evaluate(async layer=>{window.NOEL_REVIEW.setLayers(Object.fromEntries(['ribbon','energy','fireworks','foreground'].map(k=>[k,k===layer])));return window.NOEL_REVIEW.settle(17)},layer);
  await page.screenshot({path:dir+'/'+quality+'-layer-'+layer+'.png'});
 }
 await page.evaluate(async()=>{window.NOEL_REVIEW.setLayers({ribbon:true,energy:true,fireworks:true,foreground:true});await window.NOEL_REVIEW.settle(30);window.NOEL_REVIEW.setAmbient(38);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
 const ambient=await page.evaluate(()=>window.NOEL_REVIEW.inspect());assert.equal(ambient.festival.cues.length,1);await page.screenshot({path:dir+'/'+quality+'-ambient38.png'});
 assert.deepEqual(errors,[]);await context.close();
}
}finally{await browser.close();await writeFile(dir+'/report.json',JSON.stringify(reports,null,2))}
console.log('Checkpoint captures complete; human visual review and natural playback still required.');
