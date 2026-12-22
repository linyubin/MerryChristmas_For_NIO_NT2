#!/usr/bin/env python3
"""W5-C R1: offline 7.1.4 speaker renderer, PCM and documented stereo fold-down."""
import argparse,hashlib,json,pathlib,struct,subprocess,sys
import numpy as np
from scipy.signal import butter,sosfilt
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]/'score'/'r2'))
from verify_r2 import read24
from render_sampled import original
from master import loud
SR=48000;N=SR*99
CHANNELS=['FL','FR','FC','LFE','BL','BR','SL','SR','TFL','TFR','TBL','TBR']
MASK=0x2d63f
EAR=[(-150,4),(-90,6),(-30,0),(0,2),(30,1),(90,7),(150,5)]
TOP=[(-135,10),(-45,8),(45,9),(135,11)]
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def ring(az,positions):
 # Equal-power adjacent speaker pair; circular azimuth (including wrap).
 angles=np.array([p[0] for p in positions]+[positions[0][0]+360])
 x=(az-angles[0])%360+angles[0];idx=np.searchsorted(angles,x,side='right')-1
 u=(x-angles[idx])/(angles[idx+1]-angles[idx]);g=np.zeros((len(az),12),np.float32)
 ids=np.array([p[1] for p in positions]);r=np.arange(len(az))
 g[r,ids[idx]]=np.cos(u*np.pi/2);g[r,ids[(idx+1)%len(ids)]]=np.sin(u*np.pi/2)
 return g
def pan(az,elevation):
 # Approximate ceiling speaker elevation 45 degrees. Beyond, stay in height ring.
 e=np.clip(elevation/45,0,1)*np.pi/2
 return ring(az,EAR)*np.cos(e)[:,None]+ring(az,TOP)*np.sin(e)[:,None]
def trajectory(t,keys):
 keys=np.asarray(keys,dtype=float);assert np.all(np.diff(keys[:,0])>0)
 return np.interp(t,keys[:,0],keys[:,1]),np.interp(t,keys[:,0],keys[:,2])
def write_wave(path,a):
 assert a.shape[1]==12 and np.isfinite(a).all() and np.max(np.abs(a))<1
 data_len=len(a)*12*3
 fmt=struct.pack('<HHIIHHHHI',0xfffe,12,SR,SR*36,36,24,22,24,MASK)+bytes.fromhex('0100000000001000800000aa00389b71')
 with path.open('wb') as f:
  f.write(b'RIFF'+struct.pack('<I',4+8+len(fmt)+8+data_len)+b'WAVEfmt '+struct.pack('<I',len(fmt))+fmt+b'data'+struct.pack('<I',data_len))
  for i in range(0,len(a),SR):
   v=np.round(a[i:i+SR]*8388608).astype('<i4')
   f.write(v.view(np.uint8).reshape(-1,4)[:,:3].tobytes())
def fold(a):
 # Explicit engineering preview, NOT Dolby downmix metadata. Omit LFE to avoid duplicate bass.
 left=a[:,0]+.707*a[:,2]+.707*a[:,4]+.707*a[:,6]+.5*a[:,8]+.5*a[:,10]
 right=a[:,1]+.707*a[:,2]+.707*a[:,5]+.707*a[:,7]+.5*a[:,9]+.5*a[:,11]
 y=np.column_stack((left,right));return y
def render(src,out,scene_path=HERE/'scene.json'):
 out.mkdir(parents=True,exist_ok=True);scene=json.loads(scene_path.read_text())
 source=json.loads((src/'render-manifest.json').read_text());outmix=np.zeros((N,12),np.float32)
 seen=set()
 for obj in scene['sources']:
  k=obj['stem'];assert k not in seen;seen.add(k)
  p=src/(k+'.wav');assert sha(p)==source['files'][p.name]['sha256']
  x=read24(p).astype(np.float32)/8388608;assert x.shape==(N,2)
  x*=10**(obj['gain_db']/20)
  for i in range(0,N,SR):
   z=min(i+SR,N);t=np.arange(i,z)/SR;az,el=trajectory(t,obj['keys'])
   # Distinct source channels, not duplicated mono. Position continuously interpolated per sample.
   for c,sign in [(0,-1),(1,1)]:
    g=pan(az+sign*obj['width_deg'],el)
    outmix[i:z]+=x[i:z,c,None]*g
  if k=='percussion':
   lfe=sosfilt(butter(4,scene['lfe']['lowpass_hz'],fs=SR,output='sos'),np.mean(x,axis=1))
   outmix[:,3]+=lfe*10**(scene['lfe']['gain_db']/20)
  print('rendered',k,flush=True)
 assert seen==set(source['stems'])
 # One shared linear gain, no independent channel normalization or invisible clipping.
 peak=float(np.max(np.abs(outmix)));gain=min(1,10**(-3/20)/peak);outmix*=gain
 wav=out/'Starfall-Noel-W5C-R1-7.1.4-PCM.wav';write_wave(wav,outmix)
 y=fold(outmix);fold_gain=min(1,10**(-2.5/20)/float(np.max(np.abs(y))));y*=fold_gain
 st=out/'starfall-noel-w5c-r1-fold.wav';mp3=out/'starfall-noel-w5c-r1-fold.mp3'
 original.wav24(st,y);subprocess.run(['ffmpeg','-v','error','-y','-i',str(st),'-c:a','libmp3lame','-b:a','160k',str(mp3)],check=True)
 # No LUFS target for unverified 12-ch BS.1770 tool; report stereo fold loudness separately.
 m={'format':'WAVE_FORMAT_EXTENSIBLE PCM','not_atmos':True,'channels':CHANNELS,'channel_mask':hex(MASK),'sample_rate':SR,'bit_depth':24,'frames':N,'input_manifest_sha256':sha(src/'render-manifest.json'),'scene_sha256':sha(scene_path),'shared_gain':gain,'fold_gain':fold_gain,'raw_peak':peak,'files':{p.name:{'sha256':sha(p),'bytes':p.stat().st_size} for p in (wav,st,mp3)},'fold_mp3_loudness':loud(mp3)}
 (out/'render-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--scene',type=pathlib.Path,default=HERE/'scene.json');a=p.parse_args();render(a.src,a.out,a.scene)
