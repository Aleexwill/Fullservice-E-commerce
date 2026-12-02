#!/usr/bin/env bash
# Verifica que las migraciones 16 en adelante se apliquen sobre el esquema base (el de main hasta la migración 15)
# y que el resultado sea EXACTAMENTE prisma/schema.prisma. Si alguna migración falla o falta algo, termina con error.
# Las migraciones 0_init..15_* no se pueden aplicar sobre una base vacía (ya era así antes), por eso se parte de prisma/baseline/main-15.prisma.
#
# Uso:  scripts/verificar-migraciones.sh postgresql://usuario:clave@host:puerto/postgres
# Crea una base temporal, la usa y la elimina al terminar. NO toca ninguna otra base.
set -euo pipefail
ADMIN_URL="${1:-${VERIFY_ADMIN_URL:-}}"
[ -n "$ADMIN_URL" ] || { echo "Falta la URL de administración (…/postgres)"; exit 2; }
cd "$(dirname "$0")/.."

DB="fsc_verificacion_$$"
BASE_URL="${ADMIN_URL%/*}"
URL="$BASE_URL/$DB"
limpiar() { psql "$ADMIN_URL" -qc "DROP DATABASE IF EXISTS \"$DB\"" >/dev/null 2>&1 || true; }
trap limpiar EXIT

psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -qc "CREATE DATABASE \"$DB\""
export DATABASE_URL="$URL" DIRECT_URL="$URL"

echo "1/3 Esquema base (main hasta la migración 15)…"
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/baseline/main-15.prisma --script | psql "$URL" -v ON_ERROR_STOP=1 -q >/dev/null

echo "2/3 Migraciones 16 en adelante…"
n=0
for dir in $(ls prisma/migrations | grep -E '^[0-9]+_' | sort -t_ -k1,1n); do
  num="${dir%%_*}"
  [ "$num" -ge 16 ] || continue
  psql "$URL" -v ON_ERROR_STOP=1 -q -f "prisma/migrations/$dir/migration.sql" >/dev/null
  echo "   ✓ $dir"; n=$((n + 1))
done

echo "3/3 Comparando con prisma/schema.prisma…"
if npx prisma migrate diff --from-url "$URL" --to-schema-datamodel prisma/schema.prisma --exit-code >/dev/null; then
  echo "OK: $n migraciones aplicadas y la base coincide con schema.prisma"
else
  echo "FALLA: las migraciones no reproducen schema.prisma (falta una migración o hay una de más). Diferencia:"
  npx prisma migrate diff --from-url "$URL" --to-schema-datamodel prisma/schema.prisma --script | head -40
  exit 1
fi
