#!/bin/bash
# bis2.sh COMMIT : build COMMIT in a worktree (runs/perf/mac-work/wt-bis) and time it on w32k at 40 and 150 px/unit,
# paused, uncapped: prints "COMMIT z40 MS z150 MS"
. "$(dirname "$0")/env.sh"; c=$1; W=$S/wt-bis
[ -d "$W" ] || git -C "$R" worktree add --detach "$W" "$c" >/dev/null 2>&1
git -C "$W" checkout -q -f --detach "$c" || exit 1
ln -sfn "$R/node_modules" "$W/node_modules"
(cd "$W" && npm run build >/dev/null 2>&1) || { echo "$c build-failed"; exit 0; }
cp "$W/dist/tidemote.html" "$R/runs/perf/pages/bis-$c.html"
python3 - "$c" "$S" <<'PY'
import json,sys
c,S=sys.argv[1],sys.argv[2]; K={"lowEras":0,"eventPlan":"none@1000000000"}; w=f"b-{c}"
base=dict(world=w,fps=0,scale=1,effects="high",adapt="off",dispatch=False,settle=3,seconds=5,speed=0)
sc=[dict(base,name="warm",zoom="fit",seconds=4),dict(base,name="z40",zoom=40),dict(base,name="z150",zoom=150)]
json.dump({"worlds":[dict(name=w,file="w32k",n=32768,page=f"bis-{c}",k=K)],"scenarios":sc},open(f"{S}/b2-{c}.json","w"))
PY
cd "$R" && "${BENCH[@]}" --uncapped --plan "$S/b2-$c.json" --out "$S/b2-$c.out.json" > "$S/b2-$c.log" 2>&1
python3 -c "
import json,sys
try:
  r=json.load(open('$S/b2-$c.out.json'));g={s['name']:s['gpu']['mean'] for s in r['scenarios']}
  print('$c','z40 %.2f z150 %.2f'%(g['z40'],g['z150']))
except Exception as e: print('$c','failed',e)"
