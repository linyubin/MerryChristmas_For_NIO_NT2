#!/usr/bin/env python3
"""Construct general ITU ADM/BW64 authoring master with EBU EAR 2.1.0.
Not a Dolby Atmos-profile master or JOC stream.
"""
import argparse,json,pathlib,sys,struct,os
from fractions import Fraction
import numpy as np
from lxml import etree
from ear.fileio.adm.builder import ADMBuilder
from ear.fileio.adm.elements import AudioBlockFormatObjects, TypeDefinition
from ear.fileio.adm.chna import populate_chna_chunk
from ear.fileio.adm.generate_ids import generate_ids
from ear.fileio.adm.xml import adm_to_xml
from ear.fileio import openBw64
from ear.fileio.bw64.chunks import ChnaChunk,FormatInfoChunk
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from render_spatial import SR,N,sha
def bext():
 def fixed(s,n):return s.encode('ascii').ljust(n,b'\0')
 # BWF description, originator, originator reference, date, time, sample time reference, v1, reserved.
 return fixed('Starfall Noel W5-C R3 general ADM; not Dolby-certified',256)+fixed('NT2 Christmas Tree',32)+fixed('NT2-W5C-R3-20261222',32)+fixed('2026-12-22',10)+fixed('00:00:00',8)+struct.pack('<QH',0,1)+bytes(254)
def polar(az,el):
 return {'azimuth':float((-az+180)%360-180),'elevation':float(el),'distance':1.0}
def blocks(keys):
 k=np.asarray(keys,dtype=float)
 if len(k)==2 and np.array_equal(k[0,1:],k[1,1:]):
  return [AudioBlockFormatObjects(rtime=Fraction(0),duration=Fraction(99),position=polar(*k[0,1:]))]
 # Metadata at 10Hz. EAR interpolates object gains between block positions, no jumpPosition.
 ans=[]
 for i in range(990):
  t=i/10 if i==0 else (i+1)/10
  az=np.interp(t,k[:,0],k[:,1]);el=np.interp(t,k[:,0],k[:,2])
  ans.append(AudioBlockFormatObjects(rtime=Fraction(i,10),duration=Fraction(1,10),position=polar(az,el)))
 return ans
def build(src,out):
 out.mkdir(parents=True,exist_ok=True)
 m=json.loads((src/'manifest.json').read_text());assert m['tracks']==33 and sha(src/'tracks.npy')==m['files']['tracks.npy']['sha256']
 x=np.load(src/'tracks.npy',mmap_mode='r');assert x.shape==(N,33)
 b=ADMBuilder();b.load_common_definitions()
 b.create_programme(audioProgrammeName='Starfall Noel W5-C R3',start=Fraction(0),end=Fraction(99))
 content=b.create_content(audioContentName='7.1 room return bed')
 bed=b.create_object(parent=content,audioObjectName='7.1 room return bed',start=Fraction(0),duration=Fraction(99))
 pack=b.adm['AP_0001000f'];bed.audioPackFormats.append(pack)
 for i,ch in enumerate(pack.audioChannelFormats):
  tf=[t for t in b.adm.audioTrackFormats if t.audioStreamFormat and t.audioStreamFormat.audioChannelFormat is ch];assert len(tf)==1
  b.create_track_uid(parent=bed,trackIndex=i+1,audioTrackFormat=tf[0],audioPackFormat=pack,sampleRate=SR,bitDepth=24)
 content=b.create_content(audioContentName='Dry instrument objects')
 for ob in m['objects']:
  item=b.create_item_objects(name=ob['name'],track_index=ob['track_index']-1,parent=content,block_formats=blocks(ob['keys']))
  item.audio_object.start=Fraction(0);item.audio_object.duration=Fraction(99);item.track_uid.sampleRate=SR;item.track_uid.bitDepth=24
 generate_ids(b.adm);b.adm.validate()
 xml=etree.tostring(adm_to_xml(b.adm),pretty_print=True,encoding='UTF-8',xml_declaration=True)
 (out/'Starfall-Noel-W5C-R3.axml').write_bytes(xml)
 chna=ChnaChunk();populate_chna_chunk(chna,b.adm)
 fmt=FormatInfoChunk(formatTag=1,channelCount=33,sampleRate=SR,bitsPerSample=24)
 p=out/'Starfall-Noel-W5C-R3-ADM-BWF.wav'
 with openBw64(str(p),'w',chna=chna,formatInfo=fmt,axml=xml,bext=bext(),forceBw64=True) as f:
  for i in range(0,N,SR):
   a=x[i:i+SR];assert np.isfinite(a).all() and np.max(abs(a))<1;f.write(a)
 print('built',p,p.stat().st_size,flush=True)
 report={'schema':'nt2.w5c.adm.v1','ear_version':'2.1.0','container':'BW64 / ADM (general model, NOT Dolby profile)','bed_track_count':8,'object_count':25,'track_count':33,'object_channels':[{'name':o.audioObjectName,'id':o.id,'track_uid':o.audioTrackUIDs[0].id,'track_index':o.audioTrackUIDs[0].trackIndex,'blocks':len(o.audioPackFormats[0].audioChannelFormats[0].audioBlockFormats)} for o in b.adm.audioObjects if o is not bed],'bed_id':bed.id,'source_manifest_sha256':sha(src/'manifest.json'),'files':{a.name:{'sha256':sha(a),'bytes':a.stat().st_size} for a in [p,out/'Starfall-Noel-W5C-R3.axml']}}
 (out/'adm-manifest.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();build(a.src,a.out)
