const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const dir=process.env.NT2_QA_OUT||'qa-output/dev7-natural',base=process.env.NT2_BASELINE_HTML;assert.ok(base,'NT2_BASELINE_HTML required');fs.mkdirSync(dir,{recursive:true});
const report={runs:[],browser:null,notes:'Natural wall-clock playback, synthetic NT2 UA, SwiftShader CPU rendering. Draw-submit intervals are not actual presentation timestamps. Candidate resolution tier may adapt.'};
(async()=>{
 const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/dev6/'||p==='/dev7/'){res.setHeader('Content-Type','text/html');res.end(fs.readFileSync(p==='/dev6/'?base:'index.html'))}else{res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const b=await chromium.launch({headless:true,executablePath:process.env.NT2_CHROMIUM,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});report.browser=b.version();
 try{
 for(const v of ['dev6','dev7']){
  const p=await b.newPage({viewport:{width:1000,height:1100},hasTouch:true,deviceScaleFactor:1.5,userAgent:'Mozilla/5.0 (Linux; Android 12; NIO NT2 Automotive) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+v+'/?review=1&quality=nt2&audio=stereo',{waitUntil:'domcontentloaded'});
  await p.evaluate(()=>{const m=document.querySelector('#vehicleAudioMode');m.value='silent';m.onchange()});
  await p.waitForFunction(()=>NOEL_DIAG?.vehicleAudio?.kind==='silent'&&NOEL_DIAG.vehicleAudio.ready);
  const initial=await p.evaluate(()=>NOEL_DIAG);assert.equal(initial.renderer,'WebGL 1');assert.equal(initial.profile,'nt2');
  for(let play=1;play<=2;play++){
   const t=performance.now();await p.evaluate(play=>document.getElementById(play===1?'start':'replay').onclick(),play);
   await p.waitForFunction(()=>NOEL_REVIEW.inspect().showTime>=30,{},{timeout:90000,polling:150});
   const st=await p.evaluate(()=>NOEL_REVIEW.inspect());
   assert.equal(st.glErrors,0);assert.equal(st.profile,'nt2');assert.equal(st.events.length,3);assert.equal(st.brushCursor,st.brushTotal);
   const row={version:v,play,wallMs:Math.round(performance.now()-t),tier:st.nt2Layers.tier,phaseFrameIntervals:st.phaseFrameIntervals,frameIntervals:st.frameIntervals,treeParticles:initial.treeParticles,warmup:initial.visualWarmup||null,errors:[...errors]};
   report.runs.push(row);console.log(JSON.stringify(row));fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  }
  if(v==='dev7'){
   await p.evaluate(()=>NOEL_REVIEW.settle(22));await p.screenshot({path:path.join(dir,'dev7-writing.jpg'),type:'jpeg',quality:90});
   await p.evaluate(()=>NOEL_REVIEW.settle(30));const state=await p.evaluate(()=>{document.getElementById('pause').onclick();const pts=Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2;return [500+16*Math.sin(t)**3*13,500-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*13]});const c=document.querySelector('#stage'),ev=(type,pt)=>c.dispatchEvent(new PointerEvent(type,{pointerId:42,button:0,clientX:pt[0],clientY:pt[1],bubbles:true}));ev('pointerdown',pts[0]);pts.slice(1,-1).forEach(pt=>ev('pointermove',pt));ev('pointerup',pts.at(-1));const out=NOEL_REVIEW.inspect();document.getElementById('pause').onclick();return out});
   assert.equal(state.lastGesture,'heart');const heart=await p.evaluate(t=>NOEL_REVIEW.settleAmbient(t),state.ambientTime+2.0);assert.equal(heart.heartMix,1);assert.equal(heart.heartDrawn,15800);assert.equal(heart.heartExtraParticles,0);assert.equal(heart.violetDrawn,0);await p.screenshot({path:path.join(dir,'dev7-heart.jpg'),type:'jpeg',quality:90});
   const back=await p.evaluate(t=>NOEL_REVIEW.settleAmbient(t),state.ambientTime+(heart.heartStyle?.duration||5.8)+.2);assert.equal(back.heartDrawn,0);assert.ok(back.violetDrawn>0);await p.screenshot({path:path.join(dir,'dev7-restored.jpg'),type:'jpeg',quality:90});
   report.heart={heart,back};
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 report.status='PASS';
 }finally{await b.close();server.close();fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
