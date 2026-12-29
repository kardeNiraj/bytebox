#!/usr/bin/env bash
set -euo pipefail

FE_PORT="${PORT:-3000}"

# Render Nginx config for the active external port
sed "s/__PORT__/${FE_PORT}/g" /app/nginx.conf.template > /etc/nginx/conf.d/default.conf

# Run Rust backend internally on 127.0.0.1:8080 so it never collides with $PORT
HOST=127.0.0.1 PORT=8080 /usr/local/bin/bytebox-backend &
BE_PID=$!

# Start Nginx frontend/proxy server on $FE_PORT
nginx -g "daemon off;" &
FE_PID=$!

cleanup() {
    kill -TERM "$BE_PID" "$FE_PID" 2>/dev/null || true
    wait "$BE_PID" "$FE_PID" 2>/dev/null || true
}
trap cleanup SIGTERM SIGINT

wait -n "$BE_PID" "$FE_PID"
EXIT_CODE=$?
cleanup
exit "$EXIT_CODE"
