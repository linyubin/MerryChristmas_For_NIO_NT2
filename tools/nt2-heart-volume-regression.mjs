import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const slice=s.slice(s.indexOf('function heartPathPoint('),s.indexOf('function launchSwipeRocket('));
const api=new Function(`
 const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const CUE={treeEnd:13};let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd());let gl=null,tree=null,clock=0,heartAt=null,heartCount=0,gestureCount=0,lastGesture='none',showTime=30,reduced=false,A=1000/1100,sparks=[],comets=[],ripples=[],calls=[];
 const toast=()=>{},draw=(b,n,o)=>calls.push({b,n,o});
 `+slice+`
 return {initGestureHeart,heartState,heartField,heartGroupForZ,newHeartFlights,heartFrameAt,heartBeat,heartTint,heartBeatNumber,HEART_DURATION,HEART_HOLD_END,call(source,n,m){calls=[];drawTreeWithHeart(source,{tree:n},{alpha:1,size:1.42,angle:.7,m:1,sc:2.6,y:0},m,2.9);return {calls,heartDrawn,heartMainDrawn,heartSatelliteDrawn,heartSatelliteCount,style:heartVisualDiag()}},getSeed:()=>seed}
 `)();
let nt2;
for(const n of [2400,5200,11000,15800,18000,34000]){
 const source={n,pos:new Float32Array(n*3),alt:new Float32Array(n*3),color:new Float32Array(n*3),meta:new Float32Array(n*2),sprites:[]};
 source.alt[0]=2;const seed=api.getSeed(),b=api.initGestureHeart(source);if(n===15800)nt2=b;
 assert.equal(api.getSeed(),seed,'must not consume show randomness');assert.equal(b.pos,source.alt);assert.equal(b.color,source.color);assert.equal(b.meta,source.meta);assert.equal(b.n,source.n);assert.equal(api.initGestureHeart(source),b);
 let zmin=0,zmax=0,counts=Array(9).fill(0);
 for(let i=0;i<n;i++){const z=b.alt[i*3+2],g=api.heartGroupForZ(z),depth=z-5*g;assert.ok(g>=0&&g<=8);counts[g]++;assert.ok(Math.abs(depth)<2.5);zmin=Math.min(zmin,depth);zmax=Math.max(zmax,depth);
  assert.ok(api.heartField(b.alt[i*3]/3.18,b.alt[i*3+1]/2.95+.10,depth/2.43)<.00001)}
 assert.ok(zmax>1.4&&zmin<-1.4);assert.equal(counts.slice(1).reduce((a,b)=>a+b,0),Math.ceil(n/8));assert.ok(Math.max(...counts.slice(1))-Math.min(...counts.slice(1))<=1);
 for(const m of [0,.01,.5,1]){
  const r=api.call(source,n,m);assert.equal(r.calls.length,1);assert.equal(r.calls[0].n,n);
  assert.equal(r.heartDrawn,m===0?0:n);assert.equal(r.heartMainDrawn+r.heartSatelliteDrawn,r.heartDrawn);assert.ok(m===0?r.heartSatelliteCount===0:r.heartSatelliteCount>=3&&r.heartSatelliteCount<=8);assert.equal(r.calls[0].b,m===0?source:b);
 }
}
function density(pts){let center=0,side=0;for(const [x,y] of pts){if(Math.abs(y)>.75)continue;if(Math.abs(x)<.25)center++;else if(Math.abs(x)<.75)side++}return {center,side,ratio:2*center/side}}
const actual=[];for(let i=0;i<nt2.n;i++)if(api.heartGroupForZ(nt2.alt[3*i+2])===0)actual.push([nt2.alt[3*i],nt2.alt[3*i+1]]);
// Reproduce dev7 point generator using its same seeded sequence, then compare equal-width strips.
let seed=215771;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>a+(b-a)*rnd();
const old=Array.from({length:15800},(_,i)=>{const t=i*2.399963,r=i%5===0?R(.96,1):Math.sqrt(R(.018,.99)),y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);R(i%5===4?.18:.78,i%5===4?.90:1);return [Math.sin(t)**3*3.55*r,(y+2)/16*3.15*r]});
const d0=density(old),d1=density(actual);
assert.ok(d0.ratio>1.5);assert.ok(d1.ratio>.78&&d1.ratio<1.22,'equal-area center strips must not show a dense plane');
const seen=new Map(),quadrants=new Set(),edges=new Set();let minSep=Infinity,projectedOutside=0,totalProjected=0;
for(let i=0;i<1000;i++){
 const flights=api.newHeartFlights(rnd);assert.ok(flights.length>=3&&flights.length<=8);seen.set(flights.length,(seen.get(flights.length)||0)+1);assert.equal(new Set(flights.map(f=>f.color.join(','))).size,flights.length);
 const f=api.heartFrameAt(flights,3,2.6,1000/1100,-.03);assert.ok(f.groups.every(g=>g.size>=.085&&g.size<.16001));
 for(let j=0;j<flights.length;j++){const p=flights[j];quadrants.add(Math.sign(p.x)+','+Math.sign(p.y));edges.add(Math.abs(p.x)>Math.abs(p.y)?p.x>0?'right':'left':p.y>0?'top':'bottom');for(let k=0;k<j;k++)minSep=Math.min(minSep,Math.hypot(p.x-flights[k].x,p.y-flights[k].y))}
 if(i<100){
  const count=flights.length,used=Array(count).fill(0);
  for(let k=0;k<nt2.n;k++){const z=nt2.alt[k*3+2],id=api.heartGroupForZ(z);if(id===0)continue;const group=(id-1)%count,g=f.groups[group],d=z-id*5,xx=nt2.alt[k*3],yy=nt2.alt[k*3+1],px=(g.c*xx+g.s*d)*g.size+g.x,py=yy*g.size+g.y,pz=(-g.s*xx+g.c*d)*g.size,depth=11.5-pz,cx=px*2.6/depth/(1000/1100),cy=py*2.6/depth-.03;used[group]++;totalProjected++;if(Math.abs(cx)>1||Math.abs(cy)>1)projectedOutside++}
  assert.ok(used.every(x=>x>0));assert.equal(used.reduce((a,b)=>a+b),1975);
 }
}
assert.equal(seen.size,6);assert.equal(quadrants.size,4);assert.equal(edges.size,4);assert.ok(minSep>.23);assert.ok(projectedOutside/totalProjected<.005,'small hearts stay on-screen');
for(let k=0;k<6;k++){const p=1+k*1.36;assert.ok(api.heartBeat(p+.12)>1.04&&api.heartBeat(p+.34)>1.02&&api.heartBeat(p+.80)<1.001);assert.equal(api.heartBeatNumber(p+.12),k+1);assert.equal(api.heartState(30,10+p+.34,10,false).mix,1)}
assert.equal(api.heartBeat(9.28),1,'no seventh beat during restoration');assert.equal(api.heartBeat(1.12,true),1);assert.equal(api.HEART_DURATION,10.86);assert.ok(api.heartState(30,20,10,false).mix>0&&api.heartState(30,20,10,false).mix<1);
assert.equal(api.heartState(8,0,null,true).queued,true);assert.equal(api.heartState(13,5,null,true).at,5);assert.equal(api.heartState(30,16,5,false).at,null);
assert.notDeepEqual(api.heartTint(1),api.heartTint(3));assert.deepEqual(api.heartTint(1,true),api.heartTint(3,true));
console.log('PASS 3–8 random hearts, all sides, same particle count, six complete double beats and restoration, no central plane',JSON.stringify({counts:Object.fromEntries(seen),minSep,projectedOutside,totalProjected,density:d1,duration:api.HEART_DURATION}));
