#!/usr/bin/env python3
"""Independent PCM and source/coverage checks for R3; no listening claims."""
import argparse,json,pathlib,sys,collections
import numpy as np
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r2'))
from verify_r2 import check_score,read24,db
from render_sampled import digest,PARTS,STEMS,SR
from master import loud
from fetch_samples import blob_sha
def verify(out,samples):
 score=check_score();m=json.loads((out/'render-manifest.json').read_text())
 bank=json.loads((HERE/'sample-set.json').read_text())['samples']
 assert len(bank)==56 and len({s['blob_sha'] for s in bank})==56
 for s in bank:assert blob_sha((samples/s['file']).read_bytes())==s['blob_sha']
 assert m['sample_rate']==48000 and m['bit_depth']==24
 expected=collections.Counter(e['part'] for e in score['events'])
 assert set(m['roles'])==set(PARTS)
 direct=proxy=synth=0;used=set();short=wide=0
 for k,r in m['roles'].items():
  assert r['notes']==expected[k] and r['peak']>0
  if r['engine']=='VSCO acoustic sample':direct+=r['notes']
  elif r['engine']=='cello pitch-shift proxy':proxy+=r['notes']
  elif r['engine']=='original synthesis':synth+=r['notes']
  else:raise AssertionError(r)
  if 'sample_uses' in r:
   counts=r['sample_uses'];short+=counts.get('sustain_shorter_than_note',0)
   assert sum(v for f,v in counts.items() if f.endswith('.wav'))==r['notes']
   used.update(f for f in counts if f.endswith('.wav'))
   wide+=r['notes_transposed_over_7_semitones']
 assert direct+proxy+synth==len(score['events'])
 for name,d in m['files'].items():
  p=out/name;assert p.stat().st_size==d['bytes'] and digest(p)==d['sha256']
 a=read24(out/'starfall-noel-r3.wav');assert a.shape==(99*SR,2)
 summ=np.zeros_like(a);levels={}
 for s in STEMS:
  x=read24(out/(s+'.wav'));assert x.shape==a.shape and np.max(np.abs(x))>100
  summ+=x;levels[s]=db(x)
 err=int(np.max(np.abs(summ-a)));assert err<=8,err
 peak=float(20*np.log10(np.max(np.abs(a))/8388608));assert -2.22<=peak<=-2.18
 l=loud(out/'starfall-noel-r3.mp3');assert -21<=float(l['input_i'])<=-17 and float(l['input_tp'])<=-1
 sections=[{'section':name,'rms_dbfs':db(a[b*2*SR:e*2*SR])} for b,e,name,_ in __import__('arrange').SECTIONS]
 assert max(s['rms_dbfs'] for s in sections)-min(s['rms_dbfs'] for s in sections)>4
 assert short==0,short
 r={'status':'PASS','score_events':len(score['events']),'roles':len(PARTS),'direct_acoustic_roles':sum(r['engine']=='VSCO acoustic sample' for r in m['roles'].values()),'proxy_roles':1,'direct_acoustic_events':direct,'proxy_events':proxy,'synthetic_events':synth,'verified_sample_files':len(bank),'used_sample_files':len(used),'events_transposed_over_7_semitones':wide,'sustain_shorter_than_note':short,'stem_reconstruction_max_lsb':err,'peak_dbfs':peak,'music_seconds':96,'tail_seconds':3,'stems':levels,'sections':sections,'mp3_loudness':{k:l[k] for k in ('input_i','input_tp','input_lra')},'subjective_music_review':'NOT_RUN','nt2_playback':'NOT_RUN','atmos':'NOT_APPLICABLE'}
 (out/'qa-report.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--samples',type=pathlib.Path,required=True);a=p.parse_args();verify(a.out,a.samples)
