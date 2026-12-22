#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "=== astra-gaze proof gate ==="
if grep -rn "node:" src/domain/; then
  echo "FAIL: node: import in src/domain/"
  exit 1
fi
echo "PASS  src/domain/ purity (zero node: imports)"

node proof/bench.mjs
echo "PASS  32-seed independent forward simulator + saccade + blink + latency gate"
