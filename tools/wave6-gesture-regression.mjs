import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8'),cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const base='const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};';
const classify=new Function(base+cut('function heartPathPoint(','let gestureHeartBatch')+cut('function strokeDistance(','function appendStroke(')+'return classifyStroke')();
const zoom=new Function(base+cut('function zoomCamera(','function updateZoomControl(')+'return zoomCamera')();
for(const dir of [-1,1])for(const phase of [0,.22,.61])for(const ratio of [.84,1,1.16]){
 const points=Array.from({length:61},(_,i)=>{const t=(phase+dir*i/60)*Math.PI*2;return [500+160*ratio*Math.cos(t)+3*Math.sin(i*1.2),500+160*Math.sin(t)+3*Math.cos(i*1.3),20*i]});
 assert.equal(classify(points,1000,1100),'none');
}
const v=(reverse=false)=>{const points=Array.from({length:41},(_,i)=>{const t=i/40;return [300+400*t,340+280*(1-Math.abs(2*t-1))+3*Math.sin(i),i*20]});return reverse?points.reverse().map((p,i)=>[p[0],p[1],i*20]):points};
assert.equal(classify(v(),1000,1100),'v');assert.equal(classify(v(true),1000,1100),'v');
for(const type of ['eight','square','arc','u','caret','zigzag']){
 const pts=Array.from({length:81},(_,i)=>{let t=i/80,a=t*2*Math.PI;let x=170*Math.cos(a),y=170*Math.sin(a);if(type==='eight'){x=170*Math.sin(a);y=110*Math.sin(2*a)}if(type==='square'){x=170*Math.sign(x)*Math.sqrt(Math.abs(Math.cos(a)));y=170*Math.sign(y)*Math.sqrt(Math.abs(Math.sin(a)))}if(type==='arc'){x=170*Math.cos(a*.60);y=170*Math.sin(a*.60)}if(type==='u'){x=170*Math.cos(Math.PI*t);y=170*Math.sin(Math.PI*t)}if(type==='caret'){x=400*t;y=-280*(1-Math.abs(2*t-1))}if(type==='zigzag'){x=400*t;y=160*Math.sin(4*Math.PI*t)}return [500+x,500+y,20*i]});
 assert.ok(!['circle','v'].includes(classify(pts,1000,1100)),type+': '+classify(pts,1000,1100));
}
const q=zoom({scale:1,x:0,y:0},2,[.25,.4],[.25,.4]);assert.deepEqual(q,{scale:2,x:-.25,y:-.4});
assert.deepEqual(zoom(q,.5,[.25,.4],[.25,.4]),{scale:1,x:0,y:0});
assert.equal(zoom(q,100,[0,0],[10,10]).scale,2.2);
assert.equal(zoom(q,1,[0,0],[10,10]).x,1);
console.log('PASS 18 ignored circles, 2 V, 6 negative shapes, anchored pinch, zoom/pan limits');
