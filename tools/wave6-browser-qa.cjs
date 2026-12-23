const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const out=process.env.NT2_QA_OUT||'qa-output/wave6';fs.mkdirSync(out,{recursive:true});let report=[];
(async()=>{
 const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('index.html'))}else{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({headless:true,executablePath:process.env.NT2_CHROMIUM,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const quality of (process.env.WAVE6_CASES||'nt2,safe').split(',')){
 const page=await b.newPage({viewport:{width:1000,height:1100},hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'});
 let errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:'+server.address().port+'/?review=1&quality='+quality+'&audio=silent');
 await page.evaluate(()=>{const mode=document.querySelector('#vehicleAudioMode');mode.value='silent';mode.onchange();return NOEL_REVIEW.settle(30)});
 const inspect=()=>page.evaluate(()=>NOEL_REVIEW.inspect()),shot=tag=>page.screenshot({path:path.join(out,quality+'-'+tag+'.jpg'),type:'jpeg',quality:88});
 const cd=await page.context().newCDPSession(page),touch=(type,pts)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((p,i)=>({x:p[0],y:p[1],id:i+1}))});
 await page.evaluate(()=>document.getElementById('pause').onclick());
 const before=await inspect(),n=quality==='nt2'?15800:2400;
 await touch('touchStart',[[430,500],[570,500]]);await touch('touchMove',[[360,470],[680,470]]);await touch('touchEnd',[]);
 await page.evaluate(()=>document.getElementById('pause').onclick());let state=await inspect();
 assert.ok(state.wave6.zoom.scale>1.9&&state.wave6.zoom.scale<=2.2,JSON.stringify(state.wave6));
 assert.equal(state.gestureCount,before.gestureCount);assert.equal(state.lastGesture,'pinch');const zoom=state.wave6.zoom.scale;
 await page.evaluate(()=>NOEL_REVIEW.settleAmbient(NOEL_REVIEW.inspect().ambientTime));await shot('zoom');
 assert.equal(await page.evaluate(()=>document.getElementById('resetZoom').hidden),false);
 // Contract and pan using real multitouch; one remaining pointer cannot fire a gesture.
 await page.evaluate(()=>document.getElementById('pause').onclick());
 await touch('touchStart',[[340,450],[660,450]]);await touch('touchMove',[[435,485],[565,485]]);await touch('touchEnd',[]);
 await page.evaluate(()=>document.getElementById('pause').onclick());state=await inspect();assert.ok(state.wave6.zoom.scale<zoom);assert.equal(state.gestureCount,before.gestureCount);
 await page.evaluate(()=>document.getElementById('resetZoom').click());assert.equal((await inspect()).wave6.zoom.scale,1);
 // Cancel two pointers, then lift a remaining pointer: no orphan tap/hold.
 await page.evaluate(()=>{document.getElementById('pause').onclick();const c=document.getElementById('stage');const ev=(type,id,x,y)=>c.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:id,button:0,clientX:x,clientY:y,bubbles:true}));ev('pointerdown',1,410,500);ev('pointerdown',2,590,500);ev('pointermove',2,710,500);ev('pointercancel',2,710,500);ev('pointerup',1,410,500);document.getElementById('pause').onclick()});
 assert.equal((await inspect()).gestureCount,before.gestureCount);const retained=(await inspect()).wave6.zoom.scale;assert.ok(retained>1.4);
 async function stroke(kind,dir=1){
  return page.evaluate(({kind,dir})=>{
   document.getElementById('pause').onclick();
   const c=document.querySelector('#stage'),ev=(type,pt)=>c.dispatchEvent(new PointerEvent(type,{pointerId:4242,button:0,clientX:pt[0],clientY:pt[1],bubbles:true}));
   const steps=kind==='circle'?12:64,pts=Array.from({length:steps+1},(_,i)=>{const t=i/steps,a=dir*t*2*Math.PI;if(kind==='circle'){const v=dir*t*Math.PI*2*.92+.4,r=130*(1+.10*Math.sin(v*3));return [500+1.34*r*Math.cos(v),510+r*Math.sin(v)];}if(kind==='v')return [300+400*t,380+275*(1-Math.abs(2*t-1))];return [500+16*Math.sin(a)**3*13,500-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*13]});
   ev('pointerdown',pts[0]);pts.slice(1,-1).forEach(p=>ev('pointermove',p));ev('pointerup',pts.at(-1));const s=NOEL_REVIEW.inspect();document.getElementById('pause').onclick();return s;
  },{kind,dir});
 }
 const results=[];
 for(const dir of [1,-1]){const ignored=await stroke('circle',dir);assert.equal(ignored.wave6.ringCount,0);assert.equal(ignored.gestureCount,before.gestureCount);assert.equal(ignored.wave6.type,null);}
 for(const [kind,dir] of [['v',1],['heart',1]]){
  const trigger=await stroke(kind,dir);assert.equal(trigger.lastGesture,kind);
  const start=trigger.ambientTime;
  state=await page.evaluate(t=>NOEL_REVIEW.settleAmbient(t),start+2.8);
  assert.equal(state.glErrors,0);
  if(kind==='heart'){assert.equal(state.heartDrawn,n);assert.ok(state.heartMix>.999);assert.equal(state.wave6.drawn,0)}
  else{assert.equal(state.wave6.drawn,n);assert.equal(state.wave6.extraParticles,0);assert.equal(state.wave6.type,'wing');assert.ok(state.wave6.rayDrawn>=Math.floor((quality==='nt2'?17500:2400)*.30)-4);assert.equal(state.wave6.direction,dir);assert.ok(state.wave6.mix>.999);assert.equal(state.heartDrawn,0);assert.equal(state.violetDrawn,0)}
  assert.ok(Math.abs(state.wave6.zoom.effective-1)<.001);assert.equal(state.wave6.zoom.scale,retained);
  if(kind!=='circle'||dir===1)await shot(kind);
  if(kind==='v'){for(const [age,tag] of [[.42,'wing-folded'],[.85,'wing-burst'],[1.52,'wing-open'],[2.655,'wing-radiance'],[4.2,'wing-open2'],[6.5,'wing-return']]){
   const w=await page.evaluate(t=>NOEL_REVIEW.settleAmbient(t),start+age);assert.ok(w.wave6.wingPose);assert.equal(w.wave6.drawn,n);assert.equal(w.glErrors,0);if(age>=1.52)assert.equal(w.wave6.wingPose.spread,1);await shot(tag);
  }}
  results.push({kind,dir,drawn:kind==='heart'?state.heartDrawn:state.wave6.drawn,renderer:state.renderer,glErrors:state.glErrors});
  state=await page.evaluate(t=>NOEL_REVIEW.settleAmbient(t),start+(kind==='heart'?11.1:8.4));assert.equal(state.wave6.drawn,0);assert.equal(state.heartDrawn,0);assert.equal(state.wave6.mix,0);assert.equal(state.wave6.rayDrawn,0);assert.ok(state.violetDrawn>0);assert.equal(state.wave6.zoom.effective,retained);
 }
 // Actual touch events with a nonuniform 10-segment, slightly open circle.
 await page.evaluate(()=>{document.getElementById('resetZoom').click();document.getElementById('pause').onclick()});
 const pts=Array.from({length:11},(_,i)=>{const t=i/10,a=.45+t*Math.PI*2*.91,r=100*(1+.09*Math.sin(a*3));return [500+1.37*r*Math.cos(a),500+r*Math.sin(a)]});
 await page.evaluate(()=>{window.__gestureQA=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])document.getElementById('stage').addEventListener(type,e=>window.__gestureQA.push([type,e.clientX,e.clientY,performance.now(),e.pointerType]))});const t0=Date.now();await touch('touchStart',[pts[0]]);await page.waitForTimeout(780);for(const p of pts.slice(1))await touch('touchMove',[p]);await touch('touchEnd',[]);
 const live=await inspect();assert.equal(live.fireCount,before.fireCount,'armed long press must not fire for a circle');assert.equal(live.wave6.type,null);assert.equal(live.wave6.ringCount,0);assert.equal(live.gestureCount,before.gestureCount+2);
 results.push({kind:'cdp-sparse-open-circle',inputMs:Date.now()-t0,result:'ignored'});await page.evaluate(()=>document.getElementById('pause').onclick());
 await page.evaluate(t=>NOEL_REVIEW.settleAmbient(t+8.4),live.ambientTime);
 await page.evaluate(()=>document.getElementById('pause').onclick());const startHold=await inspect();
 await touch('touchStart',[[520,550]]);await page.waitForTimeout(780);await touch('touchEnd',[]);
 const held=await inspect();assert.equal(held.fireCount,startHold.fireCount+1);assert.equal(held.lastGesture,'hold');await page.evaluate(()=>document.getElementById('pause').onclick());results.push({kind:'cdp-touch-hold-release',result:held.lastGesture});
 assert.deepEqual(errors,[]);report.push({quality,zoom,results,errors});await page.close();console.log(JSON.stringify(report.at(-1)));
 }
 }finally{await b.close();server.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
