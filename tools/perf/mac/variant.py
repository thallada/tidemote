# variant.py NAME 'OLD' 'NEW' ['OLD' 'NEW'...]: build dist with src/shaders.js edited, copy to runs/perf/pages/NAME.html, restore
import sys,subprocess,shutil
import os
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))+'/'; f=R+'src/shaders.js'; name=sys.argv[1]; orig=open(f).read(); s=orig
pairs=sys.argv[2:]
for a,b in zip(pairs[::2],pairs[1::2]):
  n=s.count(a)
  if n!=1: print('NOT UNIQUE/FOUND',n,a[:60]); sys.exit(1)
  s=s.replace(a,b)
open(f,'w').write(s)
try:
  r=subprocess.run(['npm','run','build'],cwd=R,capture_output=True,text=True)
  if r.returncode: print(r.stdout[-800:],r.stderr[-800:]); sys.exit(1)
  shutil.copy(R+'dist/tidemote.html',R+f'runs/perf/pages/{name}.html'); print('built',name)
finally: open(f,'w').write(orig)
