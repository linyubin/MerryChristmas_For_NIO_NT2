#!/usr/bin/env python3
"""Original score: Starfall Noel. Standard-library composition and MIDI export."""
import json, struct, pathlib
ROOT=pathlib.Path(__file__).resolve().parent
BPM=120
BEAT=.5
BARS=48
DURATION=BARS*4*BEAT
# Fourteen semantic tracks; grouped into eight post-production stems.
PARTS={
 'violin':(48, 'strings', -0.48, .70), 'viola':(48,'strings',.32,.47),
 'cello':(42,'strings',.12,.53), 'bass':(43,'strings',-.14,.42),
 'horn':(60,'brass',-.27,.58),'trumpet':(56,'brass',.30,.44),
 'flute':(73,'woodwinds',.40,.53),'oboe':(68,'woodwinds',-.31,.50),
 'choir':(52,'choir',0,.48), 'harp':(46,'keys',-.38,.61),
 'celesta':(8,'keys',.37,.50),'glock':(9,'bells',.19,.46),
 'sleigh':(0,'bells',-.12,.31), 'timpani':(47,'percussion',0,.50),
 'drum':(0,'percussion',0,.48), 'cymbal':(0,'percussion',.24,.30),
 'spark':(0,'ambience',-.2,.34)}
CUES={'formEnd':2.5,'tiltStart':5.8,'tiltEnd':8.8,'treeEnd':13,'decorStart':11,'decorEnd':16,'peak':17,'gather':18,'writeStart':19.5,'writeEnd':25,'dockStart':26.3,'dockEnd':29,'end':30}
SECTIONS=[
 (0,3,'Starlight',.42),(3,5,'Galaxy tilt',.57),(5,8,'Tree rising',.76),
 (8,9,'First celebration',.96),(9,13,'Written blessing',.55),
 (13,15,'Crown and dock',.82),(15,23,'Festival A',.90),
 (23,31,'Winter dance',.77),(31,39,'Grand reprise',1.0),
 (39,47,'Finale',.94),(47,48,'Resolution',.56)]
# Original motifs: (offset in quarters, MIDI pitch, duration).
A=[[(0,67,1.5),(1.5,69,.5),(2,72,1),(3,71,1)],[(0,69,1),(1,64,1),(2,67,2)],[(0,65,.75),(.75,67,.75),(1.5,69,.5),(2,72,1),(3,74,1)],[(0,71,1),(1,69,1),(2,67,2)]]
B=[[(0,76,.75),(.75,74,.75),(1.5,72,.5),(2,69,1),(3,72,1)],[(0,74,1.5),(1.5,72,.5),(2,71,1),(3,67,1)],[(0,69,.5),(.5,71,.5),(1,72,1),(2,76,1),(3,74,1)],[(0,72,2),(2,67,1),(3,64,1)]]
C=[[(0,72,.5),(.5,76,.5),(1,79,1),(2,76,.5),(2.5,74,.5),(3,72,1)],[(0,74,.5),(.5,77,.5),(1,81,1),(2,77,.5),(2.5,76,.5),(3,74,1)],[(0,76,.75),(.75,79,.75),(1.5,84,.5),(2,83,1),(3,81,1)],[(0,79,1),(1,77,1),(2,76,1),(3,74,1)]]
# Voice-led chords, never a single static loop. Roots in MIDI bass register.
CHORDS={'C':(36,[60,64,67,72]),'Am':(33,[57,60,64,69]),'F':(41,[57,60,65,69]),'G':(43,[59,62,67,71]),'Dm':(38,[57,62,65,69]),'Em':(40,[59,64,67,71]),'Gsus':(43,[60,62,67,72]),'C/E':(40,[60,64,67,72]),'Fmaj7':(41,[57,60,64,65]),'D7':(38,[54,60,62,69]),'Bb':(34,[58,62,65,70]),'G7':(43,[59,62,65,67])}
PROG='C Am Fmaj7 Dm Gsus C F G C Am Fmaj7 C/E Dm G C C Am F G Em Am Dm G F C/E Dm Am Bb F Gsus G C Am F D7 G Em F G C F C/E Dm G7 Am F G C'.split()
assert len(PROG)==BARS
def build():
 events=[]
 def add(part,t,p,d,v):
  if t>=DURATION:return
  events.append(dict(part=part,t=round(t,4),pitch=int(p),duration=round(min(d,DURATION-t),4),velocity=min(119,max(1,round(v)))))
 for b,ch in enumerate(PROG):
  t=b*2;root,notes=CHORDS[ch];section=next(s for s in SECTIONS if s[0]<=b<s[1]);energy=section[3]
  def n(part,offset,p,d,v):add(part,t+offset*BEAT,p,d*BEAT,v*energy)
  # Legato movement and counterpoint; voice-led sustained strings underneath.
  for i,p in enumerate(notes[:3]):
   n('viola',0,p,3.8,57+i*4)
  n('cello',0,root+12,1.8,72);n('cello',2,root+19,1.8,61)
  if b>=3:n('bass',0,root,3.7,65)
  if b<5 or 9<=b<13:
   for j in range(8):n('harp',j*.5,notes[[0,1,2,3,2,1,2,3][j]]+12,.85,64+(j%2)*9)
   if b%2==0:n('celesta',1.5,notes[3]+12,1.7,59)
  else:
   for j in [0,1,2,3]:n('harp',j,notes[j]+12,.7,64)
   for j in [0,.5,1.5,2,2.5,3.5]:n('viola',j,notes[1 if j<2 else 2]+12,.31,54)
  motif=(A if b<9 or 15<=b<23 or 31<=b<39 else B if b<15 or 23<=b<31 else C)[b%4]
  if b==47: motif=[(0,76,1),(1,74,1),(2,72,2)]
  lead='celesta' if b<3 else 'flute' if b<5 or 9<=b<13 else 'violin'
  for offset,p,d in motif:
   n(lead,offset,p,d*.92,86)
   if b>=5 and b not in range(9,13):
    n('flute' if lead=='violin' else 'violin',offset,p+12 if b in range(31,39) and p<76 else p,d*.86,51)
   if 23<=b<31:n('oboe',offset,p-12,d*.86,63)
   if b>=31 and b%2==0:n('trumpet',offset,p,d*.92,69)
  if b>=5 and b not in range(9,13):
   for j,p in enumerate(notes[1:]):n('horn',0,p,3.6,65-j*4)
   if b>=15:
    for j in [1,3]:n('horn',j,notes[2],.65,76)
  if (5<=b<9 or 13<=b<23 or b>=31):
   for p in notes[1:]:n('choir',0,p+12,3.8,56)
  if b>=5 and not 9<=b<13 and b<47:
   for j in range(8):n('sleigh',j*.5,70,.24,72 if j%2==0 else 42)
   n('drum',0,36,.8,79);n('timpani',2,root+12,1.1,65)
  if b in [5,7,8,13,15,19,23,27,31,35,39,43,46]:
   n('glock',0,notes[-1]+12,2.1,76);n('cymbal',0,49,2.2,59)
  if b>=15 and b<47:
   for j in [1,3]:
    n('glock',j,notes[2]+12,.6,58)
  if b==47:
   for part in ['horn','choir','viola']:
    for p in notes:n(part,0,p,3.4,65)
   n('glock',2,84,1.9,74)
 # Explicit sub-beat hits at actual animation cues, not nearest bar.
 for name,t,p,vel in [('formEnd',2.5,84,51),('tiltStart',5.8,77,64),('tiltEnd',8.8,84,81),('treeEnd',13,84,92),('decorEnd',16,79,83),('peak',17,84,105),('gather',18,72,63),('writeStart',19.5,84,60),('writeEnd',25,84,90),('dockStart',26.3,79,65),('dockEnd',29,84,75)]:
  add('spark',t,p,1.1,vel)
  if name in ['treeEnd','peak','writeEnd']:
   add('glock',t,p,1.8,vel);add('cymbal',t,49,1.6,vel*.75)
   if name=='peak':add('drum',t,36,.7,100);add('timpani',t,48,1,95)
 return sorted(events,key=lambda x:(x['t'],x['part'],x['pitch']))
def vlq(n):
 b=[n&127];n>>=7
 while n:b.insert(0,128|(n&127));n>>=7
 return bytes(b)
def track(seq,end=round(DURATION/BEAT*480)):
 out=bytearray();last=0
 for t,msg in sorted(seq,key=lambda x:x[0]):
  out+=vlq(t-last)+msg;last=t
 out+=vlq(max(0,end-last))+b'\xff\x2f\x00'
 return b'MTrk'+struct.pack('>I',len(out))+out
def midi(events):
 tracks=[track([(0,b'\xff\x51\x03'+int(60e6/BPM).to_bytes(3,'big')),(0,b'\xff\x58\x04\x04\x02\x18\x08')]+[(round(t/BEAT*480),b'\xff\x06'+vlq(len(k))+k.encode()) for k,t in CUES.items()])]
 # 17 tracks, use percussion channel for drum-like events; spark gets celesta.
 melodic=[p for p in PARTS if p not in ['sleigh','drum','cymbal']]
 channels=[x for x in range(16) if x!=9]
 for part,(program,stem,pan,gain) in PARTS.items():
  drum=part in ['sleigh','drum','cymbal'];ch=9 if drum else channels[melodic.index(part)]
  name=part.encode();seq=[(0,b'\xff\x03'+vlq(len(name))+name)]
  if not drum:seq += [(0,bytes([0xc0|ch,8 if part=='spark' else program])),(0,bytes([0xb0|ch,10,round(64+pan*55)]))]
  for e in events:
   if e['part']!=part:continue
   start=round(e['t']/BEAT*480);end=max(start+1,round((e['t']+e['duration'])/BEAT*480));p=54 if part=='sleigh' else e['pitch']
   seq += [(start,bytes([0x90|ch,p,e['velocity']])),(end,bytes([0x80|ch,p,0]))]
  tracks.append(track(seq))
 return b'MThd'+struct.pack('>IHHH',6,1,len(tracks),480)+b''.join(tracks)
if __name__=='__main__':
 e=build();data={'title':'Starfall Noel','bpm':BPM,'duration':DURATION,'cue_profile':'2.1-beta1-w4-r3-local','cues':CUES,'sections':[{'start':a*2,'end':b*2,'name':n,'energy':v} for a,b,n,v in SECTIONS],'parts':PARTS,'events':e}
 (ROOT/'score.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
 (ROOT/'starfall-noel.mid').write_bytes(midi(e))
 print(len(e),'notes,',len(PARTS),'parts,',DURATION,'seconds')
