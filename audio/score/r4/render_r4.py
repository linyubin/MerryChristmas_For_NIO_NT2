#!/usr/bin/env python3
"""R4 stereo piano-led render; original R3 acoustic orchestral engine retained."""
import argparse,collections,functools,json,math,pathlib,sys,subprocess
from fractions import Fraction
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly,butter,sosfilt
HERE=pathlib.Path(__file__).resolve().parent
from arrange_r4 import PARTS,BRASS,build
sys.path.insert(0,str(HERE.parent/'r3'))
from render_vsco import SampleBank,base,orig,SR,N,loud,blob_sha
STEMS=sorted({p[1] for p in PARTS.values()})
class PianoBank:
 def __init__(self,folder):
  self.samples=json.loads((HERE/'piano-set.json').read_text())['samples'];self.raw={}
  for s in self.samples:
   p=folder/s['file']
   if blob_sha(p.read_bytes())!=s['blob_sha']:raise ValueError('piano hash mismatch: '+str(p))
   rate,x=wavfile.read(p);assert x.ndim==2 and x.shape[1]==2
   x=x.astype(np.float32)/(2**(x.dtype.itemsize*8-1))
   peak=float(np.max(np.abs(x)));assert peak>0
   hits=np.flatnonzero(np.max(np.abs(x),axis=1)>peak*.012)
   start=max(0,int(hits[0])-int(rate*.008));self.raw[s['file']]=(rate,x[start:start+int(rate*4.0)]/peak)
 @functools.lru_cache(maxsize=100)
 def pitched(self,file,delta):
  rate,x=self.raw[file];ratio=Fraction(SR/rate*2**(-delta/12)).limit_denominator(500)
  return resample_poly(x,ratio.numerator,ratio.denominator,axis=0).astype(np.float32)
 def role(self,_,events):
  a=np.zeros((N,2),np.float32);stats=collections.Counter();arts=collections.Counter();layers=collections.Counter();wide=0;maxshift=0
  for e in events:
   p,v,d=e['pitch'],e['velocity'],e['duration']
   layer=1 if v<65 else 2 if v<86 else 3
   # Prioritize pitch, with velocity layer tie-break and modest penalty for scarce dynamic coverage.
   s=min(self.samples,key=lambda s:abs(s['root_midi']-p)+.8*abs(s['layer']-layer))
   shift=p-s['root_midi'];maxshift=max(maxshift,abs(shift));wide+=abs(shift)>7
   x=self.pitched(s['file'],shift)
   # Natural acoustic decay while pedal-like resonance overlaps; explicit smooth note-off.
   tail=.37 if e['articulation']=='left_hand' else .62
   start=round(e['t']*SR);n=min(len(x),round((d+tail)*SR),N-start)
   y=x[:n].copy();at=min(n,round(d*SR));rel=n-at
   if rel>0:y[at:]*=np.exp(-np.linspace(0,4.5,rel))[:,None]
   fade=min(n,2400);y[-fade:]*=np.linspace(1,0,fade)[:,None]
   y*=(v/100)**1.6
   a[start:start+n]+=y;stats[s['file']]+=1;arts[e['articulation']]+=1;layers[s['layer']]+=1
  return a,{'sample_uses':dict(stats),'articulations':dict(arts),'layers':dict(layers),'max_abs_transpose_semitones':maxshift,'notes_transposed_over_7_semitones':wide}
def render(out,folder,piano_folder,roles=False):
 out.mkdir(parents=True,exist_ok=True);rng=np.random.default_rng(221226)
 bank=SampleBank(folder);piano=PianoBank(piano_folder);stems={s:np.zeros((N,2),np.float32) for s in STEMS};meta={}
 events=build()
 for k,(_,s,pan,lev,_) in PARTS.items():
  es=[e for e in events if e['part']==k]
  if k=='piano':a,detail=piano.role(k,es);engine='VSCO acoustic piano'
  elif k in bank.by or k=='bass':a,detail=bank.role(k,es);engine='cello pitch-shift proxy' if k=='bass' else 'VSCO acoustic sample'
  else:a=base.synthetic(k,es,rng);detail={};engine='original synthesis'
  a=sosfilt(butter(2,28 if s=='percussion' or k=='bass' else 65,btype='highpass',fs=SR,output='sos'),a,axis=0).astype(np.float32)
  pre=base.level(a);scale=.036*lev/pre;
  if k in BRASS:scale*=.75
  if k in ('harp','celesta','pizz'):scale*=.75
  angle=(pan+1)*math.pi/4
  a*=scale;a[:,0]*=math.sqrt(2)*math.cos(angle);a[:,1]*=math.sqrt(2)*math.sin(angle)
  a=(.36*np.tanh(a/.36)).astype(np.float32);stems[s]+=a
  if roles:
   folder_roles=out/'roles';folder_roles.mkdir(exist_ok=True);orig.wav24(folder_roles/(k+'.wav'),a)
  meta[k]={'engine':engine,'notes':len(es),'active_rms_p82_before':pre,'gain':scale,'peak':float(np.max(np.abs(a))),**detail}
  print(k,len(es),engine,flush=True)
 gains={'strings':.98,'brass':.48,'woodwinds':.87,'choir':.78,'keys':.73,'bells':.71,'percussion':.80,'ambience':.76,'piano':1.65}
 t=np.arange(N,dtype=np.float32)/SR;env=1+.38*np.exp(-t/4)+.21*np.exp(-((t-17)/.55)**2)+.14*np.exp(-((t-78)/3)**2);# Distinct musical chapters: quiet piano opening and writing; strong festival / finale.
 env*=np.interp(t,[0,5.5,10,13,16.5,17,18.5,23,25,29,30,44,46,54,60,62,76,78,91,94,96,99],[.65,.68,.83,1.02,1.10,1.18,.68,.70,.92,1.05,1.07,1.02,.78,.81,.92,1.13,1.18,1.30,1.20,1.25,.76,.2]).astype(np.float32)
 env[-19200:]*=np.linspace(1,0,19200)
 for s in stems:
  stems[s]=orig.room(stems[s],rng,.30 if s in ('choir','ambience','bells') else .09 if s=='piano' else .16)*gains[s]*env[:,None]
 mix=sum(stems.values());cap=10**(-2.2/20);initial=cap/float(np.max(np.abs(mix)))
 wav=out/'starfall-noel-r4.wav';mp3=out/'starfall-noel-r4.mp3'
 orig.wav24(wav,mix*initial)
 old=loud(wav);desired=initial*10**((-19-float(old['input_i']))/20)
 block=240;peaks=np.max(np.abs(mix.reshape(-1,block,2)),axis=(1,2));look=np.maximum.reduce([peaks,np.r_[peaks[1:],0],np.r_[peaks[2:],0,0]])
 want=np.minimum(desired,cap*.98/np.maximum(look,1e-9));g=want[0];gg=np.empty_like(want)
 for i,v in enumerate(want):g=min(v,g+(desired-g)*(1-np.exp(-.005/.10)));gg[i]=g
 curve=np.interp(np.arange(N),np.arange(len(gg))*block,gg).astype(np.float32);mix*=curve[:,None];scale=cap/float(np.max(np.abs(mix)));mix*=scale;curve*=scale
 for s in stems:orig.wav24(out/(s+'.wav'),stems[s]*curve[:,None])
 orig.wav24(wav,mix);subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','160k',str(mp3)],check=True)
 m={'sample_rate':SR,'bit_depth':24,'music_seconds':96,'tail_seconds':3,'engine':'VSCO 2 CE piano-led hybrid','roles':meta,'bank':{'source':'VSCO 2 CE','license':'CC0-1.0','verified_files':len(bank.samples),'piano_verified_files':len(piano.samples)},'master':{'target_lufs':-19,'before_lufs':float(old['input_i']),'after':loud(mp3),'min_shared_gain':float(np.min(curve)),'max_shared_gain':float(np.max(curve))},'files':{}}
 for p in sorted(out.rglob('*')):
  if p.suffix in ('.wav','.mp3'):m['files'][str(p.relative_to(out))]={'bytes':p.stat().st_size,'sha256':base.digest(p)}
 (out/'render-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--samples',type=pathlib.Path,required=True);p.add_argument('--piano-samples',type=pathlib.Path,required=True);p.add_argument('--roles',action='store_true');a=p.parse_args();render(a.out,a.samples,a.piano_samples,a.roles)
