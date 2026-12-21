#!/usr/bin/env python3
"""Offline original procedural demo renderer; no sampled instrument/audio assets.
Requires numpy scipy ffmpeg. Output 48kHz/24bit stems and MP3 preview.
For final orchestra, use the included GM MIDI with licensed professional instruments.
"""
import argparse, hashlib, json, math, pathlib, subprocess, wave
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from compose import PARTS, DURATION, build
SR=48000
TAIL=3.
N=int((DURATION+TAIL)*SR)
HERE=pathlib.Path(__file__).resolve().parent
STEMS=sorted({x[1] for x in PARTS.values()})
def noise_filter(x,lo,hi):
 return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),x)
def env(t,d,a,r):
 return np.minimum(1,t/a)**.75 * np.minimum(1,np.maximum(0,d+r-t)/r)**1.4
def voice(part,p,d,v,rng):
 f=440*2**((p-69)/12)
 release={'harp':1.0,'celesta':1.1,'glock':2.2,'spark':1.3,'cymbal':1.4,'timpani':.9,'drum':.6,'sleigh':.28}.get(part,.24)
 attack={'violin':.10,'viola':.12,'cello':.10,'bass':.12,'horn':.09,'trumpet':.055,'choir':.22,'flute':.055,'oboe':.065}.get(part,.008)
 t=np.arange(int((d+release)*SR),dtype=np.float64)/SR
 e=env(t,d,attack,release);tau=2*np.pi
 if part in ['violin','viola','cello','bass']:
  # Four independently detuned desks, bow noise and evolving spectral tilt.
  y=np.zeros_like(t)
  for det in [-7,-2.5,3,7.5]:
   freq=f*2**(det/1200);phase=tau*freq*t+.12*np.sin(tau*(5.0+det*.04)*t+rng.uniform(0,tau))
   for k in range(1,min(13,int(17000/f))+1):
    wt=(1/k**1.25)*(.7+.3*np.sin(tau*.7*t+k*.31))
    y+=wt*np.sin(k*phase+rng.uniform(-.20,.20))
  y=y/4 + .021*noise_filter(rng.normal(size=len(t)),700,4800);y*=e
 elif part in ['horn','trumpet']:
  phase=tau*f*t+.13*np.sin(tau*4.8*t)
  y=np.zeros_like(t)
  for k in range(1,min(12,int(18000/f))+1):
   a=(1/k**(.85 if part=='trumpet' else 1.55))*(.45+.55*e**.5 if k>1 else 1)
   y+=a*np.sin(k*phase+.08*k)
  y*=e*(.8+.2*np.sin(tau*.8*t+.5))
 elif part=='choir':
  y=np.zeros_like(t)
  # vowel-like additive formants, independent chorus phases.
  for det in [-9,2,8]:
   phase=tau*f*2**(det/1200)*t+.12*np.sin(tau*(4.6+det*.04)*t+rng.uniform(0,tau))
   for k in range(1,min(20,int(15000/f))+1):
    hz=k*f;form=.14+1.4*np.exp(-((hz-700)/310)**2)+.55*np.exp(-((hz-1250)/420)**2)+.16*np.exp(-((hz-2500)/650)**2)
    y+=form*np.sin(k*phase)/k
  y*=e/3
 elif part in ['flute','oboe']:
  phase=tau*f*t+.17*np.sin(tau*5.1*t)
  weights=[1,.18,.10,.05] if part=='flute' else [1,.48,.59,.25,.19,.10]
  y=sum(a*np.sin((k+1)*phase) for k,a in enumerate(weights) if (k+1)*f<18000)
  y=(y+.033*noise_filter(rng.normal(size=len(t)),1500,6500))*e
 elif part=='harp':
  y=sum((1/k**1.05)*np.exp(-t*(2.2+k*.38))*np.sin(tau*f*k*t+.1*k) for k in range(1,9) if f*k<18000)*e
 elif part in ['celesta','glock','spark']:
  ratios=[1,2.01,3.02,4.21,5.43] if part!='spark' else [1,1.5,2.01,3.32,4.6]
  y=sum((.57**k)*np.exp(-t*(1.45+k*.9))*np.sin(tau*f*m*t+rng.uniform(-.1,.1)) for k,m in enumerate(ratios) if f*m<19000)*e
 elif part in ['sleigh','cymbal']:
  f1,f2=(2500,12000) if part=='sleigh' else (1400,14000)
  y=noise_filter(rng.normal(size=len(t)),f1,f2)*np.exp(-t*(13 if part=='sleigh' else 2.1))*e
  if part=='sleigh':y+=.23*np.sin(tau*4120*t)*np.exp(-18*t)*e
 elif part in ['timpani','drum']:
  f=f if part=='timpani' else 49
  phase=tau*(f*t+f*.22*(1-np.exp(-22*t))/22)
  y=(np.sin(phase)+.48*np.sin(1.51*phase)*np.exp(-t*5)+.3*np.sin(2.12*phase)*np.exp(-t*8))*np.exp(-t*(3.9 if part=='timpani' else 6))
  y=(y+.35*noise_filter(rng.normal(size=len(t)),90,1800)*np.exp(-t*32))*e
 else:raise ValueError(part)
 # Preserve velocity dynamics; fixed per-note peak bound, not compressor.
 peak=np.max(np.abs(y));return (y/max(peak,.45)*((v/100)**1.6)).astype(np.float32)
def wav24(path,a):
 vals=np.round(np.clip(a,-1,1-1/8388608)*8388608).astype('<i4')
 with wave.open(str(path),'wb') as w:
  w.setnchannels(2);w.setsampwidth(3);w.setframerate(SR)
  w.writeframes(np.ascontiguousarray(vals).view(np.uint8).reshape(-1,4)[:,:3].tobytes())
def room(a,rng,wet):
 # Sparse early reflections then band-limited diffuse tail, stereo crossfeed.
 length=int(1.9*SR);t=np.arange(length)/SR
 outs=[]
 for c in range(2):
  ir=np.zeros(length,dtype=np.float32)
  for ms,g in [(29,.16),(43,.12),(71,.095),(97,.08),(137,.065)]:ir[int((ms+c*5)*SR/1000)]=g
  diffuse=noise_filter(rng.normal(size=length),350,6200)*np.exp(-t*3.5)
  diffuse[:int(.025*SR)]=0;diffuse*=.005
  ir+=diffuse.astype(np.float32)
  sig=.81*a[:,c]+.19*a[:,1-c]
  outs.append((a[:,c]+wet*fftconvolve(sig,ir)[:N]).astype(np.float32))
 return np.stack(outs,axis=1)
def render(out):
 out.mkdir(parents=True,exist_ok=True)
 stem={s:np.zeros((N,2),dtype=np.float32) for s in STEMS}
 rng=np.random.default_rng(524102)
 for e in build():
  part=e['part'];_,s,pan,gain=PARTS[part]
  start=round(e['t']*SR);pan=np.clip(pan+rng.normal(0,.07),-.85,.85)
  y=voice(part,e['pitch'],e['duration'],e['velocity'],rng)*gain
  size=min(len(y),N-start);y=y[:size];angle=(pan+1)*np.pi/4
  stem[s][start:start+size,0]+=y*np.cos(angle);stem[s][start:start+size,1]+=y*np.sin(angle)
 mix=np.zeros((N,2),np.float32)
 for s in STEMS:
  # post-production stereo stems share gain; retain wet contribution independently.
  stem[s]=room(stem[s],rng,.6 if s in ['choir','ambience','bells'] else .36)
  # Bring sleigh bells and festive percussion forward without flattening macro dynamics.
  stem[s]*={'bells':1.9,'percussion':1.7,'choir':1.24,'brass':.88,'keys':1.15,'ambience':1.3}.get(s,1.)
  # Remove DC and inaudible subsonic content.
  stem[s]=sosfilt(butter(2,27,btype='highpass',fs=SR,output='sos'),stem[s],axis=0).astype(np.float32)
  mix+=stem[s]
 fade=np.ones(N,np.float32);fade[-int(.35*SR):]=np.linspace(1,0,int(.35*SR));mix*=fade[:,None]
 gain=10**(-2.0/20)/np.max(np.abs(mix))
 for s in STEMS:
  stem[s]*=(gain*fade[:,None]);wav24(out/(s+'.wav'),stem[s])
 mix*=gain;wav24(out/'starfall-noel.wav',mix)
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'starfall-noel.wav'),'-c:a','libmp3lame','-b:a','160k',str(out/'starfall-noel.mp3')],check=True)
 metadata={'sample_rate':SR,'bit_depth':24,'music_seconds':DURATION,'tail_seconds':TAIL,'peak_dbfs':float(20*np.log10(np.max(np.abs(mix)))),'gain':float(gain),'engine':'original deterministic procedural instrument model (not sampled orchestra)','files':{}}
 for p in sorted(out.glob('*')):
  if p.suffix in ['.wav','.mp3']:metadata['files'][p.name]={'bytes':p.stat().st_size,'sha256':hashlib.file_digest(p.open('rb'),'sha256').hexdigest()}
 (out/'render-manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
 print(json.dumps(metadata,indent=2))
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--out',type=pathlib.Path,required=True);render(ap.parse_args().out)
