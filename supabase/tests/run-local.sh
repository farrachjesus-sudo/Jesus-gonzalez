#!/usr/bin/env bash
# Ejecuta las migraciones y las pruebas de seguridad en un PostgreSQL local
# desechable. Requiere PostgreSQL 15+ (initdb, pg_ctl, psql).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
TMP="$(mktemp -d)"
PORT="${PGPORT_TEST:-54329}"
cleanup() { "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT

RUNAS=()
if [ "$(id -u)" = "0" ]; then chown -R postgres "$TMP"; RUNAS=(runuser -u postgres --); fi
"${RUNAS[@]}" "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses='' -c wal_level=logical" -l "$TMP/log" -w start >/dev/null

PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "$TMP" -p "$PORT" -U postgres -d postgres)
"${PSQL[@]}" -f "$HERE/supabase_shim.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migración $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
echo "→ pruebas de seguridad y reglas de negocio"
"${PSQL[@]}" -f "$HERE/rls_tests.sql"

echo "→ script de cuenta de demostración (revisores de Google Play)"
"${PSQL[@]}" -c "insert into auth.users (email, raw_user_meta_data) values ('revision@example.com', '{}')"
"${PSQL[@]}" -f "$ROOT/supabase/scripts/demo_reviewer.sql"
