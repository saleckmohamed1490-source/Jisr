#!/usr/bin/env bash
# يشغّل اختبارات cg-api على Postgres محلي مؤقت (يتطلب deno و postgresql-16).
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=/usr/lib/postgresql/16/bin; DENO=${DENO:-deno}
D=$(mktemp -d /tmp/cgpg.XXXXXX); chown postgres "$D"
cleanup(){ runuser -u postgres -- $PGBIN/pg_ctl -D "$D/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$D"; }
trap cleanup EXIT
runuser -u postgres -- $PGBIN/initdb -D "$D/data" -A trust >/dev/null
runuser -u postgres -- $PGBIN/pg_ctl -D "$D/data" -o "-p 54329 -k $D -c listen_addresses=127.0.0.1" -l "$D/log" -w start >/dev/null
P="psql -q -h 127.0.0.1 -p 54329 -U postgres -v ON_ERROR_STOP=1"
$P -c "create role anon; create role authenticated; create schema extensions; create extension pgcrypto with schema extensions;"
$P -f supabase/migrations/001_camera_guard_schema.sql
$P -f supabase/migrations/003_camera_guard_commands.sql
CG_TEST_DB=postgres://postgres@127.0.0.1:54329/postgres $DENO test --allow-net --allow-env test/handler_test.ts
