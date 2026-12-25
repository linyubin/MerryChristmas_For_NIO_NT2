#!/usr/bin/env python3
"""R3 curated acoustic sample renderer. Same R2 score/cues, distinct engine."""
import argparse, collections, functools, json, math, pathlib, re, subprocess, sys
from fractions import Fraction
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, butter, sosfilt
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r2'))
import render_sampled as base
from master import loud
from fetch_samples import blob_sha
SR,N=base.SR,base.N
orig=base.original
class SampleBank:
 def __init__(self,folder):
  self.samples=json.loads((HERE/'sample-set.json').read_text())['samples']
  self.raw={};self.by=collections.defaultdict(list);self.rr=collections.Counter()
  for s in self.samples:
   p=folder/s['file']
   if blob_sha(p.read_bytes())!=s['blob_sha']:raise ValueError('sample hash mismatch: '+str(p))
   rate,x=wavfile.read(p)
   if x.dtype.kind=='i':x=x.astype(np.float32)/(2**(x.dtype.itemsize*8-1))
   elif x.dtype.kind=='u':x=(x.astype(np.float32)-128)/128
   else:x=x.astype(np.float32)
   if x.ndim==1:x=np.repeat(x[:,None],2,axis=1)
   if x.shape[1]!=2:raise ValueError('unexpected channels')
   # Keep acoustic onset and original stereo; only trim leading near-silence.
   peak=np.max(np.abs(x));assert peak>0
   hits=np.flatnonzero(np.max(np.abs(x),axis=1)>peak*.012)
   start=max(0,int(hits[0])-int(rate*.008));x=x[start:start+int(rate*4.5)]
   self.raw[s['file']]=(rate,x/peak)
   self.by[s['role']].append(s)
 @functools.lru_cache(maxsize=120)
 def pitched(self,file,shift):
  rate,x=self.raw[file];ratio=Fraction(SR/rate*2**(-shift/12)).limit_denominator(500)
  return resample_poly(x,ratio.numerator,ratio.denominator,axis=0).astype(np.float32)
 def choose(self,k,e):
  candidates=self.by['cello' if k=='bass' else k]
  if k=='bass':candidates=[s for s in candidates if s['root_midi']<=47]
  if k=='violin':
   short=[s for s in candidates if s['art']=='short' and abs(s['root_midi']-e['pitch'])<=7]
   candidates=short if short and e['duration']<=.27 else [s for s in candidates if s['art']=='sustain']
  v=e['velocity'];layer=1 if v<=62 else 2 if v<=95 else 3
  def cost(s):return (abs(s['root_midi']-e['pitch']) if s['root_midi'] is not None else 0,abs(s.get('layer',layer)-layer))
  best=min(map(cost,candidates));options=[s for s in candidates if cost(s)==best]
  key=(k,tuple(s['file'] for s in options));idx=self.rr[key];self.rr[key]+=1
  return options[idx%len(options)]
 def role(self,k,events):
  a=np.zeros((N,2),np.float32);stats=collections.Counter();arts=collections.Counter();maxshift=0;shifted=0
  for e in events:
   s=self.choose(k,e);art=s['art'];shift=e['pitch']-s['root_midi'] if s['root_midi'] is not None else 0
   y=self.pitched(s['file'],shift);v=e['velocity'];d=e['duration']
   release=.13 if art=='sustain' else .08
   # Short bow and plucks retain their natural transients; percussion tail is allowed to ring.
   dur=d+release if art=='sustain' else max(d+.12, .38 if art=='short' else .65 if art=='pluck' else 1.25)
   n=min(len(y),round(dur*SR),N-round(e['t']*SR))
   if art=='sustain' and len(y)<round(d*SR):stats['sustain_shorter_than_note']+=1
   if n<=0:raise ValueError('empty event')
   y=y[:n].copy();fade=min(n,max(1,round(release*SR)));y[-fade:]*=np.linspace(1,0,fade)[:,None]
   # A low velocity is softer; expression adds phrase-level movement rather than uniform velocity scaling.
   expr=base.expression(k,e['t'])/127
   y*=((v/100)**1.6)*(.65+.35*expr)
   start=round(e['t']*SR);a[start:start+n]+=y
   stats[s['file']]+=1;arts[art]+=1;maxshift=max(maxshift,abs(shift));shifted+=abs(shift)>7
  return a,{'sample_uses':dict(stats),'articulations':dict(arts),'max_abs_transpose_semitones':maxshift,'notes_transposed_over_7_semitones':shifted}
def render(out,folder,roles=False):
 out.mkdir(parents=True,exist_ok=True);rng=np.random.default_rng(221226)
 bank=SampleBank(folder);stems={s:np.zeros((N,2),np.float32) for s in base.STEMS};meta={}
 events=base.build()
 for k,(_,s,pan,lev,_) in base.PARTS.items():
  es=[e for e in events if e['part']==k]
  if k in bank.by or k=='bass':a,detail=bank.role(k,es);engine='cello pitch-shift proxy' if k=='bass' else 'VSCO acoustic sample'
  else:a=base.synthetic(k,es,rng);detail={};engine='original synthesis'
  a=sosfilt(butter(2,28 if s=='percussion' or k=='bass' else 65,btype='highpass',fs=SR,output='sos'),a,axis=0).astype(np.float32)
  pre=base.level(a);scale=.036*lev/pre;angle=(pan+1)*math.pi/4
  a*=scale;a[:,0]*=math.sqrt(2)*math.cos(angle);a[:,1]*=math.sqrt(2)*math.sin(angle)
  a=(.36*np.tanh(a/.36)).astype(np.float32);stems[s]+=a
  if roles:
   folder_roles=out/'roles';folder_roles.mkdir(exist_ok=True);orig.wav24(folder_roles/(k+'.wav'),a)
  meta[k]={'engine':engine,'notes':len(es),'active_rms_p82_before':pre,'gain':scale,'peak':float(np.max(np.abs(a))),**detail}
  print(k,len(es),engine,flush=True)
 gains={'strings':1.13,'brass':1.0,'woodwinds':.92,'choir':.82,'keys':.93,'bells':.79,'percussion':.85,'ambience':.79}
 t=np.arange(N,dtype=np.float32)/SR;env=1+.38*np.exp(-t/4)+.21*np.exp(-((t-17)/.55)**2)+.14*np.exp(-((t-78)/3)**2);env[-19200:]*=np.linspace(1,0,19200)
 for s in stems:
  stems[s]=orig.room(stems[s],rng,.30 if s in ('choir','ambience','bells') else .16)*gains[s]*env[:,None]
 mix=sum(stems.values());cap=10**(-2.2/20);initial=cap/float(np.max(np.abs(mix)))
 wav=out/'starfall-noel-r3.wav';mp3=out/'starfall-noel-r3.mp3'
 orig.wav24(wav,mix*initial)
 old=loud(wav);desired=initial*10**((-19-float(old['input_i']))/20)
 block=240;peaks=np.max(np.abs(mix.reshape(-1,block,2)),axis=(1,2));look=np.maximum.reduce([peaks,np.r_[peaks[1:],0],np.r_[peaks[2:],0,0]])
 want=np.minimum(desired,cap*.98/np.maximum(look,1e-9));g=want[0];gg=np.empty_like(want)
 for i,v in enumerate(want):g=min(v,g+(desired-g)*(1-np.exp(-.005/.10)));gg[i]=g
 curve=np.interp(np.arange(N),np.arange(len(gg))*block,gg).astype(np.float32);mix*=curve[:,None];scale=cap/float(np.max(np.abs(mix)));mix*=scale;curve*=scale
 for s in stems:orig.wav24(out/(s+'.wav'),stems[s]*curve[:,None])
 orig.wav24(wav,mix);subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','160k',str(mp3)],check=True)
 m={'sample_rate':SR,'bit_depth':24,'music_seconds':96,'tail_seconds':3,'engine':'VSCO 2 CE hybrid','roles':meta,'bank':{'source':'VSCO 2 CE','license':'CC0-1.0','verified_files':len(bank.samples)},'master':{'target_lufs':-19,'before_lufs':float(old['input_i']),'after':loud(mp3),'min_shared_gain':float(np.min(curve)),'max_shared_gain':float(np.max(curve))},'files':{}}
 for p in sorted(out.rglob('*')):
  if p.suffix in ('.wav','.mp3'):m['files'][str(p.relative_to(out))]={'bytes':p.stat().st_size,'sha256':base.digest(p)}
 (out/'render-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--samples',type=pathlib.Path,required=True);p.add_argument('--roles',action='store_true');a=p.parse_args();render(a.out,a.samples,a.roles)
