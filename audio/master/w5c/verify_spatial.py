#!/usr/bin/env python3
"""Independent RIFF, channel/energy, decoding and panning gates for W5-C R1."""
import argparse,json,pathlib,struct,subprocess
import numpy as np
from scipy.signal import resample_poly
from render_spatial import CHANNELS,SR,N,MASK,pan,trajectory,sha,read24,fold,loud
HERE=pathlib.Path(__file__).resolve().parent
def db(x):return round(float(20*np.log10(max(1e-12,x))),3)
def pcm(path):
 with path.open('rb') as f:
  h=f.read(68)
 assert h[:4]==b'RIFF' and h[8:16]==b'WAVEfmt ' and h[60:64]==b'data'
 assert struct.unpack_from('<I',h,4)[0]==path.stat().st_size-8
 assert struct.unpack_from('<I',h,16)[0]==40
 assert struct.unpack_from('<HHIIHHHHI',h,20)==(0xfffe,12,SR,SR*36,36,24,22,24,MASK)
 assert h[44:60]==bytes.fromhex('0100000000001000800000aa00389b71')
 assert struct.unpack_from('<I',h,64)[0]==N*36 and path.stat().st_size==68+N*36
 b=np.memmap(path,dtype=np.uint8,mode='r',offset=68,shape=(N,12,3))
 a=np.empty((N,12),np.float32)
 for i in range(0,N,SR):
  x=b[i:i+SR].astype(np.int32);a[i:i+SR]=(((x[:,:,0]|x[:,:,1]<<8|x[:,:,2]<<16)^0x800000)-0x800000)/8388608
 return a
def verify(out,src):
 m=json.loads((out/'render-manifest.json').read_text())
 assert m['not_atmos'] is True and m['channels']==CHANNELS
 assert m['input_manifest_sha256']==sha(src/'render-manifest.json')
 assert m['scene_sha256']==sha(HERE/'scene.json')
 for n,r in m['files'].items():assert (out/n).stat().st_size==r['bytes'] and sha(out/n)==r['sha256']
 # Independent analytical expected routing at native speaker directions.
 for idx,az,el in [(0,-30,0),(1,30,0),(2,0,0),(4,-150,0),(5,150,0),(6,-90,0),(7,90,0),(8,-45,45),(9,45,45),(10,-135,45),(11,135,45)]:
  g=pan(np.array([az]),np.array([el]))[0];assert np.allclose(g,np.eye(12)[idx],atol=1e-7)
 a0=np.linspace(-720,720,10001);e0=np.linspace(0,70,len(a0));g=pan(a0,e0)
 assert np.max(abs(np.sum(g*g,axis=1)-1))<1e-6 and np.all(g[:,3]==0)
 left=pan(np.array([179.999]),np.array([20]));right=pan(np.array([-179.999]),np.array([20]));assert np.max(abs(left-right))<.0001
 wav=out/'Starfall-Noel-W5C-R1-7.1.4-PCM.wav';a=pcm(wav)
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,channels,channel_layout,sample_rate,bits_per_sample,duration','-of','json',str(wav)]))['streams'][0]
 assert probe['codec_name']=='pcm_s24le' and probe['channels']==12 and probe['channel_layout']=='7.1.4' and probe['sample_rate']=='48000' and probe['bits_per_sample']==24
 assert abs(float(probe['duration'])-99)<1e-6
 # Confirm FFmpeg can actually decode all samples, not just probe the header.
 # Compare raw s24 payload SHA to original WAVE data, streaming.
 import hashlib
 h=hashlib.sha256()
 with wav.open('rb') as f:
  f.seek(68)
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 p=subprocess.Popen(['ffmpeg','-v','error','-i',str(wav),'-map','0:a:0','-c:a','pcm_s24le','-f','s24le','-'],stdout=subprocess.PIPE)
 decoded=hashlib.sha256()
 for b in iter(lambda:p.stdout.read(1024*1024),b''):decoded.update(b)
 assert p.wait()==0 and decoded.digest()==h.digest()
 rms={};peaks={};tp={}
 for i,name in enumerate(CHANNELS):
  x=a[:,i];rms[name]=db(np.sqrt(np.mean(x*x)));peaks[name]=db(np.max(np.abs(x)))
  # 4x FIR interpolated peak estimate (not certified Atmos meter).
  tp[name]=db(np.max(np.abs(resample_poly(x,4,1))))
  assert rms[name]>-80 and tp[name]<-1,(name,rms[name],tp[name])
 # Non-silent height channels and no exact mono/stereo copies, assess cross-channel similarity.
 c=np.corrcoef(a[::4].T);np.fill_diagonal(c,0);max_corr=float(np.max(np.abs(c)))
 assert max_corr<.98,max_corr
 assert all(rms[k]>-60 for k in CHANNELS[8:])
 lfe=a[:,3];spec=abs(np.fft.rfft(lfe[:SR*30]))**2;freq=np.fft.rfftfreq(SR*30,1/SR)
 lfe_fraction=float(spec[freq>150].sum()/max(spec.sum(),1e-20));assert lfe_fraction<.02
 # Verify rendered fold-down against documented matrix, before MP3 codec.
 y=fold(a)*m['fold_gain'];b=read24(out/'starfall-noel-w5c-r1-fold.wav').astype(np.float32)/8388608
 err=float(np.max(np.abs(y-b)));assert err<5/8388608,err
 l=loud(out/'starfall-noel-w5c-r1-fold.mp3');assert float(l['input_tp'])<-1
 # loudnorm may not implement 7.1.4 weighting; do not publish misleading 12-channel LUFS.
 q={'status':'PASS','format':probe,'channel_mask':hex(MASK),'channel_order':CHANNELS,'raw_decode_sha256':h.hexdigest(),'per_channel_rms_dbfs':rms,'per_channel_peak_dbfs':peaks,'per_channel_4x_peak_estimate_dbfs':tp,'max_abs_channel_correlation_decimated':round(max_corr,4),'lfe_energy_above_150hz_fraction':lfe_fraction,'fold_reconstruction_max_lsb':round(err*8388608,2),'fold_mp3_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'24bit_pcm_decode':'PASS','pan_cardinal_equal_power_and_wrap':'PASS','atmos_adm':'NOT_RUN','atmos_joc':'NOT_APPLICABLE','nt2_physical_playback':'NOT_RUN','12ch_integrated_loudness':'NOT_MEASURED (no validated 7.1.4 meter)'}
 (out/'qa-report.json').write_text(json.dumps(q,indent=2)+'\n');print(json.dumps(q,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();verify(a.out,a.src)
