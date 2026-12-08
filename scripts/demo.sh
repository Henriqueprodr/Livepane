#!/usr/bin/env bash
# Run Livepane on throwaway demo data without touching your own setup.
#
#   scripts/demo.sh           build if needed, then launch the demo
#   scripts/demo.sh --quit    quit the demo
#
# The demo uses the app from release/ with LIVEPANE_DATA_DIR pointing at a fresh copy of demo/settings.json.
# Quit your everyday Livepane first: two wallpapers would stack on the desktop.
set -euo pipefail
cd "$(dirname "$0")/.."

data="${LIVEPANE_DEMO_DIR:-${TMPDIR:-/tmp}/livepane-demo}"
quit() { pkill -f "Livepane.app/Contents/MacOS/Livepane --demo" 2>/dev/null || true; }

if [[ "${1:-}" == "--quit" ]]; then quit; exit 0; fi

app=$(ls -d release/Livepane-darwin-*/Livepane.app 2>/dev/null | head -1 || true)
[[ -n "$app" ]] || { npm run build; app=$(ls -d release/Livepane-darwin-*/Livepane.app | head -1); }

quit; sleep 1
rm -rf "$data"; mkdir -p "$data"
python3 - "$data/settings.json" "${LIVEPANE_DEMO_SCENE:-}" <<'PY'
import json, sys
s = json.load(open("demo/settings.json"))
if sys.argv[2]: s["scene"] = sys.argv[2]
json.dump(s, open(sys.argv[1], "w"), indent=2)
PY

LIVEPANE_DATA_DIR="$data" nohup "$app/Contents/MacOS/Livepane" --demo >"$data/demo.log" 2>&1 &
echo "Launched $app (data: $data, log: $data/demo.log). Quit with: scripts/demo.sh --quit"
