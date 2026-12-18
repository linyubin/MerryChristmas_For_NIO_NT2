// Run node tools/galaxy-regression.mjs; canonical pure-function test, not GPU evidence.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const js=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j)};
const q=new Function("const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd()),G=()=>Math.sqrt(-2*Math.log(Math.max(1e-7,rnd())))*Math.cos(TAU*rnd()),pick=a=>a[Math.floor(rnd()*a.length)];"+extract("const CUE=","const END=")+extract("const GALAXY_LAYERS=","const galaxyLayers=")+extract("function galaxyBudget(","function drawGalaxy(")+extract("function signatureLayout(","function reviewCamera(")+extract("function stage(","function updateBless(")+"return {galaxyBudget,galaxyState,galaxyPoint,signatureLayout,stage,reset:()=>{seed=924}}")();
for(const n of [48000,26000,12000,7200,2400]){const b=q.galaxyBudget(n);assert.equal(b.reduce((a,b)=>a+b,0),n);assert.ok(b.every(x=>x>0))}
let prev=q.galaxyState(0);for(let i=1;i<=3600;i++){const t=i/60,g=q.galaxyState(Math.min(t,30),t);assert.ok(g.phase>prev.phase&&g.phase-prev.phase<.01&&g.flat>=prev.flat);prev=g}
assert.ok(q.galaxyState(8.8).phase-q.galaxyState(5.8).phase>=.55);
for(let k=0;k<4;k++){q.reset();const a=Array.from({length:1024},()=>q.galaxyPoint(k));q.reset();const b=Array.from({length:1024},()=>q.galaxyPoint(k));assert.deepEqual(a,b);assert.ok(a.every(v=>[...v.p,...v.start,...v.c,v.s].every(Number.isFinite)))}
assert.equal(q.stage(8.8).flatten,1);assert.equal(q.stage(13).tree,1);assert.equal(q.stage(16).orn,1);
for(const [w,h] of [[1000,1000],[1000,1100],[1440,900],[1920,1080],[390,844],[1920,540]])for(const v of ['wide-left','square-center','square-left']){const b=q.signatureLayout(w,h,v,6);assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=w&&b.y+b.height<=h)}
console.log('PASS: 5 LOD budgets, 3600 phase steps, 4096 deterministic samples, cue endpoints, 18 signature bounds');
