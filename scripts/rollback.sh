#!/usr/bin/env bash
# Vuelve a una versión anterior YA publicada (sin recompilar). Se ejecuta en el servidor.
# Uso: scripts/rollback.sh            → vuelve a la versión inmediatamente anterior
#      scripts/rollback.sh <sha>      → vuelve a esa versión
# Importante: NO revierte la base de datos. Las migraciones del proyecto son aditivas (tablas/columnas nuevas), así que el código
# anterior sigue funcionando. Si hiciera falta restaurar datos, hay respaldos en $BASE/shared/backups.
set -euo pipefail
BASE="${DEPLOY_BASE:-/srv/fullservice}"
PORT="${PORT:-3000}"
ACTUAL="$(readlink -f "$BASE/current")"
if [ -n "${1:-}" ]; then DESTINO="$BASE/releases/$1"; else DESTINO="$(ls -1dt "$BASE"/releases/*/ | sed 's#/$##' | grep -vxF "$ACTUAL" | head -1)"; fi
[ -d "${DESTINO:-}" ] || { echo "No hay una versión a la que volver"; ls -1t "$BASE/releases"; exit 1; }
echo "Volviendo de $(basename "$ACTUAL") a $(basename "$DESTINO")"
ln -sfn "$DESTINO" "$BASE/current.nuevo" && mv -Tf "$BASE/current.nuevo" "$BASE/current"
set -a; . "$BASE/shared/.env"; set +a
export APP_VERSION="$(basename "$DESTINO")" DEPLOY_BASE="$BASE" PORT
pm2 startOrReload "$DESTINO/ecosystem.config.cjs" --update-env
for i in $(seq 1 "${HEALTH_TRIES:-30}"); do curl -fsS --max-time 5 "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true' && { echo "Listo: responde."; exit 0; }; sleep 2; done
echo "ATENCIÓN: la versión restaurada no responde"; exit 1
