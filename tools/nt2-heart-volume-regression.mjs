import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const slice=s.slice(s.indexOf('function heartPathPoint('),s.indexOf('function launchSwipeRocket('));
const api=new Function(`
 const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const CUE={treeEnd:13};let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd());let gl=null,tree=null,clock=0,heartAt=null,heartCount=0,gestureCount=0,lastGesture='none',showTime=30,reduced=false,sparks=[],comets=[],ripples=[],calls=[];
 const toast=()=>{},draw=(b,n,o)=>calls.push({b,n,o});
 `+slice+`
 return {initGestureHeart,heartState,call(source,n,m){calls=[];drawTreeWithHeart(source,{tree:n},{alpha:1,size:1.42,angle:.7,m:1},m,2);return {calls,heartDrawn,heartSatelliteDrawn}},getSeed:()=>seed}
 `)();
for(const n of [2400,5200,11000,15800,18000,34000]){
 const source={n,pos:new Float32Array(n*3),alt:new Float32Array(n*3),color:new Float32Array(n*3),meta:new Float32Array(n*2),sprites:[]};
 source.alt[0]=2;const seed=api.getSeed(),b=api.initGestureHeart(source);
 assert.equal(api.getSeed(),seed,'must not consume show randomness');
 assert.equal(b.pos,source.alt);assert.equal(b.color,source.color);assert.equal(b.meta,source.meta);assert.equal(b.n,source.n);assert.equal(api.initGestureHeart(source),b);
 let zmin=0,zmax=0;for(let i=2;i<b.alt.length;i+=3){zmin=Math.min(zmin,b.alt[i]);zmax=Math.max(zmax,b.alt[i])}assert.ok(zmax>1.4&&zmin<-1.4);
 for(const m of [0,.01,.5,1]){
  const r=api.call(source,n,m);assert.equal(r.calls.length,1,'one tree submission, never a second layer');assert.equal(r.calls[0].n,n);
  assert.equal(r.heartDrawn,m===0?0:n);assert.equal(r.heartSatelliteDrawn,0);assert.equal(r.calls[0].b,m===0?source:b);
 }
}
assert.equal(api.heartState(8,0,null,true).queued,true);
const h=api.heartState(13,5,null,true);assert.equal(h.queued,false);assert.equal(h.at,5);
assert.equal(api.heartState(14,6.2,5,false).mix,1);
assert.equal(api.heartState(19,11,5,false).at,null);
console.log('PASS: same tree identity and count in one draw at six LODs, 3D target, no extra particles, deterministic source, early queue and restoration');
