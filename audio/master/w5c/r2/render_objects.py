#!/usr/bin/env python3
"""W5-C R2: prepare dry role objects and separate 7.1 room-return bed, reference PCM."""
import argparse,json,pathlib,sys,subprocess
import numpy as np
from scipy.signal import butter,sosfilt
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from render_spatial import SR,N,pan,trajectory,write_wave,fold,sha,read24,original,loud,CHANNELS
sys.path.insert(0,str(HERE.parents[2]/'score'/'r4'))
from arrange_r4 import PARTS
sys.path.insert(0,str(HERE.parents[2]/'score'/'r41'))
from refine_transition import gain_curve
BED_MAP=[0,1,2,3,6,7,4,5]
FAMILY_GAIN={'strings':.98,'brass':.48,'woodwinds':.87,'choir':.78,'keys':.73,'bells':.71,'percussion':.80,'ambience':.76,'piano':1.65}
def chapter():
 t=np.arange(N,dtype=np.float64)/SR
 g=(1+.38*np.exp(-t/4)+.21*np.exp(-((t-17)/.55)**2)+.14*np.exp(-((t-78)/3)**2))*np.interp(t,[0,5.5,10,13,16.5,17,18.5,23,25,29,30,44,46,54,60,62,76,78,91,94,96,99],[.65,.68,.83,1.02,1.10,1.18,.68,.70,.92,1.05,1.07,1.02,.78,.81,.92,1.13,1.18,1.30,1.20,1.25,.76,.2])
 g[-19200:]*=np.linspace(1,0,19200)
 return g.astype(np.float32)*gain_curve()
def keys(spec,offset=0):
 return [[t,az+offset,el] for t,az,el in spec.get('keys',[[0,spec.get('az',0),spec.get('el',0)],[99,spec.get('az',0),spec.get('el',0)]])]
def delayed(x,ms):
 n=int(ms*SR/1000);y=np.zeros_like(x);y[n:]=x[:-n];return y
def render(src,out):
 out.mkdir(parents=True,exist_ok=True)
 scene=json.loads((HERE/'object_scene.json').read_text());assert set(scene['roles'])==set(PARTS)
 manifest=json.loads((src/'render-manifest.json').read_text());env=chapter()
 # Stored interleaved unencoded float tracks, bed first, then independently addressable objects.
 tracks=np.lib.format.open_memmap(out/'tracks.npy',mode='w+',dtype='float32',shape=(N,33))
 bed=np.zeros((N,8),np.float32);sources=[];groups={k:np.zeros(N,np.float32) for k in ('strings','piano','woodwinds','choir','keys','percussion','bells','ambience','brass')}
 mix=np.zeros((N,12),np.float32)
 for k,(_,family,_,_,_) in PARTS.items():
  p=src/'roles'/(k+'.wav');assert sha(p)==manifest['files']['roles/'+p.name]['sha256'],p
  x=read24(p).astype(np.float32)/8388608;assert x.shape==(N,2)
  x*=FAMILY_GAIN[family]*env[:,None];groups[family]+=x.mean(axis=1)
  spec=scene['roles'][k]
  items=[(k+'_L',x[:,0],keys(spec,-spec['width'])),(k+'_R',x[:,1],keys(spec,spec['width']))] if spec.get('stereo') else [(k,(x[:,0]+x[:,1])*.70710678,keys(spec))]
  for name,signal,ks in items:
   index=8+len(sources);tracks[:,index]=signal
   sources.append({'name':name,'role':k,'track_index':index+1,'keys':ks,'source_sha256':sha(p)})
   for i in range(0,N,SR):
    j=i+SR;az,el=trajectory(np.arange(i,j)/SR,ks)
    mix[i:j]+=signal[i:j,None]*pan(az,el)
  print('objects',k,flush=True)
 assert len(sources)==25
 # Room return only: nonzero delayed filtered contributions, no duplicated direct feed.
 a=groups['piano']+groups['strings']*.7+groups['brass']*.3
 b=groups['woodwinds']+groups['keys']+groups['choir']*.65+groups['bells']*.45+groups['ambience']*.3
 c=groups['percussion']
 band=butter(2,[180,6500],fs=SR,btype='bandpass',output='sos')
 def refl(x):return sosfilt(band,x).astype(np.float32)
 a,b,c=map(refl,(a,b,c))
 recipes=[(.075*a,29,.035*b,71),(.075*a,41,.035*b,83),(.035*a,53,.025*c,89),None,(.085*b,37,.045*a,109),(.085*b,61,.045*a,127),(.075*b,83,.050*c,149),(.075*b,97,.050*c,173)]
 for i,r in enumerate(recipes):
  if r:
   x,d,y,e=r;bed[:,i]=delayed(x,d)+delayed(y,e)
 bed[:,3]=sosfilt(butter(4,80,fs=SR,output='sos'),groups['percussion'])*10**(-15/20)
 bed[-SR//2:]*=np.linspace(1,0,SR//2)[:,None]
 tracks[:,:8]=bed
 mix[:,BED_MAP]+=bed
 # Room/object source gain is fixed for the entire master; avoid clipping in both renders.
 peak=float(np.max(np.abs(mix)));gain=min(10**(-4.5/20)/peak,1.5)
 tracks*=gain;tracks.flush();mix*=gain
 wav=out/'Starfall-Noel-W5C-R2-7.1.4-PCM.wav';write_wave(wav,mix)
 y=fold(mix);fg=min(1,10**(-2.5/20)/float(np.max(np.abs(y))));y*=fg
 original.wav24(out/'w5c-r2-fold.wav',y);subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'w5c-r2-fold.wav'),'-c:a','libmp3lame','-b:a','160k',str(out/'w5c-r2-fold.mp3')],check=True)
 m={'schema':'nt2.w5c.object-master.v2','sample_rate':SR,'frames':N,'tracks':33,'bed_tracks':scene['bed'],'objects':sources,'source_manifest_sha256':sha(src/'render-manifest.json'),'scene_sha256':sha(HERE/'object_scene.json'),'r4_source_master_sha256':manifest['files']['starfall-noel-r4.wav']['sha256'],'shared_gain':gain,'fold_gain':fg,'files':{p.name:{'sha256':sha(p),'bytes':p.stat().st_size} for p in (out/'tracks.npy',wav,out/'w5c-r2-fold.wav',out/'w5c-r2-fold.mp3')},'stereo_loudness':loud(out/'w5c-r2-fold.mp3')}
 (out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print('R2 complete',flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();render(a.src,a.out)
