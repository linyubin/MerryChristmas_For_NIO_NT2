// Pure geometry regression with representative word bounds; actual SVG/browser pixels are a separate gate.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const js=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j)};
const q=new Function("const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};"+extract("function wordGeometry(","function initSignature(")+extract("function signatureLayout(","function reviewCamera(")+extract("function writingLayout(","function writingProgress(")+extract("const FLOOR_Y=","const END=")+extract("function sceneCamera(","let camAspect=")+extract("function dockVariant(","function wordGeometry(")+"return {wordGeometry,signatureLayout,morphWordRect,cameraForDock,writingLayout,sceneCamera,dockVariant}")();
const bounds=[{x:76,y:18,w:421,h:169},{x:70,y:185,w:612,h:152}],geo=q.wordGeometry(bounds);
assert.equal(q.dockVariant(true,'auto'),'square-center');assert.equal(q.dockVariant(false,'auto'),'wide-left');
for(const [w,h] of [[1000,1000],[1000,1100],[1440,900],[1920,1080],[390,844],[1920,540]])for(const variant of ['wide-left','square-center','square-left']){
 const from=q.writingLayout(w,h,w/h<1.28,0),to={...q.signatureLayout(w,h,variant,geo.width/geo.height),designWidth:geo.width};
 for(let i=0;i<=162;i++){const u=i/162,p=u*u*(3-2*u);for(const [k,b] of bounds.entries()){const r=q.morphWordRect(b,geo.targets[k],from,to,p);assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=w+1e-7&&r.y+r.h<=h+1e-7);assert.ok(Math.abs(r.w/r.h-b.w/b.h)<1e-8);if(i===0)assert.ok(Math.abs(r.x-(from.left+b.x*from.boxW/760))<1e-7);if(i===162)assert.ok(Math.abs(r.x-(to.x+geo.targets[k].x*to.width/geo.width))<1e-7)}}
 for(const extra of [0,52]){const c=q.cameraForDock(q.sceneCamera(w/h),w,h,variant,geo.width/geo.height,1,extra);if(variant!=='wide-left'){assert.ok((1-c.top)*h/2-to.y-to.height-extra>=Math.min(w,h)*.035-1e-8);assert.ok(c.bottom>=-.8000001)}}
}
console.log('PASS: 2934 continuous layout samples, original aspect ratios, square camera and greeting clearance');
