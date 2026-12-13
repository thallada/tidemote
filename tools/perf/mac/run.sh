#!/bin/bash
# run.sh NAME PAGE... : time built pages (runs/perf/pages/PAGE.html) on the saved world w32k, paused, uncapped, each
# page loaded twice (A B ... B A); prints mean GPU ms a frame per zoom. ZOOMS=40,150 to pick zooms (default fit,40,80,150,300).
. "$(dirname "$0")/env.sh"; n=$1; shift
cd "$R" && python3 "$T/cmp.py" "$S/c-$n.json" "$@" && "${BENCH[@]}" --uncapped --plan "$S/c-$n.json" --out "$S/c-$n.out.json" > "$S/c-$n.log" 2>&1
python3 "$T/sum.py" "$S/c-$n.out.json"
