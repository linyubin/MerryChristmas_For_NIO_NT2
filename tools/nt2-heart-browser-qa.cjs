const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const dir=process.env.NT2_QA_OUT||'qa-output/dev6-heart';fs.mkdirSync(dir,{recursive:true});
const report={runs:[]};
(async()=>{
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('index.html'))}else if(pathname==='/audio/w5c-r3/stereo.mp3'){res.setHeader('Content-Type','audio/mpeg');fs.createReadStream('audio/w5c-r3/stereo.mp3').pipe(res)}else{res.writeHead(404);res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const b=await chromium.launch({headless:true,executablePath:process.env.NT2_CHROMIUM,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const quality of (process.env.NT2_HEART_QUALITIES||'nt2,safe,auto').split(',')){
  const p=await b.newPage({viewport:{width:1000,height:1100},hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?review=1&quality='+quality+'&audio=stereo');
  await p.evaluate(()=>{const mode=document.querySelector('#vehicleAudioMode');mode.value='silent';mode.onchange();return NOEL_REVIEW.settle(30)});
  assert.equal(await p.evaluate(()=>NOEL_REVIEW.inspect().profile),quality==='safe'?'safe':'nt2');
  const result=await p.evaluate(()=>{
   document.getElementById('pause').onclick();
   const old=NOEL_REVIEW.inspect();
   const points=Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2;return [500+16*Math.sin(t)**3*13,500-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*13]});
   const c=document.querySelector('#stage'),event=(type,pt)=>c.dispatchEvent(new PointerEvent(type,{pointerId:4242,button:0,clientX:pt[0],clientY:pt[1],bubbles:true}));
   event('pointerdown',points[0]);points.slice(1,-1).forEach(pt=>event('pointermove',pt));event('pointerup',points.at(-1));
   const trigger=NOEL_REVIEW.inspect();document.getElementById('pause').onclick();return {old,trigger};
  });
  assert.equal(result.trigger.lastGesture,'heart');assert.equal(result.trigger.heartCount,result.old.heartCount+1);
  const states=[];
  for(const age of (process.env.NT2_HEART_AGES?process.env.NT2_HEART_AGES.split(',').map(Number):process.env.NT2_HEART_QUICK==='1'?[3.0,6.0]:[.55,1.6,3.0,4.8,6.0])){
   const state=await p.evaluate(t=>NOEL_REVIEW.settleAmbient(t),result.trigger.ambientTime+age);
   states.push({age,heartDrawn:state.heartDrawn,heartMainDrawn:state.heartMainDrawn,heartSatelliteCount:state.heartSatelliteCount,heartSatelliteDrawn:state.heartSatelliteDrawn,heartMix:state.heartMix,heartExtraParticles:state.heartExtraParticles,heartStyle:state.heartStyle,glErrors:state.glErrors,renderer:state.renderer});
   assert.ok(state.heartDrawn<=(quality==='safe'?2400:15800));assert.equal(state.heartExtraParticles,0);assert.equal(state.glErrors,0);
   if(age>=1.6&&age<=4.0){assert.equal(state.heartMix,1);assert.equal(state.heartSatelliteCount,6);assert.equal(state.heartMainDrawn+state.heartSatelliteDrawn,quality==='safe'?2400:15800);assert.equal(state.heartSatelliteDrawn,Math.ceil((quality==='safe'?2400:15800)/8));assert.ok(state.heartStyle.pulse>=1&&state.heartStyle.pulse<=1.085);assert.equal(state.violetDrawn,0)}
   if(age===2.48)assert.ok(state.heartStyle.pulse>1.04);
   if(age===6.0){assert.equal(state.heartDrawn,0);assert.equal(state.heartMix,0);assert.ok(state.violetDrawn>0)}
   if(age!==.55)await p.screenshot({path:path.join(dir,quality+'-'+age+'.jpg'),type:'jpeg',quality:88});
  }
  assert.deepEqual(errors,[]);report.runs.push({quality,states,errors});await p.close();
 }
 console.log(JSON.stringify(report,null,2));
 }finally{await b.close();server.close();fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
