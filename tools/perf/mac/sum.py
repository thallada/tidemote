import json,sys,collections
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
WORK=os.path.join(ROOT,'runs/perf/mac-work')+'/'
os.makedirs(WORK,exist_ok=True)
r=json.load(open(sys.argv[1])); d=collections.defaultdict(lambda: collections.defaultdict(list)); pages=[]
for s in r['scenarios']:
  b=s['world'].split('~')[0]
  if b not in pages: pages.append(b)
  if s['name']!='warm': d[s['name']][b].append(s['gpu']['mean'])
print(f"{'':6}"+"".join(f"{p:>14}" for p in pages))
for n,v in d.items(): print(f"{n:6}"+"".join(f"{sum(v[p])/len(v[p]):14.2f}" for p in pages))
