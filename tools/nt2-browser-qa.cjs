const {chromium}=require('playwright'), fs=require('node:fs'), assert=require('node:assert/strict');
const out=process.env.NT2_QA_OUT||'qa-output/nt2-review',base=(process.env.NT2_BASE_URL||'http://127.0.0.1:8000/').replace(/\/?$/,'/');fs.mkdirSync(out,{recursive:true});const stages=[2.5,7.3,13,17,25,30];
(async()=>{const b=await chromium.launch({...(process.env.NT2_CHROMIUM?{executablePath:process.env.NT2_CHROMIUM}:{}),headless:true,args:['--enable-webgl',...(process.env.NT2_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
const report={browser:b.version(),cases:[]};const save=()=>fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));
try{for(const [v,q] of [['dev4','nt2'],['dev4','balanced'],['dev4','car'],['dev4','safe']]){
 const tag=v+'-'+q,r={tag,errors:[],checks:[]};report.cases.push(r);
 const page=await b.newPage({viewport:{width:1000,height:1100},deviceScaleFactor:1,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 12; NIO NT2 Automotive) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'});
 page.on('pageerror',e=>r.errors.push(String(e)));
 try{
 const stem='';
 await page.goto(base+stem+'?review=1&quality='+q+'&audio=stereo#to=QA&message=Merry%20Christmas%20and%20all%20the%20best');
 await page.waitForFunction(()=>window.NOEL_REVIEW&&window.NOEL_DIAG);
 r.initial=await page.evaluate(()=>NOEL_DIAG);assert.equal(r.initial.profile,q);
 if(v==='dev4')assert.equal(r.initial.version,'2.1-beta1-w5c-r3-nt2-layer-dev4');
 for(const t of stages){
 const st=await page.evaluate(t=>NOEL_REVIEW.settle(t),t);assert.equal(st.showTime,t);assert.equal(st.glErrors,0);
 assert.ok(Object.values(st.festiveActual).reduce((a,b)=>a+b,0)<=st.festiveBudget.cap);
 if(t>=25)assert.equal(st.brushCursor,st.brushTotal);
 if(v==='dev4'&&q==='nt2'){assert.equal(st.nt2Layers.enabled,true);assert.ok(st.nt2Layers.dustAtlas);assert.ok(st.nt2Layers.serial>0)}
 r.checks.push(st);await page.screenshot({path:out+'/'+tag+'-'+t+'.jpg',type:'jpeg',quality:85,timeout:60000});
 }
 assert.deepEqual(r.errors,[]);r.status='PASS_REVIEW';
 }catch(e){r.status='FAIL';r.failure=String(e)}finally{await page.close();save();console.log(tag,r.status,r.failure||'')}
}
const r={tag:'dev4-nt2-gestures-fallback',errors:[],checks:[]};report.cases.push(r);const p=await b.newPage({viewport:{width:1000,height:1100},hasTouch:true});p.on('pageerror',e=>r.errors.push(String(e)));
try{
 await p.goto(base+'?quality=nt2&audio=stereo&review=1');
 await p.waitForFunction(()=>NOEL_DIAG&&!document.querySelector('#start').disabled);
 await p.locator('#start').click();
 await p.waitForFunction(()=>NOEL_DIAG.showTime>=1);
 const get=()=>p.evaluate(()=>NOEL_REVIEW.inspect());
 await p.evaluate(()=>{document.querySelector('#stage').addEventListener('pointerup',()=>window.QA_GESTURE=NOEL_REVIEW.inspect())});
 const before=await get();await p.mouse.click(160,650);
 const tap=await p.evaluate(()=>window.QA_GESTURE);assert.ok(tap);assert.equal(tap.fireCount,before.fireCount);assert.ok(tap.pools.ripples>=1);r.checks.push({tap});
 await p.mouse.move(180,680);await p.mouse.down();await p.waitForTimeout(850);await p.mouse.up();
 const hold=await p.evaluate(()=>window.QA_GESTURE);assert.equal(hold.fireCount,tap.fireCount+1);r.checks.push({hold});
 await p.mouse.click(80,550);await p.locator('#wish').click();await p.locator('#message').fill('QA synthetic wish');await p.locator('#send').click();assert.ok((await p.locator('#toast').innerText()).includes('QA')||(await p.locator('#toast').innerText()).length>0);assert.equal(await p.locator('#formPanel').isHidden(),true);
 await p.mouse.click(80,550);await p.locator('#greet').click();await p.locator('#name').fill('QA');await p.locator('#message').fill('Merry Christmas');await p.locator('#send').click();assert.ok(new URL(p.url()).hash.includes('message='));
 await p.evaluate(()=>NOEL_REVIEW.settle(25));assert.equal(await p.locator('#personalGreeting').isHidden(),true);
 await p.evaluate(()=>NOEL_REVIEW.settle(30));assert.equal(await p.locator('#personalGreeting').isHidden(),false);
 await p.evaluate(()=>{const g=document.querySelector('#stage').getContext('webgl');g.getExtension('WEBGL_lose_context').loseContext()});
 await p.waitForFunction(()=>NOEL_REVIEW.inspect().renderer==='Canvas 2D'&&NOEL_REVIEW.inspect().contextLosses===1,{},{timeout:15000});const fallback=await get();assert.equal(fallback.nt2Layers.enabled,false);r.checks.push({fallback});r.status='PASS_INTERACTION_FALLBACK';
}catch(e){r.status='FAIL';r.failure=String(e)}finally{await p.close();save();console.log(r.tag,r.status,r.failure||'')}
}finally{await b.close();save()}
if(report.cases.some(c=>c.status==='FAIL'))process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1})
