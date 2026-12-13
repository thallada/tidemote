# ctr.py TAG PASSNAME: mean GPU counters while PASSNAME's fragment (or compute) stage runs
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
WORK=os.path.join(ROOT,'runs/perf/mac-work')+'/'
os.makedirs(WORK,exist_ok=True)
import subprocess,xml.etree.ElementTree as ET,collections,re,sys,bisect
S=WORK; tag,want=sys.argv[1],sys.argv[2]; stage=sys.argv[3] if len(sys.argv)>3 else 'Fragment'
def table(schema):
  return subprocess.run(['xcrun','xctrace','export','--input',S+f't-{tag}.trace','--xpath',f'/trace-toc/run[@number="1"]/data/table[@schema="{schema}"]'],capture_output=True).stdout
def rows(x):
  ids={}
  for ev,e in ET.iterparse(__import__('io').BytesIO(x),events=('end',)):
    if e.tag=='row':
      out=[]
      for c in e:
        if 'ref' in c.attrib: c=ids[c.attrib['ref']]
        else:
          if 'id' in c.attrib: ids[c.attrib['id']]=c
          for d in c.iter():
            if 'id' in d.attrib: ids[d.attrib['id']]=d
        out.append(c)
      yield out
names=open(S+f'names-{tag.replace("c-","")}.txt').read().split(' ',1)[1].strip(); nm=dict(x.split('=',1) for x in names.split('|'))
pk=[k for k,v in nm.items() if v.startswith(want)]
lab=set(f'Encoder_p{k} ' for k in pk)
iv=[]
for c in rows(table('metal-gpu-intervals')):
  l=(c[6].get('fmt') if c[6] is not None else '') or ''
  if c[2].get('fmt')==stage and any(x in l for x in lab): s=int(c[0].text); iv.append((s,s+int(c[1].text)))
iv.sort(); starts=[a for a,b in iv]
info={}
for c in rows(table('gpu-counter-info')): info[c[1].text]=c[2].get('fmt')
acc=collections.defaultdict(list)
for c in rows(table('gpu-counter-value')):
  t=int(c[0].text); j=bisect.bisect_right(starts,t)-1
  if j>=0 and t<=iv[j][1]: acc[info.get(c[1].text,c[1].text)].append(float(c[2].text))
print(tag,want,stage,'intervals',len(iv))
for k in sorted(acc): 
  v=acc[k]; print(f"  {k[:55]:55} {sum(v)/len(v):10.3f}  n={len(v)}")
