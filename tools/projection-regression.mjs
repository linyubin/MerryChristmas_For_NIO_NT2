// Run: node tools/projection-regression.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const start=source.indexOf('function draw(b,n,');assert.ok(start>=0);
const code=source.slice(start,source.indexOf('\n',start));
const factory="let gl=null,ctx,canvas={width:w,height:h},A=w/h,dpr=1,scale=2,clock=0,reduced=false,pointer={x:0,y:0,force:0};const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},sprite=()=>({});let results=[];ctx={drawImage(_s,x,y,ww,hh){results.push([x+ww/2,y+hh/2])}};",tail=";return (points,opts)=>{results=[];const b={n:points.length,pos:points.flat(),alt:points.flat(),color:points.flatMap(()=>[1,1,1]),meta:points.flatMap(()=>[1,0]),sprites:[]};draw(b,b.n,opts);return results}";
for(const [w,h] of [[1000,1100],[1440,900],[390,844]]){
 const pts=[[0,-3,0],[0,0,0],[0,3,0],[1,1,0],[-1,-1,0]];
 const out=new Function('w','h',factory+code+tail)(w,h)(pts,{kind:-2,m:1,sc:2});assert.equal(out.length,5);
 for(let i=0;i<pts.length;i++){assert.ok(Math.abs(out[i][0]-(1+pts[i][0]*2/11.5/(w/h))*w/2)<1e-6);assert.ok(Math.abs(out[i][1]-(1-pts[i][1]*2/11.5)*h/2)<1e-6)}
 console.log(w+'x'+h,'PASS',out);
}
