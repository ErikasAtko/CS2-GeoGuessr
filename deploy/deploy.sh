#!/usr/bin/env bash
# Puts the latest main live: pulls it, rebuilds the image, restarts what changed, and waits until the game answers.
# On the server: ~/stacks/cs2guessr/deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "deploy/.env is missing: copy .env.example to .env and fill it in first." >&2
  exit 1
fi

git -C .. pull --ff-only
docker compose up --detach --build
# It reads its config and the alert rules only when it starts, and the pull may have changed them. Grafana notices a
# changed dashboard on its own.
docker compose restart prometheus

address=$(docker compose port app 8080)
echo "Waiting for the game on $address ..."
for _ in $(seq 60); do
  if curl --fail --silent "http://$address/health/ready" >/dev/null; then
    echo "The game is up on $(grep '^PUBLIC_URL=' .env | cut -d= -f2-)"
    # The images this build replaced; other apps' images have no such label.
    docker image prune --force --filter label=app=cs2guessr >/dev/null
    exit 0
  fi
  sleep 2
done

echo "Not ready after 2 minutes. The app's last log lines:" >&2
docker compose logs --tail 50 app >&2
exit 1
