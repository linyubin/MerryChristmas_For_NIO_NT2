import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const shapeCache='),src.indexOf('function launchSwipeRocket('));
const api=new Function('const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd());let A=1000/1100,gl=null,clock=0,heartAt=null,heartQueued=false,reduced=false,viewZoom={scale:1,x:0,y:0},frameZoom={scale:1},zoomCount=0;const CUE={treeEnd:13};const galaxyBudget=n=>{const a=[.14,.62,.20,.04].map(w=>Math.floor(n*w));a[1]+=n-a.reduce((x,y)=>x+y,0);return a};let calls=[];const draw=(b,n,o)=>calls.push({b,n,o});'+code+';return {initShape,shapeState,draw(type,source,age,m){calls=[];shapeType=type;drawTreeShape(source,{tree:source.n},{alpha:1,size:1.42,sc:2.35},m,age);return calls},begin(type,t){shapeType=type;shapeAt=t;},seed:()=>seed,wingPose,wingCamera,wingRayWeight,wingRayBudget,SHAPE_DURATION}')();
for(const n of [2400,15800,42000]){
 const source={n,alt:new Float32Array(n*3),color:new Float32Array(n*3),meta:new Float32Array(n*2),sprites:[]};
 for(const type of ['wing']){
 const seed=api.seed(),target=api.initShape(source,type);assert.equal(api.seed(),seed);
 assert.equal(target.pos,source.alt);assert.equal(target.color,source.color);assert.equal(target.meta,source.meta);assert.equal(target.n,n);assert.equal(target,api.initShape(source,type));
 assert.ok(target.alt.every(Number.isFinite));assert.ok(target.alt.every(v=>Math.abs(v)<4.5));assert.equal(target.alt.byteLength,n*12);
 if(type==='wing'){let positive=0;for(let i=0;i<n;i++)if(target.alt[3*i]>0)positive++;assert.equal(positive,n/2)}
 const calls=api.draw(type,source,2.8,1);assert.equal(calls.length,1);assert.equal(calls[0].b,target);assert.equal(calls[0].n,n);
 api.begin(type,30);assert.equal(api.shapeState(30,32).mix,1);assert.equal(api.shapeState(30,38.2).mix,0);
 }
}
assert.ok(api.wingPose(.42).spread<.40);assert.ok(api.wingPose(1.73).spread>.99);
for(const age of [1.52,2.655,3.58,6.4,7.9])assert.equal(api.wingPose(age).spread,1);
for(const galaxy of [2400,7200,17500,48000])for(let age=0;age<8.1;age+=.05){const f=age<.65?(age/.65)**2:1,w=api.wingRayWeight(age),r=api.wingRayBudget(galaxy,f,w);assert.ok(r>=0&&r<=Math.floor(galaxy*.30));if(age>1.6&&age<5.5)assert.ok(r>=Math.floor(galaxy*.30)-4);}
assert.equal(api.wingRayWeight(2,true),0);
assert.equal(api.wingPose(.2,true).spread,1);
console.log('PASS: shared source buffers; 1 wing target per profile; equal wing sides; one draw; stationary full spread; bounded background ray budget; full restoration');
