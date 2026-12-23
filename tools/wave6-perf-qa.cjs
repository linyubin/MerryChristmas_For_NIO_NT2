const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
const dir=process.env.NT2_QA_OUT||'qa-output/dev10-perf',old=process.env.NT2_BASELINE_HTML;assert.ok(old);fs.mkdirSync(dir,{recursive:true});
const report={notes:'Fixed NT2 tier 0, equal view, silent, review-mode terminal gesture. Completed draw serial delta / wall time only, not presented FPS; short and noisy software-rendered comparison.',runs:[],hashes:{}};
(async()=>{const html=[fs.readFileSync(old),fs.readFileSync('index.html')];report.hashes={dev9:createHash('sha256').update(html[0]).digest('hex'),dev10:createHash('sha256').update(html[1]).digest('hex')};
 const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/dev9/'||p==='/dev10/'){res.setHeader('Content-Type','text/html');res.end(html[p==='/dev9/'?0:1])}else if(p.endsWith('/audio/w5c-r3/stereo.mp3')){res.setHeader('Content-Type','audio/mpeg');fs.createReadStream('audio/w5c-r3/stereo.mp3').pipe(res)}else{res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const b=await chromium.launch({headless:true,executablePath:process.env.NT2_CHROMIUM,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});report.browser=b.version();
 try{for(const v of ['dev9','dev10']){
  const p=await b.newPage({viewport:{width:1000,height:1100},hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 12; NIO NT2 Automotive) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+v+'/?review=1&quality=nt2&audio=stereo');
  await p.evaluate(()=>{const s=document.querySelector('#vehicleAudioMode');s.value='silent';s.onchange();return NOEL_REVIEW.settle(30)});
  for(let trial=1;trial<=2;trial++){
   await p.evaluate(()=>NOEL_REVIEW.settle(30));
   const begin=await p.evaluate(()=>{document.getElementById('pause').onclick();const pts=Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2;return [500+16*Math.sin(t)**3*13,500-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*13]});const c=document.querySelector('#stage'),ev=(type,pt)=>c.dispatchEvent(new PointerEvent(type,{pointerId:124,button:0,clientX:pt[0],clientY:pt[1],bubbles:true}));ev('pointerdown',pts[0]);pts.slice(1,-1).forEach(pt=>ev('pointermove',pt));ev('pointerup',pts.at(-1));const st=NOEL_REVIEW.inspect();return {serial:st.renderSerial,age:st.heartAge,time:performance.now(),gesture:st.lastGesture}});
   assert.equal(begin.gesture,'heart');
   await p.waitForFunction(()=>NOEL_REVIEW.inspect().heartAge===null,{},{timeout:30000,polling:100});
   const end=await p.evaluate(()=>{const s=NOEL_REVIEW.inspect();document.getElementById('pause').onclick();return {serial:s.renderSerial,time:performance.now(),state:s}});
   assert.equal(end.state.glErrors,0);assert.equal(end.state.nt2Layers.tier,0);assert.equal(end.state.heartDrawn,0);
   const ms=end.time-begin.time,submissions=end.serial-begin.serial,row={version:v,trial,ms:Math.round(ms),submissions,submitRate:+(submissions*1000/ms).toFixed(2),tier:end.state.nt2Layers.tier,warmup:end.state.visualWarmup};report.runs.push(row);console.log(JSON.stringify(row));
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 report.status='PASS';
 }finally{await b.close();server.close();fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
