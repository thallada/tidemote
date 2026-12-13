# mtlpass.py TAG...: per-pass GPU ms a frame (vertex, fragment, compute) from t-TAG.trace with names-TAG.txt
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
WORK=os.path.join(ROOT,'runs/perf/mac-work')+'/'
os.makedirs(WORK,exist_ok=True)
import subprocess,xml.etree.ElementTree as ET,collections,re,sys
S=WORK
def load(tag):
  x=subprocess.run(['xcrun','xctrace','export','--input',S+f't-{tag}.trace','--xpath','/trace-toc/run[@number="1"]/data/table[@schema="metal-gpu-intervals"]'],capture_output=True).stdout
  root=ET.fromstring(x); ids={}
  def val(e):
    if e is None: return None
    if 'ref' in e.attrib: return ids[e.attrib['ref']]
    if 'id' in e.attrib: ids[e.attrib['id']]=e
    for c in e: val(c)
    return e
  t=open(S+f'names-{tag}.txt').read().split(' ',1)[1].strip(); nm=dict(x.split('=',1) for x in t.split('|'))
  agg=collections.defaultdict(float); n=collections.Counter()
  for row in root.iter('row'):
    c=[val(x) for x in row]
    dur=int(c[1].text)/1e6; ch=c[2].get('fmt'); lab=(c[6].get('fmt') if c[6] is not None else '') or ''
    if 'Aperitif' not in lab: continue
    m=re.search(r'Encoder_(\w+)',lab)
    k=(nm.get(m.group(1)[1:], m.group(1)) if m and re.fullmatch(r'p\d+',m.group(1)) else (m.group(1) if m else re.sub(r'\s*\(.*','',lab.split(':',1)[-1]).strip()))
    agg[(k,ch)]+=dur; n[(k,ch)]+=1
  fr=max(v for (k,ch),v in n.items() if k==nm['0'])
  return {k:v/fr for k,v in agg.items()},fr
tags=sys.argv[1:]; R=[load(t) for t in tags]
keys=sorted(set().union(*[r[0] for r in R]),key=lambda k:-max(r[0].get(k,0) for r in R))
print(f"{'pass':46} {'stage':8}"+"".join(f"{t:>12}" for t in tags)); print(f"{'frames':55}"+"".join(f"{r[1]:12}" for r in R))
for k in keys[:24]: print(f"{k[0][:46]:46} {k[1][:8]:8}"+"".join(f"{r[0].get(k,0):12.2f}" for r in R))
for ch in ('Vertex','Fragment','Compute'): print(f"{'sum '+ch:55}"+"".join(f"{sum(v for k,v in r[0].items() if k[1]==ch):12.2f}" for r in R))
