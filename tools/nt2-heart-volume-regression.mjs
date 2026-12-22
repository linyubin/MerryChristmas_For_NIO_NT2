import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const slice=source.slice(source.indexOf('function heartPathPoint('),source.indexOf('function launchSwipeRocket('));
const api=new Function(`
 const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd());
 const pick=a=>a[Math.floor(rnd()*a.length)];
 const batch=n=>({n,points:[]}),set=(b,i,pos,col,size,alt)=>b.points[i]={pos,col,size,alt},upload=()=>{};
 let W=1000,H=1100,A=W/H,reduced=false,clock=0,sparks=[],heartCount=0,heartAt=null,lastGesture='none',gestureCount=0,drawCalls=[];
 const draw=(b,n,o)=>drawCalls.push({n,o});
 `+slice+`
 return {heartVolume,newHeartFlight,heartParticleBudget,initGestureHeart,drawAt(age,fx,ns=0,still=false){clock=age;reduced=still;sparks.length=ns;heartAt=0;heartFlight=newHeartFlight(()=>.5);drawCalls=[];drawGestureHeart({fx});return {heartDrawn,heartMainDrawn,heartSatelliteDrawn,heartSatelliteCount,drawCalls}},resetGestureHeart};
 `)();
const mesh=api.initGestureHeart();
for (const n of [220,320,560,640,960,1900]) {
 const pts=mesh.points.slice(0,n).map(p=>p.alt);
 assert.ok(Math.max(...pts.map(p=>p[2]))>1.2&&Math.min(...pts.map(p=>p[2]))<-1.2,'real front/back geometry');
 for(const sparks of [0,40,n/2,n])for(let count=5;count<=7;count++){
   const b=api.heartParticleBudget(n,sparks,count);
   assert.equal(b.main+b.satellite*b.each,n-sparks);
   assert.ok(b.satellite<=count&&b.each<=64&&b.main>=0);
 }
 const state=api.drawAt(2.7,n);
 assert.ok(state.heartSatelliteCount>=Math.min(3,Math.floor(n/70)));
 assert.ok(state.heartDrawn<=n&&state.heartMainDrawn>0&&state.heartSatelliteDrawn>0);
 assert.ok(state.drawCalls.every(c=>Math.abs(c.o.x)<1&&Math.abs(c.o.y)<1));
 assert.equal(api.drawAt(4.9,n).heartDrawn,0);
}
for(let i=0;i<100;i++){
 const f=api.newHeartFlight();
 assert.ok(f.length>=5&&f.length<=7);
 assert.equal(new Set(f.map(x=>x.color)).size,f.length);
 assert.ok(f.every(x=>Math.abs(x.x)<=.84&&x.y>=-.58&&x.y<=.72));
}
assert.ok(api.drawAt(2.7,640,0,true).drawCalls.every(c=>c.o.angle===0));
assert.equal(api.drawAt(2.7,640,640).heartDrawn,0);
console.log('PASS: depth >2.4 units at all LODs, 100 flight layouts, unique colors, bounded particles, reduced motion, expiry and spark contention');
