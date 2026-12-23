// Run: node tools/projection-regression.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const start=source.indexOf('function draw(b,n,');assert.ok(start>=0);
const end=source.indexOf('// Effects are',start);
const waves=source.slice(source.indexOf('function addRipple('),source.indexOf('// Original single-stroke'));
const code=source.slice(start,end)+waves;
const factory="let gl=null,ctx,canvas={width:w,height:h},W=w,H=h,A=w/h,dpr=1,scale=2,clock=0,reduced=false,rippleWidth=0,ripples=[];const RIPPLE_LIMIT=3,rippleField=new Float32Array(RIPPLE_LIMIT*4),warpedPoint=[];let pointer={x:0,y:0,force:0},frameZoom={scale:1,x:0,y:0};const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},sprite=()=>({});let results=[];ctx={drawImage(_s,x,y,ww,hh){results.push([x+ww/2,y+hh/2])}};",tail=";return (points,opts,wave,sourcePoints=points)=>{results=[];if(wave){addRipple(wave.x,wave.y);clock=wave.age;updateParticleRipples()}const b={n:points.length,pos:sourcePoints.flat(),alt:points.flat(),color:points.flatMap(()=>[1,1,1]),meta:points.flatMap(()=>[1,0]),sprites:[]};draw(b,b.n,opts);return results}";
for(const [w,h] of [[1000,1100],[1440,900],[390,844]]){
 const pts=[[0,-3,0],[0,0,0],[0,3,0],[1,1,0],[-1,-1,0]];
 const draw=new Function('w','h',factory+code+tail)(w,h);
 const out=draw(pts,{kind:-2,m:1,sc:2});assert.equal(out.length,5);
 for(let i=0;i<pts.length;i++){assert.ok(Math.abs(out[i][0]-(1+pts[i][0]*2/11.5/(w/h))*w/2)<1e-6);assert.ok(Math.abs(out[i][1]-(1-pts[i][1]*2/11.5)*h/2)<1e-6)}
 const [middle]=draw([[0,0,0]],{kind:2,sc:2});
 const short=Math.min(w,h),near={x:w/2-short*.14,y:h/2,age:.35};
 const [shifted]=draw([[0,0,0]],{kind:2,sc:2},near);
 assert.ok(shifted[0]>middle[0]+short*.006,'the advancing crest must displace an existing particle');
 assert.equal(shifted[1],middle[1]);
 // A released wave must restore the original projection.
 const [expired]=draw([[0,0,0]],{kind:2,sc:2},{...near,age:3});
 assert.deepEqual(expired,middle);
 const fresh=new Function('w','h',factory+code+tail)(w,h),final=[[1,-3.02,0]],origin=[[3,-3.76,0]];
 const [[x1,y1]]=fresh(final,{kind:-2,m:.28,sc:2},null,origin);
 const [[x2,y2]]=fresh(final,{kind:-2,m:1,sc:2},null,origin);
 assert.ok(Math.abs(x1-(w/2+2*2/11.5*h/2))>short*.04,'halfway through formation the point must turn off its radial line');
 assert.ok(Math.abs(x2-(w/2+2/11.5*h/2))<1e-6&&y1>y2,'the spiral must end at the original tree coordinate');
 console.log(w+'x'+h,'PASS stationary projection, active ripple, expired ripple and spiral convergence');
}
