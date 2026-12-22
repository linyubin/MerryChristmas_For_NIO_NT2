#!/usr/bin/env python3
"""Verify ADM payload and tracks with EBU parser, then package actual EAR re-renders."""
import argparse,hashlib,json,pathlib,struct,subprocess,sys
from fractions import Fraction
import numpy as np
from scipy.signal import resample_poly
from lxml import etree
from ear.fileio import openBw64Adm,openBw64
from ear.core import bs2051
from ear.fileio.adm.elements import TypeDefinition
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from render_spatial import SR,N,sha,write_wave,loud,CHANNELS,original
from verify_spatial import db,pcm
def chunks(p):
 # Independent chunk reader for BW64. Resolve 0xffffffff sizes from ds64.
 result={}
 with p.open('rb') as f:
  assert f.read(4)==b'BW64' and f.read(4)==b'\xff'*4 and f.read(4)==b'WAVE'
  assert f.read(4)==b'ds64';n=struct.unpack('<I',f.read(4))[0];d=f.read(n)
  riff,data=struct.unpack_from('<QQ',d);assert riff==p.stat().st_size-8
  while f.tell()<p.stat().st_size:
   k=f.read(4);s=struct.unpack('<I',f.read(4))[0];s=data if k==b'data' and s==0xffffffff else s
   result[k]=(f.tell(),s)
   f.seek(s+s%2,1)
  assert f.tell()==p.stat().st_size
 return result
def verify(src,out):
 m=json.loads((out/'adm-manifest.json').read_text());r2=json.loads((src/'manifest.json').read_text());assert m['source_manifest_sha256']==sha(src/'manifest.json')
 p=out/'Starfall-Noel-W5C-R3-ADM-BWF.wav'
 for n,v in m['files'].items():assert (out/n).stat().st_size==v['bytes'] and sha(out/n)==v['sha256']
 cs=chunks(p);assert {b'fmt ',b'bext',b'axml',b'chna',b'data'}<=set(cs)
 assert cs[b'data'][1]==N*33*3 and cs[b'chna'][1]==4+33*40 and cs[b'bext'][1]==602
 with p.open('rb') as f:
  f.seek(cs[b'chna'][0]);raw=f.read(cs[b'chna'][1]);assert struct.unpack_from('<HH',raw)==(33,33)
  rows=[struct.unpack_from('<H12s14s11sx',raw,4+i*40) for i in range(33)]
  assert [x[0] for x in rows]==list(range(1,34)) and len(set(x[1] for x in rows))==33
  f.seek(cs[b'axml'][0]);ax=f.read(cs[b'axml'][1]);assert ax==(out/'Starfall-Noel-W5C-R3.axml').read_bytes()
 x=etree.fromstring(ax);assert len(x.xpath('//*[local-name()="audioObject"]'))==26
 tr=np.load(src/'tracks.npy',mmap_mode='r')
 maxerr=0;frames=0
 with openBw64Adm(str(p),fix_block_format_durations=False) as f:
  adm=f.adm;adm.validate()
  assert (f.channels,f.sampleRate,f.bitdepth)==(33,SR,24)
  assert len(f.selected_items)==33 and len(adm.audioProgrammes)==1 and len(adm.audioTrackUIDs)==33 and len(adm.audioObjects)==26
  names={o.audioObjectName:o for o in adm.audioObjects}
  assert names['7.1 room return bed'].audioPackFormats[0].id=='AP_0001000f'
  for obj in r2['objects']:
   o=names[obj['name']];uid=o.audioTrackUIDs[0];assert uid.trackIndex==obj['track_index']
   ch=o.audioPackFormats[0].audioChannelFormats[0];assert ch.type==TypeDefinition.Objects
   end=Fraction(0)
   for block in ch.audioBlockFormats:
    assert block.rtime==end and block.duration>0;end+=block.duration
    assert -180<=block.position.azimuth<=180 and 0<=block.position.elevation<=90
   assert end==99
  for a in f.iter_sample_blocks(SR):
   b=tr[frames:frames+len(a)];maxerr=max(maxerr,float(np.max(np.abs(a-b))));frames+=len(a)
 assert frames==N and maxerr<=2/8388608,maxerr
 # EAR output uses ITU 4+7+0 order, not WAVE speaker-mask order.
 labels=[c.name for c in bs2051.get_layout('4+7+0').channels]
 wanted=['M+030','M-030','M+000','LFE1','M+135','M-135','M+090','M-090','U+045','U-045','U+135','U-135']
 order=[labels.index(k) for k in wanted]
 with openBw64(str(out/'ear-4+7+0.wav')) as f:
  assert (f.channels,f.sampleRate,f.bitdepth)==(12,SR,24)
  a=f.read(N+1);assert a.shape==(N,12)
 a=np.ascontiguousarray(a[:,order],dtype=np.float32);assert np.max(abs(a))<.95
 wav=out/'Starfall-Noel-W5C-R3-7.1.4-PCM.wav';write_wave(wav,a)
 reread=pcm(wav);assert np.max(abs(a-reread))<=1/8388608
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,channels,channel_layout,sample_rate,bits_per_sample,duration','-of','json',str(wav)]))['streams'][0]
 assert probe['channel_layout']=='7.1.4' and probe['channels']==12 and probe['bits_per_sample']==24 and float(probe['duration'])==99
 rms={};tp={}
 for i,k in enumerate(CHANNELS):
  s=a[:,i];rms[k]=db(np.sqrt(np.mean(s*s)));tp[k]=db(np.max(abs(resample_poly(s,4,1))));assert rms[k]>-80 and tp[k]<-1
 co=np.corrcoef(a[::4].T);np.fill_diagonal(co,0);cor=float(np.max(abs(co)));assert cor<.99
 # Rendered independently to ITU stereo; keep raw WAV and add only a bounded preview normalization.
 with openBw64(str(out/'ear-0+2+0.wav')) as f:
  assert (f.channels,f.sampleRate,f.bitdepth)==(2,SR,24);st=f.read(N+1);assert st.shape==(N,2)
 raw_loud=loud(out/'ear-0+2+0.wav');g=min(10**((-19.3-float(raw_loud['input_i']))/20),10**(-2.5/20)/float(np.max(abs(st))))
 y=st*g;original.wav24(out/'w5c-r3-stereo-preview.wav',y)
 mp3=out/'w5c-r3-stereo-preview.mp3';subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'w5c-r3-stereo-preview.wav'),'-c:a','libmp3lame','-b:a','160k',str(mp3)],check=True)
 l=loud(mp3);assert float(l['input_tp'])<-1
 def r(l,z):return db(np.sqrt(np.mean(y[l*SR:z*SR]**2)))
 drop=r(17,18)-r(18,19);assert drop<=6.5,drop
 q={'status':'PASS','container_chunks':[x.decode() for x in cs],'duration_seconds':99,'adm_objects':26,'object_tracks':25,'moving_object_tracks':4,'bed_channels':8,'object_roles':24,'track_count':33,'chna_axml_mapping':'PASS','pcm_input_roundtrip_max_lsb':round(maxerr*8388608,4),'ear_selected_rendering_items':33,'ear_render_4+7+0':'PASS','ear_render_0+2+0':'PASS','ear_channel_order':labels,'wave_channel_order':CHANNELS,'pcm_probe':probe,'per_channel_rms_dbfs':rms,'per_channel_4x_peak_estimate_dbfs':tp,'max_abs_channel_corr':round(cor,4),'stereo_raw_loudness':{k:raw_loud[k] for k in ('input_i','input_tp','input_lra')},'stereo_preview_gain':g,'stereo_preview_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'transition_17_to_18_drop_db':round(drop,2),'18_25_rms_dbfs':r(18,25),'file_hashes':{a.name:sha(a) for a in (wav,mp3,p)},'dolby_renderer_import':'NOT_RUN','dolby_profile_conformance':'NOT_RUN','joc':'NOT_ENCODED','nt2_playback':'NOT_RUN','subjective_quality':'NOT_RUN','12ch_certified_loudness':'NOT_MEASURED'}
 (out/'qa-report.json').write_text(json.dumps(q,indent=2)+'\n');print(json.dumps(q,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();verify(a.src,a.out)
