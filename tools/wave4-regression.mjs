// Execute the actual pure helpers extracted from canonical runtime, no DOM/GPU claims.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const extract=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const {drawDeadline,frameStats,addFrameSample,cueAt}=new Function(
 extract('const CUE=','const BUILD=')+
 extract('const frameIntervals=','function resetFrameStats')+
 extract('function addFrameSample','const pointer=')+
 'return {drawDeadline,frameStats,addFrameSample,cueAt}')();
for(const hz of [60,90,120])for(const fps of [24,30,45,60]){
 if(fps>hz)continue;
 let due=0,n=0;
 for(let i=0;i<hz*60;i++){const now=i*1000/hz;if(!due||now+1>=due){n++;due=drawDeadline(now,due,fps)}}
 assert.ok(Math.abs(n-fps*60)<=2,JSON.stringify({hz,fps,n}));
 console.log('cadence',hz,fps,n);
}
for(let i=0;i<1000;i++)addFrameSample(i*20);
assert.deepEqual(frameStats(),{samples:360,p50Ms:20,p95Ms:20,maxMs:20,basis:'draw-submit interval; excludes paused/review'});
for(const [time,cue] of [[0,'accretion'],[2.5,'galaxy'],[5.8,'tilt'],[8.8,'grow'],[11,'decorate'],[16,'celebrate'],[18,'gather'],[19.5,'write'],[25,'illuminate'],[26.3,'dock'],[29,'terminal-entry'],[30,'terminal']])assert.equal(cueAt(time),cue);
console.log('PASS: 12 cadence cases, bounded 360-frame window, all cue boundaries');
