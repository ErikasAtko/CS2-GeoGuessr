#!/usr/bin/env bash
# Saves a copy of the game's database and keeps the last 14 days of them. Meant for a nightly cron job; see README.md.
set -euo pipefail
cd "$(dirname "$0")"

dir="${BACKUP_DIR:-$HOME/backups/cs2guessr}"
mkdir -p "$dir"
file="$dir/cs2guessr-$(date -u +%Y%m%d-%H%M%S).dump"

# Written under another name first, so a dump that fails half way never looks like a good one.
docker compose exec -T db pg_dump --username cs2guessr --dbname cs2guessr --format custom > "$file.partial"
mv "$file.partial" "$file"
find "$dir" -name 'cs2guessr-*.dump' -mtime +14 -delete
echo "Saved $file"
