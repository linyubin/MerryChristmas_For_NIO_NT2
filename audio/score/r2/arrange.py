#!/usr/bin/env python3
"""R2 arrangement with phrase dynamics, sample-friendly articulation, and DAW MIDI."""
import json, math, pathlib, random, struct, sys
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
import compose as r1
# program (0-based GM), group, pan, level, kind. Percussion uses bank 128.
PARTS={
 'violin':(48,'strings',-.48,1.0,'sf'), 'viola':(49,'strings',.28,.52,'sf'),
 'cello':(42,'strings',.11,.70,'sf'), 'bass':(43,'strings',-.12,.62,'sf'),
 'pizz':(45,'strings',.34,.48,'sf'), 'horn':(60,'brass',-.25,.76,'sf'),
 'trumpet':(56,'brass',.31,.70,'sf'), 'trombone':(57,'brass',.15,.62,'sf'),
 'flute':(73,'woodwinds',.38,.66,'sf'),'oboe':(68,'woodwinds',-.32,.70,'sf'),
 'choir':(52,'choir',0,.63,'sf'),'harp':(46,'keys',-.42,.67,'sf'),
 'celesta':(8,'keys',.35,.82,'sf'),'glock':(9,'bells',.24,.80,'sf'),
 'tubular':(14,'bells',-.25,.66,'sf'),'sleigh':(0,'bells',-.17,.75,'synth'),
 'timpani':(47,'percussion',0,.80,'sf'),'drum':(0,'percussion',0,.83,'drum'),
 'cymbal':(0,'percussion',.27,.58,'drum'),'snare':(0,'percussion',-.22,.52,'drum'),
 'triangle':(0,'bells',.48,.52,'drum'),'spark':(8,'ambience',-.18,.41,'synth'),
 'swell':(0,'ambience',0,.65,'synth')}
CUES=r1.CUES
DURATION=r1.DURATION
SECTIONS=r1.SECTIONS
def build():
 r=random.Random(20261222);events=[]
 def add(part,t,p,d,v,lock=False,art='normal'):
  t=max(0,min(DURATION-.025,t));d=max(.024,min(d,DURATION-t))
  events.append(dict(part=part,t=round(t,5),pitch=p,duration=round(d,5),velocity=max(1,min(122,round(v))),locked=lock,articulation=art))
 # Preserve lead notes and exact visual anchors. Humanize supporting attacks only.
 for e in r1.build():
  k=e['part'];t=e['t'];b=min(47,int(t/2));phase=t%8/8
  impact=(k in ['spark','glock','cymbal','timpani','drum'] and t in CUES.values())
  long=k in ['violin','viola','cello','bass','horn','trumpet','flute','oboe','choir']
  lead=k in ['violin','flute','celesta'] and e['velocity']>=int(next(s[3] for s in SECTIONS if s[0]<=b<s[1])*78)
  if k=='viola' and e['duration']<.23:k='pizz'
  # Avoid shrill octave duplicate and dense horn stacking.
  if k=='flute' and e['pitch']>83: p=e['pitch']-12
  else:p=e['pitch']
  if k=='horn' and e['duration']<.5 and b>=15 and b%2==1:continue
  shift=0 if impact or lead else r.uniform(-.013,.019)
  shape=.86+.22*math.sin(math.pi*phase)+.05*math.sin(2*math.pi*phase)
  v=e['velocity']*shape*(1.15 if lead else 1.06)+r.uniform(-3,3)
  if impact:v=max(v,e['velocity']*1.06)
  d=e['duration']*(1.035 if long and e['duration']>=.45 else .92 if k=='pizz' else 1)
  add(k,t+shift,p,d,v,impact,'legato' if long and d>.5 else 'short' if k=='pizz' else 'normal')
 for b,ch in enumerate(r1.PROG):
  t=2*b;root,notes=r1.CHORDS[ch]
  festival=5<=b<9 or 13<=b<47
  finale=31<=b<47
  if festival:
   # Syncopated inner rhythm, distinct from sustained strings.
   for j,o in enumerate([.25,.75,1.25,1.75]):
    if b%4!=3 or j<3:add('pizz',t+o+r.uniform(-.008,.008),notes[(j+1)%3],.18,46+8*(j%2)+8*finale,False,'short')
   # Sleigh accents are not just clicks on one repeated oscillator: add offbeat triangle.
   for o in [.48,1.48]:
    add('triangle',t+o,81,.24,57+9*finale)
   if b>=15:
    # Counterline answer rather than doubling every melody onset.
    add('oboe',t+1.25,notes[1]+12,.55,42+8*finale)
    if b%2==1:add('snare',t+1.5,38,.22,60+14*finale)
   if finale or b in [7,8,13,14]:
    add('trombone',t,root+24,1.45,58+10*finale,False,'legato')
    if b%4 in [0,3]:add('tubular',t+.5,notes[0]+12,1.35,83 if finale else 67)
   if b>=39 and b%2==0:
    add('trumpet',t+1.5,notes[2]+12,.38,79,False,'short')
  if b in [2,4,6,7,12,14,22,30,38,42,46]:
   # Rising harp figure and a pre-cue swish to announce the next chapter.
   for j in range(4):add('harp',t+1+j*.25,notes[(j+1)%4]+12,.48,48+j*9)
   add('swell',t+1.10,60,.85,62 if b<31 else 80)
 # Individually anchored orchestral impacts. No timeline stretch.
 for t in [11,13,16,17,25,29,30,62,78,92,94]:
  b=min(47,int(t/2));root,notes=r1.CHORDS[r1.PROG[b]]
  add('tubular',t,notes[0]+12,1.6,82 if t in [17,78,94] else 63,True)
  if t in [17,30,62,78,94]:
   add('drum',t,36,.55,111 if t in [17,78] else 96,True)
   add('cymbal',t,49,1.5,100,True)
   add('timpani',t,root+12,1.1,99,True)
   add('trombone',t,root+24,.75,90,True)
  if t<30:add('spark',t,84,1.0,73,True)
 # Same-key overlap: coalesce duplicate exact hits and trim earlier notes before retrigger.
 groups={}
 for e in events:groups.setdefault((e['part'],e['pitch']),[]).append(e)
 cleaned=[]
 for seq in groups.values():
  seq.sort(key=lambda e:e['t']);xs=[]
  for e in seq:
   if xs and e['t']-xs[-1]['t']<.018:
    q=xs[-1];q['duration']=round(max(q['t']+q['duration'],e['t']+e['duration'])-q['t'],5);q['velocity']=max(q['velocity'],e['velocity'])
    if e['locked']:q['duration']=round(q['duration']+q['t']-e['t'],5);q['t']=e['t'];q['locked']=True
   else:xs.append(e.copy())
  for i,e in enumerate(xs):
   if i+1<len(xs):e['duration']=round(min(e['duration'],max(.006,xs[i+1]['t']-e['t']-.003)),5)
   cleaned.append(e)
 return sorted(cleaned,key=lambda e:(e['t'],e['part'],e['pitch']))
def expression(part,t):
 b=min(47,int(t/2));energy=next(s[3] for s in SECTIONS if s[0]<=b<s[1]);phrase=(t%8)/8
 leg=part in {'violin','viola','cello','bass','horn','trumpet','trombone','flute','oboe','choir'}
 return max(25,min(120,round((68+37*energy+10*math.sin(math.pi*phrase)) if leg else 110)))
def midi(events):
 tick=lambda t:round(t*960)
 conductor=[(0,b'\xff\x51\x03'+(500000).to_bytes(3,'big')),(0,b'\xff\x58\x04\x04\x02\x18\x08')]+[(tick(t),b'\xff\x06'+r1.vlq(len(k))+k.encode()) for k,t in CUES.items()]
 tracks=[r1.track(conductor)]
 melodic=[k for k,v in PARTS.items() if v[-1]!='drum'];channels=[c for c in range(16) if c!=9]
 for k,(pr,_,pan,_,kind) in PARTS.items():
  idx=melodic.index(k) if kind!='drum' else 0
  port,ch=(idx//15,channels[idx%15]) if kind!='drum' else (0,9)
  name=k.encode();seq=[(0,b'\xff\x03'+r1.vlq(len(name))+name),(0,b'\xff\x21\x01'+bytes([port]))]
  if kind!='drum':
   seq.extend([(0,bytes([0xc0|ch,pr])),(0,bytes([0xb0|ch,10,round(64+pan*55)]))])
   for i in range(960):seq.append((tick(i*.1),bytes([0xb0|ch,11,expression(k,i*.1)])))
  for e in events:
   if e['part']!=k:continue
   if k=='swell':p=76
   elif k=='sleigh':p=70
   else:p=e['pitch']
   a=tick(e['t']);z=max(a+1,tick(e['t']+e['duration']))
   seq.extend([(a,bytes([0x90|ch,p,e['velocity']])),(z,bytes([0x80|ch,p,0]))])
  tracks.append(r1.track(seq))
 return b'MThd'+struct.pack('>IHHH',6,1,len(tracks),480)+b''.join(tracks)
def score():
 return {'title':'Starfall Noel R2','bpm':120,'duration':96,'cue_profile':'2.1-beta1-w4-r3-local','cues':CUES,'sections':[{'start':a*2,'end':b*2,'name':n,'energy':v} for a,b,n,v in SECTIONS],'parts':PARTS,'events':build()}
if __name__=='__main__':
 s=score();(HERE/'score-r2.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n');(HERE/'starfall-noel-r2.mid').write_bytes(midi(s['events']));print(len(s['events']),'events',len(PARTS),'roles')
