#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
export PROFILE=${1:-smoke}
case "$PROFILE" in smoke|load|stress|spike|soak|capacity-4|capacity-8|capacity-16|capacity-24|capacity-32|capacity-48|capacity-64|capacity-96|capacity-128) ;; *) exit 2 ;; esac
mkdir -p reports
target=${2:-pizza}
case "$target" in
pizza)
  image=ghcr.io/grafana/quickpizza-local@sha256:43c33138705e78ec26a0f057e0e6144663ddb7a82a66bb7a0083245965a70244
  container=$(docker run --rm -d -p 127.0.0.1:3333:3333 "$image")
  trap 'docker stop -t 2 "$container" >/dev/null || true' EXIT
  curl --noproxy '*' -fs --retry-all-errors --retry 12 --retry-delay 1 --retry-connrefused --max-time 3 http://127.0.0.1:3333/ready >/dev/null
  ;;
trips)
  node api.mjs &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  curl --noproxy '*' -fs --retry 4 --retry-connrefused http://127.0.0.1:8787/trips/42 >/dev/null
  kill -0 "$pid"
  ;;
*) echo "Expected pizza or trips" >&2; exit 2 ;;
esac
export K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PORT=-1 K6_WEB_DASHBOARD_PERIOD=1s
export K6_WEB_DASHBOARD_EXPORT="reports/$target-$PROFILE.html"
k6 run --address="" --no-usage-report --quiet --summary-export="reports/$target-$PROFILE.json" "$target.js"
