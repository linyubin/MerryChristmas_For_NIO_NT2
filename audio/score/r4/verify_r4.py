#!/usr/bin/env python3
"""Numerical rejection gates for R4 piano prominence and brass regression."""
import argparse,collections,json,pathlib,sys
import numpy as np
from arrange_r4 import HERE,PARTS,CUES,BRASS,score,midi,CAROL
sys.path.insert(0,str(HERE.parent/'r2'))
from verify_r2 import read24,db
from render_sampled import digest,SR
from master import loud
sys.path.insert(0,str(HERE.parent/'r3'))
from fetch_samples import blob_sha
def verify(out,piano,orch):
 s=score();events=s['events'];assert json.loads((HERE/'score-r4.json').read_text())==json.loads(json.dumps(s));assert (HERE/'starfall-noel-r4.mid').read_bytes()==midi(events)
 counts=collections.Counter(e['part'] for e in events);assert set(counts)==set(PARTS)
 old=json.loads((HERE.parent/'r2/score-r2.json').read_text());oldbrass=sum(e['part'] in BRASS for e in old['events'])
 brass=sum(counts[k] for k in BRASS);assert brass<=oldbrass*.15
 assert counts['piano']>=400
 for k,t in CUES.items():
  if k!='end':assert any(e['locked'] and e['t']==t for e in events),k
 # Verify actual carol melody pitch and timing in both windows (note merging is permitted).
 for start in [30,62]:
  for b,bar in enumerate(CAROL):
   for o,p,d in bar:assert any(e['part']=='piano' and e['pitch']==p and abs(e['t']-(start+b*2+o*.5))<.02 for e in events)
 prev={}
 for e in events:
  assert 0<=e['t']<96 and 0<e['duration'] and e['t']+e['duration']<=96.00001
  key=(e['part'],e['pitch']);assert e['t']>=prev.get(key,-1)-1e-6;prev[key]=e['t']+e['duration']
  if e['part'] in BRASS:assert not (30<=e['t']<46 or 62<=e['t']<78)
 for manifest,folder in [(HERE/'piano-set.json',piano),(HERE.parent/'r3/sample-set.json',orch)]:
  for r in json.loads(manifest.read_text())['samples']:assert blob_sha((folder/r['file']).read_bytes())==r['blob_sha']
 m=json.loads((out/'render-manifest.json').read_text());assert m['sample_rate']==48000 and m['bit_depth']==24
 assert all(r['notes']==counts[k] and r['peak']>0 for k,r in m['roles'].items())
 assert m['roles']['piano']['engine']=='VSCO acoustic piano' and m['roles']['piano']['max_abs_transpose_semitones']<=5
 for n,f in m['files'].items():assert (out/n).stat().st_size==f['bytes'] and digest(out/n)==f['sha256']
 a=read24(out/'starfall-noel-r4.wav');assert a.shape==(99*SR,2);summ=np.zeros_like(a);levels={};wins={}
 for k in sorted({p[1] for p in PARTS.values()}):
  x=read24(out/(k+'.wav'));assert x.shape==a.shape and np.max(np.abs(x))>100;summ+=x;levels[k]=db(x)
  if k in ['piano','brass','strings']:wins[k]=[db(x[l*SR:r*SR]) for l,r in [(0,30),(30,46),(62,78)]]
 err=int(np.max(np.abs(summ-a)));assert err<=9,err
 r3=json.loads((HERE.parent/'r3/qa-report.json').read_text());brass_delta=levels['brass']-r3['stems']['brass'];assert brass_delta<=-6,brass_delta
 assert levels['piano']-levels['brass']>=10 and levels['piano']>=levels['strings']-3
 l=loud(out/'starfall-noel-r4.mp3');assert -21<=float(l['input_i'])<=-17 and float(l['input_tp'])<=-1,l
 peak=float(20*np.log10(np.max(np.abs(a))/8388608));assert -2.22<=peak<=-2.18
 r={'status':'PASS','score_events':len(events),'roles':len(PARTS),'piano_events':counts['piano'],'piano_sample_count':m['bank']['piano_verified_files'],'piano_samples_used':len(m['roles']['piano']['sample_uses']),'piano_max_transpose_semitones':m['roles']['piano']['max_abs_transpose_semitones'],'piano_layers_used':m['roles']['piano']['layers'],'brass_events_r3':oldbrass,'brass_events_r4':brass,'brass_stem_rms_delta_db':round(brass_delta,2),'piano_vs_brass_rms_db':round(levels['piano']-levels['brass'],2),'stem_rms_dbfs':levels,'rms_windows_dbfs':wins,'stem_reconstruction_max_lsb':err,'peak_dbfs':peak,'mp3_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'music_seconds':96,'tail_seconds':3,'carol_windows_s':[[30,46],[62,78]],'subjective_music_review':'NOT_RUN','nt2_playback_r4':'NOT_RUN','atmos':'NOT_APPLICABLE'}
 (out/'qa-report.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--samples',type=pathlib.Path,required=True);p.add_argument('--piano-samples',type=pathlib.Path,required=True);a=p.parse_args();verify(a.out,a.piano_samples,a.samples)
