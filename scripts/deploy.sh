#!/usr/bin/env bash
# Se ejecuta EN EL SERVIDOR (lo lanza GitHub Actions por SSH) dentro de la carpeta de la versión nueva: $BASE/releases/<sha>.
# Pasos: instalar → respaldo de la base → migraciones → compilar → cambiar a la versión nueva → verificar salud (y volver atrás si falla).
#
# Estructura del servidor ($BASE, por defecto /srv/fullservice):
#   shared/.env        variables de producción (se crea a mano una sola vez)
#   shared/backups/    respaldos de la base antes de cada migración
#   releases/<sha>/    cada versión publicada
#   current            enlace a la versión activa
set -euo pipefail

SHA="${1:?Falta el identificador de la versión}"
BASE="${DEPLOY_BASE:-/srv/fullservice}"
PORT="${PORT:-3000}"
KEEP="${KEEP_RELEASES:-5}"
REL="$BASE/releases/$SHA"
cd "$REL"

log() { printf '\n==> %s\n' "$*"; }
[ -f "$BASE/shared/.env" ] || { echo "Falta $BASE/shared/.env (variables de producción)"; exit 1; }
ln -sfn "$BASE/shared/.env" "$REL/.env"
set -a; . "$BASE/shared/.env"; set +a
export APP_VERSION="$SHA" DEPLOY_BASE="$BASE" PORT

log "1/6 Instalando dependencias"
npm ci --no-audit --no-fund

log "2/6 Respaldo de la base de datos"
mkdir -p "$BASE/shared/backups"
if [ "${SKIP_BACKUP:-0}" = "1" ]; then
  echo "Respaldo omitido (SKIP_BACKUP=1)"
else
  command -v pg_dump >/dev/null || { echo "Falta pg_dump (instalá postgresql-client) o definí SKIP_BACKUP=1"; exit 1; }
  pg_dump "${DIRECT_URL:-$DATABASE_URL}" --no-owner | gzip > "$BASE/shared/backups/antes-de-$SHA-$(date +%Y%m%d-%H%M%S).sql.gz"
  ls -1t "$BASE/shared/backups"/*.sql.gz 2>/dev/null | tail -n +11 | xargs -r rm -f   # se conservan los 10 últimos
fi

log "3/6 Migraciones de la base"
npx prisma migrate deploy

log "4/6 Compilando"
npm run build

log "5/6 Publicando la versión nueva"
ANTERIOR="$(readlink -f "$BASE/current" 2>/dev/null || true)"
ln -sfn "$REL" "$BASE/current.nuevo" && mv -Tf "$BASE/current.nuevo" "$BASE/current"
pm2 startOrReload "$REL/ecosystem.config.cjs" --update-env
pm2 save >/dev/null 2>&1 || true

log "6/6 Verificando que responde"
ok=0
for i in $(seq 1 "${HEALTH_TRIES:-30}"); do
  if curl -fsS --max-time 5 "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true'; then ok=1; break; fi
  sleep "${HEALTH_WAIT:-2}"
done
if [ "$ok" != "1" ]; then
  echo "La versión nueva NO respondió. Volviendo a la anterior…"
  if [ -n "$ANTERIOR" ] && [ -d "$ANTERIOR" ]; then
    ln -sfn "$ANTERIOR" "$BASE/current.nuevo" && mv -Tf "$BASE/current.nuevo" "$BASE/current"
    pm2 startOrReload "$ANTERIOR/ecosystem.config.cjs" --update-env || true
    echo "Se restauró $ANTERIOR. Las migraciones aplicadas NO se revierten (son aditivas); hay respaldo en $BASE/shared/backups."
  fi
  exit 1
fi

log "Limpieza de versiones viejas (se conservan $KEEP)"
ls -1dt "$BASE"/releases/*/ 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -rf
echo "Listo: versión $SHA publicada."
