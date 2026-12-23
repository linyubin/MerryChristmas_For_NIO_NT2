// Run: node tools/wave5-a-qa.cjs (Playwright and Chromium installed).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nt2-audio-'));
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox','--mute-audio']});
 try{
 const context=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:800,height:800}});
 const page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve(__dirname,'../site/audio-test/index.html')).href);
 await page.locator('#probe').click();await page.waitForFunction(()=>!document.querySelector('#probe').disabled);
 const caps=JSON.parse(await page.locator('#caps').textContent());assert.equal(caps.profiles.length,9);
 assert(caps.profiles.some(x=>x.name==='DD+ JOC spatial'&&x.spatial&&x.channels==='16'));
 const sizes={'stereo':[2,3],'5.1':[6,0x60f],'7.1':[8,0x63f],'7.1.4':[12,0x2d63f]};
 for(const [layout,[n,mask]] of Object.entries(sizes)){
  await page.selectOption('#layout',layout);
  assert.equal(await page.locator('#channels button').count(),n);
  const download=page.waitForEvent('download');await page.locator('#wav').click();const dest=path.join(dir,layout+'.wav');await (await download).saveAs(dest);
  const b=fs.readFileSync(dest);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt16LE(20),65534);assert.equal(b.readUInt16LE(22),n);assert.equal(b.readUInt32LE(24),48000);assert.equal(b.readUInt32LE(40),mask);assert.equal(b.length,68+n*n*48000*2);
  for(let segment=0;segment<n;segment++){
    let peak=0;for(let t=0;t<48000;t++){for(let c=0;c<n;c++){const sample=b.readInt16LE(68+((segment*48000+t)*n+c)*2);if(c!==segment)assert.equal(sample,0);else peak=Math.max(peak,Math.abs(sample));}}
    assert(peak>1000&&peak<4000);
  }
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_name,channels,channel_layout','-of','json',dest],{encoding:'utf8'});
  assert.equal(probe.status,0,probe.stderr);console.log(layout,JSON.parse(probe.stdout).streams[0]);
 }
 await page.selectOption('#layout','stereo');await page.locator('#channels button').first().click();await page.waitForFunction(()=>document.querySelector('#pcmstatus').textContent.includes('成功')||document.querySelector('#pcmstatus').textContent.includes('未成功'));
 await page.locator('#channels select').first().selectOption('correct');await page.locator('#stop').click();
 await page.selectOption('#route','web');await page.locator('#channels button').first().click();await page.waitForFunction(()=>document.querySelector('#pcmstatus').textContent.includes('Web Audio')||document.querySelector('#pcmstatus').textContent.includes('成功')||document.querySelector('#pcmstatus').textContent.includes('未成功'));
 await page.locator('#stop').click();
 const ddp=path.join(dir,'plain-ddp.mp4');const encode=spawnSync('ffmpeg',['-v','error','-y','-i',path.join(dir,'5.1.wav'),'-c:a','eac3','-b:a','384k',ddp],{encoding:'utf8'});assert.equal(encode.status,0,encode.stderr);
 const ddpInfo=spawnSync('ffprobe',['-v','error','-show_streams','-of','json',ddp],{encoding:'utf8'});assert.equal(ddpInfo.status,0);console.log('plain EAC3 control',JSON.parse(ddpInfo.stdout).streams[0].codec_name);
 await page.selectOption('#kind','ddp');await page.locator('#file').setInputFiles(ddp);await page.locator('#evidence').fill('FFmpeg E-AC-3 encoder; no JOC generated');await page.locator('#encodedplay').click();
 await page.waitForFunction(()=>/playing|error|supported|failed|decode|source/i.test(document.querySelector('#encodedstatus').textContent),{},{timeout:10000}).catch(()=>{});
 await page.locator('#hash').click();await page.waitForFunction(()=>document.querySelector('#encodedstatus').textContent.includes('SHA-256')||document.querySelector('#encodedstatus').textContent.includes('Crypto'));
 // Local WAV positive media and mixing control; it is deliberately NOT an Atmos asset.
 await page.selectOption('#kind','unknown');await page.locator('#file').setInputFiles(path.join(dir,'5.1.wav'));await page.locator('#encodedplay').click();
 await page.waitForFunction(()=>!document.querySelector('#encoded').paused,{}, {timeout:10000});
 await page.locator('#mix').click();await page.waitForFunction(()=>document.querySelector('#mixstatus').textContent.length>0);await page.locator('#stop').click();
 await page.selectOption('#offline','verified');const download=page.waitForEvent('download');await page.locator('#export').click();const dest=path.join(dir,'report.json');await (await download).saveAs(dest);
 const r=JSON.parse(fs.readFileSync(dest));assert.equal(r.physicalAtmos,'UNVERIFIED_BY_SOFTWARE');assert.equal(r.observations['stereo/media/FL'],'correct');assert.equal(r.assets[0].expectedKind,'ddp');assert.match(r.assets[0].sha256,/^[0-9a-f]{64}$/);assert.equal(r.assets[1].expectedKind,'unknown');assert(r.events.some(e=>e.type==='mix-after'));assert.equal(r.environment.protocol,'file:');assert.equal(r.environment.online,false);assert.equal(requests.length,0);assert.deepEqual(errors,[]);
 console.log('PASS: offline, WAV masks and samples, API probes, local import, hash, mixed playback event, export; no physical output inferred.');
 console.log('Browser events:',r.events.map(e=>e.type).join(', '));
 }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
