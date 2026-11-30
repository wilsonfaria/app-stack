#!/bin/sh
# Runs once, when the database volume is created.
# The app connects as app_runtime: no superuser, no BYPASSRLS, so row-level security applies.
# Migrations run as POSTGRES_USER (admin) and grant table privileges to app_runtime.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
CREATE ROLE app_runtime LOGIN PASSWORD '${APP_DB_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
EOSQL
