#!/usr/bin/env python3
"""Render R2 from a user-supplied, licensed GM SF2/SF3 bank with FluidSynth.
Source bank is never copied to outputs. Export 8 wet stems, optional dry role stems,
two independent stereo masters (sampled and original-synthesis fallback).
"""
import argparse, ctypes as C, ctypes.util, hashlib, json, math, pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
from arrange import PARTS, DURATION, SECTIONS, build, expression
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import render as original
SR=48000;N=99*SR;STEMS=sorted({p[1] for p in PARTS.values()})
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
class Fluid:
 def __init__(self,path):
  self.lib=C.CDLL(ctypes.util.find_library('fluidsynth') or 'libfluidsynth.so.3')
  def bind(k,ret,*args):
   f=getattr(self.lib,k);f.argtypes=args;f.restype=ret;return f
  P=C.c_void_p;I=C.c_int;S=C.c_char_p;D=C.c_double
  self.newsettings=bind('new_fluid_settings',P);self.settings=self.newsettings()
  self.setnum=bind('fluid_settings_setnum',I,P,S,D);self.setint=bind('fluid_settings_setint',I,P,S,I)
  self.setnum(self.settings,b'synth.sample-rate',SR);self.setnum(self.settings,b'synth.gain',.6)
  self.setint(self.settings,b'synth.reverb.active',0);self.setint(self.settings,b'synth.chorus.active',0);self.setint(self.settings,b'synth.polyphony',96)
  self.syn=bind('new_fluid_synth',P,P)(self.settings)
  if not self.syn:raise RuntimeError('FluidSynth init failed')
  self.load=bind('fluid_synth_sfload',I,P,S,I);self.sfid=self.load(self.syn,str(path).encode(),0)
  if self.sfid<0:raise RuntimeError('SF bank load failed')
  self.select=bind('fluid_synth_program_select',I,P,I,I,I,I)
  self.on=bind('fluid_synth_noteon',I,P,I,I,I);self.off=bind('fluid_synth_noteoff',I,P,I,I)
  self.cc=bind('fluid_synth_cc',I,P,I,I,I);self.silence=bind('fluid_synth_all_sounds_off',I,P,I)
  self.write=bind('fluid_synth_write_float',I,P,I,P,I,I,P,I,I)
  self.delsynth=bind('delete_fluid_synth',None,P);self.delsettings=bind('delete_fluid_settings',None,P)
 def close(self):
  self.delsynth(self.syn);self.delsettings(self.settings)
 def role(self,part,events):
  program,_,_,_,kind=PARTS[part];ch=9 if kind=='drum' else 0;bank=128 if kind=='drum' else 0
  self.silence(self.syn,ch)
  if self.select(self.syn,ch,self.sfid,bank,program if kind!='drum' else 0)!=0:raise RuntimeError('Missing preset: '+part)
  self.cc(self.syn,ch,7,110);self.cc(self.syn,ch,10,64);self.cc(self.syn,ch,11,110);self.cc(self.syn,ch,64,0);self.cc(self.syn,ch,91,0);self.cc(self.syn,ch,93,0)
  cmds=[]
  for e in events:
   a=round(e['t']*SR);b=round((e['t']+e['duration'])*SR)
   cmds.extend([(a,2,e['pitch'],e['velocity']),(b,0,e['pitch'],0)])
  if kind!='drum':
   cmds.extend((round(i*.05*SR),1,11,expression(part,i*.05)) for i in range(1920))
  a=np.zeros((N,2),np.float32);ptr=a.ctypes.data;last=0
  def sample(end):
   nonlocal last
   if end>last:
    dest=ptr+last*8
    if self.write(self.syn,end-last,dest,0,2,dest,1,2)!=0:raise RuntimeError('FluidSynth write failed')
    last=end
  for t,typ,p,v in sorted(cmds):
   sample(t)
   if typ==0:self.off(self.syn,ch,p)
   elif typ==1:self.cc(self.syn,ch,p,v)
   elif self.on(self.syn,ch,p,v)!=0:raise RuntimeError(f'note-on failed: {part} {p}')
  sample(N);self.silence(self.syn,ch);return a
def synthetic(part,events,rng):
 a=np.zeros((N,2),np.float32)
 alias={'pizz':'harp','trombone':'horn','tubular':'glock','snare':'cymbal','triangle':'glock'}
 for e in events:
  t=e['t'];d=e['duration'];v=e['velocity'];p=e['pitch']
  if part=='swell':
   x=np.arange(round((d+.16)*SR))/SR;env=np.minimum(1,x/max(d,.03))**2*np.exp(-np.maximum(0,x-d)*18)
   y=original.noise_filter(rng.normal(size=len(x)),350,10500)*env*v/120*.7
  elif part=='sleigh':
   # Multiple independent little jingles, noisy metal and irregular strike timing.
   x=np.arange(round((d+.20)*SR))/SR;y=np.zeros_like(x)
   for off in [0,.021,.054]:
    z=np.maximum(0,x-off);hit=np.exp(-z*17)*(x>=off)*np.minimum(z/.002,1)
    y+=hit*(.35*original.noise_filter(rng.normal(size=len(x)),2400,11000)+.14*np.sin(2*np.pi*(3200+rng.uniform(-250,600))*z))
   y*=v/120
  else:y=original.voice(alias.get(part,part),p,d,v,rng)
  start=round(t*SR);n=min(N-start,len(y));a[start:start+n,0]+=y[:n];a[start:start+n,1]+=y[:n]
 return a
def level(a):
 x=a[:96*SR].reshape(-1,SR//10,2)
 rms=np.sqrt(np.mean(x*x,axis=(1,2)));active=rms[rms>max(1e-7,np.max(rms)*.018)]
 if len(active)==0:raise RuntimeError('silent role')
 return float(np.percentile(active,82))
def render(out,bank=None,roles=False):
 out.mkdir(parents=True,exist_ok=True);rng=np.random.default_rng(221226)
 engine=Fluid(bank) if bank else None
 roledata={};stem={s:np.zeros((N,2),np.float32) for s in STEMS}
 events=build();by={k:[e for e in events if e['part']==k] for k in PARTS}
 try:
  for k,(pr,s,pan,lev,kind) in PARTS.items():
   a=engine.role(k,by[k]) if engine and kind!='synth' else synthetic(k,by[k],rng)
   a=sosfilt(butter(2,28 if s=='percussion' or k=='bass' else 65,btype='highpass',fs=SR,output='sos'),a,axis=0).astype(np.float32)
   pre=level(a);scale=.036*lev/pre
   # Keep isolated dry role for future Atmos object work. Preserve stereo source
   # rather than collapse to mono. Pan following orchestral stage.
   a*=scale; angle=(pan+1)*math.pi/4
   a[:,0]*=math.sqrt(2)*math.cos(angle);a[:,1]*=math.sqrt(2)*math.sin(angle)
   # Small soft saturation at role level caps extreme percussion peaks (not a master limiter).
   a=(.36*np.tanh(a/.36)).astype(np.float32)
   stem[s]+=a
   if roles:
    folder=out/'roles';folder.mkdir(exist_ok=True);original.wav24(folder/(k+'.wav'),a)
   roledata[k]={'engine':'fluidsynth' if engine and kind!='synth' else 'original synthesis','notes':len(by[k]),'active_rms_p82_before':pre,'gain':float(scale),'peak':float(np.max(np.abs(a)))}
   print(k,len(by[k]),roledata[k]['engine'],flush=True)
 finally:
  if engine:engine.close()
 # Apply family balance; retain independent tails. Slow start brought up relative to R1.
 gain_table={'strings':1.15,'brass':1.06,'woodwinds':.90,'choir':.93,'keys':.87,'bells':.89,'percussion':.97,'ambience':.85}
 mix=np.zeros((N,2),np.float32);t=np.arange(N,dtype=np.float32)/SR
 # opening support, small re-emphasis on 17s and finale, avoid section gain discontinuity.
 envelope=(1+.38*np.exp(-t/4)+.21*np.exp(-((t-17)/.55)**2)+.14*np.exp(-((t-78)/3)**2)).astype(np.float32)
 envelope[-int(.4*SR):]*=np.linspace(1,0,int(.4*SR))
 for s in STEMS:
  stem[s]=original.room(stem[s],rng,.44 if s in ['choir','ambience','bells'] else .24)
  stem[s]*=gain_table[s]*envelope[:,None];mix+=stem[s]
 gain=10**(-2.2/20)/float(np.max(np.abs(mix)));mix*=gain
 for s in STEMS:original.wav24(out/(s+'.wav'),stem[s]*gain)
 original.wav24(out/'starfall-noel-r2.wav',mix)
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'starfall-noel-r2.wav'),'-c:a','libmp3lame','-b:a','160k',str(out/'starfall-noel-r2.mp3')],check=True)
 manifest={'sample_rate':SR,'bit_depth':24,'music_seconds':96,'tail_seconds':3,'bank':{'name':pathlib.Path(bank).name,'sha256':digest(bank)} if bank else None,'engine':'sampled-hybrid' if bank else 'original synthesis fallback','roles':roledata,'stem_gain':gain,'peak_dbfs':float(20*np.log10(np.max(np.abs(mix)))),'files':{}}
 for p in sorted(out.rglob('*')):
  if p.suffix in ['.wav','.mp3']:manifest['files'][str(p.relative_to(out))]={'bytes':p.stat().st_size,'sha256':digest(p)}
 (out/'render-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 print('render complete',out,flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--bank',type=pathlib.Path);p.add_argument('--roles',action='store_true');a=p.parse_args();render(a.out,a.bank,a.roles)
