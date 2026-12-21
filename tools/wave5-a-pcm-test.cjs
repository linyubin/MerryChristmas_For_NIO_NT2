// No npm dependencies. Requires Node, ffmpeg and ffprobe.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), os=require('node:os'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const html=fs.readFileSync(path.join(__dirname,'../site/audio-test/index.html'),'utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(js);
const ctx=vm.createContext({document:{getElementById:()=>({})},ArrayBuffer,DataView,Math});
vm.runInContext(js.slice(0,js.indexOf('function stopPCM()'))+'\nthis.api={layouts,wave,orderFor,signal};',ctx);
const {layouts,wave,orderFor}=ctx.api;
const out=process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'nt2-pcm-'));
fs.mkdirSync(out,{recursive:true});
const expected={'stereo':[2,3],'5.1':[6,0x60f],'7.1':[8,0x63f],'7.1.4':[12,0x2d63f]};
function command(name,args){const r=spawnSync(name,args,{encoding:'utf8'});assert.equal(r.status,0,r.stderr||String(r.error));return r.stdout;}
try {
 for(const [key,[n,mask]] of Object.entries(expected)){
  const order=orderFor(layouts[key],'sequence');const b=Buffer.from(wave(layouts[key],order));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt32LE(4),b.length-8);assert.equal(b.toString('ascii',8,16),'WAVEfmt ');assert.equal(b.readUInt16LE(20),65534);assert.equal(b.readUInt16LE(22),n);assert.equal(b.readUInt32LE(24),48000);assert.equal(b.readUInt32LE(40),mask);assert.equal(b.readUInt32LE(64),n*n*48000*2);assert.equal(b.length,68+n*n*48000*2);
  for(let s=0;s<n;s++){let peak=0,zeroCross=0,last=0;for(let t=0;t<48000;t++){for(let c=0;c<n;c++){const sample=b.readInt16LE(68+((s*48000+t)*n+c)*2);if(c!==s){if(sample!==0)throw Error('Cross-channel signal');}else{peak=Math.max(peak,Math.abs(sample));if(t>=4800&&t<28800){if(last<0&&sample>=0)zeroCross++;last=sample;}}}}assert(peak>1000&&peak<4000);assert(Math.abs(zeroCross-(layouts[key][s][0]==='LFE'?32.5:260))<2);}
  const name=path.join(out,key+'.wav');fs.writeFileSync(name,b);
  const info=JSON.parse(command('ffprobe',['-v','error','-show_entries','stream=codec_name,channels,channel_layout,sample_rate','-of','json',name])).streams[0];
  assert.equal(info.codec_name,'pcm_s16le');assert.equal(info.channels,n);assert.equal(info.sample_rate,'48000');
  const single=Buffer.from(wave(layouts[key],orderFor(layouts[key],'single',n-1)));assert.equal(single.length,68+n*48000*2);
  console.log('PASS',key,'mask=0x'+mask.toString(16),JSON.stringify(info),'all inactive samples zero; LFE 65 Hz; other 520 Hz; peak < -18 dBFS');
 }
 const ddp=path.join(out,'plain-ddp-control.mp4');
 command('ffmpeg',['-v','error','-y','-i',path.join(out,'5.1.wav'),'-c:a','eac3','-b:a','384k','-movflags','+faststart',ddp]);
 const info=JSON.parse(command('ffprobe',['-v','error','-show_entries','stream=codec_name,channels,profile,codec_tag_string','-of','json',ddp])).streams[0];assert.equal(info.codec_name,'eac3');assert.equal(info.channels,6);assert(!/atmos|joc/i.test(info.profile||''));console.log('PASS ordinary DD+ control (FFmpeg non-JOC)',JSON.stringify(info));
 console.log('PASS syntax and PCM asset regression; physical Atmos and browser playback NOT_RUN');
}finally{if(!process.argv[2])fs.rmSync(out,{recursive:true,force:true});}
