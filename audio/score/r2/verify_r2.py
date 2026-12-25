#!/usr/bin/env python3
"""Verify R2 source, sample/PCM/stem data, actual loudness, and compare R1 metrics."""
import argparse, json, hashlib, math, pathlib, subprocess, sys
import numpy as np
from arrange import HERE, PARTS, CUES, DURATION, SECTIONS, score, midi
sys.path.insert(0,str(HERE.parent))
from verify import read24
def digest(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def db(x):
 return round(20*math.log10(max(1e-12,float(np.sqrt(np.mean(x.astype(np.float64)**2))))/8388608),2)
def check_score():
 s=score();events=s['events'];assert json.loads((HERE/'score-r2.json').read_text())==json.loads(json.dumps(s))
 assert (HERE/'starfall-noel-r2.mid').read_bytes()==midi(events)
 assert len(PARTS)==23 and len(events)>1966 and s['cues']==CUES
 u={}
 for e in events:
  t=e['t'];end=t+e['duration'];assert 0<=t<96 and 0<e['duration'] and end<=96.00001
  assert 0<=e['pitch']<=127 and 1<=e['velocity']<=127
  key=(e['part'],e['pitch']);assert t>=u.get(key,-1)-1e-6,(key,t,u.get(key));u[key]=end
 for cue,t in CUES.items():
  if cue!='end':assert any(e['locked'] and e['t']==t for e in events),(cue,t)
 assert set(e['part'] for e in events)==set(PARTS)
 return s
def verify(out,baseline=None):
 s=check_score();m=json.loads((out/'render-manifest.json').read_text())
 assert m['sample_rate']==48000 and m['bit_depth']==24
 assert all(r['peak']>0 for r in m['roles'].values())
 if m['bank']:assert sum(r['engine']=='fluidsynth' for r in m['roles'].values())==20
 for name,d in m['files'].items():
  p=out/name;assert p.stat().st_size==d['bytes'] and digest(p)==d['sha256'],name
 a=read24(out/'starfall-noel-r2.wav');assert a.shape==(99*48000,2)
 sums=np.zeros_like(a,dtype=np.int32);levels={}
 for k in sorted({v[1] for v in PARTS.values()}):
  x=read24(out/(k+'.wav'));assert x.shape==a.shape and np.max(np.abs(x))>100
  sums+=x;levels[k]=db(x)
 error=int(np.max(np.abs(sums-a)));assert error<=8,error
 peak=20*math.log10(np.max(np.abs(a))/8388608);assert -2.22<=peak<=-2.18
 r=subprocess.run(['ffmpeg','-hide_banner','-i',str(out/'starfall-noel-r2.mp3'),'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
 l=json.loads(r.stderr[r.stderr.rfind('{'):r.stderr.rfind('}')+1]);assert float(l['input_tp'])<0
 section=[{'section':name,'start':b*2,'end':e*2,'rms_dbfs':db(a[b*2*48000:e*2*48000])} for b,e,name,_ in SECTIONS]
 crest=max(z['rms_dbfs'] for z in section)-min(z['rms_dbfs'] for z in section);assert crest>4
 impacts={str(t):db(a[int((t-.1)*48000):int((t+.35)*48000)]) for t in [13,17,25,30,62,78,94]}
 ret={'score_events':len(s['events']),'roles':len(PARTS),'sampled_roles':sum(r['engine']=='fluidsynth' for r in m['roles'].values()),'sections':len(SECTIONS),'music_seconds':96,'tail_seconds':3,'peak_dbfs':round(peak,3),'stem_reconstruction_max_lsb':error,'stem_rms_dbfs':levels,'section_rms_dbfs':section,'section_rms_range_db':round(crest,2),'impact_window_rms_dbfs':impacts,'mp3_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'bank':m['bank'],'subjective_music_review':'NOT_RUN','nt2_playback':'NOT_RUN','atmos':'NOT_APPLICABLE'}
 if baseline:
  b=json.loads(baseline.read_text());ret['r1_metrics']={'score_events':b['score_events'],'roles':b['parts'],'mp3_loudness':{k:b['preview_loudness'][k] for k in ('input_i','input_tp','input_lra')},'stem_rms_dbfs':b['stem_rms_dbfs'],'section_rms_dbfs':b['section_rms_dbfs']}
 (out/'qa-report.json').write_text(json.dumps(ret,indent=2)+'\n');print(json.dumps(ret,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--baseline',type=pathlib.Path);a=p.parse_args();verify(a.out,a.baseline)
