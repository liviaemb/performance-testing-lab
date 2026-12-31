#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
export PROFILE=${1:-smoke}
case "$PROFILE" in smoke|load|stress|spike|soak) ;; *) exit 2 ;; esac
mkdir -p reports
node api.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
curl --noproxy '*' -fs --retry 4 --retry-connrefused http://127.0.0.1:8787/trips/42 >/dev/null
kill -0 "$pid"
export K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PORT=-1 K6_WEB_DASHBOARD_PERIOD=1s
export K6_WEB_DASHBOARD_EXPORT="reports/$PROFILE.html"
k6 run --no-usage-report --quiet --summary-export="reports/$PROFILE.json" trips.js
