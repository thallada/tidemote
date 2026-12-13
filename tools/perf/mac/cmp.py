# cmp.py OUT PAGES... : plan comparing pages on w32k, paused, uncapped, ABBA-ish (two loads each)
import json,sys
out=sys.argv[1]; pages=sys.argv[2:]
import os
ZOOMS=[z if z=="fit" else int(z) for z in os.environ.get("ZOOMS","fit,40,80,150,300").split(",")]
K={"lowEras":0,"eventPlan":"none@1000000000"}
worlds=[];sc=[]
order=pages+pages[::-1]
for i,b in enumerate(order):
  w=f"{b}~{i}"; worlds.append(dict(name=w,file="w32k",n=32768,page=b,k=K))
  base=dict(world=w,fps=0,scale=1,effects="high",adapt="off",dispatch=False,settle=3,seconds=5,speed=0)
  sc.append(dict(base,name="warm",zoom="fit",seconds=4))
  for z in ZOOMS: sc.append(dict(base,name=f"z{z}",zoom=z))
json.dump({"worlds":worlds,"scenarios":sc},open(out,"w"))
