#!/usr/bin/env python3
"""Check generated score, MIDI and rendered PCM files, not subjective music quality."""
import argparse, hashlib, json, math, pathlib, struct, subprocess, wave
import numpy as np
from compose import build, midi, CUES, PARTS, DURATION, SECTIONS
HERE=pathlib.Path(__file__).resolve().parent
def read24(p):
 with wave.open(str(p),'rb') as w:
  assert w.getnchannels()==2 and w.getsampwidth()==3 and w.getframerate()==48000
  n=w.getnframes();b=np.frombuffer(w.readframes(n),dtype=np.uint8).reshape(-1,3).astype(np.int32)
  v=b[:,0]|(b[:,1]<<8)|(b[:,2]<<16);v=(v^0x800000)-0x800000
  return v.reshape(-1,2)
def verify(out):
 score=json.loads((HERE/'score.json').read_text());events=build()
 assert score['events']==events and score['cues']==CUES and score['duration']==96
 assert all(0<=e['t']<DURATION and e['t']+e['duration']<=DURATION+1e-8 and 1<=e['velocity']<=127 and 0<=e['pitch']<=127 for e in events)
 assert all(any(e['part']=='spark' and e['t']==t for e in events) for k,t in CUES.items() if k not in ['decorStart','end'])
 assert (HERE/'starfall-noel.mid').read_bytes()==midi(events)
 assert len(set(e['part'] for e in events))==len(PARTS)
 manifest=json.loads((out/'render-manifest.json').read_text())
 for name,info in manifest['files'].items():
  p=out/name;assert p.stat().st_size==info['bytes'];assert hashlib.file_digest(p.open('rb'),'sha256').hexdigest()==info['sha256']
 full=read24(out/'starfall-noel.wav')
 assert len(full)==99*48000
 total=np.zeros_like(full,dtype=np.int32);levels={}
 for s in sorted({v[1] for v in PARTS.values()}):
  a=read24(out/(s+'.wav'));assert a.shape==full.shape;assert np.max(np.abs(a))>100
  total+=a;levels[s]=round(20*math.log10(np.sqrt(np.mean(a.astype(np.float64)**2))/8388608),2)
 diff=int(np.max(np.abs(total-full)));assert diff<=8,diff
 x=full.astype(np.float64)/8388608
 peak=20*math.log10(np.max(np.abs(x)));assert -2.02<=peak<=-1.98
 rms=[]
 for a,b,name,energy in SECTIONS:
  y=x[a*2*48000:b*2*48000]
  rms.append({'section':name,'rms_dbfs':round(20*math.log10(np.sqrt(np.mean(y*y))),2)})
 assert max(z['rms_dbfs'] for z in rms)-min(z['rms_dbfs'] for z in rms)>4
 # Track programmatic evidence separately from subjective listening.
 res=subprocess.run(['ffmpeg','-hide_banner','-i',str(out/'starfall-noel.mp3'),'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
 raw=res.stderr[res.stderr.rfind('{'):res.stderr.rfind('}')+1];loud=json.loads(raw)
 assert float(loud['input_tp'])<0, loud
 report={'score_events':len(events),'parts':len(PARTS),'sections':len(SECTIONS),'music_seconds':DURATION,'total_seconds':len(full)/48000,'stem_reconstruction_max_lsb':diff,'stem_rms_dbfs':levels,'section_rms_dbfs':rms,'peak_dbfs':round(peak,3),'preview_loudness':loud,'subjective_music_review':'NOT_RUN','nt2_playback':'NOT_RUN','atmos':'NOT_APPLICABLE'}
 print(json.dumps(report,indent=2));(out/'qa-report.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);verify(p.parse_args().out)
