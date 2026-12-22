import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
// Exercise actual controller with simulated DOM/media and ffmpeg decoding each real mono transport.
const source=await readFile(new URL('../site/app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function makeVehicleAudio(){'),source.indexOf('const vehicleAudio=makeVehicleAudio();'));
const fields=new Map();
function get(id){if(!fields.has(id))fields.set(id,{value:'online',textContent:'',disabled:false,hidden:false,setAttribute(){},addEventListener(){}});return fields.get(id);}
let wav,activeFetch=0,maxFetch=0;const probeFrames=[0,1,48000,480000,1500000,4751999],decodedProbes=new Map();
const media=Object.assign(get('vehicleAudio'),{paused:true,currentTime:0,ended:false,error:null,load(){},pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()},removeAttribute(){delete this.src}});
const ctx={URL:class extends URL{static createObjectURL(b){wav=b;return 'blob:test'}static revokeObjectURL(){}},URLSearchParams,AbortController,Blob,ArrayBuffer,DataView,Int16Array,Uint8Array,Math,console,setTimeout,started:false,showTime:0,paused:false,playing:false,location:{href:'https://test.invalid/index.html',protocol:'https:',search:''},document:{body:{dataset:{audioRoot:'audio/w5c-r3/'}},hidden:false},$:get,toast(){},window:{OfflineAudioContext:class{async decodeAudioData(buffer){const name=new TextDecoder().decode(buffer);const f=new URL('../audio/w5c-r3/'+name,import.meta.url);const bytes=execFileSync('ffmpeg',['-v','error','-i',f.pathname,'-f','f32le','-acodec','pcm_f32le','-'],{maxBuffer:24000000});const samples=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);decodedProbes.set(name,probeFrames.map(i=>samples[i]));return {numberOfChannels:1,sampleRate:48000,length:samples.length,getChannelData:()=>samples}}}},fetch:async u=>{activeFetch++;maxFetch=Math.max(maxFetch,activeFetch);await new Promise(r=>setTimeout(r,8));activeFetch--;return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(u.pathname.split('/').pop()).buffer}}};
vm.createContext(ctx);vm.runInContext(code+'\nvar controller=makeVehicleAudio();',ctx);
const until=async predicate=>{for(let i=0;i<1000;i++){if(predicate())return;await new Promise(r=>setTimeout(r,20))}throw Error('timeout')};
await until(()=>ctx.controller.isReady());assert.equal(ctx.controller.diag().kind,'online');
assert.equal(wav.size,68+99*48000*24);
const header=new DataView(await wav.slice(0,68).arrayBuffer());
assert.equal(header.getUint16(22,true),12);assert.equal(header.getUint16(34,true),16);assert.equal(header.getUint32(40,true),0x2d63f);assert.equal(header.getUint32(64,true),99*48000*24);
assert.equal(maxFetch,3,'bounded concurrent downloads');assert.equal(ctx.controller.diag().completedChannels,12);
const order=['FL','FR','FC','LFE','BL','BR','SL','SR','TFL','TFR','TBL','TBR'];
for(let k=0;k<probeFrames.length;k++){const offset=68+probeFrames[k]*24,d=new DataView(await wav.slice(offset,offset+24).arrayBuffer());for(let ch=0;ch<12;ch++){const raw=decodedProbes.get(order[ch]+'.opus')[k],x=Math.max(-1,Math.min(1,raw));assert.equal(d.getInt16(ch*2,true),Math.round(x*(x<0?32768:32767))||0,order[ch]+' PCM frame '+probeFrames[k])}}

await ctx.controller.play(true);assert.equal(media.paused,false);ctx.paused=true;ctx.controller.suspend();assert.equal(media.paused,true);ctx.paused=false;ctx.controller.suspend();assert.equal(media.paused,false);ctx.controller.reset();assert.equal(media.currentTime,0);
get('vehicleAudioMode').value='stereo';get('vehicleAudioMode').onchange();assert.equal(ctx.controller.diag().kind,'stereo');assert.match(media.src,/stereo.mp3$/);await ctx.controller.play(true);assert.equal(media.paused,false);
get('vehicleAudioMode').value='silent';get('vehicleAudioMode').onchange();await ctx.controller.play(true);assert.equal(media.paused,true);
console.log('PASS real 12 mono FFmpeg decodes (99s each), actual controller 12ch WAV header / play / pause / replay / stereo / silent. Mock media, not browser/device output.');
