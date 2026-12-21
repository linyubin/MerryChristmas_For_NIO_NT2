#!/usr/bin/env python3
"""Shared look-ahead gain; preserve stem summation while improving playback level."""
import argparse, json, pathlib, subprocess, sys
import numpy as np
from render_sampled import SR, STEMS, digest, original
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from verify import read24
def loud(p):
 r=subprocess.run(['ffmpeg','-hide_banner','-i',str(p),'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
 return json.loads(r.stderr[r.stderr.rfind('{'):r.stderr.rfind('}')+1])
def master(out,target=-19.0):
 path=out/'render-manifest.json';m=json.loads(path.read_text())
 if 'master' in m:raise RuntimeError('already mastered; re-render first')
 # Work from actual 24-bit stems, not from unrelated independent limiter curves.
 a={s:read24(out/(s+'.wav')).astype(np.float32)/8388608 for s in STEMS}
 mix=sum(a.values());old=loud(out/'starfall-noel-r2.mp3')
 desired=float(np.clip(10**((target-float(old['input_i']))/20),.75,1.75))
 # 5ms blocks with 10ms lookahead and ~100ms release; stereo-linked.
 block=240;n=len(mix);peaks=np.max(np.abs(mix.reshape(-1,block,2)),axis=(1,2))
 look=np.maximum.reduce([peaks,np.r_[peaks[1:],0],np.r_[peaks[2:],0,0]])
 cap=10**(-2.2/20);want=np.minimum(desired,cap*.98/np.maximum(look,1e-9))
 gains=np.empty_like(want);g=want[0]
 for i,v in enumerate(want):
  g=min(v,g+(desired-g)*(1-np.exp(-.005/.10)));gains[i]=g
 curve=np.interp(np.arange(n),np.arange(len(gains))*block,gains).astype(np.float32)
 mix*=curve[:,None]
 scale=cap/float(np.max(np.abs(mix)));curve*=scale;mix*=scale
 for s in STEMS:original.wav24(out/(s+'.wav'),a[s]*curve[:,None])
 original.wav24(out/'starfall-noel-r2.wav',mix)
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'starfall-noel-r2.wav'),'-c:a','libmp3lame','-b:a','160k',str(out/'starfall-noel-r2.mp3')],check=True)
 new=loud(out/'starfall-noel-r2.mp3')
 m['master']={'target_lufs':target,'before_lufs':float(old['input_i']),'after_lufs':float(new['input_i']),'true_peak_dbtp':float(new['input_tp']),'desired_gain':desired,'min_shared_gain':float(np.min(curve)),'max_shared_gain':float(np.max(curve)),'method':'stereo-linked 5ms blocks, 10ms lookahead, 100ms release, identical gain applied to all wet stems'}
 m['peak_dbfs']=float(20*np.log10(np.max(np.abs(mix))))
 for name in m['files']:
  p=out/name;m['files'][name]={'bytes':p.stat().st_size,'sha256':digest(p)}
 path.write_text(json.dumps(m,indent=2)+'\n');print(json.dumps(m['master'],indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();master(a.out)
