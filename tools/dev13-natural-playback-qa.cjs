const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const out=process.env.NT2_QA_OUT||'qa-output/dev13-clock';fs.mkdirSync(out,{recursive:true});
const base=process.env.DEV12_ROOT||'/home/andy/tech_tools/merrychristmas-nt2-pages-dev12/vehicle-nt2-dev12';
const srv=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;let fp=p==='/baseline/'?path.join(base,'index.html'):p==='/'?'index.html':p.startsWith('/baseline/audio/')?path.join(base,p.slice(10)):p.startsWith('/audio/')?p.slice(1):null;
 if(!fp||!fs.existsSync(fp)){res.writeHead(404);res.end();return}
 const stat=fs.statSync(fp),mime=fp.endsWith('.html')?'text/html':fp.endsWith('.mp3')?'audio/mpeg':'audio/ogg';const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const a=Number(range[1]),z=Math.min(stat.size-1,range[2]?Number(range[2]):stat.size-1);res.writeHead(206,{'Content-Type':mime,'Content-Range':'bytes '+a+'-'+z+'/'+stat.size,'Content-Length':z-a+1,'Accept-Ranges':'bytes'});fs.createReadStream(fp,{start:a,end:z}).pipe(res)}
 else {res.writeHead(200,{'Content-Type':mime,'Content-Length':stat.size,'Accept-Ranges':'bytes'});fs.createReadStream(fp).pipe(res)}
});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.NT2_CHROMIUM,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});let results=[];
 try{
 for(const scenario of (process.env.CLOCK_CASES||'baseline,stalled,stereo,silent').split(',')){
  const p=await browser.newPage({viewport:{width:393,height:760},hasTouch:true,isMobile:true,deviceScaleFactor:1,userAgent:'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  if(['baseline','stalled'].includes(scenario))await p.addInitScript(()=>{const proto=HTMLMediaElement.prototype;Object.defineProperty(proto,'currentTime',{configurable:true,get(){return 0},set(){}});Object.defineProperty(proto,'play',{configurable:true,value(){return Promise.resolve()}});});
  await p.goto('http://127.0.0.1:'+srv.address().port+(scenario==='baseline'?'/baseline/':'/')+'?quality=nt2&audio='+(scenario==='silent'?'silent':scenario==='online'?'online':'stereo')+'&review=1');
  await p.locator('#start').click({timeout:40000});
  const read=()=>p.evaluate(()=>({t:NOEL_REVIEW.inspect().showTime,clock:NOEL_REVIEW.inspect().timelineClock,diag:NOEL_DIAG?.vehicleAudio,cue:NOEL_REVIEW.inspect().cue,err:NOEL_REVIEW.inspect().glErrors}));
  if(scenario==='baseline'){await p.waitForTimeout(7500);const observed=await read();assert.equal(observed.t,0);assert.equal(observed.cue,'accretion');await p.screenshot({path:path.join(out,'baseline-stall.jpg'),type:'jpeg'});results.push({scenario,observed});await p.close();continue}
  await p.waitForFunction(()=>NOEL_REVIEW.inspect().showTime>=13,{},{timeout:50000});const tree=await read();assert.ok(tree.t>=13);assert.equal(tree.err,0);
  await p.screenshot({path:path.join(out,scenario+'-tree.jpg'),type:'jpeg'});
  if(scenario==='stalled')assert.equal(tree.clock.source,'wall-stalled-media');else if(scenario==='stereo')assert.equal(tree.clock.source,'media');else if(scenario==='online'){assert.equal(tree.diag.kind,'online');assert.equal(tree.diag.completedChannels,12);assert.ok(['media','wall-stalled-media','wall'].includes(tree.clock.source));}else assert.equal(tree.clock.source,'wall');
  await p.waitForFunction(()=>NOEL_REVIEW.inspect().showTime===30,{},{timeout:50000});const terminal=await read();assert.equal(terminal.cue,'terminal');assert.deepEqual(errors,[]);
  await p.screenshot({path:path.join(out,scenario+'-terminal.jpg'),type:'jpeg'});results.push({scenario,tree,terminal,errors});console.log(JSON.stringify(results.at(-1)));await p.close();
 }
 }finally{await browser.close();srv.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
