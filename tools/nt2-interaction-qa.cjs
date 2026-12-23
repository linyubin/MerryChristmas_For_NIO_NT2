const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks');
const out=process.env.NT2_QA_OUT||'qa-output/nt2-dev5',base=(process.env.NT2_BASE_URL||'http://127.0.0.1:8000/').replace(/\/?$/,'/'),baseline=process.env.NT2_BASELINE_URL;fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,...(process.env.NT2_CHROMIUM?{executablePath:process.env.NT2_CHROMIUM}:{}),args:['--enable-webgl',...(process.env.NT2_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
const r={browser:b.version(),audio:[],visual:[],gestures:[],errors:[]};const save=()=>fs.writeFileSync(out+'/report.json',JSON.stringify(r,null,2));
let ctx;
try{
 // Compare fresh clients under the same per-request delay (not a network bandwidth simulation).
 for(const variant of (baseline?['dev4','dev5']:['dev5'])){
  ctx=await b.newContext({viewport:{width:1000,height:1100}});const p=await ctx.newPage(),e={variant,errors:[],maxInFlight:0,requests:0};r.audio.push(e);let inflight=0;
  p.on('pageerror',x=>e.errors.push(String(x)));
  await p.route('**/*.opus',async route=>{inflight++;e.requests++;e.maxInFlight=Math.max(e.maxInFlight,inflight);try{await new Promise(x=>setTimeout(x,250));await route.continue()}finally{inflight--}});
  const start=performance.now(),url=(variant==='dev4'?baseline:base)+'?quality=nt2';
  try{await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.NOEL_DIAG&&!document.querySelector('#start').disabled&&NOEL_DIAG.vehicleAudio?.kind==='online'&&NOEL_DIAG.vehicleAudio.ready,{},{timeout:90000,polling:100});
   e.readyMs=Math.round(performance.now()-start);e.diag=await p.evaluate(()=>NOEL_DIAG.vehicleAudio);assert.equal(e.requests,12);assert.equal(e.maxInFlight,variant==='dev4'?1:3);assert.deepEqual(e.errors,[]);e.status='PASS';console.log('AUDIO',variant,e.readyMs,e.maxInFlight,e.diag.prepMs);
  }catch(x){e.status='FAIL';e.failure=String(x);console.log(e.failure)}finally{await ctx.close();ctx=null;save()}
 }
 // Actual quick stereo action, deliberately hold each online request so the user can select quick play.
 ctx=await b.newContext({viewport:{width:1000,height:1100}});let p=await ctx.newPage();await p.route('**/*.opus',async route=>{await new Promise(x=>setTimeout(x,1500));try{await route.continue()}catch{}});
 await p.goto(base+'?quality=nt2&review=1');await p.locator('#quickStereo').click({timeout:30000});await p.waitForFunction(()=>NOEL_DIAG?.vehicleAudio?.kind==='stereo'&&NOEL_DIAG.showTime>0,{},{timeout:30000});
 await p.waitForTimeout(4000);assert.equal(await p.evaluate(()=>NOEL_DIAG.vehicleAudio.kind),'stereo');r.gestures.push({quickStereo:'PASS',diag:await p.evaluate(()=>NOEL_DIAG.vehicleAudio)});await ctx.close();ctx=null;save();
 // Screenshots for the ribbon, then live interaction based on actual DOM pointer events.
 ctx=await b.newContext({viewport:{width:1000,height:1100},hasTouch:true});p=await ctx.newPage();p.on('pageerror',e=>r.errors.push(String(e)));await p.goto(base+'?quality=nt2&review=1&audio=stereo');
 for(const t of [13,17,30]){const state=await p.evaluate(t=>NOEL_REVIEW.settle(t),t);assert.equal(state.glErrors,0);assert.equal(state.violetDrawn,420);r.visual.push({t,state});await p.screenshot({path:out+'/ribbon-'+t+'.jpg',type:'jpeg',quality:85})}
 // Restart from the real Start action. Inject browser DOM events as an explicit recognition fixture,
 // capturing state immediately on release; no timing dependence on SwiftShader.
 await p.evaluate(()=>document.getElementById('replay').onclick());await p.waitForFunction(()=>NOEL_REVIEW.inspect().showTime>=13,{},{timeout:60000});
 const heart=Array.from({length:49},(_,i)=>{const t=i/48*Math.PI*2;return [500+16*Math.sin(t)**3*14,500-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*14]});
 const hstate=await p.evaluate(points=>{const c=document.querySelector('#stage');const ev=(type,pt)=>c.dispatchEvent(new PointerEvent(type,{pointerId:4242,button:0,clientX:pt[0],clientY:pt[1],bubbles:true}));ev('pointerdown',points[0]);points.slice(1,-1).forEach(pt=>ev('pointermove',pt));const during=NOEL_REVIEW.inspect();ev('pointerup',points.at(-1));return {during,after:NOEL_REVIEW.inspect()}},heart);
 assert.equal(hstate.during.heartCount,0);assert.equal(hstate.after.heartCount,1);assert.equal(hstate.after.lastGesture,'heart');assert.equal(hstate.after.gestureCount,1);r.gestures.push({heart:hstate});
 await p.waitForFunction(()=>{const d=NOEL_REVIEW.inspect();if(d.heartAge>=1&&d.heartAge<3&&d.heartDrawn>0){document.getElementById('pause').onclick();return true}return false},{},{timeout:15000,polling:30});await p.screenshot({path:out+'/heart.jpg',type:'jpeg',quality:85});await p.evaluate(()=>document.getElementById('pause').onclick());
 // Arrow-like upward fixture; use actual Playwright pointer down/move/up, then observe endpoint burst.
 const bef=await p.evaluate(()=>NOEL_REVIEW.inspect());await p.mouse.move(500,850);await p.mouse.down();await p.mouse.move(504,400);await p.mouse.up();
 const after=await p.evaluate(()=>NOEL_REVIEW.inspect());assert.equal(after.swipeFireCount,bef.swipeFireCount+1);assert.equal(after.lastGesture,'up-firework');r.gestures.push({swipe:after});
 await p.waitForFunction(n=>NOEL_REVIEW.inspect().fireCount>=n+1,after.fireCount,{timeout:20000,polling:50});
 const fire=await p.evaluate(()=>NOEL_REVIEW.inspect());assert.equal(fire.fireCount,after.fireCount+1);r.gestures.push({fire});await p.waitForFunction(()=>{const d=NOEL_REVIEW.inspect();if(d.rocketBoomAge>=.45&&d.rocketBoomAge<1.5){document.getElementById('pause').onclick();return true}return false},{},{timeout:15000,polling:30});await p.screenshot({path:out+'/firework.jpg',type:'jpeg',quality:85});
 assert.deepEqual(r.errors,[]);r.status='PASS_BROWSER';
 }catch(e){r.status='FAIL_BROWSER';r.failure=String(e.stack||e);console.log(r.failure)}finally{if(ctx)await ctx.close();await b.close();save();console.log('RESULT',r.status);if(r.status!=='PASS_BROWSER'||r.audio.some(x=>x.status!=='PASS'))process.exitCode=1}
})().catch(e=>{console.error(e);process.exitCode=1})
