'use strict';
const $=id=>document.getElementById(id),TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
let seed=924;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),R=(a,b)=>lerp(a,b,rnd()),G=()=>Math.sqrt(-2*Math.log(Math.max(1e-7,rnd())))*Math.cos(TAU*rnd()),pick=a=>a[Math.floor(rnd()*a.length)];
const profiles={high:{galaxy:48000,tree:34000,family:15000,stars:10000,rings:4200,fx:1900,pixels:3600000,dpr:1.85,fps:60},balanced:{galaxy:26000,tree:18000,family:8500,stars:5200,rings:2300,fx:960,pixels:1800000,dpr:1.35,fps:45},nt2:{galaxy:17500,tree:15800,family:1,stars:3000,rings:900,fx:640,pixels:1250000,dpr:1.12,fps:30},car:{galaxy:15000,tree:11000,family:4200,stars:2800,rings:1200,fx:560,pixels:1000000,dpr:1.12,fps:30},lite:{galaxy:7200,tree:5200,family:2800,stars:1500,rings:650,fx:320,pixels:650000,dpr:1,fps:24},safe:{galaxy:2400,tree:2400,family:1600,stars:520,rings:280,fx:220,pixels:650000,dpr:1,fps:24}};
const params=new URLSearchParams(location.search),frag=new URLSearchParams(location.hash.slice(1));let requested=profiles[params.get('quality')]?params.get('quality'):'auto',layout=['square','wide'].includes(params.get('layout'))?params.get('layout'):'auto',active='car',gl,ctx,prog,attrs,unis,renderer='unknown',gpu='unknown',glVersion='none',webglError='',canvas=$('stage'),overlay=$('effects'),ox=overlay.getContext('2d'),W=1,H=1,A=1,dpr=1,scale=3,square=true,clock=0,showTime=0,started=false,paused=false,finished=false,last=performance.now(),lastDraw=0,perfStart=last,perfFrames=0,fps=0,badWindows=0,beat=0,mode='wish',greeting={name:(frag.get('to')||'').slice(0,24),msg:(frag.get('message')||'').slice(0,100)};
const CUE=Object.freeze({formEnd:2.5,tiltStart:5.8,tiltEnd:8.8,treeEnd:13,decorStart:11,decorEnd:16,peak:17,gather:18,writeStart:19.5,writeEnd:25,dockStart:26.3,dockEnd:29,end:30});
const BUILD='2.1-beta1-w5c-r3-nt2-interactive-dev13';
const BACKGROUND_BLEED=.04;
const FLOOR_Y=-3.76, TREE_BASE_Y=-3.02, HOLD_MS=650, TAP_SLOP=14;
const END=CUE.end,WRITE_START=CUE.writeStart,WRITE_END=CUE.writeEnd,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('quality').value=requested;$('layout').value=layout;
// Frame timing uses completed draw submissions, not RAF callbacks. It is CPU-side,
 // not a GPU presentation timestamp. The window is bounded and excludes seek/pause.
const frameIntervals=new Float64Array(360);let frameCount=0,frameCursor=0,previousDraw=null,nextDraw=0,renderSerial=0,glErrors=0,lastGLError=null,contextLosses=0,glassContextLosses=0,reviewSeeking=false;
const phaseIntervals=new Map();let phasePrevious=null,phasePreviousKey=null,nt2Tier=0;
function resetPhaseStats(){phaseIntervals.clear();phasePrevious=phasePreviousKey=null}
function addPhaseSample(now,t){const key=active+":"+cueAt(t);if(key===phasePreviousKey&&phasePrevious!==null){let a=phaseIntervals.get(key);if(!a){a=[];phaseIntervals.set(key,a)}if(a.length>=180)a.shift();a.push(now-phasePrevious)}phasePrevious=now;phasePreviousKey=key}
function phaseStats(){return Object.fromEntries([...phaseIntervals].map(([key,values])=>{const a=values.slice().sort((x,y)=>x-y),q=p=>Math.round(a[Math.ceil(a.length*p)-1]*100)/100;return [key,{samples:a.length,p50Ms:q(.5),p95Ms:q(.95),maxMs:q(1)}]}))}
function resetFrameStats(){phasePrevious=phasePreviousKey=null;frameCount=frameCursor=0;previousDraw=null;nextDraw=0;perfFrames=0;perfStart=performance.now();fps=0}
function addFrameSample(now){if(previousDraw!==null){frameIntervals[frameCursor]=now-previousDraw;frameCursor=(frameCursor+1)%frameIntervals.length;frameCount=Math.min(frameCount+1,frameIntervals.length)}previousDraw=now}
function frameStats(){const data=Array.from(frameIntervals.slice(0,frameCount)).sort((a,b)=>a-b),at=q=>data.length?Math.round(data[Math.ceil(q*data.length)-1]*100)/100:null;return {samples:frameCount,p50Ms:at(.5),p95Ms:at(.95),maxMs:at(1),basis:'draw-submit interval; excludes paused/review'}}
function drawDeadline(now,due,target){const step=1000/target;if(!due)return now+step;return now-due>=step?now+step:due+step}
function cueAt(t){return t>=CUE.end?'terminal':t>=CUE.dockEnd?'terminal-entry':t>=CUE.dockStart?'dock':t>=CUE.writeEnd?'illuminate':t>=CUE.writeStart?'write':t>=CUE.gather?'gather':t>=16?'celebrate':t>=CUE.decorStart?'decorate':t>=CUE.tiltEnd?'grow':t>=CUE.tiltStart?'tilt':t>=CUE.formEnd?'galaxy':'accretion'}
const pointer={id:null,down:false,x:0,y:0,sx:0,sy:0,start:0,held:false,dragged:false,fired:false,force:0,history:[],stroke:[]};let gestureCount=0,meteorCount=0,fireCount=0,heartCount=0,swipeFireCount=0,lastGesture='none',heartAt=null,rocketBoomAt=null,comets=[],sparks=[],snow=[],ripples=[],ornaments=[],events=new Set(),toastTimer;
// A clip-space camera transform shared by GPU, Canvas, and scene overlays.
const viewZoom={scale:1,x:0,y:0},frameZoom={scale:1,x:0,y:0};
const contacts=new Map();let multiTouch=false,pinch=null,zoomCount=0;
function zoomCamera(base,ratio,from,to){
 const z=clamp(base.scale*ratio,1,2.2),q=z/base.scale,limit=z-1;
 return {scale:z,x:clamp(to[0]-(from[0]-base.x)*q,-limit,limit),y:clamp(to[1]-(from[1]-base.y)*q,-limit,limit)};
}
function updateZoomControl(){const el=$('resetZoom');if(el){el.hidden=viewZoom.scale<1.001;el.textContent='↙ '+viewZoom.scale.toFixed(1)+'×'}}
function resetView(){Object.assign(viewZoom,{scale:1,x:0,y:0});updateZoomControl();nt2LastLayer=-Infinity}
function applyFrameZoom(focus){const k=1-focus;frameZoom.scale=lerp(1,viewZoom.scale,k);frameZoom.x=viewZoom.x*k;frameZoom.y=viewZoom.y*k}
function zoomClip(x,y){return [x*frameZoom.scale+frameZoom.x,y*frameZoom.scale+frameZoom.y]}
function zoomScreen(x,y,w=W,h=H){const v=zoomClip(x/w*2-1,1-y/h*2);return [(v[0]+1)*w/2,(1-v[1])*h/2]}
const RIPPLE_LIMIT=3, rippleField=new Float32Array(RIPPLE_LIMIT*4), warpedPoint=[0,0];
let rippleWidth=0;
const VS=`attribute vec3 a_pos,a_alt,a_color;attribute vec2 a_meta;uniform float u_time,u_angle,u_aspect,u_scale,u_dpr,u_beat,u_kind,u_force,u_alpha,u_morph,u_size,u_tilt,u_flat;uniform mediump float u_depthPass;uniform vec2 u_offset,u_pointer;uniform vec4 u_waves[3];uniform float u_waveWidth,u_spiral,u_giftMotion,u_heartPulse,u_heartCount;uniform vec3 u_heartTint;uniform vec4 u_heartGroups[8];uniform vec3 u_heartColors[8];varying mediump vec3 v_color;varying mediump float v_alpha;varying mediump vec3 v_ray;
vec2 waveShift(vec2 p,vec4 w){
 if(w.w==0.)return vec2(0.);
 vec2 d=p-w.xy;
 float r=length(d),side=(w.z-r)/u_waveWidth,envelope=max(0.,1.-abs(side));
 return d*(w.w*6.75*side*envelope*envelope/max(r,.001));
}
vec4 heartGroup(float g){if(g<1.5)return u_heartGroups[0];if(g<2.5)return u_heartGroups[1];if(g<3.5)return u_heartGroups[2];if(g<4.5)return u_heartGroups[3];if(g<5.5)return u_heartGroups[4];if(g<6.5)return u_heartGroups[5];if(g<7.5)return u_heartGroups[6];return u_heartGroups[7];}
vec3 heartColor(float g){if(g<.5)return u_heartTint;if(g<1.5)return u_heartColors[0];if(g<2.5)return u_heartColors[1];if(g<3.5)return u_heartColors[2];if(g<4.5)return u_heartColors[3];if(g<5.5)return u_heartColors[4];if(g<6.5)return u_heartColors[5];if(g<7.5)return u_heartColors[6];return u_heartColors[7];}
void main(){
 v_ray=vec3(0.);
 if(u_kind>7.5){
  float elapsed=u_angle-a_pos.z,rad=.035+max(0.,elapsed)*a_alt.x;
  vec2 clip=vec2(a_pos.x/u_aspect,a_pos.y)*rad*u_scale+u_offset;
  float envelope=smoothstep(0.,.19,elapsed)*(1.-smoothstep(1.12,1.80,rad));
  gl_Position=vec4(clip,0.89,1.);
  float streak=a_alt.y;
  gl_PointSize=clamp(a_meta.x*u_dpr*u_size*(streak>.5?4.2:1.35),1.25,17.);
  v_ray=vec3(a_pos.x,-a_pos.y,streak);v_alpha=u_alpha*envelope;v_color=a_color;return;
 }
 float morph=u_morph;float heartGroupID=0.;float reveal=1.,angle=u_angle;
 if(u_kind< -1.5){
  float h=clamp((a_alt.y+3.02)/6.02,0.,1.);
  morph=smoothstep(h*.44,h*.44+.56,u_morph);
  reveal=smoothstep(0.,.34,morph);
  angle-=u_spiral*(1.-morph)*(6.55+2.5*h);
 }
 vec3 p=mix(a_pos,a_alt,morph);float c=cos(angle),s=sin(angle);if(u_kind>5.5){
  vec3 from=a_pos,to=a_alt;from.xz=mat2(c,-s,s,c)*from.xz;float cc=cos(u_tilt),ss=sin(u_tilt);
  if(u_kind<6.5){float ca=cos(u_flat),sa=sin(u_flat);to.xy=mat2(ca,sa,-sa,ca)*to.xy;to.yz=mat2(cc,ss,-ss,cc)*to.yz;}else{float side=sign(to.x),ca=cos(u_flat),sa=sin(u_flat);to.x-=side*.12;to.xz=mat2(cc,-side*ss,side*ss,cc)*to.xz;to.xy=mat2(ca,side*sa,-side*sa,ca)*to.xy;to.x+=side*.12;}
  p=mix(from,to,morph);
 }else if(u_kind>4.5){
  vec3 from=a_pos,to=a_alt;from.xz=mat2(c,-s,s,c)*from.xz;
  from.y+=sin(u_time*1.2+a_meta.y*51.)*.008;
  heartGroupID=floor((a_alt.z+2.5)/5.);to.z-=heartGroupID*5.;if(heartGroupID>.5)heartGroupID=1.+mod(heartGroupID-1.,max(1.,u_heartCount));
  if(heartGroupID<.5){to*=u_heartPulse;float hc=cos(u_tilt),hs=sin(u_tilt);to.xz=mat2(hc,-hs,hs,hc)*to.xz;}
  else{vec4 f=heartGroup(heartGroupID);to*=f.z;float hc=cos(f.w),hs=sin(f.w);to.xz=mat2(hc,-hs,hs,hc)*to.xz;to.xy+=f.xy;}
  p=mix(from,to,morph);
 }else if(u_kind>2.5&&u_kind<3.5){p.xy=mat2(c,s,-s,c)*p.xy;float ct=cos(u_tilt),st=sin(u_tilt);p.yz=mat2(ct,st,-st,ct)*p.yz;p.xz*=mix(1.,.72,u_flat);p.y+=${FLOOR_Y}*u_flat;}else if(u_kind<.5){p.xz=mat2(c,-s,s,c)*p.xz;p.y+=sin(u_time*1.2+a_meta.y*51.)*.008*(1.-u_depthPass);}else if(u_kind<1.5){p.x+=sin(u_time*.13+a_meta.y*33.)*.12;p.y+=cos(u_time*.1+a_meta.y*27.)*.07;}float dep=max(4.,11.5-p.z);vec2 clip=vec2(p.x*u_scale/dep/u_aspect,p.y*u_scale/dep)+u_offset;if(u_kind>3.5&&u_kind<4.5&&u_giftMotion>0.){
  float phase=a_meta.y*6.2831853,speed=.51+.23*a_meta.y;
  clip+=u_giftMotion*vec2((.70*sin(u_time*speed+phase)+.30*sin(u_time*speed*1.53-phase))/u_aspect,
       .72*sin(u_time*speed*.84+phase*1.71)+.28*cos(u_time*speed*1.38-phase));
 }
 vec2 v=(u_pointer-clip)*vec2(u_aspect,1.);float f=exp(-dot(v,v)*23.)*u_force;clip+=vec2(v.x/u_aspect,v.y)*f*.34;
 if(u_waveWidth>0.){
  vec2 pos=clip*vec2(u_aspect,1.);
  vec2 shift=waveShift(pos,u_waves[0])+waveShift(pos,u_waves[1])+waveShift(pos,u_waves[2]);
  clip+=vec2(shift.x/u_aspect,shift.y);
 }
 gl_Position=vec4(clip*dep,(44./36.)*dep-320./36.,dep);float tw=.83+.17*sin(u_time*(1.+a_meta.y*2.)+a_meta.y*67.);gl_PointSize=clamp(a_meta.x*u_dpr*u_size*(11.5/dep)*(1.18+u_beat*.13),.9,36.);float facing=u_kind<-.5&&u_kind> -1.5?mix(.17,1.,smoothstep(-.22,.28,p.z)):1.;float flow=(u_kind< -1.1&&u_kind> -1.4)?mix(.38,1.,.5+.5*sin(p.y*4.2-u_time*2.7)):1.;v_alpha=u_alpha*tw*facing*reveal*flow;v_color=a_color*(u_kind<.5?mix(.74,1.,smoothstep(-2.8,2.8,p.z)):1.);if(u_kind>5.5){float f=fract(a_meta.y*7.31),r=length(a_alt.xy);vec3 tint;if(u_kind<6.5){tint=r<1.05?vec3(1.,.88,.52):r<2.05?vec3(1.,.69,.29):r<2.85?vec3(.72,.35,1.):vec3(.42,.60,1.);float shine=pow(.5+.5*sin(atan(a_alt.y,a_alt.x)*2.+u_flat*2.),5.);tint=mix(tint,vec3(1.,.94,.75),.57*shine+.16*f);}else{tint=mix(vec3(.72,.44,1.),vec3(1.,.94,.72),smoothstep(.10,.64,f));}v_color=mix(a_color,tint*(.82+.18*smoothstep(-1.4,1.4,p.z)),morph);}else if(u_kind>4.5){float light=smoothstep(-1.5,1.5,p.z);vec3 tint=heartColor(heartGroupID);vec3 rose=mix(tint*.67,mix(tint,vec3(1.,.94,.98),.38),light);if(heartGroupID>.5)rose=mix(tint*.80,vec3(1.,.96,.98),.14+light*.20);v_color=mix(a_color*mix(.74,1.,smoothstep(-2.8,2.8,p.z)),rose,morph);}}`;
const FS=`precision mediump float;varying mediump vec3 v_color;varying mediump float v_alpha;varying mediump vec3 v_ray;uniform mediump float u_depthPass;void main(){if(u_depthPass>.5){gl_FragColor=vec4(0.);return;}if(v_ray.z>.5){
 vec2 q=(gl_PointCoord-.5)*2.;float along=dot(q,v_ray.xy),across=dot(q,vec2(-v_ray.y,v_ray.x));
 float a=(.85*exp(-across*across*94.)+.3*exp(-across*across*14.))*(1.-smoothstep(.15,1.,abs(along)));
 gl_FragColor=vec4(v_color,a*v_alpha);return;}float r=length(gl_PointCoord-.5)*2.;float a=(.86*exp(-r*r*7.5)+.27*exp(-r*r*2.6))*(1.-smoothstep(.76,1.,r));gl_FragColor=vec4(v_color,a*v_alpha);}`;
function shader(type,src){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
function initGL(){gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:true,premultipliedAlpha:true,powerPreference:requested==='high'?'high-performance':'low-power'});if(!gl)throw Error('WebGL unavailable');let ext=gl.getExtension('WEBGL_debug_renderer_info');gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);glVersion=gl.getParameter(gl.VERSION);prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);attrs=['a_pos','a_alt','a_color','a_meta'].map(n=>gl.getAttribLocation(prog,n));unis={};for(let k of ['time','angle','aspect','scale','dpr','beat','kind','force','alpha','morph','size','tilt','flat','depthPass','offset','pointer','waveWidth','spiral','giftMotion'])unis[k]=gl.getUniformLocation(prog,'u_'+k);unis.waves=gl.getUniformLocation(prog,'u_waves[0]');unis.heartPulse=gl.getUniformLocation(prog,'u_heartPulse');unis.heartCount=gl.getUniformLocation(prog,'u_heartCount');unis.heartTint=gl.getUniformLocation(prog,'u_heartTint');unis.heartGroups=gl.getUniformLocation(prog,'u_heartGroups[0]');unis.heartColors=gl.getUniformLocation(prog,'u_heartColors[0]');gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.uniform1f(unis.depthPass,0);renderer='WebGL 1';}
function fallback(reason){webglError=reason;gl=null;resetFrameStats();clearPointer();occlusionProxy=null;occlusionMode='attenuation';const c=canvas.cloneNode();canvas.replaceWith(c);canvas=c;ctx=canvas.getContext('2d');renderer='Canvas 2D';active='safe';sparks.length=Math.min(sparks.length,profiles.safe.fx);$('quality').value='safe';bindPointer();resize();if(requested!=='safe')toast('WebGL 初始化失败，实际运行：Canvas 兼容模式')}
function detect(){
 if(!gl)return 'safe';
 const ua=navigator.userAgent||'',vw=typeof document==='undefined'?W:(document.documentElement?.clientWidth||W),vh=typeof document==='undefined'?H:(document.documentElement?.clientHeight||H),near=vw/vh>.72&&vw/vh<1.30,touch=navigator.maxTouchPoints>0,coarse=matchMedia('(pointer: coarse)').matches;
 if(/NIO|Banyan|Automotive|SA8155|Adreno\s*\(?6[34]0/i.test(ua+' '+gpu))return 'nt2';
 if(near&&(touch||coarse)&&/Android|Mobile/i.test(ua))return 'nt2';
 if(/SwiftShader|llvmpipe|software/i.test(gpu))return 'car';
 if(near)return 'nt2';
 if(/Mobile|iPhone|iPad|Android/i.test(ua)||coarse)return 'balanced';
 return 'high';
}
function resize(){const nw=Math.max(1,document.documentElement?.clientWidth||innerWidth),nh=Math.max(1,document.documentElement?.clientHeight||innerHeight);if(nw!==W||nh!==H)clearPointer();W=nw;H=nh;A=W/H;square=layout==='square'||layout==='auto'&&A<1.28;document.body.classList.toggle('square',square);let p=profiles[active];dpr=Math.min(devicePixelRatio||1,p.dpr,Math.sqrt(p.pixels*(active==='nt2'?[1,.84,.65][nt2Tier]:1)/(W*H)));canvas.width=Math.max(1,Math.round(W*dpr));canvas.height=Math.max(1,Math.round(H*dpr));overlay.width=canvas.width;overlay.height=canvas.height;if(gl)gl.viewport(0,0,canvas.width,canvas.height);scale=Math.min(3.05,A*3.65);initSnow();initGiftGeometry();resizeNt2Layer();updateDiag()}
function applyProfile(q){requested=q;if(q==='safe'&&gl)fallback('manual compatibility mode');active=gl?(q==='auto'?detect():q):'safe';badWindows=0;nt2Tier=0;resetFrameStats();sparks.length=Math.min(sparks.length,profiles[active].fx);resize();if(visualWarmupDone)prepareVisualResources()}
function batch(n){return {n,pos:new Float32Array(n*3),alt:new Float32Array(n*3),color:new Float32Array(n*3),meta:new Float32Array(n*2),buffers:null,sprites:[]}}
function set(b,i,p,c,s,alt=p){b.pos.set(p,i*3);b.alt.set(alt,i*3);b.color.set(c,i*3);b.meta.set([s,rnd()],i*2)}
function upload(b){if(!gl)return;if(!b.buffers)b.buffers=Array.from({length:4},()=>gl.createBuffer());[b.pos,b.alt,b.color,b.meta].forEach((v,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b.buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW)})}
const GALAXY_LAYERS=Object.freeze([{name:'core',weight:.14,size:1.20},{name:'arms',weight:.62,size:1.12},{name:'dust',weight:.20,size:1.02},{name:'sparks',weight:.04,size:1.28}]);
const galaxyLayers=GALAXY_LAYERS.map(l=>batch(Math.ceil(48000*l.weight))),tree=batch(42000),trunk=batch(440),family=batch(1),stars=batch(11000),rings=batch(4200),heart=batch(1),decor=batch(18*108),crown=batch(840),festiveRibbon=batch(1040);
// Celestial Christmas: muted blue and champagne gold.
const GOLD=[[.91,.64,.34],[1,.82,.54],[1,.94,.76],[.72,.44,.20]];
const BLUE=[[.36,.50,.80],[.45,.64,.88],[.57,.53,.81],[.76,.82,.92]];
function galaxyBudget(n){
 const counts=GALAXY_LAYERS.map(l=>Math.floor(n*l.weight));counts[1]+=n-counts.reduce((a,b)=>a+b,0);return counts;
}
function rampIntegral(t,start,end){
 const u=clamp((t-start)/(end-start),0,1);return (end-start)*(u*u*u-.5*u*u*u*u)+Math.max(0,t-end);
}
function galaxyState(t,ambientTime=t,still=false){
 const elapsed=Math.max(0,ambientTime),form=ease(t/CUE.formEnd),flat=ease((t-CUE.tiltStart)/(CUE.tiltEnd-CUE.tiltStart));
 const phase=.18+.36*elapsed+(.09-.36)*rampIntegral(elapsed,CUE.tiltStart,CUE.tiltEnd);
 const differential=.12*(elapsed-rampIntegral(elapsed,CUE.tiltStart,CUE.tiltEnd))+.025*rampIntegral(elapsed,CUE.tiltStart,CUE.tiltEnd);
 const pulse=still?0:Math.exp(-Math.pow((t-3.5)/.48,2))*ease(t/2.5);
 return {form,flat,phase:still?.18:phase,tilt:lerp(.14,1.45,flat),layerPhases:still?[.18,.18,.18,.18]:[phase+differential,phase,phase-differential*.65,phase+differential*.20],pulse};
}
function galaxyPoint(layer){
 let r,a,z,col,s;const arm=Math.floor(rnd()*4),armAngle=r=>arm*TAU/4+Math.log(Math.max(.32,r)/.52)/.58;
 if(layer===0){r=clamp(Math.abs(G())*.37,.015,1.20);a=rnd()*TAU;z=clamp(G()*.115,-.35,.35);col=pick([[1,.86,.61],[1,.96,.82],[.86,.80,1]]);s=R(.95,2.45)}
 else if(layer===1){r=.43+Math.pow(rnd(),.83)*4.08;a=armAngle(r)+clamp(G()*(.034+.025*r),-.39,.39);z=clamp(G()*(.045+.014*r),-.27,.27);col=pick([[.42,.61,1],[.69,.78,1],[.70,.58,.96],[.91,.81,.97]]);s=R(.85,2.1)}
 else if(layer===2){r=.45+Math.sqrt(rnd())*4.05;a=rnd()<.55?armAngle(r)+G()*.36:rnd()*TAU;z=clamp(G()*.13,-.38,.38);col=pick([[.22,.33,.65],[.35,.40,.72],[.45,.31,.65]]);s=R(.75,1.65)}
 else{r=.45+Math.pow(rnd(),.9)*4.05;a=armAngle(r)+G()*.14;z=clamp(G()*.085,-.28,.28);col=pick([[.86,.94,1],[1,.86,.63],[.80,.73,1]]);s=R(1.65,3.35)}
 const p=[r*Math.cos(a),r*Math.sin(a),z],startR=Math.min(4.7,r+R(.35,1.25)),startA=a-R(.45,1.1);
 return {p,start:[startR*Math.cos(startA),startR*Math.sin(startA),clamp(z+G()*.10,-.48,.48)],c:col.map(v=>v*R(.82,1)),s};
}
function galaxyCamera(g,aspect,treeCamera){return {sc:lerp(2.03*Math.min(1,aspect),treeCamera.sc,g.flat),y:lerp(-.10,treeCamera.y,g.flat)}}
function galaxyCoreScreen(g,cam,w,h){return zoomScreen(w*.5,(1-cam.y-FLOOR_Y*g.flat*cam.sc/11.5)*h*.5,w,h)}
function drawGalaxy(g,cam,p,focus=0,retain=1){
 const counts=galaxyBudget(p.galaxy),baseSize=({high:1.25,balanced:1.4,nt2:1.33,car:1.40,lite:1.85,safe:2.2})[active],open=[.94,.90,.34,.95],floor=[.11,.41,.14,.26];
 for(let i=0;i<4;i++){const intensity=lerp(open[i],floor[i],g.flat)*lerp(i===0?.55:.10,1,g.form);
 draw(galaxyLayers[i],Math.floor(counts[i]*lerp(1,.30,focus)*retain),{kind:3,angle:g.layerPhases[i],tilt:g.tilt,sc:cam.sc,y:cam.y,alpha:intensity*(1-.90*focus),size:baseSize*GALAXY_LAYERS[i].size,m:g.form,flat:g.flat})}
}
// NT2: precompute soft dust once; compose at bounded low resolution behind live particles.
const nt2Layer=$('nt2Layer'),nt2Ctx=nt2Layer.getContext('2d');
let dustAtlas=null,treeAtlas=null,glowAtlas=null,galaxyGlowAtlas=null,snowAtlas=null,nt2GlassCache=null,nt2LayerSerial=0,nt2LastLayer=-Infinity,nt2LastLayerKey='';
function resizeNt2Layer(){
 const enabled=active==='nt2'&&!!gl;nt2Layer.hidden=!enabled;
 if(!enabled)return;
 const max=[460,340,260][nt2Tier],k=Math.min(1,max/Math.max(W,H));
 nt2Layer.width=Math.max(1,Math.round(W*k));nt2Layer.height=Math.max(1,Math.round(H*k));nt2GlassCache=null;nt2LastLayer=-Infinity;
}
function nt2DustAtlas(){
 if(dustAtlas)return dustAtlas;
 const c=document.createElement('canvas');c.width=c.height=384;
 const x=c.getContext('2d'),saved=seed;seed=74231;
 try{
  x.globalCompositeOperation='lighter';
  for(let i=0;i<6800;i++){
   const q=galaxyPoint(i%5===0?0:i%3===0?2:1),px=192+q.p[0]*36,py=192-q.p[1]*36,r=i%7===0?2.2:.55+q.s*.32;
   const [rr,gg,bb]=q.c.map(v=>Math.round(v*255));x.fillStyle='rgba('+rr+','+gg+','+bb+','+(i%7===0?.036:.13)+')';
   x.beginPath();x.arc(px,py,r,0,TAU);x.fill();
  }
 }finally{seed=saved}
 dustAtlas=c;return c;
}
// Dense, soft interior needles are rasterized once. Live 3D particles retain
// silhouette, parallax, spin and gesture motion; the static grain is strictly low-frequency.
function nt2TreeAtlas(){
 if(treeAtlas)return treeAtlas;
 const c=document.createElement('canvas');c.width=320;c.height=400;
 const x=c.getContext('2d'),saved=seed;seed=47281;
 try{x.globalCompositeOperation='lighter';
  for(let i=0;i<9600;i++){
   const h=Math.pow(rnd(),1.24),a=rnd()*TAU,r=branchRadius(h,a)*Math.sqrt(rnd())*.91;
   const px=160+Math.cos(a)*r*49,py=16+(1-h)*366,v=R(.10,.23),sz=R(.45,1.26);
   x.fillStyle=i%5===0?'rgba(115,215,159,'+v+')':'rgba(255,206,116,'+v+')';x.beginPath();x.arc(px,py,sz,0,TAU);x.fill();
  }
 }finally{seed=saved}treeAtlas=c;return c;
}
function nt2GlowAtlas(){
 if(glowAtlas)return glowAtlas;
 const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),g=x.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'rgba(255,255,236,1)');g.addColorStop(.14,'rgba(255,218,135,.9)');g.addColorStop(.42,'rgba(255,151,55,.27)');g.addColorStop(1,'rgba(255,110,22,0)');x.fillStyle=g;x.fillRect(0,0,96,96);glowAtlas=c;return c;
}
function renderNt2Layer(g,gcam,cam,angle,treeIn,treeAlpha,heartFocus=0){
 if(active!=='nt2'||!gl)return;
 const key=String(heartFocus>0)+':'+cueAt(showTime)+':'+frameZoom.scale.toFixed(3)+':'+frameZoom.x.toFixed(3)+':'+frameZoom.y.toFixed(3);if(!reviewSeeking&&key===nt2LastLayerKey&&clock-nt2LastLayer<([.080,.12,.15][nt2Tier]))return;nt2LastLayer=clock;nt2LastLayerKey=key;
 const x=nt2Ctx;x.setTransform(nt2Layer.width/W,0,0,nt2Layer.height/H,0,0);
 x.clearRect(0,0,W,H);
 const [cx,cy]=galaxyCoreScreen(g,gcam,W,H),r=5.33*gcam.sc*H/(2*11.5)*frameZoom.scale,rs=r*lerp(1,.72,g.flat);
 x.save();x.translate(cx,cy);x.scale(rs,Math.max(r*.09,r*Math.cos(g.tilt)));x.rotate(-g.layerPhases[1]);x.globalAlpha=lerp(.77,.38,g.flat)*g.form*(1-.85*heartFocus);x.drawImage(nt2DustAtlas(),-1,-1,2,2);x.restore();
 // Translucent projected branch ribbons follow the same 3D fir radius, camera and rotation.
 // Only reveal after the spiral reaches each tier. Real edge particles/ornaments stay foreground.
 if(treeAlpha>.003){
  const top=projectPoint([0,3,0],0,cam.sc,0,cam.y),base=projectPoint([0,TREE_BASE_Y,0],0,cam.sc,0,cam.y),h=base[1]-top[1],w=cam.sc*H/11.5*3.266*frameZoom.scale,dy=h/366*16,fullH=h*400/366;
  const reveal=ease((treeIn-.48)/.52);if(reveal>.003){x.save();x.beginPath();x.rect(top[0]-w*.7,base[1]-h*reveal,w*1.4,h*reveal+dy);x.clip();x.globalAlpha=treeAlpha*.85*reveal;x.drawImage(nt2TreeAtlas(),top[0]-w/2+Math.sin(angle)*w*.012,top[1]-dy,w,fullH);x.restore()}
  for(let j=0;j<9;j++){
   const h=j/9,local=ease((treeIn-h*.44)/.56),a=treeAlpha*ease((local-.60)/.40);if(a<.003)continue;
   const top=h+.92/9,pts=[];const N=12;
   for(let k=0;k<=N;k++){const th=k*TAU/N,rr=branchRadius(h+.016,th)*.94;pts.push(projectPoint([rr*Math.cos(th),TREE_BASE_Y+(h+.016)*6.02,rr*Math.sin(th)],angle,cam.sc,0,cam.y))}
   for(let k=N;k>=0;k--){const th=k*TAU/N,rr=branchRadius(top,th)*.75;pts.push(projectPoint([rr*Math.cos(th),TREE_BASE_Y+top*6.02,rr*Math.sin(th)],angle,cam.sc,0,cam.y))}
   x.beginPath();x.moveTo(...pts[0]);for(const pt of pts.slice(1))x.lineTo(...pt);x.closePath();const ys=pts.map(p=>p[1]),y0=Math.min(...ys),y1=Math.max(...ys);
   const grad=x.createLinearGradient(0,y0,0,Math.max(y0+.1,y1));grad.addColorStop(0,'rgba(12,54,41,0)');grad.addColorStop(.55,'rgba(49,101,72,'+(.12*a)+')');grad.addColorStop(.86,'rgba(111,95,55,'+(.085*a)+')');grad.addColorStop(1,'rgba(45,49,30,0)');x.fillStyle=grad;x.fill();
  }
 }
 nt2LayerSerial++;
}
function nt2LayerInfo(){return {enabled:active==='nt2'&&!!gl,tier:nt2Tier,render:nt2Layer.width+'x'+nt2Layer.height,serial:nt2LayerSerial,dustAtlas:!!dustAtlas,phase:'galaxy arms',tree:'projected 9 translucent branch tiers + cached needle grain'};}

function drawGalaxyAtmosphere(g,cam,t){
 if(g.form<.001)return;
 const [x,y]=galaxyCoreScreen(g,cam,W,H),r=Math.min(W,H)*lerp(.18,.095,g.flat)*frameZoom.scale,a=lerp(.64,.11,g.flat)*g.form;
 ox.save();ox.translate(x,y);ox.scale(1,lerp(1,.29,g.flat));
 if(active==='nt2'){if(!galaxyGlowAtlas){galaxyGlowAtlas=document.createElement('canvas');galaxyGlowAtlas.width=galaxyGlowAtlas.height=96;const c=galaxyGlowAtlas.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,'rgba(255,250,230,1)');g.addColorStop(.1,'rgba(250,224,173,.65)');g.addColorStop(.34,'rgba(145,171,255,.29)');g.addColorStop(1,'rgba(65,96,195,0)');c.fillStyle=g;c.fillRect(0,0,96,96)}const rr=r*(1+.32*g.pulse);ox.globalAlpha=a;ox.drawImage(galaxyGlowAtlas,-rr,-rr,rr*2,rr*2);ox.restore();return}
 const halo=ox.createRadialGradient(0,0,0,0,0,r*(1+.32*g.pulse));
 halo.addColorStop(0,'rgba(255,244,210,'+(a*(.78+.22*g.pulse))+')');halo.addColorStop(.10,'rgba(249,211,146,'+(a*.44)+')');halo.addColorStop(.34,'rgba(147,158,255,'+(a*.20)+')');halo.addColorStop(1,'rgba(65,96,195,0)');
 ox.fillStyle=halo;ox.fillRect(-r*1.4,-r*1.4,r*2.8,r*2.8);
 if(t>=3.15&&t<4.6&&!reduced){const q=clamp((t-3.15)/1.45,0,1);ox.beginPath();ox.arc(0,0,r*(.28+1.9*q),0,TAU);ox.strokeStyle='rgba(191,213,255,'+(.25*Math.sin(Math.PI*q))+')';ox.lineWidth=1.2;ox.stroke()}
 ox.restore();
}

function branchRadius(h,a){
 const u=clamp(h,0,1),tier=(u*9)%1;
 return (2.62*(1-u)+.035)*(.53+.47*Math.pow(1-tier,.72))*(.87+.13*Math.cos(a*(u>.66?7:11)+Math.floor(u*9)*1.2));
}
function treePoint(){
 const t=rnd(),h=Math.pow(rnd(),1.46),a=rnd()*TAU,edge=t<.64,interior=t>=.64&&t<.94,base=branchRadius(h,a);
 const r=base*(edge?R(.79,1.055):interior?Math.sqrt(rnd())*.82:R(.95,1.08)),balance=lerp(1,.67,Math.pow(h,2.2));
 const light=(edge?R(.73,1):interior?R(.34,.60):R(.91,1))*balance;
 const palette=edge?[[1,.76,.38],[1,.86,.56],[.98,.69,.30],[1,.93,.73]]:interior?[[.63,.46,.24],[.80,.62,.36],[.95,.73,.41]]:[[1,.96,.79],[1,.83,.49]];
 return {p:[Math.cos(a)*r,-3.02+h*6.02,Math.sin(a)*r],c:pick(palette).map(v=>v*light),s:edge?R(1.12,2.55):interior?R(.80,1.75):R(1.35,2.7)};
}

let enhancedTree=null;
function nt2TreeBatch(){
 if(enhancedTree)return enhancedTree;
 const b=batch(profiles.nt2.tree),save=seed;seed=11829;
 try{for(let i=0;i<b.n;i++){
  const h=i%5===0?rnd():Math.pow(rnd(),1.25),a=rnd()*TAU,edge=i%5!==0;
  const radius=branchRadius(h,a)*(edge?R(.84,1.06):Math.sqrt(rnd())*.88);
  const highlight=i%19===0,green=i%4===0;
  const col=highlight?[1,.96,.79]:green?pick([[.32,.83,.58],[.38,.71,.56],[.45,.83,.68]]):pick([[1,.80,.40],[1,.91,.60],[.91,.70,.36],[1,.96,.75]]);
  const lum=edge?R(.78,1):R(.38,.58),p=[Math.cos(a)*radius,TREE_BASE_Y+h*6.02,Math.sin(a)*radius];
  const spin=a+R(-.28,.28),arm=Math.cos(spin*2+p[1]*.66),r=3.52+.72*arm+R(-.52,.52);
  set(b,i,[Math.cos(spin)*r,FLOOR_Y+R(.05,.39)+(.5+.5*arm)*.33,Math.sin(spin)*r],col.map(v=>v*lum),highlight?R(2.0,2.85):edge?R(1.14,2.08):R(.8,1.5),p);
 }}finally{seed=save}
 upload(b);enhancedTree=b;return b;
}
function crownPoint(){
 const k=Math.floor(rnd()*10),a0=Math.PI/2+k*Math.PI/5,a1=a0+Math.PI/5,r0=k%2?.20:.48,r1=k%2?.48:.20,u=rnd(),v=Math.sqrt(rnd());
 return {p:[v*lerp(Math.cos(a0)*r0,Math.cos(a1)*r1,u),3.38+v*lerp(Math.sin(a0)*r0,Math.sin(a1)*r1,u),clamp(G()*.025,-.09,.09)],c:[1,.95,.78],s:R(1.0,2.3)};
}

function sceneCamera(aspect){
 let top=3.91/11.41,bottom=FLOOR_Y/11.21,half=0;
 for(let i=0;i<=360;i++){const h=i/360,y=-3.02+h*6.02,r=(2.62*(1-h)+.035)*1.10,dep=11.5-r;top=Math.max(top,(y+.09)/dep);bottom=Math.min(bottom,(y-.09)/dep);half=Math.max(half,r/Math.sqrt(11.5*11.5-r*r))}
 const sc=Math.min(1.46/(top-bottom),.68*aspect/half,2.65);
 const y=-.025-(top+bottom)*sc*.5;
 return {sc,y,top:top*sc+y,bottom:bottom*sc+y,half:half*sc/aspect};
}
let camAspect=0,camCached=null;
function cachedCamera(aspect){if(camAspect!==aspect||!camCached){camAspect=aspect;camCached=sceneCamera(aspect)}return camCached}
function projectPoint(p,angle,sc,x=0,y=0){
 const c=Math.cos(angle),s=Math.sin(angle),px=c*p[0]+s*p[2],pz=-s*p[0]+c*p[2],dep=Math.max(4,11.5-pz);
 return zoomScreen((px*sc/dep/A+x+1)*W/2,(1-y-p[1]*sc/dep)*H/2);
}

// Surface-sampled 3D stylized sculpture. Each body part has independent XYZ thickness.
const skin=[1,.91,.72],hair=[.81,.53,.26],coat1=[.96,.69,.35],coat2=[1,.84,.56],coat3=[1,.66,.50],pants=[.67,.77,1],shoe=[.88,.66,.38];
function ellipsoid(center,radii,color,weight,tag=''){return {center,radii,color,weight,tag}}
function capsule(a,b,r,color,weight){return {a,b,r,color,weight}}
function person(x,h,z,style,pose){let sc=h/3.35,base=-1.65;let V=(a,b,c=0)=>[x+a*sc,base+b*sc,z+c*sc],E=(a,b,c,rx,ry,rz,col,w,tag)=>ellipsoid(V(a,b,c),[rx*sc,ry*sc,rz*sc],col,w*sc*sc,tag),C=(a,b,r,col,w)=>capsule(V(...a),V(...b),r*sc,col,w*sc*sc);let coat=[coat1,coat2,coat3][style],parts=[];
// Tapered clothing volumes, separate legs, rounded footwear, neck, face and hair.
parts.push(E(0,1.94,0,.42,.64,.27,coat,1.12),E(0,1.38,0,.36,.27,.24,coat,.35));
for(let sign of [-1,1]){let foot=sign*.22+(pose===2?sign*.06:0);parts.push(C([sign*.19,1.38,0],[foot,.22,.025],.145,pants,.55),E(foot,.15,.13,.20,.13,.29,shoe,.20));}
parts.push(E(0,2.52,0,.13,.17,.13,skin,.09),E(0,2.86,.015,.33,.40,.30,skin,.60,'face'),E(0,3.03,-.04,.35,.27,.32,hair,.23,'hair'));
if(style===1){parts.push(E(-.29,2.66,-.06,.13,.40,.18,hair,.14),E(.29,2.66,-.06,.13,.40,.18,hair,.14))}
for(let sign of [-1,1]){let outer=sign*.48,inside=style===0?sign===1:style===1?sign===-1:true,raised=style===2&&pose===1||style!==2&&pose===1&&inside,handX=sign*(raised?.70:inside?.60:.46),handY=raised?2.02:inside?1.25:1.19;if(pose===3&&sign===1){handX=.78;handY=2.69}let elbow=[sign*.49,raised?1.99:1.78,.045];parts.push(C([sign*.31,2.32,0],elbow,.125,coat,.25),C(elbow,[handX,handY,.13],.108,coat,.26),E(handX,handY,.16,.11,.15,.105,skin,.07));parts.push(E(sign*.34,2.86,.005,.055,.10,.065,skin,.035))}
parts.push(E(0,2.82,.30,.055,.073,.075,skin,.04));return parts;}
function familyParts(pose){return [...person(-1.05,3.5,-.03,0,pose),...person(1.05,3.24,-.02,1,pose===2?3:pose),...person(.02,2.25,.51,2,pose===0?1:pose)]}
function samplePart(part,u,v,w){let p,n;if(part.center){let theta=TAU*u,y=2*v-1,r=Math.sqrt(1-y*y),xx=Math.cos(theta)*r,zz=Math.sin(theta)*r;n=[xx,y,zz];p=part.center.map((c,j)=>c+n[j]*part.radii[j]);}else{let a=part.a,b=part.b,axis=b.map((x,i)=>x-a[i]),l=Math.hypot(...axis);axis=axis.map(x=>x/l);let ref=Math.abs(axis[1])>.9?[1,0,0]:[0,1,0],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],e=cross(axis,ref),el=Math.hypot(...e);e=e.map(x=>x/el);let f=cross(axis,e),theta=TAU*u;n=e.map((x,i)=>x*Math.cos(theta)+f[i]*Math.sin(theta));p=a.map((x,i)=>x+axis[i]*l*v+n[i]*part.r)}let lum=.64+.36*Math.max(0,n[2]*.75+n[1]*.35-n[0]*.20);if(part.tag==='face'&&n[2]>.65){let eyes=(Math.abs(Math.abs(n[0])-.36)<.11&&Math.abs(n[1]-.14)<.095),mouth=Math.abs(n[0])<.23&&Math.abs(n[1]+.42)<.045;if(eyes||mouth)lum*=.19}if(part.tag==='hair'&&n[1]<-.25&&n[2]>.5)lum*=.25;return {p,c:part.color.map(x=>x*lum)}}
function makeFamily(){let parts=familyParts(0),alt=familyParts(1),total=parts.reduce((s,p)=>s+p.weight,0),cum=[];parts.reduce((s,p,i)=>(cum[i]=s+p.weight,s+p.weight),0);for(let i=0;i<family.n;i++){let q=rnd()*total,j=cum.findIndex(v=>v>=q);if(j<0)j=parts.length-1;let u=rnd(),v=rnd(),w=rnd(),a=samplePart(parts[j],u,v,w),b=samplePart(alt[j]||parts[j],u,v,w);set(family,i,a.p,a.c,R(1.35,2.5),b.p)}upload(family)}
// A conservative inner fir envelope, depth-only; no visible solid tree.
function proxyVertices(rows=54,segments=36){
 const points=[],at=(j,k)=>{const h=j/rows,a=k*TAU/segments,r=Math.max(.006,branchRadius(h,a)*.78);return [r*Math.cos(a),-3.02+h*6.02,r*Math.sin(a)]};
 for(let j=0;j<rows;j++)for(let k=0;k<segments;k++){const a=at(j,k),b=at(j,k+1),c=at(j+1,k),d=at(j+1,k+1);points.push(...a,...b,...c,...b,...d,...c)}
 for(let k=0;k<segments;k++)points.push(0,-3.02,0,...at(0,k+1),...at(0,k),0,3,0,...at(rows,k),...at(rows,k+1));
 return new Float32Array(points);
}
let occlusionProxy=null,nt2OcclusionProxy=null,occlusionMode='attenuation';
function initOcclusion(){if(!gl||!gl.getParameter(gl.DEPTH_BITS))return;const verts=proxyVertices();occlusionProxy=batch(verts.length/3);occlusionProxy.pos.set(verts);occlusionProxy.alt.set(verts);upload(occlusionProxy)}
function nt2DepthProxy(){if(nt2OcclusionProxy||!gl||!occlusionProxy)return;const verts=proxyVertices(36,24);nt2OcclusionProxy=batch(verts.length/3);nt2OcclusionProxy.pos.set(verts);nt2OcclusionProxy.alt.set(verts);upload(nt2OcclusionProxy)}
function drawOccludedDecor(n,opts,treeIn,ribbonOpts=null){
 const proxy=active==='nt2'&&nt2OcclusionProxy?nt2OcclusionProxy:occlusionProxy;
 if(!gl||!proxy||treeIn<.995||opts.alpha<.003){occlusionMode='attenuation';if(ribbonOpts)draw(festiveRibbon,ribbonOpts.n,ribbonOpts);draw(decor,n,opts);return}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
 gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.uniform1f(unis.depthPass,1);
 try{
  draw(proxy,proxy.n,{...opts,kind:0,m:0,alpha:1,size:1,primitive:gl.TRIANGLES});
  gl.colorMask(true,true,true,true);gl.uniform1f(unis.depthPass,0);gl.depthMask(false);
  if(ribbonOpts)draw(festiveRibbon,ribbonOpts.n,ribbonOpts);draw(decor,n,opts);occlusionMode='depth-proxy';
 }finally{gl.colorMask(true,true,true,true);gl.uniform1f(unis.depthPass,0);gl.disable(gl.DEPTH_TEST);gl.depthMask(true)}
}
function decorBudget(profile){return {high:108,balanced:96,nt2:82,car:72,lite:48,safe:36}[profile]||72}
function drawDecorLOD(opts,treeIn,ribbonOpts=null){drawOccludedDecor(18*decorBudget(active),opts,treeIn,ribbonOpts)}

function initGeometry(){for(let k=0;k<galaxyLayers.length;k++){const b=galaxyLayers[k];for(let i=0;i<b.n;i++){const q=galaxyPoint(k);set(b,i,q.start,q.c,q.s,q.p)}upload(b)}for(let i=0;i<tree.n;i++){const q=treePoint(),a=Math.atan2(q.p[2],q.p[0])+R(-.28,.28);
 const arm=Math.cos(a*2.0+q.p[1]*.66),r=3.52+.72*arm+R(-.52,.52);
 set(tree,i,[Math.cos(a)*r,FLOOR_Y+R(.05,.39)+(.5+.5*arm)*.33,Math.sin(a)*r],q.c,q.s,q.p)}upload(tree);initFestiveRibbon();for(let i=0;i<crown.n;i++){const q=crownPoint();set(crown,i,q.p,q.c,q.s)}upload(crown);for(let i=0;i<stars.n;i++){let a=R(0,TAU),r=R(2.5,12),near=rnd()<.10;let p=near?[R(-9,9),R(-7,7),R(1,5)]:[Math.cos(a)*r,Math.sin(a)*r*.88,R(-17,-4)];set(stars,i,p,pick(BLUE),near?R(2.3,5.3):R(.8,2.5))}upload(stars);for(let i=0;i<rings.n;i++){let a=R(0,TAU),r=pick([2.65,2.92,3.18])+clamp(G()*.045,-.12,.12);set(rings,i,[Math.cos(a)*r,FLOOR_Y+.03+G()*.07,Math.sin(a)*r*.69],pick(BLUE),R(.75,1.55))}upload(rings);initTrunk();initVioletOrbit()}
function initTrunk(){
 for(let i=0;i<trunk.n;i++){
  const h=rnd(),a=R(0,TAU),r=lerp(.36,.23,h)*R(.76,1.08);
  const grain=.63+.37*Math.pow(Math.sin(a*5+h*.45),2);
  set(trunk,i,[r*Math.cos(a),lerp(FLOOR_Y,TREE_BASE_Y+.19,h),r*Math.sin(a)],
   pick([[1,.64,.30],[.91,.49,.20],[1,.79,.46]]).map(c=>c*grain),R(1.15,2.24));
 }
 upload(trunk);
}
let spriteCache={};function sprite(rgb){let key=rgb.map(x=>Math.round(clamp(x,0,1)*12)).join(',');if(spriteCache[key])return spriteCache[key];let c=document.createElement('canvas');c.width=c.height=36;let x=c.getContext('2d'),col=rgb.map(v=>Math.round(clamp(v,0,1)*255));let g=x.createRadialGradient(18,18,0,18,18,18);g.addColorStop(0,`rgba(${col.join(',')},1)`);g.addColorStop(.18,`rgba(${col.join(',')},.92)`);g.addColorStop(.48,`rgba(${col.join(',')},.26)`);g.addColorStop(1,`rgba(${col.join(',')},0)`);x.fillStyle=g;x.fillRect(0,0,36,36);x.save();x.translate(18,18);x.strokeStyle=`rgba(${col.join(',')},.44)`;x.lineCap='round';for(let i=0;i<6;i++){x.rotate(Math.PI/3);x.lineWidth=1.25;x.beginPath();x.moveTo(0,-10);x.lineTo(0,10);x.stroke()}x.restore();return spriteCache[key]=c}
function draw(b,n,{kind=0,angle=0,sc=scale,x=0,y=0,alpha=1,m=0,size=1,tilt=.4,flat=0,primitive=null}={}){
 if(alpha<.003||!n)return;
 n=Math.min(n,b.n);
 if(kind!==1){const z=frameZoom.scale;sc*=z;x=x*z+frameZoom.x;y=y*z+frameZoom.y;size*=Math.min(1.24,Math.sqrt(z))}
 if(gl){
  for(let i=0;i<4;i++){
   gl.bindBuffer(gl.ARRAY_BUFFER,b.buffers[i]);
   gl.enableVertexAttribArray(attrs[i]);
   gl.vertexAttribPointer(attrs[i],i===3?2:3,gl.FLOAT,false,0,0);
  }
  for(const [k,v] of Object.entries({kind,angle,scale:sc,alpha,morph:m,size,tilt,flat}))gl.uniform1f(unis[k],v);
  gl.uniform2f(unis.offset,x,y);
  gl.drawArrays(primitive===null?gl.POINTS:primitive,0,n);
  return;
 }
 if(!ctx)return;
 const c=Math.cos(angle),s=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
 const pixelW=canvas.width,pixelH=canvas.height,time=reduced?0:clock,isTree=kind< -1.5,giftMotion=kind===4&&!reduced?giftMotionAmplitude():0;
 for(let i=0;i<n;i++){
  const k=i*3,j=i*2;
  if(kind===8){
   const elapsed=angle-b.pos[k+2],rad=.035+Math.max(0,elapsed)*b.alt[k],envelope=ease(elapsed/.19)*(1-ease((rad-1.12)/.68));
   if(envelope<.003)continue;
   const sx=(1+x+b.pos[k]*rad*sc/A)*pixelW/2,sy=(1-y-b.pos[k+1]*rad*sc)*pixelH/2,sz=clamp(b.meta[j]*dpr*size,1.25,5);
   if(sx<-sz||sx>pixelW+sz||sy<-sz||sy>pixelH+sz)continue;
   ctx.globalAlpha=clamp(alpha*envelope,0,1);
   if(b.alt[k+1]>.5){
    const len=clamp(b.meta[j]*dpr*size*4.2,4,17)*.5;
    ctx.strokeStyle=b.sprites[i]||(b.sprites[i]='rgb('+[b.color[k],b.color[k+1],b.color[k+2]].map(v=>Math.round(v*255)).join(',')+')');
    ctx.lineWidth=Math.max(.9,dpr);ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(sx-b.pos[k]*len,sy+b.pos[k+1]*len);ctx.lineTo(sx+b.pos[k]*len*.55,sy-b.pos[k+1]*len*.55);ctx.stroke();continue;
   }
   const sp=b.sprites[i]||(b.sprites[i]=sprite([b.color[k],b.color[k+1],b.color[k+2]]));
   ctx.drawImage(sp,sx-sz/2,sy-sz/2,sz,sz);continue;
  }
  const height01=clamp((b.alt[k+1]+3.02)/6.02,0,1);
  const local=isTree?ease((m-height01*.44)/.56):m,reveal=isTree?ease(local/.34):1;
  if(reveal<=0)continue;
  let px=lerp(b.pos[k],b.alt[k],local),py=lerp(b.pos[k+1],b.alt[k+1],local),pz=lerp(b.pos[k+2],b.alt[k+2],local);
  let heartID=0;
  if(kind===5){const fx=c*b.pos[k]+s*b.pos[k+2],fz=-s*b.pos[k]+c*b.pos[k+2];heartID=heartGroupForZ(b.alt[k+2]);const z=b.alt[k+2]-heartID*5,frame=heartFrame;if(heartID>0)heartID=1+(heartID-1)%frame.groups.length;
   let tx,ty,tz;
   if(heartID===0){tx=(ct*b.alt[k]+st*z)*frame.pulse;ty=b.alt[k+1]*frame.pulse;tz=(-st*b.alt[k]+ct*z)*frame.pulse}
   else{const f=frame.groups[heartID-1];tx=(f.c*b.alt[k]+f.s*z)*f.size+f.x;ty=b.alt[k+1]*f.size+f.y;tz=(-f.s*b.alt[k]+f.c*z)*f.size}
   px=lerp(fx,tx,m);py=lerp(b.pos[k+1]+Math.sin(time*1.2+b.meta[j+1]*51)*.008,ty,m);pz=lerp(fz,tz,m);
  }else if(kind===6||kind===7){
   const fx=c*b.pos[k]+s*b.pos[k+2],fz=-s*b.pos[k]+c*b.pos[k+2];
   let tx=b.alt[k],ty=b.alt[k+1],tz=b.alt[k+2];
   if(kind===6){const ca=Math.cos(flat),sa=Math.sin(flat),xx=ca*tx-sa*ty;ty=sa*tx+ca*ty;tx=xx;const yy=ct*ty-st*tz;tz=st*ty+ct*tz;ty=yy}
   else{const side=Math.sign(tx),hx=tx-side*.12,xx=ct*hx+side*st*tz;tz=-side*st*hx+ct*tz;const ca=Math.cos(flat),sa=Math.sin(flat);tx=ca*xx-side*sa*ty+side*.12;ty=side*sa*xx+ca*ty}
   px=lerp(fx,tx,m);py=lerp(b.pos[k+1],ty,m);pz=lerp(fz,tz,m);
  }else if(kind===3){
   const xx=c*px-s*py;py=s*px+c*py;px=xx;
   const yy=ct*py-st*pz;pz=st*py+ct*pz;py=yy;
   px*=lerp(1,.72,flat);pz*=lerp(1,.72,flat);py+=FLOOR_Y*flat;
  }else if(kind<.5){
   let cos=c,sin=s;
   if(isTree&&!reduced&&local<1){
    const turn=angle-(1-local)*(6.55+2.5*height01);
    cos=Math.cos(turn);sin=Math.sin(turn);
   }
   const xx=cos*px+sin*pz;pz=-sin*px+cos*pz;px=xx;
  }else if(kind<1.5){
   px+=Math.sin(time*.13+b.meta[j+1]*33)*.12;
   py+=Math.cos(time*.1+b.meta[j+1]*27)*.07;
  }
  const depth=Math.max(4,11.5-pz);
  let clipX=px*sc/depth/A+x,clipY=py*sc/depth+y;
  if(giftMotion){
   const p=b.meta[j+1],phase=p*TAU,speed=.51+.23*p,amp=giftMotion;
   clipX+=amp*(.70*Math.sin(time*speed+phase)+.30*Math.sin(time*speed*1.53-phase))/A;
   clipY+=amp*(.72*Math.sin(time*speed*.84+phase*1.71)+.28*Math.cos(time*speed*1.38-phase));
  }
  const dx=(pointer.x-clipX)*A,dy=pointer.y-clipY,pull=Math.exp(-(dx*dx+dy*dy)*23)*pointer.force*.34;
  clipX+=dx/A*pull;clipY+=dy*pull;
  if(rippleWidth){
   applyParticleWave(clipX,clipY,warpedPoint);
   clipX=warpedPoint[0];clipY=warpedPoint[1];
  }
  const sx=(clipX+1)*pixelW/2,sy=(1-clipY)*pixelH/2,sz=clamp(b.meta[j]*dpr*size*11.5/depth*1.6,1.25,32);
  if(!Number.isFinite(sx)||!Number.isFinite(sy)||sx<-sz||sx>pixelW+sz||sy<-sz||sy>pixelH+sz)continue;
  const flow=kind< -1.1&&kind> -1.4?lerp(.38,1,.5+.5*Math.sin(py*4.2-time*2.7)):1;
  const facing=kind<-.5&&kind> -1.5?lerp(.17,1,ease((pz+.22)/.50)):1;
  const shade=kind<.5?lerp(.74,1,ease((pz+2.8)/5.6)):1;
  ctx.globalAlpha=alpha*(.85+.15*Math.sin(time*1.6+b.meta[j+1]*67))*reveal*flow*facing*shade;
  const sp=kind>5?shapeSprite(b,i,kind,m):kind===5?heartCanvasSprite(b,i,m,pz,heartID):b.sprites[i]||(b.sprites[i]=sprite([b.color[k],b.color[k+1],b.color[k+2]]));
  ctx.drawImage(sp,sx-sz/2,sy-sz/2,sz,sz);
 }
}
// Effects are screen-space paths, not independently flying random particles.
function meteor(x=.12,y=.25,dx=1,dy=.1){if(reduced)return;let l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,aspect=W/H;let px=x*W,py=y*H,dist=Math.hypot(W,H)*.77,ex=px+ux*dist,ey=py+uy*dist;let bend=(rnd()>.5?1:-1)*Math.min(W,H)*R(.07,.13);comets.push({t:0,d:R(1.15,1.55),a:[px,py],b:[px+ux*dist*.33-uy*bend,py+uy*dist*.33+ux*bend],c:[ex-ux*dist*.26-uy*bend*.65,ey-uy*dist*.26+ux*bend*.65],e:[ex,ey],dust:Array.from({length:48},()=>[rnd(),G(),rnd()])});if(comets.length>10)comets.shift();meteorCount++}
function bez(c,t){let u=1-t;return [u*u*u*c.a[0]+3*u*u*t*c.b[0]+3*u*t*t*c.c[0]+t*t*t*c.e[0],u*u*u*c.a[1]+3*u*u*t*c.b[1]+3*u*t*t*c.c[1]+t*t*t*c.e[1]]}
function flare(x,y,r,alpha=1){if(active==='nt2'){ox.save();ox.globalAlpha=alpha;ox.drawImage(nt2GlowAtlas(),x-r,y-r,r*2,r*2);ox.restore();return}let g=ox.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(255,255,236,${alpha})`);g.addColorStop(.14,`rgba(255,218,135,${alpha*.9})`);g.addColorStop(.42,`rgba(255,151,55,${alpha*.27})`);g.addColorStop(1,'rgba(255,110,22,0)');ox.fillStyle=g;ox.fillRect(x-r,y-r,r*2,r*2)}
function ribbon(points,width,alpha){if(points.length<2)return;ox.lineCap='round';ox.lineJoin='round';for(let i=1;i<points.length;i++){let t=i/(points.length-1),a=points[i-1],b=points[i],v=Math.pow(t,1.65)*alpha;ox.beginPath();ox.moveTo(...a);ox.lineTo(...b);ox.strokeStyle=`rgba(255,154,57,${v*.16})`;ox.lineWidth=Math.max(.25,width*4*t);ox.stroke();ox.strokeStyle=`rgba(255,208,125,${v*.86})`;ox.lineWidth=Math.max(.18,width*t);ox.stroke();ox.strokeStyle=`rgba(255,252,222,${v*.75})`;ox.lineWidth=Math.max(.14,width*.33*t);ox.stroke()}}
function heartPathPoint(t){return [16*Math.sin(t)**3,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]}
let gestureHeartBatch=null,heartDrawn=0,heartMainDrawn=0,heartSatelliteDrawn=0,heartSatelliteCount=0,heartQueued=false,heartMix=0,heartFlights=null,heartFrame=null;
const heartTreeCache=new Map(),heartSprites=new Map(),HEART_SAT_GROUPS=8,HEART_SAT_STRIDE=8,HEART_BEAT_START=1,HEART_PERIOD=1.36,HEART_BEATS=6,HEART_HOLD_END=HEART_BEAT_START+HEART_PERIOD*HEART_BEATS,HEART_RETURN=1.7,HEART_DURATION=HEART_HOLD_END+HEART_RETURN;
// Equal projected-area rejection sampling of a heart implicit surface.
// Unlike radial sampling of sin^3(t), it has no singular density at x=0.
function heartField(x,y,z=0){const q=x*x+y*y+2.25*z*z-1;return q*q*q-(x*x+.1125*z*z)*y*y*y}
function heartGroupForZ(z){return Math.floor((z+2.5)/5)}
function heartVolume(i){
 let x=0,y=0,valid=false;
 for(let j=0;j<64;j++){x=R(-1.2,1.2);y=R(-1.05,1.32);if(heartField(x,y)<=0){valid=true;break}}
 if(!valid){x=0;y=0} // bounded deterministic guard
 let lo=0,hi=1.1;
 for(let j=0;j<9;j++){const z=(lo+hi)*.5;if(heartField(x,y,z)<=0)lo=z;else hi=z}
 const z=(rnd()<.5?-1:1)*lo*2.43*(i%5===0?R(.12,.84):R(.79,1));
 const group=i%HEART_SAT_STRIDE===0?1+Math.floor(i/HEART_SAT_STRIDE)%HEART_SAT_GROUPS:0;
 return [x*3.18,(y-.10)*2.95,z+group*5];
}
// Exact source vertices/colors/meta, one static target buffer for main and six tiny hearts.
function initGestureHeart(source=tree){
 if(heartTreeCache.has(source))return heartTreeCache.get(source);
 const b={n:source.n,pos:source.alt,alt:new Float32Array(source.n*3),color:source.color,meta:source.meta,sprites:source.sprites,buffers:null},saved=seed;seed=215771;
 try{for(let i=0;i<b.n;i++)b.alt.set(heartVolume(i),i*3)}finally{seed=saved}
 if(gl){const target=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,target);gl.bufferData(gl.ARRAY_BUFFER,b.alt,gl.STATIC_DRAW);b.buffers=[source.buffers[1],target,source.buffers[2],source.buffers[3]]}
 heartTreeCache.set(source,b);if(source===tree)gestureHeartBatch=b;return b;
}
const SAT_COLORS=[[1,.32,.51],[.38,.83,1],[.52,1,.69],[1,.75,.26],[.84,.48,1],[1,.49,.78],[1,.55,.24],[.57,.62,1]];
function heartPerimeter(u){
 const t=((u%4)+4)%4,i=Math.floor(t),v=(t-i)*2-1;
 return i===0?[v,-1]:i===1?[1,v]:i===2?[-v,1]:[-1,-v];
}
function newHeartFlights(random=Math.random){
 const count=3+Math.min(5,Math.floor(random()*6)),colors=SAT_COLORS.slice(),phase=random()*4,step=4/count;
 for(let i=colors.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[colors[i],colors[j]]=[colors[j],colors[i]]}
 // Randomized, evenly separated perimeter samples: all four sides, not six fixed lanes.
 const flights=Array.from({length:count},(_,i)=>{
  const u=phase+step*(i+(random()-.5)*.58),[px,py]=heartPerimeter(u),size=.085+random()*.075;
  const corner=Math.min(Math.abs(px),Math.abs(py)),cap=.97-.79*size,inner=(Math.abs(px)>Math.abs(py)?.84:.78)-.10*corner,edge=lerp(Math.min(inner,cap),cap,random());
  let x=px*edge,y=py*edge;
  // Give the transient top-right controls and bottom toolbar room, too.
  if(x>.38&&y>.77)y=.72+random()*.025;
  if(x>.10&&y<-.81)y=-.74-random()*.025;
  return {color:colors[i],x,y,size,turn:(random()-.5)*.9,phase:random()*TAU,bend:(random()-.5)*.15,delay:0};
 });
 // Launch order independent of spatial ordering; stagger and drift continue while holding.
 for(let i=flights.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[flights[i],flights[j]]=[flights[j],flights[i]]}
 return flights.map((f,i)=>({...f,delay:.36+i*.105+random()*.14}));
}
function heartBeat(age,still=false){
 if(still||age<HEART_BEAT_START||age>=HEART_HOLD_END)return 1;
 const t=(age-HEART_BEAT_START)%HEART_PERIOD;
 return 1+.052*Math.exp(-Math.pow((t-.12)/.085,2))+.028*Math.exp(-Math.pow((t-.34)/.11,2));
}
function heartBeatNumber(age){return Math.min(HEART_BEATS,Math.max(0,Math.floor((age-HEART_BEAT_START)/HEART_PERIOD)+1))}
function heartTint(age,still=false){const wave=still?.35:.5+.5*Math.sin(age*2.15),warm=still?.45:.5+.5*Math.sin(age*1.27+.7);return [lerp(.87,1,warm),lerp(.39,.69,wave),lerp(.63,1,1-warm)]}
function heartFrameAt(flights,age,sc,aspect,offset,still=false){
 const pulse=heartBeat(age,still),tint=heartTint(age,still),groups=flights.map(f=>{
  const progress=still?1:ease((age-f.delay)/1.32),drift=still?0:.008*Math.sin(age*1.7+f.phase)*progress,arc=still?0:f.bend*Math.sin(Math.PI*progress);
  const cx=f.x*lerp(.12,1,progress)-f.y*arc+drift,cy=f.y*lerp(.12,1,progress)+f.x*arc+drift;
  const size=f.size*(still?1:lerp(.18,1,ease((age-f.delay)/.65)));
  const yaw=still?0:f.turn*Math.sin(age*1.45+f.phase);
  return {x:cx*aspect*11.5/sc,y:(cy-offset)*11.5/sc,size,yaw,c:Math.cos(yaw),s:Math.sin(yaw),color:f.color};
 });
 return {pulse,tint,groups};
}
function heartCanvasSprite(b,i,m,z,group){
 const k=i*3,level=Math.round(clamp(m,0,1)*5),light=Math.round(clamp((z+1.5)/3,0,1)*4),u=light/4,v=level/5;
 if(level===0)return b.sprites[i]||(b.sprites[i]=sprite([b.color[k],b.color[k+1],b.color[k+2]]));
 const src=[b.color[k],b.color[k+1],b.color[k+2]].map(x=>Math.round(x*4)),tint=group?heartFrame.groups[group-1].color:heartFrame.tint,t=tint.map(x=>Math.round(x*8)/8),key=src.join(',')+'|'+t.join(',')+'|'+level+'|'+light+'|'+Number(group>0);
 if(!heartSprites.has(key)){const c=t.map((x,k)=>group?lerp(x*.80,[1,.96,.98][k],.14+u*.20):lerp(x*.67,lerp(x,[1,.94,.98][k],.38),u));heartSprites.set(key,sprite(c.map((x,k)=>lerp(src[k]/4,x,v))))}
 if(heartSprites.size>2048)heartSprites.clear();
 return heartSprites.get(key)||sprite(t);
}
function resetGestureHeart(){heartAt=null;heartQueued=false;heartFlights=heartFrame=null;heartMix=heartDrawn=heartMainDrawn=heartSatelliteDrawn=heartSatelliteCount=0}
function heartState(t,now,at,queued){
 if(queued&&t>=CUE.treeEnd){at=now;queued=false}
 if(at===null)return {at,queued,mix:0,age:0};
 const age=Math.max(0,now-at);if(age>=HEART_DURATION)return {at:null,queued:false,mix:0,age:0};
 const mix=ease(age/1.10)*(1-ease((age-HEART_HOLD_END)/HEART_RETURN));
 return {at,queued,mix,age};
}
function triggerHeart(){if(shapeAt!==null||shapeQueued){toast('当前特效结束后再试');return}if(showTime<CUE.treeEnd){heartQueued=true;heartAt=null;heartFlights=newHeartFlights();toast('光之树成形后绽放爱心')}else if(heartAt===null){heartAt=clock;heartQueued=false;heartFlights=newHeartFlights();sparks=[];comets=[];ripples=[]}heartCount++;lastGesture='heart';gestureCount++}
const heartGroupUniforms=new Float32Array(HEART_SAT_GROUPS*4),heartColorUniforms=new Float32Array(HEART_SAT_GROUPS*3);
function drawTreeWithHeart(source,p,opts,focus,age){
 heartDrawn=heartMainDrawn=heartSatelliteDrawn=heartSatelliteCount=0;
 if(focus<=.0001){heartFrame=null;draw(source,p.tree,opts);return}
 const yaw=reduced?0:.30*Math.sin(age*1.35),n=Math.min(p.tree,source.n);
 if(!heartFlights)heartFlights=newHeartFlights();
 heartFrame=heartFrameAt(heartFlights,age,opts.sc,A,opts.y,reduced);
 if(gl){for(let i=0;i<heartFrame.groups.length;i++){const f=heartFrame.groups[i];heartGroupUniforms.set([f.x,f.y,f.size,f.yaw],i*4);heartColorUniforms.set(f.color,i*3)}
  gl.uniform1f(unis.heartPulse,heartFrame.pulse);gl.uniform1f(unis.heartCount,heartFrame.groups.length);gl.uniform3fv(unis.heartTint,heartFrame.tint);gl.uniform4fv(unis.heartGroups,heartGroupUniforms);gl.uniform3fv(unis.heartColors,heartColorUniforms)}
 draw(initGestureHeart(source),n,{...opts,kind:5,m:focus,tilt:yaw,alpha:lerp(opts.alpha,gl?1.34:1,focus),size:lerp(opts.size,1.75,focus)});
 heartSatelliteDrawn=Math.ceil(n/HEART_SAT_STRIDE);heartMainDrawn=n-heartSatelliteDrawn;heartSatelliteCount=Math.min(heartFrame.groups.length,heartSatelliteDrawn);heartDrawn=n;
}
function heartVisualDiag(){return heartFrame?{pulse:heartFrame.pulse,beat:heartBeatNumber(Math.max(0,clock-(heartAt??clock))),beatTotal:HEART_BEATS,duration:HEART_DURATION,tint:heartFrame.tint,groups:heartFrame.groups.map(g=>({x:g.x,y:g.y,size:g.size,color:g.color}))}:null}
// One wing target sharing the tree buffers; precomputed radial background replaces galaxy particles.
const shapeCache=new Map(),shapeSprites=new Map(),SHAPE_HOLD=6.4,SHAPE_DURATION=8.1;
let rayBatch=null,rayDrawn=0;
function initWingRays(){
 if(rayBatch)return rayBatch;
 const b=batch(Math.ceil(profiles.high.galaxy*.30)),saved=seed;seed=41891;
 try{for(let i=0;i<b.n;i++){
  // A dense set of fine radial streaks interspersed with scattered motes.
  const lane=i%72,a=lane*TAU/72+R(-.013,.013)+(i%5===0?R(-.10,.10):0);
  const delay=i%5<2?R(.13,.68):R(.55,3.65),speed=R(.35,1.15),color=pick([[1,.85,.48],[1,.98,.82],[1,.94,.66],[1,.65,.31],[.88,.76,1]]);
  set(b,i,[Math.cos(a),Math.sin(a),delay],color,R(1.65,3.3),[speed,i%4===0?1:0,0]);
 }}finally{seed=saved}
 upload(b);return rayBatch=b;
}
function wingRayWeight(age,quiet=false){return quiet?0:ease((age-.10)/.42)*(1-ease((age-5.6)/.8))}
function wingRayBudget(galaxy,focus,weight){return Math.min(Math.floor(galaxy*.30),galaxyBudget(galaxy).reduce((n,c)=>n+Math.floor(c*lerp(1,.30,focus))-Math.floor(c*lerp(1,.30,focus)*(1-weight)),0))}
function drawWingRays(p,opts,age,focus,weight){
 rayDrawn=wingRayBudget(p.galaxy,focus,weight);
 if(rayDrawn)draw(initWingRays(),rayDrawn,{kind:8,angle:age,sc:1,y:opts.y,alpha:1.55,size:active==='safe'?1.4:1.2});
}
let shapeAt=null,shapeType=null,shapeDirection=1,shapeQueued=null,shapeDrawn=0,shapeMix=0,ringCount=0,wingCount=0;
function shapeTarget(type,i){
 const side=i%2?1:-1,j=Math.floor(i/2),covert=Math.floor(j/12)%4===0,k=j%12,t=k/11,u=Math.pow(rnd(),.82);
 const rootX=.12+.64*t,rootY=.22-.66*t,tipX=lerp(4.33,1.24,t*t),tipY=lerp(3.03,-2.72,t);
 const q=covert?u*.61:u,dx=tipX-rootX,dy=tipY-rootY,l=Math.hypot(dx,dy),width=(covert?.20:.27)*Math.pow(Math.sin(Math.PI*q),.67)*R(-1,1);
 const x=rootX+dx*q+.35*Math.sin(Math.PI*q)-dy/l*width,y=rootY+dy*q+.28*Math.sin(Math.PI*q)+dx/l*width;
 return [side*x,y,.32*Math.sin(Math.PI*q)+R(-.20,.20)+(covert?.22:0)];
}
function initShape(source,type){
 let pair=shapeCache.get(source);if(!pair){pair={};shapeCache.set(source,pair)}if(pair[type])return pair[type];
 const b={n:source.n,pos:source.alt,alt:new Float32Array(source.n*3),color:source.color,meta:source.meta,sprites:source.sprites,buffers:null},saved=seed;seed=70611;
 try{for(let i=0;i<b.n;i++)b.alt.set(shapeTarget(type,i),3*i)}finally{seed=saved}
 if(gl){const target=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,target);gl.bufferData(gl.ARRAY_BUFFER,b.alt,gl.STATIC_DRAW);b.buffers=[source.buffers[1],target,source.buffers[2],source.buffers[3]]}
 return pair[type]=b;
}
function shapeSprite(b,i,kind,m){
 const q=Math.round(m*6),f=(b.meta[2*i+1]*7.31)%1,k=i*3,r=Math.hypot(b.alt[k],b.alt[k+1]),band=kind===6?(r<1.05?0:r<2.05?1:r<2.85?2:3):4,key=kind+':'+band+':'+q+':'+Math.floor(f*5)+':'+Math.floor(b.color[k]*4);
 if(!shapeSprites.has(key)){const colors=[[1,.88,.52],[1,.69,.29],[.72,.35,1],[.42,.60,1]],a=kind===6?colors[band]:[.72,.44,1],z=[1,.94,.72],t=kind===6?.16*f:ease((f-.10)/.54);shapeSprites.set(key,sprite(a.map((v,j)=>lerp(b.color[k+j],lerp(v,z[j],t),q/6))))}return shapeSprites.get(key);
}
function resetShapes(){shapeAt=null;shapeType=null;shapeQueued=null;shapeDrawn=shapeMix=rayDrawn=0;ringCount=wingCount=0}
function shapeState(t,now){
 if(shapeQueued&&t>=CUE.treeEnd&&heartAt===null&&!heartQueued){shapeType=shapeQueued.type;shapeDirection=shapeQueued.direction;shapeAt=now;shapeQueued=null}
 if(shapeAt===null)return {mix:0,age:0};
 const age=Math.max(0,now-shapeAt);if(age>=SHAPE_DURATION){shapeAt=null;shapeType=null;return {mix:0,age:0}}
 return {age,mix:ease(age/.65)*(1-ease((age-SHAPE_HOLD)/(SHAPE_DURATION-SHAPE_HOLD)))};
}
function triggerShape(type,direction=1){
 if(type!=='wing')return;
 if(heartAt!==null||heartQueued||shapeAt!==null||shapeQueued){toast('当前特效结束后再试');return}
 if(showTime<CUE.treeEnd){shapeQueued={type,direction};toast('光之树成形后绽放')}else{shapeAt=clock;shapeType=type;shapeDirection=direction;sparks=[];comets=[];ripples=[]}
 wingCount++;gestureCount++;lastGesture='v';if(showTime>=CUE.treeEnd)toast('天使之翼 · 光芒万丈');
}
function wingPose(age,quiet=false){
 if(quiet)return {hinge:0,lift:0,spread:1,phase:'open'};
 const u=clamp((age-.42)/1.10,0,1),unfold=1-Math.pow(1-u,3);
 const hinge=lerp(1.38,0,unfold),lift=lerp(-.54,.10,unfold);
 return {hinge,lift,spread:Math.cos(hinge),phase:age<.42?'gather':age<1.52?'unfold':age<6.4?'open':'return'};
}
function wingCamera(sc,aspect){return Math.min(sc,aspect*10.8*.94/4.35,2.94)}
function drawTreeShape(source,p,opts,m,age){
 shapeDrawn=Math.min(p.tree,source.n);
 const pose=wingPose(age,reduced),sc=lerp(opts.sc,wingCamera(opts.sc,A),m);
 draw(initShape(source,'wing'),shapeDrawn,{...opts,sc,kind:7,m,tilt:pose.hinge,flat:pose.lift,alpha:lerp(opts.alpha,gl?1.39:1,m),size:lerp(opts.size,1.78,m)});
}
function shapeDiag(){return {wingPose:shapeType==='wing'&&shapeAt!==null?wingPose(Math.max(0,clock-shapeAt),reduced):null,type:shapeType,queued:shapeQueued?.type??null,direction:shapeDirection,mix:shapeMix,drawn:shapeDrawn,rayDrawn,extraParticles:0,ringCount,wingCount,zoom:{...viewZoom,effective:frameZoom.scale,count:zoomCount}}}
function launchSwipeRocket(x0,y0,x1,y1){
 const sx=clamp(x0,0,W),sy=clamp(y0,0,H),ex=clamp(x1,W*.13,W*.87),ey=clamp(y1,H*.10,H*.42);
 const dx=ex-sx,dy=ey-sy;
 comets.push({t:0,d:.8,born:clock,rocket:true,burstFired:false,a:[sx,sy],b:[sx+dx*.23,sy+dy*.35],c:[ex-dx*.10,ey-dy*.18],e:[ex,ey],dust:Array.from({length:26},()=>[rnd(),G(),rnd()])});
 if(comets.length>10)comets.shift();meteorCount++;swipeFireCount++;gestureCount++;lastGesture='up-firework';
}

function renderComets(dt){for(let i=comets.length-1;i>=0;i--){let c=comets[i];c.t=c.rocket?Math.max(0,clock-c.born):c.t+dt;let q=c.t/c.d;if(c.rocket&&q>=1&&!c.burstFired){c.burstFired=true;rocketBoomAt=clock;burst(c.e[0]/W,c.e[1]/H,Math.floor(profiles[active].fx*.83),1.38)}if(q>1.55){comets.splice(i,1);continue}let end=Math.min(1,q),start=Math.max(0,q-.38),opacity=q>1?clamp((1.55-q)/.55,0,1):1;if(start>end)continue;let pts=[];const steps=c.rocket||active==='nt2'?28:48;for(let j=0;j<=steps;j++)pts.push(bez(c,lerp(start,end,j/steps)));let sz=Math.max(1.2,Math.min(W,H)*.0023);ribbon(pts,sz,opacity);for(let [t,spread,b] of c.dust){let u=lerp(start,end,t),p=bez(c,u),v=bez(c,Math.min(1,u+.002)),l=Math.hypot(v[0]-p[0],v[1]-p[1])||1,r=spread*(1-t)*sz*3;ox.fillStyle=`rgba(255,199,108,${opacity*(.14+.65*t)*b})`;ox.beginPath();ox.arc(p[0]-(v[1]-p[1])/l*r,p[1]+(v[0]-p[0])/l*r,Math.max(.25,sz*.45*t),0,TAU);ox.fill()}let head=pts.at(-1);flare(...head,sz*8,opacity);if(q<1){ox.fillStyle='#fff8d9';ox.beginPath();ox.arc(...head,sz*.78,0,TAU);ox.fill()}}}
function burst(x,y,count,power=1){fireCount++;let c=pick([[255,191,94],[255,225,163],[180,167,255],[255,133,106]]);for(let i=0;i<count&&sparks.length<profiles[active].fx;i++){let a=R(0,TAU),v=R(.22,1)*Math.min(W,H)*.30*power;sparks.push({x:x*W,y:y*H,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:R(.9,2.1),age:0,c:power>1&&i%5===0?[208,126,255]:c})}}
function fire(){burst(.19,.32,Math.floor(profiles[active].fx*.37));burst(.81,.29,Math.floor(profiles[active].fx*.38))}
function renderFire(dt){for(let i=sparks.length-1;i>=0;i--){let p=sparks[i];p.age+=dt;if(p.age>p.life){sparks.splice(i,1);continue}let x=p.x,y=p.y;p.vx*=Math.exp(-dt*.9);p.vy=p.vy*Math.exp(-dt*.9)+dt*H*.10;p.x+=p.vx*dt;p.y+=p.vy*dt;let a=(1-p.age/p.life)**1.5;ox.strokeStyle=`rgba(${p.c.join(',')},${a})`;ox.lineWidth=.65+a*1.25;ox.beginPath();ox.moveTo(x-p.vx*.024,y-p.vy*.024);ox.lineTo(p.x,p.y);ox.stroke()}}
function resetSnow(f,top=false){f.x=rnd()*W;f.y=top?-R(8,H*.4):rnd()*H;f.z=R(.35,1.3);f.r=R(.8,3.1);f.v=R(11,32);f.sway=R(.35,1.3);f.phase=rnd()*TAU;f.tw=rnd()*TAU}function initSnow(){let counts={high:160,balanced:120,nt2:72,car:85,lite:60,safe:48};let n=counts[active]||160;snow=Array.from({length:n},()=>{let f={};resetSnow(f,false);return f})}function renderSnow(dt){if(!snow.length)return;for(let i=0;i<snow.length;i++){let f=snow[i];f.phase+=dt*f.sway;f.tw+=dt*(.7+f.z*1.4);f.y+=dt*(f.v+f.z*16);f.x+=Math.sin(f.phase)*dt*(4+f.z*8);if(f.y>H+30||f.x<-30||f.x>W+30)resetSnow(f,true);let a=(.06+.20*f.z)*(.78+.22*Math.sin(f.tw)),r=f.r*(.70+f.z*.65),x=f.x,y=f.y;if(active==='nt2'){if(!snowAtlas){snowAtlas=document.createElement('canvas');snowAtlas.width=snowAtlas.height=48;const c=snowAtlas.getContext('2d');c.strokeStyle='rgba(255,252,248,.95)';c.lineWidth=1.6;c.beginPath();for(let k=0;k<3;k++){const a=k*Math.PI/3,dx=Math.cos(a)*20,dy=Math.sin(a)*20;c.moveTo(24-dx,24-dy);c.lineTo(24+dx,24+dy)}c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(24,24,2.5,0,TAU);c.fill()}ox.save();ox.globalAlpha=a;ox.drawImage(snowAtlas,x-r*1.85,y-r*1.85,r*3.7,r*3.7);ox.restore();continue}if(f.z>1.05){ox.fillStyle=`rgba(255,250,245,${a*.075})`;ox.beginPath();ox.arc(x,y,r*1.65,0,TAU);ox.fill()}ox.strokeStyle=`rgba(255,252,248,${a})`;ox.lineWidth=Math.max(.55,.55*f.z);ox.beginPath();for(let k=0;k<3;k++){let ang=f.tw*.15+k*Math.PI/3,dx=Math.cos(ang)*r*1.85,dy=Math.sin(ang)*r*1.85;ox.moveTo(x-dx,y-dy);ox.lineTo(x+dx,y+dy)}ox.stroke();ox.fillStyle=`rgba(255,255,255,${a*.9})`;ox.beginPath();ox.arc(x,y,Math.max(.4,r*.3),0,TAU);ox.fill()}}function renderAura(cx,cy,a){if(a<=.02)return;let b=Math.min(W,H);flare(cx,cy+b*.04,b*(.22+.13*a),a*.16);flare(cx,cy-b*.06,b*(.28+.14*a),a*.16);flare(cx,cy-b*.26,b*(.14+.07*a),a*.4);flare(cx,cy-b*.42,b*(.06+.03*a),a*.95);let g=ox.createRadialGradient(cx,cy+b*.14,0,cx,cy+b*.14,b*.3);g.addColorStop(0,`rgba(255,209,113,${a*.18})`);g.addColorStop(.36,`rgba(255,157,82,${a*.10})`);g.addColorStop(1,'rgba(255,120,40,0)');ox.fillStyle=g;ox.fillRect(cx-b*.33,cy-b*.18,b*.66,b*.66)}const DECOR_PALETTE=[[1,.80,.42],[1,.34,.39],[.36,.94,.81],[.77,.90,1]];
const DECOR_BANDS=[{n:3,h:.77,span:.10,s:.19},{n:6,h:.48,span:.18,s:.27},{n:9,h:.18,span:.14,s:.31}];
// New celebration layers are analytically sampled: no per-frame particle pool growth.
const FESTIVE_CAPS=Object.freeze({high:2600,balanced:1500,nt2:950,car:850,lite:420,safe:260});
let festiveLayers={ribbon:true,energy:true,fireworks:true,foreground:true};
function festiveBudget(profile){const cap=FESTIVE_CAPS[profile]||260,ribbon=2*Math.floor(cap*.40/2),energy=Math.floor(cap*.24),fireworks=2*Math.floor(cap*.26/2);return {cap,ribbon,energy,fireworks,foreground:cap-ribbon-energy-fireworks}}
function festivalState(t,ambient,still=false){
 const envelope=ease((t-10.8)/2.2),peak=Math.exp(-Math.pow((t-17)/1.05,2)),focus=ease((t-18)/1.5)*(1-ease((t-26.3)/2.7));
 const terminal=t>=29,age=Math.max(0,ambient-30),cycle=Math.floor(age/11),phase=age-cycle*11;
 const cues=still?[]:terminal&&ambient>=30?(phase>=7.4&&phase<9.5?[{side:cycle%2?1:-1,age:phase-7.4,seed:cycle+7}]:[]):[{side:-1,age:t-16.15,seed:1},{side:1,age:t-16.85,seed:2}].filter(x=>x.age>=0&&x.age<2.1);
 return {envelope,peak,focus,terminal,phase,cues,ribbon:envelope*(.35+.42*peak)*(1-.52*focus),energy:envelope*(.36+.40*peak)*(1-.62*focus)};
}
function festiveRibbonPoint(i,n){
 const lane=i%2,k=Math.floor(i/2),h=.07+.85*((k*.61803398875)%1),a=h*TAU*(lane?2.65:3.10)+lane*Math.PI+.18*Math.sin(h*TAU*2),r=(2.62*(1-h)+.035)*(.96+.055*Math.sin(h*TAU*4))+.10;
 return {p:[Math.cos(a)*r,-3.02+h*6.02+Math.sin(i*2.399)*.024,Math.sin(a)*r],c:lane?[.38,.85,.70]:[1,.72,.28],s:1.35+((i*17)%29)/28*1.15};
}
function initFestiveRibbon(){for(let i=0;i<festiveRibbon.n;i++){const q=festiveRibbonPoint(i,festiveRibbon.n);set(festiveRibbon,i,q.p,q.c,q.s)}upload(festiveRibbon)}
let violetOrbit=null,violetDrawn=0;
function violetBudget(profile){return ({high:700,balanced:520,nt2:420,car:300,lite:160,safe:96})[profile]||96}
function initVioletOrbit(){
 if(violetOrbit)return;const b=batch(700),saved=seed;seed=52210;
 try{for(let i=0;i<b.n;i++){
  const lane=i%2,h=.035+.89*((Math.floor(i/2)*.61803398875)%1),a=h*TAU*2.75+lane*.16;
  const radius=(2.62*(1-h)+.035)*1.20+.26+R(-.045,.045),y=TREE_BASE_Y+h*6.02+lane*.060+R(-.038,.038);
  const col=i%11===0?[1,.89,1]:i%4===0?[1,.48,.89]:[.85,.44,1];
  const pt=[Math.cos(a)*radius,y,Math.sin(a)*radius];set(b,i,pt,col,R(1.75,2.85));
 }}finally{seed=saved}upload(b);violetOrbit=b;
}
function drawVioletOrbit(state,cam,angle,focus=0){
 violetDrawn=0;if(!festiveLayers.ribbon||state.envelope<.01)return;
 initVioletOrbit();const n=violetBudget(active),alpha=state.envelope*(.91+.17*state.peak)*(1-.25*state.focus)*(1-focus);if(alpha<.003)return;
 draw(violetOrbit,n,{kind:0,angle:angle+(reduced?0:clock*.30),sc:cam.sc,x:0,y:cam.y,alpha,size:2.35,m:0});violetDrawn=n;
}

function festiveRibbonOpts(state,cam,angle,budget){
 if(!festiveLayers.ribbon||state.ribbon<.003)return null;
 return {n:budget.ribbon,kind:-1.25,angle,sc:cam.sc,x:0,y:cam.y,alpha:state.ribbon,size:1.20,m:0};
}
const festiveSprites=new Map();
function festiveSprite(name){
 if(festiveSprites.has(name))return festiveSprites.get(name);
 const c=document.createElement('canvas');c.width=c.height=48;const x=c.getContext('2d'),g=x.createRadialGradient(24,24,0,24,24,24),rgb=({gold:'255,211,126',rose:'255,117,137',teal:'121,235,219',ice:'199,218,255'})[name]||'255,226,170';
 g.addColorStop(0,'rgba(255,255,244,1)');g.addColorStop(.17,'rgba('+rgb+',.94)');g.addColorStop(.43,'rgba('+rgb+',.24)');g.addColorStop(1,'rgba('+rgb+',0)');x.fillStyle=g;x.fillRect(0,0,48,48);festiveSprites.set(name,c);return c;
}
function festiveDot(name,x,y,size,alpha){if(alpha<.008)return;ox.globalAlpha=alpha;ox.drawImage(festiveSprite(name),x-size/2,y-size/2,size,size)}
function fireworkLane(w,h,half,side){
 const short=Math.min(w,h),treeEdge=w*.5+side*(half*w*.5),space=side<0?treeEdge:w-treeEdge;
 const radius=Math.min(short*.145,space*.36);return {x:side<0?space*.47:w-space*.47,y:h*(side<0?.36:.40),radius,visible:radius>=short*.045};
}
function drawFestiveFireworks(state,cam,budget){
 if(!festiveLayers.fireworks||!state.cues.length)return 0;
 let drawn=0;ox.save();ox.globalCompositeOperation='lighter';
 for(const cue of state.cues){const lane=fireworkLane(W,H,cam.half,cue.side);if(!lane.visible)continue;
 const q=clamp(cue.age/2.1,0,1),travel=1-Math.exp(-3.2*q),fade=Math.pow(1-q,1.8)*ease(q/.11)*(state.terminal?.62:1),n=budget.fireworks/2;
 for(let i=0;i<n;i++){const a=i*2.399963+cue.seed*.73,r=lane.radius*travel*(.32+.68*((i*.61803398875)%1)),x=lane.x+Math.cos(a)*r,y=lane.y+Math.sin(a)*r+q*q*lane.radius*.19;festiveDot(i%5===0?'rose':i%7===0?'ice':'gold',x,y,2.8+2.4*(1-q),fade*(.55+.45*Math.sin(i*3.1)**2));drawn++}
 }ox.restore();return drawn;
}
function drawFestiveEnergy(state,cam,budget,ambient){
 if(!festiveLayers.energy||state.energy<.003||reduced)return 0;
 const short=Math.min(W,H);ox.save();ox.globalCompositeOperation='lighter';
 for(let i=0;i<budget.energy;i++){const u=((i*.61803398875+ambient*(.18+.04*(i%3)))%1+1)%1,h=u*.82,a=i*2.399963+ambient*.48+u*4,r=(2.62*(1-h)+.035)*(.48+.28*Math.sin(i*1.7)**2),p=projectPoint([Math.cos(a)*r,-3.02+h*6.02,Math.sin(a)*r],0,cam.sc,0,cam.y);
 const depth=.22+.78*ease((Math.sin(a)+1)/2),alpha=state.energy*depth*Math.sin(Math.PI*u);festiveDot(i%9===0?'teal':'gold',p[0],p[1],Math.max(2,short*.0045)*(1-.35*u),alpha)}
 ox.restore();return budget.energy;
}
function drawFestiveForeground(state,budget,ambient){
 if(!festiveLayers.foreground||state.envelope<.003||reduced)return 0;
 const short=Math.min(W,H);ox.save();ox.globalCompositeOperation='lighter';
 for(let i=0;i<budget.foreground;i++){const u=((i*.754877666+ambient*(.010+.002*(i%5)))%1+1)%1,x=((i*.61803398875)%1)*W+Math.sin(ambient*.18+i)*short*.025,y=u*H,edge=clamp(Math.abs(x/W-.5)*3,0,1),a=state.envelope*(.12+.16*edge)*(1-.5*state.focus)*Math.sin(Math.PI*u);festiveDot(i%7===0?'gold':'ice',x,y,2.5+(i%9===0?short*.009:short*.002),a)}
 ox.restore();return budget.foreground;
}
const GIFT_COLORS=[[1,.48,.56],[.44,1,.79],[1,.78,.40],[.81,.62,1]];
// Anchors reserve the upper right text lane and leave space around the tree crown.
const GIFT_SLOTS=[
 [.25,.85,.066,0,'parcel'],[.36,.91,.047,2,'bell'],[.64,.91,.048,3,'parcel'],[.75,.86,.066,1,'parcel'],
 [.10,.61,.055,0,'cane'],[.89,.67,.058,2,'bell'],[.18,.73,.045,2,'star'],[.83,.77,.045,1,'parcel'],
 [.13,.28,.049,2,'star'],[.87,.25,.041,3,'snow'],[.063,.82,.040,3,'snow'],[.935,.86,.045,0,'cane']
];
const giftCloud=batch(GIFT_SLOTS.length*230);
let giftSlots=GIFT_SLOTS.length;
function giftMotionAmplitude(){return .021*Math.min(W,H)*2/H}
function sampleParcel(j,u,v,side){
 const face=j%12,edge=Math.floor(j/12)%4,bow=face===0||face===7;
 let a=u-.5,b=v-.5,z=.5,light=1,ribbon=Math.abs(a)<.10||Math.abs(b-.22)<.045;
 if(face>=1&&face<=3){a=side*.5;z=u-.5;light=.66;ribbon=Math.abs(z)<.09}
 else if(face===4||face===5){b=.5;z=v-.5;light=1.14;ribbon=Math.abs(a)<.09||Math.abs(z)<.09}
 else if(face===6){a=edge<2?(edge?-.5:.5):a;b=edge<2?b:(edge===2?-.5:.5);light=1.42}
 if(bow){
  const theta=u*TAU,loop=face===0?1:-1;
  a=loop*(.21-.20*Math.cos(theta));b=.60+.16*Math.sin(theta);z=.02;ribbon=true;light=1.48;
 }
 return [a-side*.32*z,b*.88-z*.26,z,light,ribbon,bow?1.32:1];
}
function sampleGift(shape,j,u,v,side){
 if(shape==='parcel')return sampleParcel(j,u,v,side);
 if(shape==='cane'){
  const along=u*1.6,r=.26,t=clamp((along-.80)/.80,0,1)*Math.PI,thick=(v-.5)*.15;
  const a=along<.8?-.18+thick:.08-(r+thick)*Math.cos(t);
  const b=along<.8?-.54+along:.26+(r+thick)*Math.sin(t);
  return [a,b,(v-.5)*.14,1,Math.floor(along*10)%2===0,1.10];
 }
 if(shape==='bell'){
  const rim=j%7===0,clapper=j%7===1,h=rim?-.37:clapper?-.49-v*.085:lerp(-.37,.47,u);
  const r=clapper?.085:.075+.39*((.47-h)/.84)**2,angle=v*TAU;
  return [r*Math.cos(angle),h,r*.72*Math.sin(angle),.68+.38*(.5+.5*Math.sin(angle)),rim||clapper,1.08];
 }
 if(shape==='star'){
  const arm=j%5,t=v,phase=TAU*arm/5+Math.PI/2,z=(u-.5)*.22;
  const a=(j%3===0?1:Math.sqrt(u))*lerp(.53*Math.cos(phase),.22*Math.cos(phase+Math.PI/5),t);
  const b=(j%3===0?1:Math.sqrt(u))*lerp(.53*Math.sin(phase),.22*Math.sin(phase+Math.PI/5),t);
  return [j%2?-a:a,b,z,1,j%3===0,1.12];
 }
 const arm=j%6,angle=TAU*arm/6,r=.08+.44*u,hook=j%3?(v-.5)*.27*Math.sin(u*Math.PI):0;
 return [r*Math.cos(angle)-hook*Math.sin(angle),r*Math.sin(angle)+hook*Math.cos(angle),(v-.5)*.12,.92,j%5===0,1];
}
function initGiftGeometry(){
 giftSlots=A<.67?8:GIFT_SLOTS.length;
 const short=Math.min(W,H);
 for(let j=0;j<230;j++)for(let i=0;i<giftSlots;i++){
  let [x,y,size,palette,shape]=GIFT_SLOTS[i];
  if(giftSlots===8&&i<4)y-=.11;
  const phase=(.17+i*.61803398875)%1,u=(.23+j*.61803398875+i*.071)%1,v=(.47+j*.754877666+i*.113)%1;
  const [a,b,z,light,ribbon,pointSize]=sampleGift(shape,j,u,v,x<.5?1:-1);
  const depth=.44*z,dep=11.5-depth,offset=size*short*2*dep/H;
  const px=(2*x-1)*W*dep/H+a*offset,py=(1-2*y)*dep+b*offset;
  const accent=shape==='cane'?[1,.96,.84]:[1,.85,.46];
  const c=(ribbon?accent:GIFT_COLORS[palette]).map(k=>clamp(k*light*(.73+.27*u),0,1));
  const k=j*giftSlots+i;
  giftCloud.pos.set([px+Math.cos(j*2.399)*offset*(.16+.53*v),py+Math.sin(j*2.399)*offset*(.16+.53*v),depth],k*3);
  giftCloud.alt.set([px,py,depth],k*3);
  giftCloud.color.set(c,k*3);
  giftCloud.meta.set([(.94+.65*v)*pointSize,phase],k*2);
 }
 giftCloud.sprites.length=0;
 upload(giftCloud);
}
function drawParticleGifts(t,focus,heartFocus=0){
 const fade=ease((t-12.1)/3.0);
 const density=({high:230,balanced:204,nt2:180,car:180,lite:130,safe:108})[active];
 draw(giftCloud,giftSlots*density,{kind:4,sc:1,alpha:fade*(.92-.31*focus)*(1-heartFocus),m:reduced?1:fade,size:2.18});
}
function drawHolidayLights(t,cam,angle,ambient,focus){
 if(!festiveLayers.ribbon)return;
 const reveal=ease((t-11.7)/2.7);
 if(reveal<=0)return;
 const short=Math.min(W,H),count=active==='safe'?22:active==='lite'?30:45;
 ox.save();ox.globalCompositeOperation='source-over';
 ox.globalCompositeOperation='lighter';
 for(let i=0;i<count;i++){
  const h=.045+.88*i/count,a=h*TAU*3.35+angle,depth=Math.sin(a);
  if(depth<.12)continue;
  const r=branchRadius(h,a-angle)+.18;
  const [x,y]=projectPoint([r*Math.cos(a),TREE_BASE_Y+h*6.02,r*depth],0,cam.sc,0,cam.y);
  const tw=reduced?.78:.58+.42*Math.sin(ambient*2.15-i*.41)**2;
  festiveDot(['rose','gold','teal','gold','ice'][i%5],x,y,Math.max(7,short*.021)*(1-h*.33),
   reveal*ease(depth)*tw*(1-.52*focus));
 }
 ox.restore();
}
let festiveActual={ribbon:0,energy:0,fireworks:0,foreground:0};
function ornamentShape(type,i,n){
 const u=(i+.5)/n,a=i*2.399963229728653,v=(i*.61803398875)%1;
 if(type==='heart'){const ang=TAU*v,r=Math.sqrt(u);return [r*Math.sin(ang)**3,r*(13*Math.cos(ang)-5*Math.cos(2*ang)-2*Math.cos(3*ang)-Math.cos(4*ang))/17,Math.sin(a)*.1]}
 if(type==='snow'){const arm=i%6,q=(Math.floor(i/6)+.5)/Math.ceil(n/6),ang=arm*Math.PI/3,branch=Math.floor(i/6)%3===0?.22*Math.sin(q*Math.PI)*(Math.floor(i/18)%2?1:-1):0;return [Math.cos(ang)*q-Math.sin(ang)*branch,Math.sin(ang)*q+Math.cos(ang)*branch,Math.sin(a)*.055]}
 if(type==='gift'){const face=i%6,k=(i*.754877666)%1*2-1,l=v*2-1,q=[k,l,face%2?.72:-.72];return face<2?q:face<4?[q[2],q[0],q[1]]:[q[0],q[2],q[1]]}
 const z=2*u-1,r=Math.sqrt(1-z*z);return [r*Math.cos(a),z,r*Math.sin(a)];
}
function initOrnaments(){
 let idx=0,group=0;
 for(const band of DECOR_BANDS)for(let j=0;j<band.n;j++,group++){
  const h=band.h+Math.sin(j*2.399+group*.31)*band.span*.5,a=j*TAU/band.n+band.h*5.1,r=Math.max(branchRadius(h,a)+band.s*1.18,(2.62*(1-h)+.035)*.90+band.s*.60),y=-3.02+h*6.02,type=['ball','heart','ball','snow','gift','ball'][group%6],color=DECOR_PALETTE[group%4];
  for(let i=0;i<108;i++,idx++){
   const [u,v,w]=ornamentShape(type,(i*37)%108,108),s=band.s,radial=r+w*s,tangent=u*s,target=[Math.cos(a)*radial-Math.sin(a)*tangent,y+v*s,Math.sin(a)*radial+Math.cos(a)*tangent],spread=.45+s,phi=i*2.399963+group;
   const start=[target[0]+Math.cos(phi)*spread,target[1]+Math.sin(phi*1.7)*spread,target[2]+Math.sin(phi)*spread];
   set(decor,i*18+group,start,color.map(x=>x*(.88+.12*((i*17)%23)/22)),1.55+((i*7)%13)/13*1.12,target);
  }
 }
 upload(decor);
}

function roundRectPath(x,y,w,h,r){r=Math.min(r,w/2,h/2);ox.beginPath();ox.moveTo(x+r,y);ox.arcTo(x+w,y,x+w,y+h,r);ox.arcTo(x+w,y+h,x,y+h,r);ox.arcTo(x,y+h,x,y,r);ox.arcTo(x,y,x+w,y,r);ox.closePath()}function drawGradientGlass(x,y,w,h,a){ox.save();ox.globalAlpha=a;let r=Math.min(w,h)*.28;roundRectPath(x,y,w,h,r);let g=ox.createLinearGradient(x,y,x,y+h);g.addColorStop(0,'rgba(255,255,255,.24)');g.addColorStop(.18,'rgba(255,255,255,.12)');g.addColorStop(.55,'rgba(195,214,255,.10)');g.addColorStop(1,'rgba(92,118,180,.16)');ox.fillStyle=g;ox.fill();let rg=ox.createRadialGradient(x+w*.18,y+h*.12,0,x+w*.18,y+h*.12,w*.72);rg.addColorStop(0,'rgba(255,255,255,.18)');rg.addColorStop(.35,'rgba(255,255,255,.08)');rg.addColorStop(1,'rgba(255,255,255,0)');ox.fillStyle=rg;roundRectPath(x,y,w,h,r);ox.fill();let rg2=ox.createRadialGradient(x+w*.78,y+h*.82,0,x+w*.78,y+h*.82,w*.88);rg2.addColorStop(0,'rgba(122,173,255,.10)');rg2.addColorStop(1,'rgba(122,173,255,0)');ox.fillStyle=rg2;roundRectPath(x,y,w,h,r);ox.fill();roundRectPath(x+4,y+4,w-8,h*.40,Math.min(w,h)*.22);ox.fillStyle='rgba(255,255,255,.07)';ox.fill();ox.restore()}
const glassSample=document.createElement('canvas'),glass2D=glassSample.getContext('2d');
let glassGPU=null,glassAttempted=false,glassMode='gradient',glassError='',nebulaImage=null,nebulaTried=false;
function loadGlassBackground(){
 if(nebulaTried)return;nebulaTried=true;
 const el=document.querySelector('.nebula'),bg=el?getComputedStyle(el).backgroundImage:'',match=bg.match(/url\(["']?(data:image[^"')]+)["']?\)/);
 if(match){nebulaImage=new Image();nebulaImage.src=match[1]}
}
const GLASS_VS='attribute vec2 a;varying mediump vec2 uv;void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const GLASS_FS=`precision mediump float;
 varying mediump vec2 uv;uniform sampler2D scene;uniform vec2 size;uniform vec2 sampleInset;uniform float radius;uniform float strength;
 float sd(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 void main(){
  vec2 p=(uv-.5)*size,b=size*.5-vec2(1.);float d=sd(p,b,radius);
  float mask=1.-smoothstep(-1.,1.,d);float edge=1.-smoothstep(0.,max(5.,radius*.58),-d);
  vec2 g=vec2(sd(p+vec2(1.,0.),b,radius)-sd(p-vec2(1.,0.),b,radius),sd(p+vec2(0.,1.),b,radius)-sd(p-vec2(0.,1.),b,radius));
  vec2 normal=g/max(length(g),.01);vec2 shift=normal*pow(edge,.72)*strength/size;
  vec2 span=1.-2.*sampleInset;vec2 q=sampleInset+(uv-shift)*span,px=span/size;
  vec3 col=texture2D(scene,q).rgb*.68;
  col+=(texture2D(scene,q+vec2(px.x*1.5,0.)).rgb+texture2D(scene,q-vec2(px.x*1.5,0.)).rgb+texture2D(scene,q+vec2(0.,px.y*1.5)).rgb+texture2D(scene,q-vec2(0.,px.y*1.5)).rgb)*.08;
  float light=pow(max(0.,dot(normal,normalize(vec2(-.55,-.83)))),2.)*edge;
  float opposite=pow(max(0.,dot(normal,normalize(vec2(.65,.76)))),4.)*edge;
  col=col*.99+vec3(.008,.012,.020)+vec3(.36,.42,.50)*light+vec3(.12,.18,.25)*opposite+pow(edge,4.)*.020;
  gl_FragColor=vec4(col,mask*(.76+.20*edge));
 }`;
function makeGlassGPU(){
 const c=document.createElement('canvas'),g=c.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
 if(!g)throw Error('glass WebGL unavailable');
 function compile(type,src){const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));return sh}
 const p=g.createProgram(),vs=compile(g.VERTEX_SHADER,GLASS_VS),fs=compile(g.FRAGMENT_SHADER,GLASS_FS);
 g.attachShader(p,vs);g.attachShader(p,fs);g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.useProgram(p);g.deleteShader(vs);g.deleteShader(fs);
 const buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
 const a=g.getAttribLocation(p,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 const tex=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
 for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
 for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);
 g.uniform1i(g.getUniformLocation(p,'scene'),0);const u={};for(const k of ['size','sampleInset','radius','strength'])u[k]=g.getUniformLocation(p,k);
 c.addEventListener('webglcontextlost',e=>{e.preventDefault();glassContextLosses++;glassGPU=null;glassError='glass context lost';glassMode='canvas-sample'});return {c,g,p,tex,u};
}
function glassResolution(w,h,profile){
 const cap=profile==='high'?640:profile==='balanced'?480:profile==='nt2'?240:profile==='car'?320:240,sc=Math.min(1,cap/Math.max(w,h,1));return [Math.max(2,Math.round(w*sc)),Math.max(2,Math.round(h*sc))];
}
function glassCaptureGeometry(w,h,profile){
 const [sw,sh]=glassResolution(w,h,profile),pad=Math.max(2,Math.ceil(Math.min(18,Math.min(sw,sh)*.17))),tw=sw+2*pad,th=sh+2*pad;
 return {sw,sh,pad,tw,th,inset:[pad/tw,pad/th]};
}
function captureGlass(x,y,w,h){
 const g=glassCaptureGeometry(w,h,active),{sw,sh,pad,tw,th}=g;
 if(glassSample.width!==tw||glassSample.height!==th){glassSample.width=tw;glassSample.height=th}
 const sx=sw/w,sy=sh/h;glass2D.setTransform(1,0,0,1,0,0);glass2D.fillStyle='#060a14';glass2D.fillRect(0,0,tw,th);glass2D.setTransform(sx,0,0,sy,pad-x*sx,pad-y*sy);
 loadGlassBackground();
 if(nebulaImage&&nebulaImage.complete&&nebulaImage.naturalWidth){const bleed=1+2*BACKGROUND_BLEED,z=bleed*Math.max(W/nebulaImage.naturalWidth,H/nebulaImage.naturalHeight),iw=nebulaImage.naturalWidth*z,ih=nebulaImage.naturalHeight*z;glass2D.globalAlpha=.44;glass2D.drawImage(nebulaImage,(W-iw)/2+bleed*W*nebulaX/100,(H-ih)/2+bleed*H*nebulaY/100,iw,ih);glass2D.globalAlpha=1}
 if(active==='nt2'){if(!nt2Layer.hidden)glass2D.drawImage(nt2Layer,0,0,W,H)}else{glass2D.drawImage(canvas,0,0,W,H);glass2D.drawImage(overlay,0,0,W,H)}glass2D.setTransform(1,0,0,1,0,0);return g;
}

function drawGlassPanel(x,y,w,h,a){
 if(a<=.003||w<2||h<2)return;
 ox.save();ox.globalCompositeOperation='source-over';
 try{
  const now=performance.now(),cached=nt2GlassCache,canReuse=active==='nt2'&&!reviewSeeking&&cached&&now-cached.now<(nt2Tier?420:300)&&Math.abs(x-cached.x)<3&&Math.abs(y-cached.y)<3&&Math.abs(w-cached.w)<3&&Math.abs(h-cached.h)<3;
  const geometry=canReuse?cached.geometry:captureGlass(x,y,w,h);if(active==='nt2'&&!canReuse)nt2GlassCache={now,x,y,w,h,geometry};
  const {sw,sh,pad,inset}=geometry;
  if(gl&&(active==='high'||active==='balanced')&&!glassAttempted){glassAttempted=true;try{glassGPU=makeGlassGPU()}catch(e){glassError=String(e.message||e)}}
  if(gl&&glassGPU&&(active==='high'||active==='balanced')){
   const {c,g,p,tex,u}=glassGPU;if(c.width!==sw||c.height!==sh){c.width=sw;c.height=sh}
   g.viewport(0,0,sw,sh);g.useProgram(p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,glassSample);g.uniform2f(u.size,sw,sh);g.uniform2f(u.sampleInset,...inset);g.uniform1f(u.radius,Math.min(sw,sh)*.29);g.uniform1f(u.strength,Math.min(pad*.85,Math.min(sw,sh)*.13));
   g.drawArrays(g.TRIANGLE_STRIP,0,4);if(g.isContextLost()||g.getError()!==g.NO_ERROR)throw Error('glass draw failed');ox.globalAlpha=a;ox.drawImage(c,x,y,w,h);glassMode='shader-refraction';
  }else{
   roundRectPath(x,y,w,h,Math.min(w,h)*.29);ox.clip();ox.globalAlpha=a*.70;ox.filter=active==='nt2'?'none':'blur(1.5px)';ox.drawImage(glassSample,pad, pad,sw,sh,x,y,w,h);ox.filter='none';
   const tint=ox.createLinearGradient(x,y,x,y+h);tint.addColorStop(0,'rgba(197,218,255,.15)');tint.addColorStop(.45,'rgba(22,33,60,.07)');tint.addColorStop(1,'rgba(134,161,220,.07)');ox.fillStyle=tint;ox.fillRect(x,y,w,h);const spec=ox.createRadialGradient(x+w*.13,y+h*.02,0,x+w*.13,y+h*.02,w*.65);spec.addColorStop(0,'rgba(222,235,255,.23)');spec.addColorStop(.35,'rgba(197,217,255,.075)');spec.addColorStop(1,'rgba(197,217,255,0)');ox.fillStyle=spec;ox.fillRect(x,y,w,h);glassMode='canvas-sample';
  }
 }catch(e){glassError=String(e.message||e);glassGPU=null;glassMode='gradient';ox.restore();ox.save();ox.globalCompositeOperation='source-over';drawGradientGlass(x,y,w,h,a)}
 finally{ox.restore()}
}

// Screen-space ornament renderer removed; use shared 3D particle batch.
function addRipple(x,y,power=1){
 ripples.push({x:x/W,y:y/H,start:clock,power});
 if(ripples.length>RIPPLE_LIMIT)ripples.shift();
}
function updateParticleRipples(){
 const duration=reduced?.36:.72,short=Math.min(W,H)*2/H;
 ripples=ripples.filter(r=>clock-r.start<duration);
 rippleWidth=ripples.length?short*(reduced?.022:.040):0;
 rippleField.fill(0);
 for(const [i,r] of ripples.entries()){
  const q=clamp((clock-r.start)/duration,0,1),k=i*4;
  rippleField[k]=(2*r.x-1)*A;
  rippleField[k+1]=1-2*r.y;
  rippleField[k+2]=short*(reduced?.042:lerp(.014,.31,q));
  rippleField[k+3]=short*r.power*(reduced?.004:.021)*(1-q)**1.12;
 }
}
function applyParticleWave(x,y,out){
 const px=x*A;
 let dx=0,dy=0;
 for(let k=0;k<ripples.length*4;k+=4){
  const wx=px-rippleField[k],wy=y-rippleField[k+1],r=Math.hypot(wx,wy);
  const side=(rippleField[k+2]-r)/rippleWidth;
  const envelope=Math.max(0,1-Math.abs(side));
  const amount=rippleField[k+3]*6.75*side*envelope**2/Math.max(r,.001);
  dx+=wx*amount;dy+=wy*amount;
 }
 out[0]=x+dx/A;out[1]=y+dy;
}
// Original single-stroke calligraphic paths, arranged in actual writing order.
const HAND=[
'M 84 123 C 119 105 143 59 143 38 C 143 20 124 25 119 53 C 113 80 112 110 110 131 C 130 99 154 53 171 45 C 183 39 185 48 178 65 C 169 88 159 113 153 131 C 179 96 206 52 222 48 C 235 43 234 53 227 70 C 214 103 202 131 220 132 C 231 132 245 121 253 111',
'M 253 111 C 270 102 276 88 265 89 C 251 91 243 112 249 125 C 257 142 281 126 294 112 C 300 104 306 94 306 88 C 307 82 299 84 300 92 C 301 101 312 103 322 99 C 319 109 312 126 321 131 C 329 137 341 126 349 114 C 356 102 363 91 365 85 C 368 79 360 82 360 90 C 361 100 374 101 382 98 C 378 110 370 126 379 131 C 390 138 404 123 413 109',
'M 413 109 C 419 99 425 86 428 87 C 430 88 421 111 418 121 C 413 139 429 134 441 120 C 450 109 458 95 462 88 C 456 106 447 129 438 151 C 430 170 414 187 399 181 C 388 176 403 161 423 157 C 448 151 470 153 489 145',
'M 154 233 C 169 209 156 194 134 199 C 102 206 77 245 79 270 C 82 304 121 299 151 269 C 179 241 193 204 186 195 C 178 184 165 221 158 247 L 147 281 C 157 260 179 239 186 245 C 194 252 174 279 185 284 C 195 290 210 274 220 261',
'M 220 261 C 229 247 234 237 234 231 C 233 225 225 230 228 239 C 231 248 243 250 250 245 C 244 258 235 279 245 284 C 257 290 274 271 283 254 C 287 247 291 240 293 239 C 290 251 275 279 287 284 C 298 290 316 271 324 256 C 332 241 346 232 353 241 C 357 247 344 247 339 250 C 335 254 348 264 346 272 C 344 283 329 289 321 284 C 313 278 329 269 356 270 C 368 268 380 252 389 238',
'M 397 214 C 391 232 380 257 377 271 C 374 292 392 287 409 267 C 415 260 419 251 424 241 L 411 279 C 422 259 440 238 449 243 C 458 248 441 269 437 279 C 449 257 469 238 478 245 C 487 254 465 278 476 284 C 487 290 503 272 513 259',
'M 513 259 C 525 238 544 237 550 248 C 548 258 533 282 519 284 C 505 286 506 269 513 259 C 523 241 541 240 550 248 L 540 273 C 535 288 549 289 563 272 C 578 253 589 236 598 241 C 604 245 593 250 588 252 C 585 257 601 266 597 275 C 592 288 574 291 566 284 C 562 277 580 268 608 267 C 630 263 650 250 663 233',
'M 288 221 C 290 218 293 217 294 220', 'M 368 238 C 380 236 395 234 408 234', 'M 96 313 C 205 329 366 318 484 310 C 575 305 633 310 674 294'];
const pathLengths=[],strokeSamples=[],writeParticles=[];
let writeTotal=0;
function initHand(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width','1');svg.setAttribute('height','1');svg.style.cssText='position:fixed;left:-100px;top:-100px;visibility:hidden';document.body.append(svg);
 for(const [pathIndex,d] of HAND.entries()){
  const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p);
  const l=p.getTotalLength(),n=Math.ceil(l/1.55),arr=[];
  for(let j=0;j<=n;j++){
   const at=l*j/n,pt=p.getPointAtLength(at),q=p.getPointAtLength(Math.min(l,at+1.8)),prev=p.getPointAtLength(Math.max(0,at-1.8)),dx=q.x-prev.x,dy=q.y-prev.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,width=3.4+5.0*Math.abs(dy)/len;
   arr.push([pt.x,pt.y]);
   for(let k=0;k<7;k++){const spread=(k/6*2-1)*width,jitter=Math.sin(j*17.3+k*2.399)*.42;writeParticles.push([pt.x+nx*(spread+jitter),pt.y+ny*(spread+jitter),.62+.38*((j*13+k*7)%23)/22,writeTotal+at,pathIndex])}
  }
  pathLengths.push(l);strokeSamples.push(arr);writeTotal+=l;
 }
 svg.remove();initSignature();
}
// Incremental brush atlas: paint only newly revealed particles, rewind on seek.
const brushAtlas=document.createElement('canvas'),brushCtx=brushAtlas.getContext('2d');brushAtlas.width=1140;brushAtlas.height=518;
let brushCursor=0,brushDist=-1,brushPainted=0;
function brushColor(p,i){const q=.5+.5*Math.sin(p[0]*.041+p[1]*.026);return 'rgba('+Math.round(217+35*q)+','+Math.round(157+65*q)+','+Math.round(80+82*q)+','+(.58+.32*p[2])+')'}
const BRUSH_CHUNK=56;let brushChunks=null,brushChunkBytes=0;
function paintBrushParticle(c,i){const p=writeParticles[i],s=1.8*p[2];c.fillStyle=brushColor(p,i);c.beginPath();c.arc(p[0],p[1],s,0,TAU);c.fill();if(i%5===0){c.fillStyle='rgba(255,251,226,.63)';c.beginPath();c.arc(p[0],p[1],s*.66,0,TAU);c.fill()}}
function prepareBrushChunks(){
 if(brushChunks)return;brushChunks=[];
 for(let first=0;first<writeParticles.length;first+=BRUSH_CHUNK){
  const end=Math.min(first+BRUSH_CHUNK,writeParticles.length),pts=writeParticles.slice(first,end),x=Math.floor(Math.min(...pts.map(p=>p[0]*1.5))-5),y=Math.floor(Math.min(...pts.map(p=>p[1]*1.5))-5),right=Math.ceil(Math.max(...pts.map(p=>p[0]*1.5))+5),bottom=Math.ceil(Math.max(...pts.map(p=>p[1]*1.5))+5),c=document.createElement('canvas');c.width=right-x;c.height=bottom-y;const cx=c.getContext('2d');cx.setTransform(1.5,0,0,1.5,-x,-y);
  for(let i=first;i<end;i++)paintBrushParticle(cx,i);
  brushChunks.push({first,end,until:writeParticles[end-1][3],x,y,c});brushChunkBytes+=c.width*c.height*4;
 }
}
function advanceBrush(dist){
 if(dist<brushDist){brushCtx.setTransform(1,0,0,1,0,0);brushCtx.clearRect(0,0,brushAtlas.width,brushAtlas.height);brushCursor=0}
 brushDist=dist;
 if(active==='nt2'&&brushChunks&&brushCursor%BRUSH_CHUNK===0){
  brushCtx.setTransform(1,0,0,1,0,0);
  while(brushCursor<writeParticles.length){const c=brushChunks[Math.floor(brushCursor/BRUSH_CHUNK)];if(!c||c.until>dist)break;brushCtx.drawImage(c.c,c.x,c.y);brushPainted+=c.end-c.first;brushCursor=c.end}
  return;
 }
 brushCtx.setTransform(1.5,0,0,1.5,0,0);
 while(brushCursor<writeParticles.length&&writeParticles[brushCursor][3]<=dist){paintBrushParticle(brushCtx,brushCursor);brushCursor++;brushPainted++}
}
// A signature is the SAME two word textures in new positions, not a replacement font.
// The original underline travels with Christmas, so no original strokes disappear.
const WORD_GROUPS=[{name:'Merry',from:0,to:2},{name:'Christmas',from:3,to:9}];
let signatureWidth=1,signatureHeight=1,signatureWords=[],wordCacheReady=false;
let layoutPrototype=params.get('review')==='1'&&['legacy','wide-left','square-center','square-left'].includes(params.get('dock'))?params.get('dock'):'auto';
function dockVariant(isSquare,mode){return mode==='auto'?(isSquare?'square-center':'wide-left'):mode}
function wordGeometry(bounds){
 const gap=32,pad=12,width=Math.ceil(bounds.reduce((sum,b)=>sum+b.w,0)+gap+2*pad),height=Math.ceil(Math.max(...bounds.map(b=>b.h))+2*pad);
 let x=pad;const targets=bounds.map(b=>{const out={x,y:(height-b.h)/2,w:b.w,h:b.h};x+=b.w+gap;return out});
 return {width,height,targets};
}
function initSignature(){
 const bounds=WORD_GROUPS.map(g=>{const pts=writeParticles.filter(p=>p[4]>=g.from&&p[4]<=g.to),pad=4;
 const x=Math.floor(Math.min(...pts.map(p=>p[0]))-pad),y=Math.floor(Math.min(...pts.map(p=>p[1]))-pad),right=Math.ceil(Math.max(...pts.map(p=>p[0]))+pad),bottom=Math.ceil(Math.max(...pts.map(p=>p[1]))+pad);
 return {x,y,w:right-x,h:bottom-y}});
 // Word textures are painted directly from the same sampled particles/paint routine,
 // avoiding accidental cross-contamination if descenders overlap another word's crop.
 const geo=wordGeometry(bounds);signatureWidth=geo.width;signatureHeight=geo.height;
 signatureWords=bounds.map((b,i)=>{const texture=document.createElement('canvas');texture.width=Math.ceil(b.w*1.5);texture.height=Math.ceil(b.h*1.5);return {source:b,target:geo.targets[i],texture,ctx:texture.getContext('2d')}});
}
function cacheSignature(){
 if(wordCacheReady)return;
 for(let k=0;k<signatureWords.length;k++){const {source:b,ctx:c,texture}=signatureWords[k],g=WORD_GROUPS[k];c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,texture.width,texture.height);c.setTransform(1.5,0,0,1.5,-b.x*1.5,-b.y*1.5);
 for(let i=0;i<writeParticles.length;i++){const p=writeParticles[i];if(p[4]<g.from||p[4]>g.to)continue;const s=1.8*p[2];c.fillStyle=brushColor(p,i);c.beginPath();c.arc(p[0],p[1],s,0,TAU);c.fill();if(i%5===0){c.fillStyle='rgba(255,251,226,.63)';c.beginPath();c.arc(p[0],p[1],s*.66,0,TAU);c.fill()}}
 }
 wordCacheReady=true;
}
function signatureLayout(w,h,variant,ratio){
 const margin=Math.min(w,h)*.035,maxW=w*(variant==='square-center'?.58:variant==='square-left'?.36:.27),maxH=h*.105;
 const width=Math.min(maxW,maxH*ratio),height=width/ratio;
 return {x:variant==='square-center'?(w-width)/2:margin,y:margin,width,height};
}
function morphWordRect(source,target,from,to,q){
 const a=from.boxW/760,b=to.width/to.designWidth,scale=lerp(a,b,q);
 return {x:lerp(from.left+source.x*a,to.x+target.x*b,q),y:lerp(from.top+source.y*a,to.y+target.y*b,q),w:source.w*scale,h:source.h*scale,scale};
}
function rectUnion(rects,pad,w,h){
 const x=Math.max(0,Math.min(...rects.map(r=>r.x))-pad),y=Math.max(0,Math.min(...rects.map(r=>r.y))-pad),right=Math.min(w,Math.max(...rects.map(r=>r.x+r.w))+pad),bottom=Math.min(h,Math.max(...rects.map(r=>r.y+r.h))+pad);
 return {x,y,w:right-x,h:bottom-y};
}
function cameraForDock(c,w,h,variant,ratio,q,greetingHeight=0){
 if(variant==='legacy'||variant==='wide-left')return c;
 const b=signatureLayout(w,h,variant,ratio),short=Math.min(w,h),pad=short*.007,gap=short*.035;
 const maxTop=1-2*(b.y+b.height+pad+gap+greetingHeight)/h,desiredTop=Math.min(c.top,maxTop);
 const finalScale=c.sc*Math.min(.96,(desiredTop+.80)/(c.top-c.bottom)),sc=lerp(c.sc,finalScale,q),top=lerp(c.top,desiredTop,q),y=top-(c.top-c.y)*sc/c.sc;
 return {...c,sc,y,top,bottom:y+(c.bottom-c.y)*sc/c.sc,half:c.half*sc/c.sc};
}
function reviewCamera(c,t){
 const q=ease((t-CUE.dockStart)/(CUE.dockEnd-CUE.dockStart));
 return cameraForDock(c,W,H,dockVariant(square,layoutPrototype),signatureWidth/signatureHeight,q);
}
function signatureState(t,w=W,h=H,isSquare=square,mode=layoutPrototype){
 const variant=dockVariant(isSquare,mode),q=ease((t-CUE.dockStart)/(CUE.dockEnd-CUE.dockStart)),from=writingLayout(w,h,isSquare,0),to={...signatureLayout(w,h,variant,signatureWidth/signatureHeight),designWidth:signatureWidth};
 const words=signatureWords.map(({source,target})=>morphWordRect(source,target,from,to,q));
 return {variant,q,from,to,words};
}
function drawSignature(t){
 cacheSignature();const state=signatureState(t),{q,words,from}=state,pad=Math.min(W,H)*lerp(.014,.007,q);
 // The glass bounds also evolve continuously. At q=0 they exactly match the full writing panel.
 const union=rectUnion(words,pad,W,H),full={x:from.left-12,y:from.top-10,w:from.boxW+24,h:from.boxH+20},b={x:lerp(full.x,union.x,q),y:lerp(full.y,union.y,q),w:lerp(full.w,union.w,q),h:lerp(full.h,union.h,q)};
 drawGlassPanel(b.x,b.y,b.w,b.h,lerp(.93,.54,q));
 ox.save();ox.globalCompositeOperation='source-over';
 for(let i=0;i<words.length;i++){
  const r=words[i];ox.drawImage(signatureWords[i].texture,r.x,r.y,r.w,r.h);
  if(!reduced&&q>0&&q<1){
   const u=ease(q),x=r.x+r.w*(i===0?u:1-u),y=r.y+r.h*(.54+.18*Math.sin(u*TAU+i));
   const sparkle=Math.sin(Math.PI*q)**2;
   ox.save();ox.globalCompositeOperation='lighter';
   festiveDot('gold',x,y,Math.max(6,r.h*.36),sparkle*.78);
   drawStarGlint(x,y,Math.max(4,r.h*.12),sparkle*.72);
   ox.restore();
  }
 }
 ox.restore();
}

function writingLayout(w,h,isSquare,shrink){
 const boxW=Math.max(1,Math.min(w*.78,h*1.18,740,w-24)),boxH=345*boxW/760;
 const dockW=Math.min(w*(isSquare?.38:.29),h*.46,330),dockScale=dockW/boxW;
 const panelScale=lerp(1,dockScale,shrink),panelCX=lerp(w/2,Math.max(16,w*.032)+dockW/2,shrink),panelCY=lerp(h*.16+boxH*.5,Math.max(18,h*.045)+boxH*dockScale/2,shrink);
 return {boxW,boxH,panelScale,panelCX,panelCY,left:panelCX-boxW*panelScale/2,top:panelCY-boxH*panelScale/2};
}
function writingProgress(t){return clamp((t-WRITE_START)/(WRITE_END-WRITE_START),0,1)}
function penAt(dist){
 let remain=clamp(dist,0,writeTotal);
 for(let i=0;i<pathLengths.length;i++){if(remain<=pathLengths[i]||i===pathLengths.length-1){const arr=strokeSamples[i],f=clamp(remain/Math.max(1e-9,pathLengths[i]),0,1)*(arr.length-1),a=Math.floor(f),b=Math.min(arr.length-1,a+1);return {x:lerp(arr[a][0],arr[b][0],f-a),y:lerp(arr[a][1],arr[b][1],f-a),stroke:i}}remain-=pathLengths[i]}
 return {x:0,y:0,stroke:0};
}
function quadraticPoint(a,b,c,u){const v=1-u;return [v*v*a[0]+2*v*u*b[0]+u*u*c[0],v*v*a[1]+2*v*u*b[1]+u*u*c[1]]}
function writingEffectBudget(profile){return ({high:180,balanced:120,nt2:88,car:76,lite:44,safe:28})[profile]||44}
function drawGather(t,from){
 if(t<CUE.gather||t>=WRITE_START||reduced)return;
 const u=clamp((t-CUE.gather)/(WRITE_START-CUE.gather),0,1),cam=reviewCamera(cachedCamera(A),t),a=projectPoint([0,3.38,0],0,cam.sc,0,cam.y),first=penAt(0),z=[from.left+first.x*from.boxW/760,from.top+first.y*from.boxW/760],control=[W*.32,Math.min(a[1],z[1])-H*.09],n=writingEffectBudget(active);
 ox.save();ox.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){const d=i/n,v=clamp(u*1.65-d*.65,0,1);if(v<=0)continue;const p=quadraticPoint(a,control,z,ease(v)),spread=(1-v)*Math.min(W,H)*.033,ang=i*2.399963;ox.fillStyle='rgba(255,216,147,'+(.18+.68*v)*Math.sin(Math.PI*clamp(u+.08,0,1))+')';ox.beginPath();ox.arc(p[0]+Math.cos(ang)*spread,p[1]+Math.sin(ang)*spread,.65+1.1*(i%7)/6,0,TAU);ox.fill()}
 const head=quadraticPoint(a,control,z,ease(u));flare(head[0],head[1],Math.min(W,H)*.045,.65*Math.sin(Math.PI*u));ox.restore();
}
function drawPenTrail(dist,ratio){
 const head=penAt(dist),maxTrail=writeTotal*.044,n=Math.min(42,writingEffectBudget(active));
 const x=head.x*ratio,y=head.y*ratio;
 ox.save();ox.globalCompositeOperation='lighter';
 if(!reduced){
  const length=Math.max(9,ratio*29);
  drawStarGlint(x,y,length,.78);
  for(let i=0;i<12;i++){
   const age=((i*.61803399+dist/writeTotal*21)%1),a=i*2.399963,rad=length*(.25+1.8*age);
   festiveDot(i%4===0?'rose':'gold',x+Math.cos(a)*rad,y+Math.sin(a)*rad+length*age*age*.38,
    Math.max(3,ratio*8)*(1-.55*age),.86*(1-age)**2);
  }
 }
 if(!reduced)for(let i=n;i>=1;i--){const f=i/n,p=penAt(Math.max(0,dist-f*maxTrail));if(p.stroke!==head.stroke)continue;const a=(1-f)*.68;ox.fillStyle='rgba(255,210,124,'+a+')';ox.beginPath();ox.arc(p.x*ratio,p.y*ratio,Math.max(.7,ratio*(4.8-3.4*f)),0,TAU);ox.fill()}
 flare(head.x*ratio,head.y*ratio,Math.max(11,ratio*27),.88);ox.restore();
}
function drawStarGlint(x,y,r,alpha){
 if(alpha<=.008)return;
 ox.save();ox.translate(x,y);ox.globalAlpha=alpha;ox.fillStyle='#fff2c9';
 ox.beginPath();ox.moveTo(-r,0);ox.lineTo(-r*.12,-r*.10);ox.lineTo(0,-r*.67);
 ox.lineTo(r*.12,-r*.10);ox.lineTo(r,0);ox.lineTo(r*.12,r*.10);ox.lineTo(0,r*.67);
 ox.lineTo(-r*.12,r*.10);ox.closePath();ox.fill();ox.restore();
}
function drawGoldSweep(t,w,h){
 if(t<WRITE_END||t>=CUE.dockStart||reduced)return;
 const q=clamp((t-WRITE_END)/(CUE.dockStart-WRITE_END),0,1),cx=lerp(-w*.2,w*1.2,q),band=w*.13;
 // Clip with existing brush alpha; highlights never illuminate unwritten pixels.
 sweepCtx.setTransform(1,0,0,1,0,0);sweepCtx.clearRect(0,0,sweepAtlas.width,sweepAtlas.height);sweepCtx.globalCompositeOperation='source-over';sweepCtx.drawImage(brushAtlas,0,0,sweepAtlas.width,sweepAtlas.height);
 sweepCtx.globalCompositeOperation='source-in';const x=cx/w*sweepAtlas.width,b=band/w*sweepAtlas.width,g=sweepCtx.createLinearGradient(x-b,b*.58,x+b,0);g.addColorStop(0,'rgba(255,174,88,0)');g.addColorStop(.29,'rgba(255,178,95,.39)');g.addColorStop(.52,'rgba(255,250,216,.92)');g.addColorStop(.71,'rgba(159,229,255,.57)');g.addColorStop(1,'rgba(159,229,255,0)');sweepCtx.fillStyle=g;sweepCtx.fillRect(0,0,sweepAtlas.width,sweepAtlas.height);sweepCtx.globalCompositeOperation='source-over';
 ox.save();ox.globalCompositeOperation='lighter';ox.drawImage(sweepAtlas,0,0,w,h);
 for(let i=0;i<24;i++){
  const p=penAt(writeTotal*(i+.45)/24),px=p.x*w/760,py=p.y*h/345;
  const light=1-clamp(Math.abs(px-cx)/band,0,1);
  if(light>0){
   const radius=Math.max(4,w*(.013+(i%3)*.004));
   festiveDot(i%3===0?'ice':'gold',px,py,radius*2.4,light*.82);
   drawStarGlint(px,py,radius,light**2);
  }
 }
 ox.restore();
}
const sweepAtlas=document.createElement('canvas'),sweepCtx=sweepAtlas.getContext('2d');sweepAtlas.width=760;sweepAtlas.height=345;
const greetingPanel=$('personalGreeting'),greetingName=$('greetingName'),greetingMessage=$('greetingMessage');
function updateGreetingText(){
 greetingName.textContent=greeting.name?'To '+greeting.name:'';
 greetingName.hidden=!greeting.name;
 greetingMessage.textContent=greeting.msg;
 greetingMessage.hidden=!greeting.msg;
}
function revealGreeting(t){
 const visible=started&&t>=CUE.dockEnd&&Boolean(greeting.name||greeting.msg);
 if(greetingPanel.hidden!==!visible)greetingPanel.hidden=!visible;
}
updateGreetingText();
function drawWriting(t){
 const from=writingLayout(W,H,square,0);
 if(t<WRITE_START){glassMode='inactive';drawGather(t,from);return}
 const write=writingProgress(t),dist=writeTotal*write,variant=dockVariant(square,layoutPrototype),shrink=ease((t-CUE.dockStart)/(CUE.dockEnd-CUE.dockStart));
 advanceBrush(dist);
 if(variant!=='legacy'&&t>CUE.dockStart){drawSignature(t);return}
 const {boxW,boxH,panelScale,panelCX,panelCY,left,top}=writingLayout(W,H,square,variant==='legacy'?shrink:0),ratio=boxW/760;
 const glassAlpha=lerp(.18,.93,ease((write-.32)/.68))*ease(write*7);
 drawGlassPanel(left-12*panelScale,top-10*panelScale,boxW*panelScale+24*panelScale,boxH*panelScale+20*panelScale,glassAlpha);
 ox.save();ox.translate(panelCX,panelCY);ox.scale(panelScale,panelScale);ox.translate(-boxW/2,-boxH/2);ox.globalCompositeOperation='source-over';ox.drawImage(brushAtlas,0,0,boxW,boxH);
 if(write<1)drawPenTrail(dist,ratio);else drawGoldSweep(t,boxW,boxH);
 ox.restore();
}

// One continuous timeline; no chapter panels, no scene-dependent interaction changes.
function stage(t){
 const intro=ease(t/CUE.formEnd),flatten=ease((t-CUE.tiltStart)/(CUE.tiltEnd-CUE.tiltStart)),treeIn=ease((t-CUE.tiltEnd)/(CUE.treeEnd-CUE.tiltEnd)),orn=ease((t-CUE.decorStart)/(CUE.decorEnd-CUE.decorStart)),focus=ease((t-CUE.gather)/1.5)*(1-ease((t-CUE.dockStart)/(CUE.dockEnd-CUE.dockStart)));
 return {galaxy:lerp(.38+.62*intro,.32,flatten),flatten,tree:treeIn,orn,treeIn,focus};
}
function updateBless(t,f){}
function once(key,at,fn){if(showTime>=at&&!events.has(key)){events.add(key);fn()}}
// Native media may report "playing" while currentTime remains fixed (e.g. buffering
// or unavailable native multichannel playback). Never let that clock block the show.
function makeShowClock(){
 let lastMedia=null,stalled=0,fallback=false,realigned=false,source='wall';
 return {
  reset(){lastMedia=null;stalled=0;fallback=false;realigned=false;source='wall'},
  step(t,dt,mt){
   dt=Math.max(0,Number.isFinite(dt)?dt:0);
   if(!Number.isFinite(mt)){this.reset();return {time:t+dt,realign:false}}
   const advanced=lastMedia!==null&&mt>lastMedia+0.0001;
   if(lastMedia===null||advanced)stalled=0;else stalled+=dt;
   lastMedia=mt;
   if(stalled>=1.2)fallback=true;
   if(fallback){
    // Once fallback begins, continue monotonically on the wall clock for this
    // run. If media later moves, align it once; no repeated seek/rebuffer loop.
    source='wall-stalled-media';
    const realign=advanced&&!realigned&&Math.abs(mt-t)>.35;
    if(advanced&&!realigned)realigned=true;
    return {time:t+dt,realign};
   }
   source='media';
   return {time:Math.max(t,mt),realign:false};
  },
  diag(){return {source,stalledSeconds:Math.round(stalled*100)/100,mediaTime:lastMedia,fallback,realigned}}
 };
}
const showClock=makeShowClock();
function timeline(dt){
 if(!started||paused||finished)return;
 const next=showClock.step(showTime,dt,vehicleAudio?.time());showTime=Math.min(END,next.time);
 if(next.realign)vehicleAudio?.alignClock(showTime);
 if($('progress'))$('progress').style.width=showTime/END*100+'%';
 once('s1',1.3,()=>meteor(.08,.24,1,-.08));once('s2',CUE.tiltEnd+.3,()=>meteor(.12,.70,1,-.55));once('peak',CUE.peak,()=>{if(!reduced){const c=sceneCamera(A),p=projectPoint([0,FLOOR_Y,0],0,c.sc,0,c.y);addRipple(p[0],p[1],.55)}});
 if(showTime>=END)finished=true;
}
let nebulaX=0,nebulaY=0;
function render(now){let dt=Math.max(0,(now-last)/1000);last=now;if(document.hidden){requestAnimationFrame(render);return}if(!paused){clock+=dt;timeline(dt);triggerHold(now);if(playing&&analyser){analyser.getByteFrequencyData(bins);let n=0;for(let i=1;i<15;i++)n+=bins[i];beat+=(n/14/255-beat)*.13}else beat*=.95}let p=profiles[active];if(Number.isFinite(lastDraw)&&nextDraw&&now+1<nextDraw){requestAnimationFrame(render);return}
 let rd=paused||!Number.isFinite(lastDraw)?0:Math.min(.12,Math.max(0,(now-lastDraw)/1000));nextDraw=drawDeadline(now,Number.isFinite(lastDraw)?nextDraw:0,p.fps);lastDraw=now;let t=started?showTime:0,s=stage(t);const hs=heartState(t,clock,heartAt,heartQueued);heartAt=hs.at;heartQueued=hs.queued;heartMix=hs.mix;const ss=shapeState(t,clock);shapeMix=ss.mix;shapeDrawn=rayDrawn=0;const effectMix=Math.max(heartMix,shapeMix),decorFade=1-effectMix;applyFrameZoom(effectMix);
 const flatten=started?s.flatten:0,treeAlpha=started?s.tree*(1-.35*s.focus):0,ornAlpha=started?s.orn*(1-.42*s.focus)*decorFade:0,gAlpha=started?s.galaxy:.84,camera=reviewCamera(cachedCamera(A),t),treeX=0,treeSc=camera.sc,treeY=camera.y,angle=reduced?0:clock*.075,gd=$('galaxyDust'),g=galaxyState(started?t:CUE.formEnd,clock,reduced),gcam=galaxyCamera(g,A,camera),fest=festivalState(t,clock,reduced),fb=festiveBudget(active),rb=started&&decorFade>.003?festiveRibbonOpts(fest,camera,angle,fb):null;if(rb)rb.alpha*=decorFade;
 document.body.style.setProperty('--scene-dim',String(lerp(.76,.48,flatten)));gd.style.opacity='0';nebulaX=reduced?0:Math.sin(clock*.034)*1.2;nebulaY=reduced?0:Math.cos(clock*.027)*.9;document.body.style.setProperty('--nebula-drift-x',nebulaX+'%');document.body.style.setProperty('--nebula-drift-y',nebulaY+'%');

renderNt2Layer(g,gcam,camera,angle,s.treeIn,treeAlpha*decorFade,effectMix);
updateParticleRipples();
if(gl){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4fv(unis.waves,rippleField);for(let [k,v] of Object.entries({time:reduced?0:clock,aspect:A,dpr,beat,force:reduced?0:pointer.force,waveWidth:rippleWidth,spiral:reduced?0:1,giftMotion:reduced?0:giftMotionAmplitude()}))gl.uniform1f(unis[k],v);gl.uniform2f(unis.pointer,pointer.x,pointer.y)}else if(ctx){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalCompositeOperation='lighter'}
draw(stars,Math.round(p.stars*lerp(1,.33,effectMix)),{kind:1,sc:scale*1.65,alpha:lerp(.55,.32,flatten)*(1-.85*effectMix),size:.92});
 const rayWeight=shapeType==='wing'?wingRayWeight(ss.age,reduced):0;
 drawGalaxy(g,gcam,p,effectMix,1-rayWeight);
 if(rayWeight>0)drawWingRays(p,{y:treeY},ss.age,effectMix,rayWeight);
 draw(rings,p.rings,{angle:clock*.05,sc:treeSc,x:treeX,y:treeY,alpha:treeAlpha*.08*decorFade,size:.85});
 draw(trunk,Math.min(trunk.n,Math.round(p.tree*.025)),{angle,sc:treeSc,y:treeY,alpha:treeAlpha*decorFade,size:2.24});
 const treeSource=active==='nt2'?nt2TreeBatch():tree,treeOpts={kind:-2,angle,sc:treeSc,x:treeX,y:treeY,alpha:treeAlpha*(active==='nt2'?1.14:1),m:s.treeIn,size:({high:1.28,balanced:1.40,nt2:1.42,car:1.36,lite:1.75,safe:1.90})[active]};
 if(shapeMix>.0001){heartDrawn=heartMainDrawn=heartSatelliteDrawn=heartSatelliteCount=0;heartFrame=null;drawTreeShape(treeSource,p,treeOpts,shapeMix,ss.age)}else drawTreeWithHeart(treeSource,p,treeOpts,heartMix,hs.age);
 const starAlpha=started?ease((t-(CUE.treeEnd-.5))/1.4)*(1-.35*s.focus)*decorFade:0;draw(crown,active==='high'?840:active==='balanced'?680:active==='nt2'?680:active==='car'?520:active==='lite'?360:240,{kind:2,angle:0,sc:treeSc,x:treeX,y:treeY,alpha:starAlpha,size:active==='safe'?1.65:1.2});
 drawDecorLOD({kind:-1,angle,sc:treeSc,x:treeX,y:treeY,alpha:ornAlpha,m:s.orn,size:active==='safe'?2.10:1.85},s.treeIn,rb);
 if(started)drawVioletOrbit(fest,camera,angle,effectMix);
 if(started&&festiveLayers.ribbon)drawParticleGifts(t,s.focus,effectMix);
 if(ctx)ctx.globalAlpha=1;

ox.setTransform(overlay.width/W,0,0,overlay.height/H,0,0);ox.clearRect(0,0,W,H);ox.globalCompositeOperation='lighter';if(effectMix<.80)drawGalaxyAtmosphere(g,gcam,t);if(starAlpha>.02){const top=projectPoint([0,3.38,0],0,treeSc,treeX,treeY),peak=Math.exp(-Math.pow((t-CUE.peak)/.56,2));flare(top[0],top[1],Math.min(W,H)*(.028+.025*peak),starAlpha*(.37+.35*peak))}
festiveActual={ribbon:rb?rb.n:0,energy:0,fireworks:0,foreground:0};if(started&&effectMix<.35){festiveActual.fireworks=drawFestiveFireworks(fest,camera,fb);festiveActual.energy=drawFestiveEnergy(fest,camera,fb,clock);festiveActual.foreground=drawFestiveForeground(fest,fb,clock);drawHolidayLights(t,camera,angle,clock,s.focus)}if(t>=CUE.tiltEnd&&effectMix<.35)renderSnow(rd);renderFire(rd);renderComets(rd);if(started&&effectMix<.35)drawWriting(t);else glassMode='gradient';revealGreeting(t);ox.globalCompositeOperation='source-over';renderSerial++;
 if(started&&!paused&&!reviewSeeking){const stamp=performance.now();addFrameSample(stamp);addPhaseSample(stamp,t)}
 // Query once per diagnostic window, not per draw. Preserve first/last visible error.
 if(gl&&(reviewSeeking||now-perfStart>2500)){const error=gl.getError();if(error!==gl.NO_ERROR){glErrors++;lastGLError=error}}
 perfFrames++;if(now-perfStart>2500){fps=perfFrames*1000/(now-perfStart);perfFrames=0;perfStart=now;if((requested==='auto'||active==='nt2')&&started&&!paused&&!reviewSeeking&&gl){badWindows=fps<p.fps*.72?badWindows+1:0;if(badWindows>=2){let changed=false;if(active==='nt2'){if(nt2Tier<2){nt2Tier++;changed=true}}else if(requested==='auto'){const next=active==='high'?'balanced':active==='balanced'?'nt2':active==='car'?'lite':active;changed=next!==active;active=next}sparks.length=Math.min(sparks.length,profiles[active].fx);badWindows=0;if(changed){resetFrameStats();resize();prepareVisualResources()}}}updateDiag()}requestAnimationFrame(render)}
let chromeTimer=0;
function revealChrome(){document.body.classList.add('chrome-visible');clearTimeout(chromeTimer);chromeTimer=setTimeout(()=>{if(!$('panel').hidden||!$('formPanel').hidden){revealChrome();return}document.body.classList.remove('chrome-visible')},3200)}
function installChrome(){document.addEventListener('pointerdown',revealChrome,{passive:true});document.addEventListener('focusin',revealChrome);document.addEventListener('keydown',revealChrome)}

const boundCanvases=new WeakSet();
function strokeDistance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
function normalizeStroke(input,n=48){
 if(input.length<2)return null;
 const total=input.slice(1).reduce((s,p,i)=>s+strokeDistance(p,input[i]),0);if(total<=0)return null;
 const res=[input[0].slice(0,2)];let pos=0,i=1;
 for(let k=1;k<n;k++){const target=total*k/n;while(i<input.length-1&&pos+strokeDistance(input[i-1],input[i])<target){pos+=strokeDistance(input[i-1],input[i]);i++}
  const a=input[i-1],b=input[i],l=strokeDistance(a,b),f=l?clamp((target-pos)/l,0,1):0;res.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)])}
 const xs=res.map(p=>p[0]),ys=res.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),scale=Math.max(x1-x0,y1-y0,1);
 return res.map(p=>[(p[0]-(x0+x1)/2)/scale,(p[1]-(y0+y1)/2)/scale]);
}
let gestureTemplates=null;
function templateScore(points,template){let best=Infinity;const n=points.length;
 for(let direction of [1,-1])for(let offset=0;offset<n;offset++){let sum=0;for(let i=0;i<n;i++)sum+=strokeDistance(points[i],template[(offset+direction*i+n)%n]);best=Math.min(best,sum/n)}return best}
function classifyStroke(points,w,h){
 if(points.length<2)return 'none';
 const a=points[0],b=points.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],dist=Math.hypot(dx,dy),duration=Math.max(1,b[2]-a[2]);
 const length=points.slice(1).reduce((s,p,i)=>s+strokeDistance(p,points[i]),0);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),bw=Math.max(...xs)-Math.min(...xs),bh=Math.max(...ys)-Math.min(...ys),diag=Math.hypot(bw,bh),short=Math.min(w,h);
 if(points.length>=7&&Math.min(bw,bh)>=Math.max(40,short*.050)&&bw/bh>.48&&bw/bh<1.95&&dist<diag*.43&&length>diag*1.40&&duration<20000){
  const closed=[...points,b===a?a:points[0]],p=normalizeStroke(closed);
  if(!gestureTemplates){const shapes=[];for(const tilt of [-.32,-.16,0,.16,.32]){
    const c=Math.cos(tilt),s=Math.sin(tilt),r=Array.from({length:193},(_,i)=>{const [x,y]=heartPathPoint(i/192*TAU);return [c*x-s*y,s*x+c*y]});shapes.push(normalizeStroke(r))}
   const circle=normalizeStroke(Array.from({length:193},(_,i)=>[Math.cos(i/192*TAU),Math.sin(i/192*TAU)]));gestureTemplates={shapes,circle}}
  const score=Math.min(...gestureTemplates.shapes.map(s=>templateScore(p,s))),round=templateScore(p,gestureTemplates.circle);
  if(points.length>=12&&Math.min(bw,bh)>=Math.max(70,short*.085)&&bw/bh<1.9&&dist<diag*.26&&length>diag*1.55&&duration<4500&&score<.115&&score+.018<round)return 'heart';
  // Closed circles are intentionally ignored; the template only protects heart recognition.
 }
 if(points.length>=4&&duration<=3200&&bw>=short*.12&&bh>=short*.09&&dist>diag*.48){
  let k=0;for(let i=1;i<points.length;i++)if(points[i][1]>points[k][1])k=i;
  const v=points[k],left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),leg1=points.slice(1,k+1).reduce((sum,p,i)=>sum+strokeDistance(p,points[i]),0),leg2=length-leg1;
  let i=k-1,j=k+1;while(i>0&&strokeDistance(points[i],v)<diag*.14)i--;while(j<points.length-1&&strokeDistance(points[j],v)<diag*.14)j++;const u1=points[i]||v,u2=points[j]||v,l1=strokeDistance(u1,v),l2=strokeDistance(u2,v),corner=l1*l2?((u1[0]-v[0])*(u2[0]-v[0])+(u1[1]-v[1])*(u2[1]-v[1]))/(l1*l2):-1;
  if(corner>-.55&&k>0&&k<points.length-1&&v[0]>left+bw*.15&&v[0]<right-bw*.15&&v[1]-Math.max(a[1],b[1])>bh*.58&&Math.abs(a[1]-b[1])<bh*.42&&leg1>0&&leg2>0&&strokeDistance(a,v)/leg1>.83&&strokeDistance(b,v)/leg2>.83)return 'v';
 }
 const threshold=clamp(short*.22,120,240),straight=length>0?dist/length:0;
 if(dy<=-threshold&&Math.abs(dx)<=-dy*.50&&straight>=.76&&duration<=1100&&dist/duration>=.32)return 'up-firework';
 if(dist>=threshold&&duration<=1100&&straight>=.70&&dist/duration>=.92)return 'meteor';
 return 'none';
}
function appendStroke(x,y,t,final=false){
 const a=pointer.stroke.at(-1);if(!final&&a&&Math.hypot(x-a[0],y-a[1])<3)return;
 if(pointer.stroke.length>=160)pointer.stroke=pointer.stroke.filter((_,i)=>i===0||i%2===0);
 pointer.stroke.push([x,y,t]);
}

function clearPointer(){contacts.clear();multiTouch=false;pinch=null;clearSinglePointer()}
function clearSinglePointer(){
 pointer.down=false;
 pointer.id=null;
 pointer.force=0;pointer.stroke=[];
}
function triggerHold(now){
 if(!pointer.down||pointer.dragged||pointer.held||now-pointer.start<HOLD_MS)return;
 pointer.held=true;
 // On touchscreens the next move can arrive late under heavy rendering. Arm the
 // long press, but let a subsequent stroke win until release.
 if(pointer.touch){toast('松开释放烟花');return}
 pointer.fired=true;lastGesture='hold';
 burst((pointer.x+1)/2,(1-pointer.y)/2,Math.floor(profiles[active].fx*.60));
}
function pinchMetrics(){const [a,b]=[...contacts.values()];return {distance:Math.max(8,Math.hypot(a[0]-b[0],a[1]-b[1])),center:[(a[0]+b[0])/W-1,1-(a[1]+b[1])/H]}}
function bindPointer(){
 if(boundCanvases.has(canvas))return;
 boundCanvases.add(canvas);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(!started||paused||e.button!==0)return;
  if(e.pointerType==='touch'){
   contacts.set(e.pointerId,[e.clientX,e.clientY]);try{canvas.setPointerCapture(e.pointerId)}catch{}
   if(contacts.size>=2||multiTouch){
    multiTouch=true;clearSinglePointer();
    if(contacts.size===2&&showTime>=CUE.treeEnd&&heartAt===null&&shapeAt===null){const m=pinchMetrics();pinch={...m,base:{...viewZoom}};zoomCount++;lastGesture='pinch'}else pinch=null;
    return;
   }
  }
  if(pointer.down)return;
  const now=performance.now();
  Object.assign(pointer,{id:e.pointerId,down:true,start:now,sx:e.clientX,sy:e.clientY,
   x:e.clientX/W*2-1,y:1-e.clientY/H*2,touch:e.pointerType==='touch',held:false,dragged:false,fired:false,
   force:0,history:[[e.clientX,e.clientY,now]],stroke:[[e.clientX,e.clientY,now]]});
  try{canvas.setPointerCapture(e.pointerId)}catch{}
 });
 canvas.addEventListener('pointermove',e=>{
  if(contacts.has(e.pointerId))contacts.set(e.pointerId,[e.clientX,e.clientY]);
  if(multiTouch){if(pinch&&contacts.size===2){const m=pinchMetrics();Object.assign(viewZoom,zoomCamera(pinch.base,m.distance/pinch.distance,pinch.center,m.center));updateZoomControl()}return}
  if(e.pointerId!==pointer.id||(pointer.held&&!pointer.touch))return;
  const now=performance.now(),dx=e.clientX-pointer.sx,dy=e.clientY-pointer.sy,dist=Math.hypot(dx,dy);
  pointer.x=e.clientX/W*2-1;
  pointer.y=1-e.clientY/H*2;
  if(dist>TAP_SLOP){pointer.dragged=true;if(pointer.touch)pointer.held=false}
  if(!pointer.dragged)return;
  pointer.force=1.25;
  for(const q of (e.getCoalescedEvents?.()||[]))appendStroke(q.clientX,q.clientY,now);
  appendStroke(e.clientX,e.clientY,now);
 });
 canvas.addEventListener('pointerup',e=>{
  if(multiTouch){contacts.delete(e.pointerId);pinch=null;if(!contacts.size){multiTouch=false;clearSinglePointer()}return}
  contacts.delete(e.pointerId);
  if(e.pointerId!==pointer.id)return;
  const now=performance.now();
  if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>TAP_SLOP){pointer.dragged=true;if(pointer.touch)pointer.held=false}
  pointer.x=e.clientX/W*2-1;
  pointer.y=1-e.clientY/H*2;
  triggerHold(now);
  if(pointer.held&&pointer.touch&&!pointer.dragged&&!pointer.fired){pointer.fired=true;lastGesture='hold';burst((pointer.x+1)/2,(1-pointer.y)/2,Math.floor(profiles[active].fx*.60))}
  if(!pointer.held&&!pointer.dragged){addRipple(e.clientX,e.clientY,1.35);lastGesture='tap'}
  else if(!pointer.held&&pointer.dragged){appendStroke(e.clientX,e.clientY,now,true);const kind=classifyStroke(pointer.stroke,W,H);
   if(kind==='heart')triggerHeart();
   else if(kind==='v')triggerShape('wing');
   else if(kind==='up-firework')launchSwipeRocket(pointer.sx,pointer.sy,e.clientX,e.clientY);
   else if(kind==='meteor'){const dx=e.clientX-pointer.sx,dy=e.clientY-pointer.sy;gestureCount++;lastGesture='meteor';meteor((pointer.sx+dx*.18)/W,(pointer.sy+dy*.18)/H,dx,dy)}
  }
  clearPointer();
 });
 for(const type of ['pointercancel','lostpointercapture']){
  canvas.addEventListener(type,e=>{if(contacts.has(e.pointerId))contacts.delete(e.pointerId);if(multiTouch){pinch=null;if(!contacts.size)multiTouch=false;clearSinglePointer();return}if(e.pointerId===pointer.id)clearSinglePointer()});
 }
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();contextLosses++;fallback('WebGL context lost');toast('已切换兼容模式');
 });
}
function updateDiag(){if(!$('diag'))return;if($('actualQuality')){$('actualQuality').textContent='实际画质：'+active.toUpperCase()+' · '+renderer+(requested!==active&&requested!=='auto'?'（请求 '+requested.toUpperCase()+'）':'');$('actualQuality').classList.toggle('degraded',requested!=='auto'&&requested!==active)}let p=profiles[active];let data={version:BUILD,frameIntervals:frameStats(),phaseFrameIntervals:phaseStats(),nt2Layers:nt2LayerInfo(),renderSerial,glErrors,lastGLError,contextLosses,glassContextLosses,cue:cueAt(showTime),events:[...events],pools:{sparks:sparks.length,comets:comets.length,ripples:ripples.length,snow:snow.length},paused,finished,requestedProfile:requested,profile:active,renderer,gpu,webgl:glVersion,viewport:`${W}×${H}`,render:`${canvas.width}×${canvas.height}`,fps:Math.round(fps),layout:square?'square':'wide',galaxyParticles:p.galaxy,galaxyLayers:galaxyBudget(p.galaxy),galaxyState:galaxyState(showTime,clock,reduced),layoutPrototype,dockVariant:dockVariant(square,layoutPrototype),writingEffectsBudget:writingEffectBudget(active),wordCacheReady,festiveBudget:festiveBudget(active),festiveActual,festiveLayers,treeParticles:p.tree,effectsBudget:p.fx,decorParticles:18*decorBudget(active),occlusion:occlusionMode,glass:glassMode,glassError,brushCursor,brushPainted,snowParticles:snow.length,gestureDistance:Math.round(clamp(Math.min(W,H)*.22,120,240)),gestureSpeed:1.25,gestureCount,meteorCount,fireCount,heartCount,swipeFireCount,lastGesture,heartDrawn,heartMainDrawn,heartSatelliteDrawn,heartSatelliteCount,heartMix,heartQueued,heartExtraParticles:0,wave6:shapeDiag(),heartStyle:heartVisualDiag(),visualWarmup:visualWarmupDiag(),heartAge:heartAt===null?null:clock-heartAt,rocketBoomAge:rocketBoomAt===null?null:clock-rocketBoomAt,violetDrawn,showTime:Math.round(showTime*10)/10,timelineClock:showClock.diag(),vehicleAudio:vehicleAudio?.diag()??null,audio:{mode:outputChannels>=6?'multichannel PCM':outputChannels?'stereo/mono PCM':'inactive',outputChannels,maxChannelCount:ac?.destination.maxChannelCount??null},viewportFullscreen:Boolean(document.fullscreenElement||document.webkitFullscreenElement),userAgent:navigator.userAgent,webglError};window.NOEL_DIAG=data;$('diag').textContent=JSON.stringify(data,null,2);if($('profile'))$('profile').textContent=`${active.toUpperCase()} · ${renderer} · ${fps?Math.round(fps)+' FPS':'测速中'}`}
function toast(s){$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),3000)}
let visualWarmupMs=0,visualWarmupDone=false;
function visualWarmupDiag(){return {ready:visualWarmupDone,ms:Math.round(visualWarmupMs),treeAtlas:!!treeAtlas,wordCache:wordCacheReady,brushChunks:brushChunks?.length||0,brushChunkBytes,depthProxyVertices:nt2OcclusionProxy?.n||0}}
function prepareVisualResources(){const begin=performance.now();if(active==='nt2'){const source=nt2TreeBatch();initGestureHeart(source);initShape(source,'wing');initWingRays();nt2DepthProxy();nt2TreeAtlas();nt2DustAtlas();nt2GlowAtlas();prepareBrushChunks();for(const k of ['gold','rose','teal','ice'])festiveSprite(k)}else{initGestureHeart(tree);initShape(tree,'wing');initWingRays()}cacheSignature();visualWarmupMs+=performance.now()-begin;visualWarmupDone=true}
function start(withMusic){if(vehicleAudio&&!vehicleAudio.isReady())return;prepareVisualResources();vehicleAudio?.reset();started=true;paused=false;finished=false;reviewSeeking=false;resetPhaseStats();resetFrameStats();nt2GlassCache=null;nt2LastLayer=-Infinity;last=performance.now();showTime=0;showClock.reset();clock=0;seed=924;clearPointer();gestureCount=meteorCount=fireCount=heartCount=swipeFireCount=0;resetGestureHeart();resetShapes();resetView();zoomCount=0;rocketBoomAt=null;lastGesture='none';events.clear();comets=[];sparks=[];ripples=[];initSnow();initOrnaments();advanceBrush(-1);$('start').hidden=true;document.body.classList.add('playing');revealChrome();$('pause').textContent='Ⅱ 暂停';if(withMusic||vehicleAudio&&playing)music(true);else if(playing&&ac){stopScheduledMusic();ac.resume().then(schedule).catch(()=>{})}updateDiag()}
let ac,analyser,master,musicTimer,nextNote=0,noteIdx=0,playing=false,bins,noise,voicesByPart,outputChannels=0;
const musicVoices=new Set();
const SCORE=[
 {chord:[48,55,60,64,67],notes:[72,0,76,79,84,0,79,76]},
 {chord:[43,55,59,62,67],notes:[74,0,79,83,86,0,83,79]},
 {chord:[45,52,57,60,64],notes:[81,0,84,79,76,0,79,81]},
 {chord:[41,53,57,60,65],notes:[84,0,81,77,81,0,79,77]},
 {chord:[48,55,60,64,67],notes:[88,0,84,79,84,0,88,91]},
 {chord:[41,53,57,60,65],notes:[89,0,84,81,84,0,81,77]},
 {chord:[43,50,55,59,65],notes:[79,0,83,86,89,0,86,83]},
 {chord:[48,55,60,64,67],notes:[84,0,79,76,84,0,0,79]}
];
const MUSIC_STEP=60/120/2;
function chooseOutputChannels(maximum){return maximum>=8?8:maximum>=6?6:maximum===1?1:2}
function initMusicGraph(){
 const reported=ac.destination.maxChannelCount;
 outputChannels=chooseOutputChannels(reported);
 try{ac.destination.channelCount=outputChannels}
 catch{outputChannels=ac.destination.channelCount}
 master=ac.createGain();master.gain.value=.0001;
 analyser=ac.createAnalyser();analyser.fftSize=256;bins=new Uint8Array(analyser.frequencyBinCount);
 master.connect(analyser).connect(ac.destination);
 const merger=ac.createChannelMerger(outputChannels);
 merger.connect(master);
 const multichannel=outputChannels>=6;
 // Web Audio's first six speaker slots are L, R, C, LFE, SL and SR.
 // Rear sends are used only when the destination exposes two further channels.
 const sends={
  lead:multichannel?[[0,.66],[1,.66],[2,.34]]:[[0,.88],[1,.69]],
  bells:multichannel?[[0,.50],[1,.44],[4,.63],[5,.71],...(outputChannels===8?[[6,.31],[7,.37]]:[])]:[[0,.62],[1,.89]],
  strings:multichannel?[[0,.75],[1,.75],[4,.52],[5,.52]]:[[0,.85],[1,.85]],
  brass:multichannel?[[0,.68],[1,.68],[2,.58]]:[[0,.88],[1,.80]],
  bass:multichannel?[[0,.59],[1,.59],[2,.21]]:[[0,.72],[1,.72]],
  drums:multichannel?[[0,.58],[1,.63],[4,.27],[5,.35]]:[[0,.69],[1,.78]],
  low:multichannel?[[3,.51]]:[]
 };
 voicesByPart={};
 for(const [part,route] of Object.entries(sends)){
  const bus=ac.createGain();
  bus.channelCount=1;bus.channelCountMode='explicit';
  voicesByPart[part]=bus;
  for(const [channel,level] of (outputChannels===1&&route.length?[[0,.84]]:route)){
   const send=ac.createGain();send.gain.value=level;
   bus.connect(send);send.connect(merger,0,channel);
  }
 }
 noise=ac.createBuffer(1,Math.round(ac.sampleRate*.19),ac.sampleRate);
 const samples=noise.getChannelData(0);
 let state=79087;
 for(let i=0;i<samples.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  samples[i]=(state/4294967296*2-1)*(1-i/samples.length)**2;
 }
}
function playVoice(source,part,t,duration,level,attack){
 const envelope=ac.createGain();
 envelope.gain.setValueAtTime(.0001,t);
 envelope.gain.exponentialRampToValueAtTime(level,t+attack);
 envelope.gain.exponentialRampToValueAtTime(Math.max(.0001,level*.58),t+attack+(duration-attack)*.36);
 envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
 source.connect(envelope).connect(voicesByPart[part]);
 musicVoices.add(source);
 source.onended=()=>musicVoices.delete(source);
 source.start(t);source.stop(t+duration+.01);
}
function tone(midi,t,duration,level,part,type,attack=.025,detune=0){
 const source=ac.createOscillator();
 source.type=type;source.frequency.value=440*2**((midi-69)/12);source.detune.value=detune;
 playVoice(source,part,t,duration,level,attack);
}
function percussion(t,energy,accent){
 const kick=ac.createOscillator();kick.frequency.setValueAtTime(96,t);kick.frequency.exponentialRampToValueAtTime(42,t+.19);
 playVoice(kick,'drums',t,.30,.095*energy,.012);
 if(outputChannels>=6){
  const sub=ac.createOscillator();sub.frequency.value=46;playVoice(sub,'low',t,.29,.12*energy,.016);
 }
 if(accent){
  const shimmer=ac.createBufferSource();shimmer.buffer=noise;
  playVoice(shimmer,'drums',t,.18,.045*energy,.008);
 }
}
function stopScheduledMusic(){
 for(const voice of musicVoices){try{voice.stop()}catch{}}
 musicVoices.clear();
 nextNote=ac.currentTime+.05;noteIdx=0;
}
function schedule(){
 if(!playing||ac.state!=='running')return;
 if(nextNote<ac.currentTime-.25)nextNote=ac.currentTime+.035;
 while(nextNote<ac.currentTime+.15){
  const bar=Math.floor(noteIdx/8)%SCORE.length,step=noteIdx%8,{chord,notes}=SCORE[bar],t=nextNote;
  const energy=.60+.35*ease((showTime-4)/10)+.21*ease((showTime-13)/4);
  if(notes[step]){
   tone(notes[step],t,.59,.052*energy,'lead','triangle',.025);
   tone(notes[step]+12,t+.026,.55,.018*energy,'bells','sine',.008);
   tone(notes[step]+19,t+.031,.27,.009*energy,'bells','sine',.008);
  }
  if(step===0||step===4){
   tone(chord[step===0?0:1],t,.63,.074*energy,'bass','triangle',.036);
   if(showTime>=4)percussion(t,energy,step===4);
  }
  if(step===0){
   for(const note of chord.slice(1))tone(note,t,1.92,.024*energy,'strings','triangle',.16,note%2?7:-7);
  }
  if((step===0||step===6)&&showTime>=8){
   tone(chord[4],t,.59,.036*energy,'brass','sawtooth',.045);
   tone(chord[3],t+.012,.53,.029*energy,'brass','triangle',.045);
  }
  if(step%2===1)tone(chord[2+step%3]+12,t,.21,.019*energy,'bells','sine',.008);
  nextNote+=MUSIC_STEP;noteIdx++;
 }
}
async function music(on){
 if(vehicleAudio)return vehicleAudio.play(on);
 try{
  if(on){
   if(!ac){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw Error('Web Audio unavailable');
    ac=new AC();initMusicGraph();
   }
   if(!paused&&!document.hidden)await ac.resume();
   if(!playing){
    playing=true;stopScheduledMusic();master.gain.setTargetAtTime(.66,ac.currentTime,.075);
    schedule();musicTimer=setInterval(schedule,55);
   }
  }else{
   playing=false;clearInterval(musicTimer);
   if(master)master.gain.setTargetAtTime(.0001,ac.currentTime,.06);
  }
  $('audio').textContent=playing?'♫ 音乐开':'♫ 音乐关';
  $('audio').setAttribute('aria-pressed',String(playing));
  updateDiag();
 }catch{toast('浏览器暂时无法播放音乐，故事继续')}
}
// W5-C R3 vehicle audition: native media element only; never route multichannel
// audio through a Web Audio destination. Web Audio is used solely for decoding mono transport.
function makeVehicleAudio(){
 const media=$('vehicleAudio'), selector=$('vehicleAudioMode'), status=$('vehicleAudioStatus'), startButton=$('start'),quickButton=$('quickStereo');
 if(!media||!selector||!status||!document.body.dataset?.audioRoot)return null;
 const order=['FL','FR','FC','LFE','BL','BR','SL','SR','TFL','TFR','TBL','TBR'];
 const rate=48000, frames=rate*99, channels=12, mask=0x2d63f;
 const base=new URL(document.body.dataset.audioRoot,location.href);
 let epoch=0, url=null, ready=false, actual='none', wanted=false, controller=null, detail='', sourceInfo=null, prepStarted=0,prepMs=null,completedChannels=0;
 const label={online:'R3 7.1.4 PCM（在线重建）',original:'R3 7.1.4 PCM（原始 WAV）',stereo:'R3 立体声对照'};
 function report(s){detail=s;status.textContent=s;if(quickButton)quickButton.hidden=started||ready||selector.value!=='online';if(!started)startButton.textContent=ready?'Start · '+(actual==='silent'?'静音':actual==='stereo'?'Stereo':'7.1.4 PCM'):(selector.value==='online'?'7.1.4 · '+completedChannels+'/12':'准备音轨…');}
 function sync(){playing=wanted&&ready; $('audio').textContent=playing?'♫ 音乐开':'♫ 音乐关';$('audio').setAttribute('aria-pressed',String(playing));}
 function release(){media.pause();media.removeAttribute('src');media.load();if(url)URL.revokeObjectURL(url);url=null;}
 function setSource(src,kind,info){release();actual=kind;sourceInfo=info;media.src=src;media.load();ready=true;prepMs=Date.now()-prepStarted;startButton.disabled=false;report(label[kind]+' · 就绪');sync();}
 function header(n){const b=new ArrayBuffer(68),v=new DataView(b),s=(i,t)=>[...t].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)));
  s(0,'RIFF');v.setUint32(4,60+n,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,40,true);v.setUint16(20,0xfffe,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);v.setUint16(36,22,true);v.setUint16(38,16,true);v.setUint32(40,mask,true);new Uint8Array(b,44,16).set([1,0,0,0,0,0,16,0,128,0,0,170,0,56,155,113]);s(60,'data');v.setUint32(64,n,true);return b;
 }
 async function prepare(kind,file){
  const token=++epoch;controller?.abort();controller=new AbortController(); const signal=controller.signal;
  wanted=false;ready=false;actual='none';sourceInfo=null;prepStarted=Date.now();prepMs=null;completedChannels=0;release();sync();startButton.disabled=true;
  try{
   if(kind==='silent'){actual='silent';ready=true;prepMs=Date.now()-prepStarted;startButton.disabled=false;report('仅动画 · 静音');return;}
   if(kind==='stereo'){setSource(new URL('stereo.mp3',base).href,kind,{channels:2,transport:'R3 stereo render MP3'});return;}
   if(kind==='original'){
    if(!file){report('请选择 R3 原始 7.1.4 WAV 文件');return}
    const b=await file.slice(0,68).arrayBuffer(),v=new DataView(b);
    if(token!==epoch)return;
    if(b.byteLength!==68||v.getUint32(0)!==0x52494646||v.getUint32(8)!==0x57415645||v.getUint16(20,true)!==0xfffe||v.getUint16(22,true)!==12||v.getUint32(24,true)!==rate||v.getUint16(34,true)!==24||v.getUint32(40,true)!==mask||v.getUint32(64,true)!==frames*36||file.size!==68+frames*36)throw Error('并非预期的 R3 99 秒 24-bit / 12 声道 WAV 格式');
    const src=URL.createObjectURL(file);setSource(src,kind,{channels:12,bits:24,sampleRate:rate,channelMask:'0x2d63f',transport:'local WAV; header validated'});url=src;return;
   }
   const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OC)throw Error('浏览器不支持音轨重建');
   const ctx=new OC(1,1,rate),pcm=new ArrayBuffer(frames*channels*2),view=new Int16Array(pcm);
   let next=0;const parallel=3;
   report('R3 7.1.4 · 0/12');
   async function worker(){
    while(token===epoch&&!signal.aborted){
     const ch=next++;if(ch>=channels)return;
     const response=await fetch(new URL(order[ch]+'.opus',base),{signal});if(!response.ok)throw Error('Audio HTTP '+response.status);
     const bytes=await response.arrayBuffer();if(token!==epoch)return;
     const decoded=await ctx.decodeAudioData(bytes);if(token!==epoch)return;
     if(decoded.numberOfChannels!==1||decoded.sampleRate!==rate||decoded.length!==frames)throw Error('Invalid channel '+order[ch]+' dimensions');
     const samples=decoded.getChannelData(0);
     for(let offset=0;offset<frames;offset+=524288){
      const limit=Math.min(frames,offset+524288);
      for(let i=offset;i<limit;i++){const x=Math.max(-1,Math.min(1,samples[i]));view[i*channels+ch]=Math.round(x*(x<0?32768:32767))}
      if(limit<frames)await new Promise(resolve=>setTimeout(resolve,0));
      if(token!==epoch||signal.aborted)return;
     }
     completedChannels++;report('R3 7.1.4 · '+completedChannels+'/12');
    }
   }
   await Promise.all(Array.from({length:parallel},()=>worker()));
   if(token!==epoch)return;
   const src=URL.createObjectURL(new Blob([header(pcm.byteLength),pcm],{type:'audio/wav'}));
   setSource(src,kind,{channels:12,bits:16,sampleRate:rate,channelMask:'0x2d63f',transport:'12 independent lossy Opus mono streams → native 12ch PCM WAV'});url=src;
  }catch(e){if(token!==epoch)return;console.warn('W5-C audio preparation',e);if(kind==='online'){selector.value='stereo';await prepare('stereo');report('7.1.4 准备失败，已切换 R3 立体声：'+e.message);}else {report(e.message);startButton.disabled=true;}}
 }
 async function play(on){if(actual==='silent'){wanted=false;sync();return;}if(on&&!wanted&&started&&ready&&media.currentTime<showTime){try{media.currentTime=showTime}catch{}}wanted=on;sync();if(!on){media.pause();return;}if(!ready)return;if(!paused&&!document.hidden){try{await media.play();report(label[actual]+' · 播放中（物理声道未验证）');}catch(e){wanted=false;sync();report('播放未成功：'+e.message+'；请选择立体声或原始 WAV 后重播');toast('音乐播放失败，请在设置内切换音轨');}}}
 function suspend(){if(paused||document.hidden)media.pause();else if(wanted&&ready&&!media.ended)play(true);}
 media.addEventListener('error',()=>{if(!ready||!media.error)return;wanted=false;sync();report(label[actual]+' · 浏览器拒绝播放，请切换音轨后重播');toast('音轨播放失败，请切换立体声');});
 media.addEventListener('ended',()=>{wanted=false;sync();report(label[actual]+' · 播放结束');});
 if(quickButton)quickButton.onclick=()=>{if(started||ready)return;selector.value='stereo';$('vehicleAudioFile').hidden=true;prepare('stereo');if(ready)start(true)};
 selector.onchange=()=>{const kind=selector.value;$('vehicleAudioFile').hidden=kind!=='original';prepare(kind);if(started)toast('音轨切换后请点击重播');};
 $('vehicleAudioFile').onchange=e=>{if(e.target.files[0])prepare('original',e.target.files[0]);};
 const initial=new URLSearchParams(location.search).get('audio');if(initial==='stereo'||initial==='silent')selector.value=initial;
 if(location.protocol==='file:'){selector.value='original';$('vehicleAudioFile').hidden=false;}
 prepare(selector.value);
 return {play,suspend,reset(){if(ready&&actual!=='silent'){media.pause();try{media.currentTime=0}catch{}}},alignClock(t){if(ready&&actual!=='silent'&&wanted&&!media.error){try{media.currentTime=t}catch{}}},isReady:()=>ready,time:()=>actual!=='silent'&&wanted&&ready&&!media.error&&!media.ended?media.currentTime:null,diag:()=>({kind:actual,source:sourceInfo,status:detail,ready,prepMs,completedChannels,parallelLimit:3,playing:actual!=='silent'&&!media.paused,currentTime:media.currentTime,duration:Number.isFinite(media.duration)?media.duration:null,physicalOutput:'UNKNOWN',dolbyAtmosJOC:false})};
}

const vehicleAudio=makeVehicleAudio();
$('resetZoom').onclick=resetView;$('start').onclick=()=>start(true);$('replay').onclick=()=>start(Boolean(vehicleAudio));$('pause').onclick=()=>{if(!started)return;paused=!paused;clearPointer();previousDraw=null;phasePrevious=phasePreviousKey=null;nextDraw=0;$('pause').textContent=paused?'▶ 继续':'Ⅱ 暂停';vehicleAudio?.suspend();if(ac&&playing){if(paused)ac.suspend();else ac.resume()}updateDiag()};$('audio').onclick=()=>music(!playing);$('full').onclick=async()=>{
 const root=document.documentElement;
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement)
   await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else{
   const request=root.requestFullscreen||root.webkitRequestFullscreen;
   if(!request){toast('浏览器不支持网页全屏');return}
   await request.call(root);
  }
 }catch{toast('浏览器不允许网页全屏')}
};
$('settings').onclick=()=>{$('panel').hidden=!$('panel').hidden;$('formPanel').hidden=true;updateDiag()};$('closePanel').onclick=()=>$('panel').hidden=true;$('quality').onchange=e=>{let q=e.target.value;if(!gl&&q!=='safe'){let u=new URL(location.href);if(q==='auto')u.searchParams.delete('quality');else u.searchParams.set('quality',q);location.href=u.href;return}applyProfile(q)};$('layout').onchange=e=>{layout=e.target.value;resize()};$('copyDiag').onclick=async()=>{try{await navigator.clipboard.writeText($('diag').textContent);toast('诊断信息已复制')}catch{toast('请截图诊断面板')}};
function openForm(type){mode=type;$('panel').hidden=true;$('formPanel').hidden=false;$('formTitle').textContent=type==='wish'?'把愿望交给星河':'专属圣诞祝福';$('nameLabel').hidden=type==='wish';$('name').value=type==='greet'?greeting.name:'';$('message').value=type==='greet'?greeting.msg:''}
$('wish').onclick=()=>openForm('wish');
$('greet').onclick=()=>openForm('greet');
$('cancel').onclick=()=>$('formPanel').hidden=true;
$('send').onclick=()=>{
 const msg=$('message').value.trim(),name=$('name').value.trim();
 if(mode==='wish'&&!msg){toast('请先写下愿望');return}
 if(mode==='greet'&&!name&&!msg){toast('请输入收件人或祝福');return}
 $('formPanel').hidden=true;
 if(mode==='wish'){
  meteor(.12,.68,1,-.7);
  burst(.72,.24,Math.floor(profiles[active].fx*.16));
  addRipple(W*.72,H*.24,1.1);
  toast('愿望已送入星河');
  return;
 }
 greeting={name,msg};
 updateGreetingText();
 revealGreeting(showTime);
 const hash=new URLSearchParams({to:name,message:msg});
 location.hash=hash.toString();
 const anchor=greetingPanel.hidden?null:greetingPanel.getBoundingClientRect();
 const x=anchor?anchor.left+anchor.width/2:W*.80,y=anchor?anchor.top+anchor.height/2:H*.40;
 addRipple(x,y,.84);
 toast('祝福已保存');
 const savedUrl=location.href;
 if(navigator.clipboard?.writeText){
  navigator.clipboard.writeText(savedUrl).then(()=>{
   if(location.href===savedUrl&&$('toast').textContent==='祝福已保存')toast('祝福已保存并复制链接');
  }).catch(()=>{});
 }
};
window.addEventListener('resize',resize);
function syncFullscreen(){
 $('full').setAttribute('aria-pressed',String(Boolean(document.fullscreenElement||document.webkitFullscreenElement)));
 // Some car WebViews update their layout viewport after the fullscreen event.
 requestAnimationFrame(()=>{clearPointer();resize();lastDraw=-Infinity});
}
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('webkitfullscreenchange',syncFullscreen);
window.visualViewport?.addEventListener('resize',()=>{
 if((document.documentElement?.clientWidth||innerWidth)!==W||(document.documentElement?.clientHeight||innerHeight)!==H)syncFullscreen();
});document.addEventListener('visibilitychange',()=>{clearPointer();last=lastDraw=performance.now();resetFrameStats();vehicleAudio?.suspend();if(ac&&playing){if(document.hidden||paused)ac.suspend();else ac.resume()}});try{if(requested==='safe')throw Error('manual compatibility mode');initGL()}catch(e){fallback(String(e.message||e))}
if(gl)bindPointer();installChrome();initGeometry();initOcclusion();initHand();initOrnaments();applyProfile(requested);resize();loadGlassBackground();prepareVisualResources();
// Explicitly opt-in review controls for deterministic screenshots and visual QA.
// Review frames exclude historical stochastic transient events (natural playback is a separate gate).
function awaitRenderedFrame(){const before=renderSerial;lastDraw=-Infinity;return new Promise((resolve,reject)=>{const deadline=performance.now()+10000;function check(){if(renderSerial>before){updateDiag();resolve()}else if(performance.now()>deadline)reject(Error('render frame timeout'));else requestAnimationFrame(check)}requestAnimationFrame(check)})}
async function awaitReviewAssets(){if(nebulaImage&&!nebulaImage.complete){await Promise.race([new Promise(resolve=>{nebulaImage.addEventListener('load',resolve,{once:true});nebulaImage.addEventListener('error',resolve,{once:true})}),new Promise((_,reject)=>setTimeout(()=>reject(Error('nebula load timeout')),10000))])}if(nebulaImage&&!nebulaImage.naturalWidth)throw Error('nebula failed to decode')}
if(params.get('review')==='1'){window.NOEL_REVIEW={seek(t){prepareVisualResources();started=true;paused=true;reviewSeeking=true;previousDraw=null;finished=false;showTime=clamp(Number(t)||0,0,END);showClock.reset();clock=showTime;seed=924;clearPointer();beat=0;advanceBrush(-1);events.clear();comets=[];sparks=[];ripples=[];resetGestureHeart();resetShapes();resetView();zoomCount=0;rocketBoomAt=null;initSnow();initOrnaments();$('start').hidden=true;document.body.classList.add('playing');if($('progress'))$('progress').style.width=`${showTime/END*100}%`;lastDraw=-Infinity;updateDiag()},setLayers(v){for(const k of Object.keys(festiveLayers))if(typeof v[k]==='boolean')festiveLayers[k]=v[k];lastDraw=-Infinity;return this.inspect()},setAmbient(t){clock=Math.max(showTime,Number(t)||showTime);lastDraw=-Infinity;return this.inspect()},setDock(v){if(!['auto','legacy','wide-left','square-center','square-left'].includes(v))throw Error('unknown layout prototype');layoutPrototype=v;lastDraw=-Infinity;return this.inspect()},async settle(t){await awaitReviewAssets();this.seek(t);await awaitRenderedFrame();return this.inspect()},async settleAmbient(t){await awaitReviewAssets();this.setAmbient(t);await awaitRenderedFrame();return this.inspect()},comet(){meteor(.16,.66,1,-.48);if(comets.length)comets.at(-1).t=.55},inspect(){return {version:BUILD,renderSerial,frameIntervals:frameStats(),phaseFrameIntervals:phaseStats(),nt2Layers:nt2LayerInfo(),glErrors,lastGLError,contextLosses,glassContextLosses,cue:cueAt(showTime),events:[...events],pools:{sparks:sparks.length,comets:comets.length,ripples:ripples.length,snow:snow.length},transientHistoryRebuilt:false,showTime,timelineClock:showClock.diag(),gestureCount,meteorCount,fireCount,heartCount,swipeFireCount,lastGesture,heartDrawn,heartMainDrawn,heartSatelliteDrawn,heartSatelliteCount,heartMix,heartQueued,heartExtraParticles:0,wave6:shapeDiag(),heartStyle:heartVisualDiag(),visualWarmup:visualWarmupDiag(),heartAge:heartAt===null?null:clock-heartAt,rocketBoomAge:rocketBoomAt===null?null:clock-rocketBoomAt,violetDrawn,requestedProfile:requested,profile:active,renderer,snow:snow.length,paths:HAND.length,decorParticles:18*decorBudget(active),occlusion:occlusionMode,glass:glassMode,glassError,brushCursor,brushTotal:writeParticles.length,brushPainted,galaxy:galaxyState(showTime,clock,reduced),galaxyLayers:galaxyBudget(profiles[active].galaxy),layoutPrototype,dockVariant:dockVariant(square,layoutPrototype),signature:signatureLayout(W,H,dockVariant(square,layoutPrototype),signatureWidth/signatureHeight),signatureMorph:signatureState(showTime),wordCacheReady,ambientTime:clock,festiveBudget:festiveBudget(active),festiveActual,festiveLayers:{...festiveLayers},festival:festivalState(showTime,clock,reduced),camera:reviewCamera(sceneCamera(A),showTime),writing:writingLayout(W,H,square,ease((showTime-CUE.dockStart)/(CUE.dockEnd-CUE.dockStart))),stage:stage(showTime)}}}}
requestAnimationFrame(render);
