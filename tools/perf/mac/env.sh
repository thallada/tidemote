# sourced by the scripts here: the repo (R), the work folder (S, runs/perf/mac-work), the helpers (T), Chrome
T=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
R=$(cd "$T/../../.." && pwd)
S=$R/runs/perf/mac-work
mkdir -p "$S" "$R/runs/perf/pages"
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
BENCH=(node "$R/tools/perf/bench.mjs" --chrome "$CHROME" --width 1440 --height 900 --dpr 2)
