// Full production source, deterministic mocked DOM/Canvas/clock. Not browser/pixel QA.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
let now=0,queue=[],drawCalls=0;
const gradient={addColorStop(){}};
const noop=()=>{};
function context(){return new Proxy({}, {get(t,k){if(k in t)return t[k];if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>gradient;if(k==='measureText')return s=>({width:s.length*8});if(k==='drawImage')return (...args)=>{for(const v of args.slice(1))assert.ok(Number.isFinite(v),'nonfinite drawImage: '+v);drawCalls++};return noop}})}
const elements=new Map();
function element(tag='div'){
 const listener=new Map(),ctx=context();
 const node={tag,width:760,height:345,style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},value:'',hidden:false,textContent:'',addEventListener(type,fn){if(!listener.has(type))listener.set(type,[]);listener.get(type).push(fn)},emit(type,detail={}){for(const fn of listener.get(type)||[])fn({type,...detail})},setAttribute(){},append(){},remove(){},replaceWith(c){for(const [k,v] of elements)if(v===node)elements.set(k,c)},cloneNode(){return element(tag)},getContext(type){return type==='2d'?ctx:null},getTotalLength(){return 300},getPointAtLength(l){return {x:100+l*1.5,y:150+Math.sin(l/20)*20}},setPointerCapture(){}};
 return node
}
const document={body:element(),hidden:false,addEventListener(){},getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:tag=>element(tag),createElementNS:(_,tag)=>element(tag),querySelector:()=>null};
const sandbox={console,document,innerWidth:1000,innerHeight:1100,devicePixelRatio:1,location:{search:'?quality=safe&review=1',hash:''},navigator:{userAgent:'mock',maxTouchPoints:0},matchMedia:()=>({matches:false}),URLSearchParams,URL,performance:{now:()=>now},setTimeout:()=>0,clearTimeout(){},setInterval(){},clearInterval(){},requestAnimationFrame:f=>queue.push(f),addEventListener(){},getComputedStyle:()=>({backgroundImage:''})};
sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
function frame(ms=1000/60){now+=ms;const pending=queue;queue=[];for(const f of pending)f(now)}
const review=sandbox.NOEL_REVIEW;assert.ok(review);
for(const t of [0,1.25,2.5,4,5.8,7.3,8.8,10.8,13,16,17,18,19.5,22,25,26.3,28,29,30,7.3,22,30]){
 const previous=review.inspect().renderSerial;
 review.seek(t);frame();const st=review.inspect();assert.ok(st.renderSerial>previous);assert.equal(st.showTime,t);assert.ok(Object.values(st.festiveActual).reduce((a,b)=>a+b,0)<=260);if(t>=25)assert.equal(st.brushCursor,st.brushTotal)
}
const before=review.inspect().brushPainted;frame(100);assert.equal(review.inspect().brushPainted,before);
for(const t of [38,45,60,600]){review.setAmbient(t);frame();assert.equal(review.inspect().showTime,30)}
const promised=review.settle(17);await Promise.resolve();frame();frame();const settled=await promised;assert.equal(settled.showTime,17);assert.equal(settled.cue,'celebrate');
document.getElementById('replay').onclick();for(let i=0;i<1800;i++)frame(1000/60);
assert.ok(review.inspect().showTime>29.9);frame(100);assert.equal(review.inspect().showTime,30);assert.equal(review.inspect().events.length,3);assert.equal(review.inspect().frameIntervals.samples,360);
document.getElementById('pause').onclick();const st=review.inspect();frame(500);assert.equal(review.inspect().ambientTime,st.ambientTime);
document.getElementById('replay').onclick();assert.equal(review.inspect().showTime,0);assert.equal(review.inspect().events.length,0);assert.equal(review.inspect().gestureCount,0);
const stage=document.getElementById('stage'),base={pointerId:1,button:0,clientX:100,clientY:500};
const inspect=()=>review.inspect();
const replay=()=>document.getElementById('replay').onclick();
stage.emit('pointerdown',base);
stage.emit('pointercancel',base);
frame(700);
assert.equal(inspect().fireCount,0,'cancel must not fire');
assert.equal(inspect().pools.ripples,0,'cancel must not ripple');
stage.emit('pointerdown',base);
assert.equal(inspect().pools.ripples,0,'pointerdown must wait for classification');
stage.emit('pointerup',base);
assert.equal(inspect().fireCount,0,'tap must not fire');
assert.equal(inspect().pools.ripples,1,'tap must ripple once');
replay();
stage.emit('pointerdown',base);
frame(649);
assert.equal(inspect().fireCount,0,'hold may not fire early');
frame(1);
assert.equal(inspect().fireCount,1,'hold must fire at threshold');
frame(210);
stage.emit('pointerup',base);
assert.equal(inspect().fireCount,1,'hold fires exactly once');
assert.equal(inspect().pools.ripples,0,'hold must not ripple');
replay();
stage.emit('pointerdown',base);
now+=700;
stage.emit('pointerup',base);
assert.equal(inspect().fireCount,1,'release after stalled frame still recognizes a hold');
assert.equal(inspect().pools.ripples,0);
replay();
stage.emit('pointerdown',base);
stage.emit('pointermove',{...base,clientX:125});
frame(700);
stage.emit('pointermove',base);
stage.emit('pointerup',base);
assert.equal(inspect().fireCount,0,'drag must not fire');
assert.equal(inspect().pools.ripples,0,'drag back to origin must not become a tap');
replay();
stage.emit('pointerdown',base);
stage.emit('lostpointercapture',base);
frame(700);
assert.equal(inspect().fireCount,0,'lost capture must not fire');
assert.equal(inspect().pools.ripples,0,'lost capture must not ripple');
replay();
stage.emit('pointerdown',base);
frame(30);
stage.emit('pointermove',{...base,clientX:base.clientX+290});
stage.emit('pointerup',{...base,clientX:base.clientX+290});
assert.equal(inspect().gestureCount,1,'fast swipe triggers one meteor');
assert.equal(inspect().meteorCount,1,'fast swipe must create one meteor');
assert.equal(inspect().pools.ripples,0,'swipe must not launch a ripple');
assert.equal(inspect().fireCount,0,'swipe must not fire a long press');
replay();
const heart=Array.from({length:81},(_,i)=>{const t=i/80*Math.PI*2;return [500+16*Math.sin(t)**3*13,500-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*13]});
stage.emit('pointerdown',{...base,clientX:heart[0][0],clientY:heart[0][1]});
for(const [x,y] of heart.slice(1,-1)){frame(22);stage.emit('pointermove',{...base,clientX:x,clientY:y})}
assert.equal(inspect().gestureCount,0,'heart drawing cannot classify gesture mid-stroke');assert.equal(inspect().lastGesture,'none');
frame(22);stage.emit('pointerup',{...base,clientX:heart.at(-1)[0],clientY:heart.at(-1)[1]});
assert.equal(inspect().heartCount,1);assert.equal(inspect().lastGesture,'heart');assert.equal(inspect().fireCount,0);
frame(500);assert.equal(inspect().heartQueued,true);assert.equal(inspect().heartDrawn,0);frame(13000);frame(1200);assert.equal(inspect().heartMix,1);assert.equal(inspect().heartDrawn,2400);assert.equal(inspect().heartExtraParticles,0);frame(7000);assert.equal(inspect().heartDrawn,2400);frame(4000);assert.equal(inspect().heartDrawn,0);assert.equal(inspect().heartQueued,false);
replay();stage.emit('pointerdown',{...base,clientX:500,clientY:800});
frame(100);stage.emit('pointermove',{...base,clientX:502,clientY:650});
frame(100);stage.emit('pointerup',{...base,clientX:507,clientY:280});
assert.equal(inspect().swipeFireCount,1);assert.equal(inspect().meteorCount,1);assert.equal(inspect().fireCount,0);
frame(900);assert.equal(inspect().fireCount,1,'rocket bursts once at the endpoint');
frame(400);assert.equal(inspect().fireCount,1);assert.equal(inspect().pools.ripples,0);
console.log('PASS: 22 mock checkpoints, terminal cache/ambient, timeline, pause/replay and exclusive tap/hold/drag/cancel; draw calls='+drawCalls);
