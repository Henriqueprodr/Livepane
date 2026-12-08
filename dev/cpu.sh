#!/bin/zsh
# Development: the app's CPU use per animation. For each id, runs the built app in self-test mode (no settings saved, no desktop
# picture touched), waits for it to settle, then sums the CPU time of all its processes over 20 s (as % of one core).
# Usage: dev/cpu.sh nebula orb blinds ...   (PANEL=1 keeps the panel open too)
APP=$(ls -d "$(dirname $0)"/../release/Livepane-darwin-*/Livepane.app/Contents/MacOS/Livepane 2>/dev/null | head -1)
[[ -x "$APP" ]] || { echo "build the app first: npm run build" >&2; exit 1; }
OUT=${TMPDIR:-/tmp}/livepane-cpu; mkdir -p $OUT
cpu() { ps -A -o cputime=,command= | grep "Livepane.app" | grep -v grep | awk '{ split($1, t, ":"); s += (length(t) == 3 ? t[1]*3600 + t[2]*60 + t[3] : t[1]*60 + t[2]) } END { printf "%.2f", s }'; }
for id in "$@"; do
  LIVEPANE_SNAPSHOT=$OUT/$id LIVEPANE_SNAPSHOT_SCENE=$id LIVEPANE_SNAPSHOT_WAIT=32000 LIVEPANE_SNAPSHOT_PANEL=${PANEL:-0} "$APP" >/dev/null 2>&1 &
  sleep 9; a=$(cpu); sleep 20; b=$(cpu)
  echo "$id $(echo "($b - $a) / 20 * 100" | bc -l | xargs printf '%.1f')%"
  wait
done
