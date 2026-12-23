import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
function classifier(s){const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));return new Function('const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};'+cut('function heartPathPoint(','let gestureHeartBatch')+cut('function strokeDistance(','function appendStroke(')+'return classifyStroke')()}
const before=classifier(execFileSync('git',['show','506920910f87879f7206cff1732a4d9959344687:site/app.js'],{encoding:'utf8'})),after=classifier(execFileSync('git',['show','ba01d0315bc3c685ac9ceecd99ba2dc7163819a5:site/app.js'],{encoding:'utf8'})),current=classifier(src);
let oldPass=0,newPass=0,failed=[],cases=0;
for(const size of [55,95,165])for(const dir of [-1,1])for(const phase of [.16,.63])for(const cfg of [
 {n:9,ratio:1.38,gap:.085,wobble:.08,tilt:.14,ms:3800},
 {n:15,ratio:.66,gap:.025,wobble:.095,tilt:.20,ms:4800},
 {n:27,ratio:1.55,gap:.095,wobble:.10,tilt:.23,ms:2500},
 {n:62,ratio:1.15,gap:0,wobble:.13,tilt:.12,ms:1600}
]){
 const {n,ratio,gap,wobble,tilt,ms}=cfg,pts=Array.from({length:n},(_,i)=>{const t=i/(n-1),u=t+.04*Math.sin(t*2*Math.PI),a=(phase+dir*u*(1-gap))*2*Math.PI,r=size*(1+wobble*Math.sin(a*3+.42)+wobble*.42*Math.cos(a*2-.2)),x=r*ratio*Math.cos(a),y=r*Math.sin(a);return [500+x*Math.cos(tilt)-y*Math.sin(tilt),500+x*Math.sin(tilt)+y*Math.cos(tilt),t*ms]});
 cases++;assert.equal(current(pts,1000,1100),'none');if(before(pts,1000,1100)==='circle')oldPass++;if(after(pts,1000,1100)==='circle')newPass++;else failed.push({size,dir,phase,cfg,result:after(pts,1000,1100)});
}
console.log({cases,oldPass,newPass,failed});
assert.equal(newPass,cases);
