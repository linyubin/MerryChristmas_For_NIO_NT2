import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const slice=s.slice(s.indexOf('function heartPathPoint('),s.indexOf('function launchSwipeRocket('));
const api=new Function(`
 const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const CUE={treeEnd:13};let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd());let gl=null,tree=null,clock=0,heartAt=null,heartCount=0,gestureCount=0,lastGesture='none',showTime=30,reduced=false,A=1000/1100,sparks=[],comets=[],ripples=[],calls=[];
 const toast=()=>{},draw=(b,n,o)=>calls.push({b,n,o});
 `+slice+`
 return {initGestureHeart,heartState,heartField,heartGroupForZ,newHeartFlights,heartFrameAt,heartBeat,heartTint,call(source,n,m){calls=[];drawTreeWithHeart(source,{tree:n},{alpha:1,size:1.42,angle:.7,m:1,sc:2.6,y:0},m,2.9);return {calls,heartDrawn,heartMainDrawn,heartSatelliteDrawn,heartSatelliteCount,style:heartVisualDiag()}},getSeed:()=>seed}
 `)();
let nt2;
for(const n of [2400,5200,11000,15800,18000,34000]){
 const source={n,pos:new Float32Array(n*3),alt:new Float32Array(n*3),color:new Float32Array(n*3),meta:new Float32Array(n*2),sprites:[]};
 source.alt[0]=2;const seed=api.getSeed(),b=api.initGestureHeart(source);if(n===15800)nt2=b;
 assert.equal(api.getSeed(),seed,'must not consume show randomness');assert.equal(b.pos,source.alt);assert.equal(b.color,source.color);assert.equal(b.meta,source.meta);assert.equal(b.n,source.n);assert.equal(api.initGestureHeart(source),b);
 let zmin=0,zmax=0,counts=Array(7).fill(0);
 for(let i=0;i<n;i++){const z=b.alt[i*3+2],g=api.heartGroupForZ(z),depth=z-5*g;assert.ok(g>=0&&g<=6);counts[g]++;assert.ok(Math.abs(depth)<2.5);zmin=Math.min(zmin,depth);zmax=Math.max(zmax,depth);
  assert.ok(api.heartField(b.alt[i*3]/3.18,b.alt[i*3+1]/2.95+.10,depth/2.43)<.00001)}
 assert.ok(zmax>1.4&&zmin<-1.4);assert.equal(counts.slice(1).reduce((a,b)=>a+b,0),Math.ceil(n/8));assert.ok(Math.max(...counts.slice(1))-Math.min(...counts.slice(1))<=1);
 for(const m of [0,.01,.5,1]){
  const r=api.call(source,n,m);assert.equal(r.calls.length,1);assert.equal(r.calls[0].n,n);
  assert.equal(r.heartDrawn,m===0?0:n);assert.equal(r.heartMainDrawn+r.heartSatelliteDrawn,r.heartDrawn);assert.equal(r.heartSatelliteCount,m===0?0:6);assert.equal(r.calls[0].b,m===0?source:b);
 }
}
function density(pts){let center=0,side=0;for(const [x,y] of pts){if(Math.abs(y)>.75)continue;if(Math.abs(x)<.25)center++;else if(Math.abs(x)<.75)side++}return {center,side,ratio:2*center/side}}
const actual=[];for(let i=0;i<nt2.n;i++)if(api.heartGroupForZ(nt2.alt[3*i+2])===0)actual.push([nt2.alt[3*i],nt2.alt[3*i+1]]);
// Reproduce dev7 point generator using its same seeded sequence, then compare equal-width strips.
let seed=215771;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>a+(b-a)*rnd();
const old=Array.from({length:15800},(_,i)=>{const t=i*2.399963,r=i%5===0?R(.96,1):Math.sqrt(R(.018,.99)),y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);R(i%5===4?.18:.78,i%5===4?.90:1);return [Math.sin(t)**3*3.55*r,(y+2)/16*3.15*r]});
const d0=density(old),d1=density(actual);
assert.ok(d0.ratio>1.5);assert.ok(d1.ratio>.78&&d1.ratio<1.22,'equal-area center strips must not show a dense plane');
for(let i=0;i<100;i++){const flights=api.newHeartFlights();assert.equal(flights.length,6);assert.equal(new Set(flights.map(f=>f.color.join(','))).size,6);const f=api.heartFrameAt(flights,3,2.6,1000/1100,-.03);assert.ok(f.groups.every(g=>g.size>=.12&&g.size<.155&&Math.abs(g.x*2.6/11.5/(1000/1100))<.90));assert.notDeepEqual(flights,api.newHeartFlights())}
assert.ok(api.heartBeat(1.12)>1.04&&api.heartBeat(1.34)>1.02&&api.heartBeat(1.8)<1.001);assert.equal(api.heartBeat(1.12,true),1);assert.notDeepEqual(api.heartTint(1),api.heartTint(3));assert.deepEqual(api.heartTint(1,true),api.heartTint(3,true));
assert.equal(api.heartState(8,0,null,true).queued,true);assert.equal(api.heartState(13,5,null,true).at,5);assert.equal(api.heartState(19,11,5,false).at,null);
console.log('PASS one draw, six balanced satellite groups, valid thick implicit geometry, no new particles, randomized paths, heartbeat, stable reduced motion, density ratio',JSON.stringify({dev7:d0,dev8:d1}));
