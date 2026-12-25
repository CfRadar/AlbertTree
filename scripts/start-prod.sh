#!/usr/bin/env sh
set -eu

export MONGO_BRIDGE_PORT="${MONGO_BRIDGE_PORT:-27018}"
export PORT="${PORT:-8080}"

echo "[Albero] Starting MongoDB Atlas bridge on 127.0.0.1:${MONGO_BRIDGE_PORT}..."
node ./scripts/mongo-bridge.mjs &
BRIDGE_PID=$!

# Wait up to 20s for MongoDB Atlas bridge to connect
i=0
while [ "$i" -lt 40 ]; do
  if curl -fsS "http://127.0.0.1:${MONGO_BRIDGE_PORT}/health" >/dev/null 2>&1; then
    echo "[Albero] MongoDB Atlas bridge is healthy."
    break
  fi
  if ! kill -0 "$BRIDGE_PID" 2>/dev/null; then
    echo "[Albero] ERROR: MongoDB bridge exited unexpectedly. Check MONGODB_URI." >&2
    exit 1
  fi
  i=$((i + 1))
  sleep 0.5
done

trap 'kill "$BRIDGE_PID" 2>/dev/null || true' INT TERM EXIT
echo "[Albero] Launching native C++17 NovaCPP server on port ${PORT}..."
exec ./NovaCPP
