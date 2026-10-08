#!/usr/bin/env bash
# Build (or rebuild) the local Docker database from the seed dumps.
# Safe to re-run: it drops and recreates only the LOCAL database in the
# spotix-db-local container. It never connects to Supabase.
#
# Needs: docker/seed/public-schema-and-data.sql and docker/seed/auth-data.sql
# (gitignored; copy them from your Supabase backup).
set -euo pipefail
export MSYS_NO_PATHCONV=1   # keep Git Bash from rewriting /tmp/... paths

cd "$(dirname "$0")/.."
ENV_FILE=docker/.env.local
COMPOSE=(docker compose --env-file "$ENV_FILE" -f docker-compose.local.yml)
CONTAINER=spotix-db-local

for f in public-schema-and-data.sql auth-data.sql; do
  [ -f "docker/seed/$f" ] || { echo "Missing docker/seed/$f (copy it from your backup first)." >&2; exit 1; }
done

if [ ! -f "$ENV_FILE" ]; then
  pw=$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')
  printf 'LOCAL_DB_NAME=spotix\nLOCAL_DB_USER=spotix\nLOCAL_DB_PASSWORD=%s\nLOCAL_DB_PORT=5433\n' "$pw" > "$ENV_FILE"
  echo "Created $ENV_FILE with a generated password."
fi

echo "Starting $CONTAINER ..."
"${COMPOSE[@]}" up -d --wait

trap 'docker exec "$CONTAINER" rm -rf /tmp/seed >/dev/null 2>&1 || true' EXIT
docker exec "$CONTAINER" mkdir -p /tmp/seed
docker cp docker/seed/. "$CONTAINER":/tmp/seed/
docker cp docker/local-auth-stub.sql "$CONTAINER":/tmp/seed/local-auth-stub.sql
docker cp docker/restore-in-container.sh "$CONTAINER":/tmp/seed/restore-in-container.sh
docker exec "$CONTAINER" sh /tmp/seed/restore-in-container.sh
