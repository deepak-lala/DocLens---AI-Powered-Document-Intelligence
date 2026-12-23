#!/usr/bin/env bash
set -euo pipefail

export IS_PERSISTENT="${IS_PERSISTENT:-TRUE}"
export ANONYMIZED_TELEMETRY="${ANONYMIZED_TELEMETRY:-FALSE}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"

CHROMA_PATH="${CHROMA_PATH:-/tmp/chroma}"
TARGET_CHROMA_URL="${CHROMA_URL:-http://127.0.0.1:8000}"
CHROMA_PID=""
NODE_PID=""

cleanup() {
  if [[ -n "$NODE_PID" ]]; then
    kill "$NODE_PID" 2>/dev/null || true
  fi
  if [[ -n "$CHROMA_PID" ]]; then
    kill "$CHROMA_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

should_start_local_chroma() {
  case "$TARGET_CHROMA_URL" in
    ""|"http://127.0.0.1"*|"http://localhost"*|"https://127.0.0.1"*|"https://localhost"*)
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

if should_start_local_chroma; then
  mkdir -p "$CHROMA_PATH"
  echo "Starting bundled ChromaDB at 127.0.0.1:8000 (path: $CHROMA_PATH)..."
  /opt/chroma-venv/bin/chroma run --host 127.0.0.1 --port 8000 --path "$CHROMA_PATH" &
  CHROMA_PID=$!

  # Brief non-fatal warm-up wait so the Node API can still bind $PORT promptly
  # and pass Render health checks even on slower Free-tier cold starts.
  for attempt in $(seq 1 20); do
    if python3 -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8000/api/v2/heartbeat", timeout=2).read()' >/dev/null 2>&1; then
      echo "Local ChromaDB is ready."
      break
    fi
    if ! kill -0 "$CHROMA_PID" 2>/dev/null; then
      echo "WARNING: Bundled ChromaDB exited during startup; continuing to start Node API."
      CHROMA_PID=""
      break
    fi
    sleep 1
  done
else
  echo "Using external CHROMA_URL; skipping bundled ChromaDB startup."
fi

echo "Starting DocLens Node.js API on port ${PORT:-5000}..."
node src/server.js &
NODE_PID=$!

wait "$NODE_PID"
EXIT_CODE=$?
exit "$EXIT_CODE"
