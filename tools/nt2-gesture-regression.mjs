import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const f=new Function('const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;'+cut('function heartPathPoint(','let gestureHeartBatch')+cut('function strokeDistance(','function appendStroke(')+'return classifyStroke')();
const clocked=pts=>pts.map(([x,y],i)=>[x,y,22*i]);
const shape=(type,n=81,phase=0,dir=1,tilt=0,noise=0)=>clocked(Array.from({length:n},(_,i)=>{let t=(phase+dir*i/(n-1))*Math.PI*2,x,y;if(type==='heart'){x=16*Math.sin(t)**3*12;y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*12}else if(type==='circle'){x=175*Math.sin(t);y=175*Math.cos(t)}else if(type==='eight'){x=175*Math.sin(t);y=105*Math.sin(2*t)}else{x=175*Math.sign(Math.sin(t))*Math.sqrt(Math.abs(Math.sin(t)));y=175*Math.sign(Math.cos(t))*Math.sqrt(Math.abs(Math.cos(t)))};x+=noise*Math.sin(i*2.3);y+=noise*Math.cos(i*1.7);return [500+x*Math.cos(tilt)-y*Math.sin(tilt),500+x*Math.sin(tilt)+y*Math.cos(tilt)]}))
for(const phase of [0,.21,.5,.79])for(const dir of [1,-1])for(const tilt of [-.21,0,.21])assert.equal(f(shape('heart',81,phase,dir,tilt,4),1000,1100),'heart')
for(const type of ['circle','eight','square'])for(const phase of [0,.31,.63])assert.notEqual(f(shape(type,81,phase),1000,1100),'heart')
const hand=clocked([[500,375],[455,328],[395,305],[335,335],[305,395],[320,455],[350,500],[405,555],[455,600],[500,640],[545,598],[600,550],[650,495],[690,435],[690,380],[655,330],[600,308],[545,320],[500,375]]);
assert.equal(f(hand,1000,1100),'heart','hand drawn polygon');
assert.equal(f([[500,800,0],[510,620,100],[520,250,250]],1000,1100),'up-firework')
assert.equal(f([[100,500,0],[400,505,200]],1000,1100),'meteor')
assert.equal(f([[100,500,0],[110,510,700]],1000,1100),'none')
assert.equal(f([[100,500,0],[400,505,300],[100,500,700]],1000,1100),'none')
console.log('PASS: 24 perturbed hearts, freehand outline, 9 closed non-hearts and 4 swipe/drag controls');
