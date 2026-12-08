#!/bin/zsh
# Development: like cpu.sh, but per process (main, gpu-process, each renderer: the wallpaper, the hidden panel...).
APP=$(ls -d "$(dirname $0)"/../release/Livepane-darwin-*/Livepane.app/Contents/MacOS/Livepane 2>/dev/null | head -1)
[[ -x "$APP" ]] || { echo "build the app first: npm run build" >&2; exit 1; }
OUT=${TMPDIR:-/tmp}/livepane-cpu; mkdir -p $OUT
snap() { ps -A -o pid=,cputime=,command= | grep "Livepane.app" | grep -v grep | awk '{split($2,t,":"); s=(length(t)==3? t[1]*3600+t[2]*60+t[3] : t[1]*60+t[2]); type="main"; for(i=3;i<=NF;i++) if ($i ~ /^--type=/) type=substr($i,8); print $1, s, type}'; }
for id in "$@"; do
  LIVEPANE_SNAPSHOT=$OUT/$id LIVEPANE_SNAPSHOT_SCENE=$id LIVEPANE_SNAPSHOT_WAIT=30000 LIVEPANE_SNAPSHOT_PANEL=${PANEL:-0} "$APP" >/dev/null 2>&1 &
  sleep 9; snap | sort > $OUT/a; sleep 15; snap | sort > $OUT/b; wait
  echo "$id: $(join $OUT/a $OUT/b | awk '{printf "%s %.1f%%  ", $3, ($4-$2)/15*100}')"
done
