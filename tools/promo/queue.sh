#!/bin/bash
# The library's filming queue: one GPU job at a time from queue.txt (a line: NAME SCRIPT ARGS...; # for comments), read
# afresh before each job so jobs can be added while it runs; a job whose log ends in "done" is skipped, one that fails is
# marked NAME.failed and passed over. Stops when the disk falls under 25 GB. Each world is catalogued as it finishes.
# Films PROMO_HTML (the build pinned for the library: a worktree of main, docs/promo.md). Two can run at once, each on
# its own list (QUEUE, default queue.txt): a job is claimed by a lock directory, and the catalogue is updated under flock.
# (Two 4K pages fit the 12 GB GPU when neither world is huge: big worlds go in one list, small ones and the interface
# in the other.)
#   setsid nohup tools/promo/queue.sh >> /mnt/d/tidemote-promo/lib3/queue.log 2>&1 &
#   QUEUE=tools/promo/queue-b.txt setsid nohup tools/promo/queue.sh >> /mnt/d/tidemote-promo/lib3/queue-b.log 2>&1 &
cd "$(dirname "$0")/../.."
M=${PROMO_ROOT:-/mnt/d/tidemote-promo}/${PROMO_LIB:-lib3} HTML=${PROMO_HTML:-../tidemote-wt/promo3/dist/tidemote.html} Q=${QUEUE:-tools/promo/queue.txt}
while true; do
  job=""
  while read -r name script args; do
    [[ -z "$name" || "$name" == \#* ]] && continue
    if [[ -f $M/$name.log ]] && tail -1 "$M/$name.log" | grep -q "done"; then continue; fi
    if [[ -f $M/$name.failed ]]; then continue; fi
    mkdir "$M/$name.lock" 2>/dev/null || continue
    job="$name $script $args"; break
  done < "$Q"
  [[ -z "$job" ]] && { echo "QUEUE EMPTY $(date +%T)"; break; }
  set -- $job; name=$1; script=$2; shift 2
  free=$(df --output=avail -BG "$M" | tail -1 | tr -dc 0-9)
  if [ "$free" -lt 25 ]; then echo "only ${free}G free, stopping before $name"; rmdir "$M/$name.lock"; break; fi
  echo "=== $name $script $* $(date '+%m-%d %T') (${free}G free)"
  tools/gpu-node.sh tools/promo/$script --out "$M/$name" --html "$HTML" "$@" > "$M/$name.log" 2>&1
  tail -1 "$M/$name.log"
  tail -1 "$M/$name.log" | grep -q "done" || { echo "  $name failed"; touch "$M/$name.failed"; }
  rmdir "$M/$name.lock"
  flock /tmp/tidemote-promo-catalog.lock node tools/promo/catalog.mjs --only "$name" --jobs 3 2>&1 | tail -1
done
echo QUEUE STOPPED $(date '+%m-%d %T')
