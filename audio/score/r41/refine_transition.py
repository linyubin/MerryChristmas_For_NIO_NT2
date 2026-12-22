#!/usr/bin/env python3
"""R4.1: repair the 18–25s transition on the existing R4 wet stems; no re-arrangement."""
import argparse,hashlib,json,pathlib,sys,subprocess
import numpy as np
from scipy.ndimage import minimum_filter1d
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r2'))
from master import loud
from render_sampled import original
from verify_r2 import read24
SR=48000;N=SR*99;STEMS=('ambience','bells','brass','choir','keys','percussion','piano','strings','woodwinds')
# dB automation, smooth cosine between knots. Peak protection only inside correction window.
KNOTS=[(0,0),(16.8,0),(17.1,-.8),(17.65,.7),(18.25,5.0),(19.2,5.0),(20.8,5.6),(22.3,6.2),(23.4,5.3),(24.4,3.9),(25.1,0),(26,0),(99,0)]
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def gain_curve():
 t=np.arange(N,dtype=np.float64)/SR;db=np.zeros(N,np.float32)
 for (a,x),(b,y) in zip(KNOTS,KNOTS[1:]):
  i=round(a*SR);j=round(b*SR);u=np.clip((t[i:j]-a)/(b-a),0,1);db[i:j]=x+(y-x)*(.5-.5*np.cos(np.pi*u))
 return 10**(db/20)
def rms(x):
 return round(20*np.log10(max(1e-12,float(np.sqrt(np.mean(x.astype(np.float64)**2))))),2)
def render(src,out):
 out.mkdir(parents=True,exist_ok=True)
 manifest=json.loads((src/'render-manifest.json').read_text())
 for k in (*STEMS,'starfall-noel-r4'):
  p=src/(k+'.wav');assert sha(p)==manifest['files'][p.name]['sha256'],p
 orig=read24(src/'starfall-noel-r4.wav').astype(np.float32)/8388608
 stems={s:read24(src/(s+'.wav')).astype(np.float32)/8388608 for s in STEMS}
 mix=sum(stems.values());assert np.max(np.abs(mix-orig))<=9/8388608
 curve=gain_curve();candidate=mix*curve[:,None]
 # Stereo-linked conservative gain reduction on 5ms blocks only if local peak would exceed R4 limit.
 block=240;cap=10**(-2.2/20);peaks=np.max(np.abs(candidate.reshape(-1,block,2)),axis=(1,2))
 limit=np.minimum(1,cap*.999/np.maximum(peaks,1e-12))
 # Limit only modified section; no global rescale, all unaffected samples preserved.
 first=round(16.8*SR/block);last=round(25.1*SR/block)
 limit[:first]=1;limit[last:]=1
 limit=minimum_filter1d(limit,size=5,mode='nearest')
 protect=np.interp(np.arange(N),np.arange(len(limit))*block,limit).astype(np.float32)
 curve*=protect;mix*=curve[:,None]
 for s,a in stems.items():original.wav24(out/(s+'.wav'),a*curve[:,None])
 wav=out/'starfall-noel-r41.wav';mp3=out/'starfall-noel-r41.mp3'
 original.wav24(wav,mix)
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','160k',str(mp3)],check=True)
 m={'source_r4_master_sha256':sha(src/'starfall-noel-r4.wav'),'knots_db':KNOTS,'scope_s':[16.8,25.1],'sample_rate':SR,'bit_depth':24,'music_seconds':96,'tail_seconds':3,'stems':list(STEMS),'files':{p.name:{'sha256':sha(p),'bytes':p.stat().st_size} for p in out.iterdir() if p.suffix in ('.wav','.mp3')},'local_protection_min_gain':float(protect.min())}
 (out/'render-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
 # Independent check from saved PCM.
 a=read24(wav);summ=sum(read24(out/(s+'.wav')) for s in STEMS)
 err=int(np.max(np.abs(a-summ)));assert err<=8
 x=a.astype(np.float32)/8388608
 old=[rms(orig[i*SR:(i+1)*SR]) for i in range(16,27)]
 new=[rms(x[i*SR:(i+1)*SR]) for i in range(16,27)]
 olddrop=old[1]-old[2];newdrop=new[1]-new[2];assert newdrop<=5.5 and olddrop-newdrop>=3
 quiet_before=rms(orig[18*SR:25*SR]);quiet_after=rms(x[18*SR:25*SR]);assert quiet_after-quiet_before>=3.5
 outside=np.concatenate((x[:16*SR]-orig[:16*SR],x[26*SR:]-orig[26*SR:]));outside_err=float(np.max(np.abs(outside)));assert outside_err<=9/8388608
 l=loud(mp3);assert float(l['input_tp'])<=-1 and -21<=float(l['input_i'])<=-17
 q={'status':'PASS','rms_1s_16_to_26':[{'start_s':i,'r4_dbfs':a,'r41_dbfs':b} for i,a,b in zip(range(16,27),old,new)],'rms_18_25_before_dbfs':quiet_before,'rms_18_25_after_dbfs':quiet_after,'transition_17_to_18_before_drop_db':round(olddrop,2),'transition_17_to_18_after_drop_db':round(newdrop,2),'outside_16_26_max_abs_error_lsb':round(outside_err*8388608,2),'stem_reconstruction_max_lsb':err,'mp3_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'subjective_review':'NOT_RUN','nt2_playback':'NOT_RUN'}
 (out/'qa-report.json').write_text(json.dumps(q,indent=2)+'\n');print(json.dumps(q,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();render(a.src,a.out)
