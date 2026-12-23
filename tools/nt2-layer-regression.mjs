// Verify deterministic phase buckets, auto selection and layer budgets without browser/GPU.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/app.js',import.meta.url),'utf8');
const section=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const api=new Function(section('const profiles=','const params=')+section('const CUE=','const BUILD=')+
 "let active='nt2',gl={},W=1000,H=1100,gpu='SwiftShader',navigator={userAgent:'NIO NT2',maxTouchPoints:1},matchMedia=()=>({matches:true});"+
 section('const phaseIntervals=','function resetFrameStats(')+section('function cueAt(','const pointer=')+section('function detect(','function resize(')+
 'return {profiles,detect,addPhaseSample,phaseStats,resetPhaseStats,profile(p){active=p},device(ua,renderer){navigator.userAgent=ua;gpu=renderer}}')();
assert.equal(api.profiles.nt2.fps,30);
assert.ok(api.profiles.nt2.pixels<api.profiles.balanced.pixels);
assert.equal(api.detect(),'nt2');
api.device('desktop','SwiftShader');assert.equal(api.detect(),'car');
api.device('NIO','Adreno 640');assert.equal(api.detect(),'nt2');
api.device('Android generic','unidentified GPU');assert.equal(api.detect(),'nt2','near-square touch stays NT2');
for(let i=0;i<201;i++)api.addPhaseSample(i*33,4);
let g=api.phaseStats()['nt2:galaxy'];assert.equal(g.samples,180);assert.equal(g.p95Ms,33);
api.addPhaseSample(10000,13);api.addPhaseSample(10040,13);assert.equal(api.phaseStats()['nt2:decorate'].p95Ms,40);
api.profile('car');api.addPhaseSample(15000,13);api.addPhaseSample(15035,13);assert.equal(api.phaseStats()['car:decorate'].p95Ms,35);
api.resetPhaseStats();assert.deepEqual(api.phaseStats(),{});
console.log('PASS NT2 30 FPS, lower pixel budget, recognized profile, bounded separate phase/profile diagnostics');
