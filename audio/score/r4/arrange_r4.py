#!/usr/bin/env python3
"""Piano-led Christmas arrangement in response to NT2 in-car listening feedback."""
import pathlib,sys,json,random
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r2'))
import arrange as r2
PARTS={**r2.PARTS,'piano':(0,'piano',-.06,1.15,'sf')}
# Avoid mutating R2 during score construction; MIDI export temporarily supplies R4 parts.
CUES=r2.CUES;SECTIONS=r2.SECTIONS
BRASS={'horn','trumpet','trombone'}
# 1857 Jingle Bells (James Lord Pierpont), traditional chorus melody, new performance/arrangement.
CAROL=[
 [(0,76,1),(1,76,1),(2,76,2)],[(0,76,1),(1,76,1),(2,76,2)],
 [(0,76,1),(1,79,1),(2,72,1),(3,74,1)],[(0,76,4)],
 [(0,77,1),(1,77,1),(2,77,1),(3,77,1)],
 [(0,77,1),(1,76,1),(2,76,1),(3,76,.5),(3.5,76,.5)],
 [(0,79,1),(1,79,1),(2,77,1),(3,74,1)],[(0,72,4)]]
CAROL_CHORDS=['C','C','C','C','F','C','G7','C']
def build():
 rng=random.Random(241222);ev=[]
 def add(k,t,p,d,v,lock=False,art='normal'):
  t=max(0,min(95.975,t));d=min(d,96-t)
  ev.append(dict(part=k,t=round(t,5),pitch=int(p),duration=round(d,5),velocity=max(1,min(122,round(v))),locked=lock,articulation=art))
 windows=[(15,23),(31,39)]
 def carol(b):return next((a for a,z in windows if a<=b<z),None)
 # Existing visual impacts retained (except brass deliberately recomposed);
 # orchestral melodic layers removed during carol to avoid fighting its harmony.
 for e in r2.build():
  k=e['part'];b=min(47,int(e['t']/2));c=carol(b)
  if k in BRASS:continue
  if c is not None and k in {'violin','viola','cello','bass','pizz','flute','oboe','choir','harp','celesta','glock','tubular','timpani'} and not e['locked']:continue
  e=e.copy()
  if k in {'harp','celesta','pizz','glock','sleigh'} and not e['locked']:e['velocity']=max(1,round(e['velocity']*.74))
  if c is None and k in {'violin','flute','celesta'} and b<5 and e['velocity']>=34:e['velocity']=max(1,round(e['velocity']*.83))
  ev.append(e)
 for b,ch in enumerate(r2.r1.PROG):
  t=b*2;c=carol(b);soft=b<5 or 9<=b<13 or b==47
  if c is not None:ch=CAROL_CHORDS[b-c]
  root,notes=r2.r1.CHORDS[ch];energy=next(s[3] for s in SECTIONS if s[0]<=b<s[1])
  # Left hand separated from cello bass, compact inversions, lightly humanized.
  lh=root+12
  for beat,p in [(0,lh),(2,lh+7)]:
   add('piano',t+beat*.5,p,.78 if soft else .6,53+12*energy,False,'left_hand')
  if c is None:
   # pianist right hand plays broken chords / rolling voicings and carries the original motif in quieter bars.
   for j in range(8):
    p=notes[[0,1,2,3,2,1,2,3][j]]+(12 if j in (2,3,6,7) else 0)
    add('piano',t+j*.25+rng.uniform(-.008,.008),p,.36 if soft else .28,49+17*energy+(j%4==0)*8,False,'arpeggio')
   if soft or b in [5,6,12,27,28,29,30,40,41,46]:
    motif=(r2.r1.A if b<9 or 15<=b<23 or 31<=b<39 else r2.r1.B if b<15 or 23<=b<31 else r2.r1.C)[b%4]
    if b==47:motif=[(0,76,1),(1,74,1),(2,72,2)]
    for o,p,d in motif:add('piano',t+o*.5,p,d*.48,66+13*energy,False,'melody')
  else:
   i=b-c
   for o,p,d in CAROL[i]:add('piano',t+o*.5,p,d*.46,86 if c==15 else 91,False,'carol')
   for j,p in enumerate(notes[:3]):
    for o in [0,1.0]:add('piano',t+o+.025*j,p,.76,54+5*(c==31),False,'chord')
   # Warm string bed, small woodwind answers, pizzicato pulse, no brass under carol.
   for p in notes[:3]:add('viola',t+.04,p,1.80,45 if c==15 else 54,False,'legato')
   add('cello',t,root+12,1.72,54,False,'legato');add('bass',t,root,1.7,48,False,'legato')
   for o in [.5,1.5]:add('pizz',t+o,notes[1],.18,43)
   if i in [3,7]:
    for o,p in [(1.0,notes[2]+12),(1.5,notes[1]+12)]:add('flute',t+o,p,.38,42)
   if c==31:
    for o,p,d in CAROL[i]:add('violin',t+o*.5,p-12,d*.43,49,False,'legato')
   if i in [1,3,5,7]:add('glock',t+1.5,notes[3]+12,.45,49)
 # Handful of accents, not a constant brass pad; brighter brass only at two major peaks.
 for t in [13,17,25,78,86,94]:
  b=int(t/2);root,notes=r2.r1.CHORDS[r2.r1.PROG[b]]
  for p in notes[:2]:add('horn',t,p,.46,59 if t not in [17,78] else 72,True,'short')
  if t in [17,78]:add('trumpet',t,notes[2]+12,.32,66,True,'short');add('trombone',t,root+24,.47,61,True,'short')
 # Reinforce key animation events via piano, not louder brass.
 for t in [13,17,25,30,62,78,94]:
  b=int(t/2);c=carol(b);ch=CAROL_CHORDS[b-c] if c is not None else r2.r1.PROG[b]
  root,notes=r2.r1.CHORDS[ch]
  add('piano',t,root+12,.64,82,True,'accent')
  add('piano',t,notes[2]+12,.68,78,True,'accent')
 # Resolve same-key overlap; exact locked anchors take precedence.
 groups={}
 for e in ev:groups.setdefault((e['part'],e['pitch']),[]).append(e)
 out=[]
 for seq in groups.values():
  seq.sort(key=lambda e:e['t']);clean=[]
  for e in seq:
   if clean and e['t']-clean[-1]['t']<.018:
    q=clean[-1];end=max(q['t']+q['duration'],e['t']+e['duration'])
    if e['locked']:q['t']=e['t'];q['locked']=True
    q['duration']=round(end-q['t'],5);q['velocity']=max(q['velocity'],e['velocity'])
    if e['articulation']=='carol':q['articulation']='carol'
   else:clean.append(e.copy())
  for i,e in enumerate(clean):
   if i+1<len(clean):e['duration']=round(min(e['duration'],max(.006,clean[i+1]['t']-e['t']-.003)),5)
   out.append(e)
 return sorted(out,key=lambda e:(e['t'],e['part'],e['pitch']))
def score():
 return {**r2.score(),'title':'Starfall Noel R4 – Christmas Piano','parts':PARTS,'events':build(),'carol_windows_s':[[30,46],[62,78]],'carol':'Jingle Bells (1857), original arrangement'}
def midi(ev):
 old=r2.PARTS;r2.PARTS=PARTS
 try:return r2.midi(ev)
 finally:r2.PARTS=old
if __name__=='__main__':
 s=score();(HERE/'score-r4.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n');(HERE/'starfall-noel-r4.mid').write_bytes(midi(s['events']));print(len(s['events']),len(PARTS))
