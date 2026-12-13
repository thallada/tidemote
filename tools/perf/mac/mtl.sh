#!/bin/bash
# mtl.sh PAGE ZOOM TAG [counters]: hold runs/perf/pages/PAGE.html on w32k at ZOOM (paused, uncapped, pass labels on), and
# record 3 s of Chrome's GPU process with Instruments' Metal System Trace (with 'counters': Metal GPU Counters too) into
# runs/perf/mac-work/t-TAG.trace, and the frame's pass names (index=name, from eng.lastPassNames) into names-TAG.txt.
# The page needs src/engine.js's pass labels (`p${k}`, lastPassNames) to be attributable. Read with mtlpass.py / ctr.py.
. "$(dirname "$0")/env.sh"; page=$1; z=$2; tag=$3; inst=()
[ "$4" = counters ] && inst=(--instrument 'Metal GPU Counters')
python3 - "$page" "$z" "$S" <<'PY'
import json,sys
p,z,S=sys.argv[1],sys.argv[2],sys.argv[3]; z=z if z=="fit" else int(z)
K={"lowEras":0,"eventPlan":"none@1000000000"}
probe='T.eng.lastPassNames.map((n,k)=>k+"="+n).join("|")'
json.dump({"worlds":[dict(name="t",file="w32k",n=32768,page=p,k=K)],"scenarios":[dict(world="t",name="hold",zoom=z,fps=0,scale=1,effects="high",adapt="off",dispatch=False,settle=3,seconds=40,speed=0,probe=probe)]},open(f"{S}/mtl-plan.json","w"))
PY
cd "$R" && "${BENCH[@]}" --uncapped --labels --plan "$S/mtl-plan.json" --out "$S/mtl-out.json" > "$S/mtl.log" 2>&1 &
B=$!
until grep -q "loaded in" "$S/mtl.log" 2>/dev/null; do sleep 2; kill -0 $B 2>/dev/null || { echo bench died; exit 1; }; done
sleep 18
# (the bench's Chrome is the newest; its GPU process is "Google Chrome Helper (Aperitif GPU)" in Chrome 158)
G=$(pgrep -nf "Google Chrome.app.*Helper .Aperitif GPU.")
rm -rf "$S/t-$tag.trace"
xcrun xctrace record --template 'Metal System Trace' "${inst[@]}" --attach "$G" --time-limit 3s --output "$S/t-$tag.trace" > "$S/xct.log" 2>&1
wait $B
python3 -c "
import json;r=json.load(open('$S/mtl-out.json'));pr=r['scenarios'][0].get('probes') or []
print('$page', pr[-1][1] if pr else 'no probes')" > "$S/names-$tag.txt"
echo "$S/t-$tag.trace"
