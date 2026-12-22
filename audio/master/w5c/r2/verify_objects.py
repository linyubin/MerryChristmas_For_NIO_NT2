#!/usr/bin/env python3
"""Verify role coverage, bed separation, channel decoding and transition preservation."""
import argparse,json,pathlib,sys,subprocess
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from verify_spatial import pcm,db
from render_spatial import SR,N,sha,read24,CHANNELS
def verify(src,out):
 m=json.loads((out/'manifest.json').read_text());s=json.loads((src/'render-manifest.json').read_text())
 assert m['source_manifest_sha256']==sha(src/'render-manifest.json')
 assert len(m['objects'])==25 and len({o['role'] for o in m['objects']})==24
 assert [o['track_index'] for o in m['objects']]==list(range(9,34))
 for o in m['objects']:
  assert o['source_sha256']==s['files']['roles/'+o['role']+'.wav']['sha256']
  ks=np.array(o['keys']);assert ks[0,0]==0 and ks[-1,0]==99 and np.all(np.diff(ks[:,0])>0) and np.all((ks[:,2]>=0)&(ks[:,2]<=90))
 assert sum(len(x['keys'])>2 for x in m['objects'])==4
 for n,r in m['files'].items():assert (out/n).stat().st_size==r['bytes'] and sha(out/n)==r['sha256']
 tr=np.load(out/'tracks.npy',mmap_mode='r');assert tr.shape==(N,33)
 rms={};peak={}
 for i in range(33):
  x=tr[:,i];assert np.isfinite(x).all() and np.max(abs(x))<1 and np.max(abs(x))>1e-6
  rms[str(i+1)]=db(np.sqrt(np.mean(x*x)));peak[str(i+1)]=db(np.max(abs(x)))
 a=pcm(out/'Starfall-Noel-W5C-R2-7.1.4-PCM.wav');assert np.max(abs(a))<.75
 rmsch={k:db(np.sqrt(np.mean(a[:,i]**2))) for i,k in enumerate(CHANNELS)}
 assert min(rmsch.values())>-80
 co=np.corrcoef(a[::4].T);np.fill_diagonal(co,0);max_corr=float(np.max(abs(co)));assert max_corr<.99
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,channels,channel_layout,sample_rate,bits_per_sample,duration','-of','json',str(out/'Starfall-Noel-W5C-R2-7.1.4-PCM.wav')]))['streams'][0];assert probe['channel_layout']=='7.1.4' and probe['channels']==12 and probe['bits_per_sample']==24
 x=read24(out/'w5c-r2-fold.wav').astype(np.float32)/8388608
 def r(a,b):return db(np.sqrt(np.mean(x[a*SR:b*SR]**2)))
 drop=r(17,18)-r(18,19)
 q={'status':'PASS','roles':24,'objects':25,'bed_channels':8,'moving_objects':4,'tracks':33,'track_rms_dbfs':rms,'track_peak_dbfs':peak,'rendered_channels_rms_dbfs':rmsch,'max_abs_channel_corr':round(max_corr,4),'rms_17_to_18_drop_db':round(drop,2),'18_25_rms_dbfs':r(18,25),'fold_mp3_loudness':m['stereo_loudness'],'probe':probe,'r41_transition_gate':'PASS' if drop<=6.5 else 'FAIL','nt2_playback':'NOT_RUN','subjective':'NOT_RUN'}
 assert drop<=6.5,drop
 (out/'qa-report.json').write_text(json.dumps(q,indent=2)+'\n');print(json.dumps(q,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();verify(a.src,a.out)
