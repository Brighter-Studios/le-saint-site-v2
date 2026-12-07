#!/usr/bin/env bash
# Sets the prod calendar's stage, then rebuilds and restarts the prod site.
#   deploy/stage.sh paused   the pause: days 5 and 6 red, later days grey, no countdown, a maintenance banner
#   deploy/stage.sh live     the real calendar
# Adding ?override to the URL shows the real calendar to whoever has it, whatever the stage.
set -euo pipefail

case "${1:-}" in
  paused | live) ;;
  *)
    echo "usage: deploy/stage.sh paused|live" >&2
    exit 2
    ;;
esac

cd "$(dirname "$0")/.."
# A maintenance page may hold port 8091 while the site is down: this project's own container, so remove it.
docker rm -f brighter-maintenance >/dev/null 2>&1 || true
ADVENT_STAGE="$1" docker compose up -d --build site
docker compose ps site
