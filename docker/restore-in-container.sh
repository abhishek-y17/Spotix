#!/bin/sh
# Runs INSIDE the local db container (spotix-db-local), started by
# scripts/make-local-seed.sh / .ps1. It drops and recreates ONLY the container's
# own database (never Supabase), then loads the seed in one transaction:
#   PostGIS -> local auth stub -> auth data -> public schema + data.
# Any error aborts the whole load (ON_ERROR_STOP + --single-transaction).
set -eu

SEED=/tmp/seed
DB="$POSTGRES_DB"
USER_NAME="$POSTGRES_USER"

if [ "$DB" = "postgres" ] || [ -z "$DB" ]; then
  echo "refusing to recreate database '$DB'" >&2
  exit 1
fi
for f in public-schema-and-data.sql auth-data.sql local-auth-stub.sql; do
  [ -f "$SEED/$f" ] || { echo "missing $SEED/$f" >&2; exit 1; }
done

echo "Recreating local database '$DB' ..."
psql -v ON_ERROR_STOP=1 -q -U "$USER_NAME" -d postgres \
  -c "DROP DATABASE IF EXISTS \"$DB\" WITH (FORCE)" \
  -c "CREATE DATABASE \"$DB\""

echo "Restoring (single transaction) ..."
# Dump fix-ups, done on the stream only (the seed files are never edited):
#   - drop the "CREATE SCHEMA public;" line (the schema already exists)
#   - drop the spatial_ref_sys COPY block (PostGIS creates those 8,500 rows)
{
  echo 'CREATE EXTENSION postgis SCHEMA public;'
  cat "$SEED/local-auth-stub.sql"
  cat "$SEED/auth-data.sql"
  awk '
    skip { if ($0 == "\\.") skip = 0; next }
    /^CREATE SCHEMA public;$/ { next }
    /^COPY public\.spatial_ref_sys / { skip = 1; next }
    { print }
  ' "$SEED/public-schema-and-data.sql"
} | psql -v ON_ERROR_STOP=1 --single-transaction -q -U "$USER_NAME" -d "$DB" > /dev/null

echo "Done. Row counts in local '$DB':"
psql -At -F ' = ' -U "$USER_NAME" -d "$DB" \
  -c "select 'complaints', count(*) from public.complaints" \
  -c "select 'wards', count(*) from public.wards" \
  -c "select 'users', count(*) from public.users" \
  -c "select 'auth.users', count(*) from auth.users" \
  -c "select 'flyway migrations', count(*) from public.flyway_schema_history" \
  -c "select 'PostGIS', postgis_version()"
