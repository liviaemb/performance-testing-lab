#!/usr/bin/env bash
# Run sequentially on loopback. Stop after two breaches at one level.
set -eu
cd "$(dirname "$0")"
for vus in 4 8 16 24 32 48 64 96 128; do
  failures=0
  for trial in 1 2 3; do
    status=0
    bash run.sh "capacity-$vus" || status=$?
    case "$status" in
      0) ;;
      99) failures=$((failures + 1)) ;;
      *) exit "$status" ;;
    esac
    for ext in json html; do
      mv "reports/pizza-capacity-$vus.$ext" "reports/pizza-capacity-$vus-$trial.$ext"
    done
    printf 'VUs=%s trial=%s exit=%s\n' "$vus" "$trial" "$status"
    if (( failures == 2 )); then
      echo "Repeated threshold breach at $vus VUs"
      exit 99
    fi
    if (( trial - failures == 2 )); then break; fi
  done
done
echo "No repeated threshold breach at the tested levels"
