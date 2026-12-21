// Run node tools/festive-regression.mjs. Numeric regression, not a browser screenshot.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const js=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j)};
const q=new Function("const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};"+[["const FLOOR_Y=","const END="],["const FESTIVE_CAPS=","function initFestiveRibbon("],["function fireworkLane(","function drawFestiveFireworks("],["function glassResolution(","function captureGlass("],["function sceneCamera(","let camAspect="]].map(p=>extract(...p)).join('\n')+"return {festiveBudget,festivalState,festiveRibbonPoint,fireworkLane,glassCaptureGeometry,sceneCamera}")();
const budgets=['high','balanced','car','lite','safe'].map(p=>({profile:p,...q.festiveBudget(p)}));
for(const b of budgets){assert.equal(b.ribbon+b.energy+b.fireworks+b.foreground,b.cap);assert.equal(b.ribbon%2,0);assert.equal(b.fireworks%2,0)}
let prior=false,last=-Infinity,count=0;
for(let i=0;i<=36000;i++){const t=30+i/60,s=q.festivalState(30,t);assert.ok(s.cues.length<=1);assert.equal(q.festivalState(30,t,true).cues.length,0);if(s.cues.length&&!prior){if(count)assert.ok(t-last>=8&&t-last<=14);last=t;count++}prior=!!s.cues.length}
assert.equal(q.festivalState(17,17).cues.length,2);
for(const [w,h] of [[1000,1000],[1000,1100],[1440,900],[1920,1080],[390,844],[1920,540]]){for(const b of budgets){const g=q.glassCaptureGeometry(w*.58,h*.1,b.profile);assert.equal(g.tw,g.sw+2*g.pad);assert.equal(g.th,g.sh+2*g.pad);assert.ok(g.inset.every(v=>v>0&&v<.5))}const c=q.sceneCamera(w/h);for(const side of [-1,1]){const l=q.fireworkLane(w,h,c.half,side),edge=w*.5+side*c.half*w*.5;if(l.visible){assert.ok(l.x-l.radius>=0&&l.x+l.radius<=w);assert.ok(side<0?l.x+l.radius<=edge:l.x-l.radius>=edge)}}}
for(let i=0;i<1040;i++){const p=q.festiveRibbonPoint(i,1040);assert.ok([...p.p,...p.c,p.s].every(Number.isFinite))}
console.log('PASS: five budgets, 600s analytic event schedule, 30 glass geometries, 12 side lanes, 1040 ribbon samples');
