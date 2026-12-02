# Despliegue automático al servidor

Qué hace: cada rama y cada PR se **verifican solos** en GitHub; al **fusionar a `main`**, si todo pasa, la versión se **publica sola en el servidor** (con respaldo de la base, migraciones, verificación y vuelta atrás automática si algo falla).

```
rama / PR ──► GitHub Actions: tipos + estilo + migraciones + pruebas + compilación ──► ✓ / ✗
                                   │
        fusionar a main ───────────┴─► (aprobación de una persona, opcional) ─► SSH al servidor
                                          1. sube el código (sin dar acceso del servidor a GitHub)
                                          2. npm ci
                                          3. respaldo de la base (pg_dump)
                                          4. prisma migrate deploy
                                          5. npm run build
                                          6. cambia el enlace `current` y recarga PM2
                                          7. verifica /api/health ── si no responde: vuelve a la versión anterior
```

Las ramas de trabajo (`claude/*`, etc.) **nunca tocan producción**: solo `main` publica.

## 1. Preparar el servidor (una sola vez)

Se asume Linux (Ubuntu/Debian) con acceso `sudo`. Adaptá lo que ya tengas instalado.

```bash
# Usuario de despliegue y carpetas
sudo adduser --disabled-password --gecos "" deploy
sudo mkdir -p /srv/fullservice/{shared/backups,releases}
sudo chown -R deploy:deploy /srv/fullservice

# Node 22, PM2, cliente de PostgreSQL (pg_dump: misma versión mayor que el servidor de la base) y nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
sudo npm i -g pm2
sudo apt-get install -y postgresql-client nginx certbot python3-certbot-nginx
# Si el servidor tiene poca memoria (< 2 GB) conviene agregar swap: la compilación de Next.js lo necesita.
```

**Variables de producción:** crear `/srv/fullservice/shared/.env` (propietario `deploy`, permisos `600`) con los valores de `.env.example`:
`DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL`, `BLOB_READ_WRITE_TOKEN`, `RESEND_*`, `ADMIN_*`, las claves de IA y las de avisos push (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; se generan una vez con `npm run push:keys` y **no se cambian después**). Este archivo vive solo en el servidor.

**PM2 al reiniciar el servidor:** como `deploy`, `pm2 startup` (ejecutar el comando que muestra con `sudo`) y luego `pm2 save`.

**nginx + https** (la cámara, el GPS y los avisos push exigen https). Ejemplo de sitio en `/etc/nginx/sites-available/fullservice`:

```nginx
server {
    server_name tudominio.com.py www.tudominio.com.py;
    client_max_body_size 6m;                      # fotos y documentos de hasta 4 MB
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Activarlo (`ln -s` en `sites-enabled`), `sudo nginx -t && sudo systemctl reload nginx` y `sudo certbot --nginx -d tudominio.com.py -d www.tudominio.com.py`.

**Clave SSH para GitHub** (en tu computadora, no en el servidor):

```bash
ssh-keygen -t ed25519 -f deploy_fullservice -C "github-actions" -N ""
# La parte pública (deploy_fullservice.pub) va en /home/deploy/.ssh/authorized_keys del servidor.
# La parte privada (deploy_fullservice) va a GitHub como secreto (paso 2). Después borrá ambos archivos locales.
ssh-keyscan -p 22 IP_DEL_SERVIDOR      # su salida es el secreto DEPLOY_KNOWN_HOSTS (verificá la huella con tu proveedor)
```

## 2. Configurar GitHub (una sola vez)

En el repositorio: **Settings → Secrets and variables → Actions**

| Tipo | Nombre | Valor |
|---|---|---|
| Secret | `DEPLOY_HOST` | IP o dominio del servidor |
| Secret | `DEPLOY_USER` | `deploy` |
| Secret | `DEPLOY_SSH_KEY` | contenido completo de la clave **privada** |
| Secret | `DEPLOY_KNOWN_HOSTS` | salida de `ssh-keyscan` |
| Variable | `DEPLOY_PATH` | `/srv/fullservice` (opcional, es el valor por defecto) |
| Variable | `DEPLOY_PORT` | `22` (opcional) |

Recomendado:
- **Settings → Environments → New environment → `production`** y marcar **Required reviewers** con quien deba aprobar cada publicación: el flujo se detiene hasta que esa persona toque *Approve*.
- **Settings → Branches → regla para `main`**: exigir PR y que pase el chequeo **Verificar** antes de fusionar. Así nada llega a producción sin pasar las pruebas.

## 3. Primer despliegue (hay 14 migraciones nuevas: 16 a 29)

Las migraciones solo **crean tablas y agregan columnas** (no borran ni reescriben datos), y se comprobó que, aplicadas sobre el esquema de `main`, dejan la base idéntica a `schema.prisma` (`scripts/verificar-migraciones.sh`, también corre en cada CI). Aun así, antes de la primera vez:

1. **Respaldo manual** de la base de producción (en Neon: crear una *branch* o `pg_dump`).
2. **Probar en una copia** (en Neon: una *branch* de la base real):
   ```bash
   export DATABASE_URL="postgresql://…copia…" DIRECT_URL="postgresql://…copia…"
   npx prisma migrate status        # debe listar 16_… a 29_… como pendientes
   npx prisma migrate deploy        # las aplica
   npx prisma migrate diff --from-url "$DIRECT_URL" --to-schema-datamodel prisma/schema.prisma --exit-code && echo "coincide"
   ```
3. Cargar los secretos de GitHub y `shared/.env` (pasos 1 y 2).
4. **Fusionar el PR a `main`**, aprobar la publicación y mirar el log en la pestaña *Actions*.
5. Seguir los pasos de puesta en marcha de [`MARCACION-DEPLOY.md`](MARCACION-DEPLOY.md) (sitios, parámetros, funcionarios, encargado de cada depósito, claves de push).

El despliegue también guarda un respaldo en `/srv/fullservice/shared/backups/` **antes de cada migración** (se conservan los 10 últimos).

## 4. Uso diario

1. Trabajar en una rama y abrir un PR a `main`.
2. Esperar el chequeo **Verificar** en verde.
3. Fusionar → (aprobar la publicación, si configuraste revisores) → en unos minutos está en producción.
4. Para publicar `main` de nuevo sin cambios: *Actions → CI/CD → Run workflow*.

Ver el estado del servidor: `https://tudominio.com.py/api/health` devuelve `{"ok":true,"version":"<código de la versión>"}` si la app responde y llega a la base.

## 5. Si algo sale mal

- **La versión nueva no responde:** el despliegue vuelve **solo** a la anterior y termina en rojo en GitHub. No hay que hacer nada urgente; revisar el log.
- **Volver a una versión anterior a mano** (por un error que no se detectó al publicar), en el servidor como `deploy`:
  ```bash
  /srv/fullservice/current/scripts/rollback.sh            # a la versión inmediatamente anterior
  /srv/fullservice/current/scripts/rollback.sh <versión>  # a una versión elegida (carpetas de /srv/fullservice/releases)
  ```
  No recompila: cambia el enlace y recarga PM2.
- **La base no se revierte sola.** Las migraciones de este proyecto son aditivas, así que el código anterior sigue funcionando con las tablas nuevas. Solo si hiciera falta recuperar datos: `gunzip -c /srv/fullservice/shared/backups/<archivo>.sql.gz | psql "<url>"` (idealmente sobre una copia, no sobre la base viva).
- **Si falla una migración a la mitad:** el despliegue se corta antes de publicar, la versión actual sigue sirviendo y queda el respaldo. Revisar el log, corregir con una migración nueva y volver a publicar.
- Logs de la aplicación: `pm2 logs fullservice`. Reiniciar: `pm2 reload fullservice`.

## 6. Qué verifica el chequeo "Verificar"

Tipos (TypeScript), ESLint (la compilación de Next.js falla con errores de ESLint), que las migraciones 16+ apliquen sobre el esquema de `main` y reproduzcan `schema.prisma`, las pruebas (`test:rrhh`, `test:ia`, `test:push`) contra un PostgreSQL real y la compilación completa.
Cuando se agregue una migración nueva, el chequeo la incluye sola. El esquema base de comparación está en `prisma/baseline/main-15.prisma` (no se modifica).

## 7. Supuestos y límites

- Se usa **PM2** como administrador de procesos. Si el servidor usa systemd o Docker, hay que adaptar solo `scripts/deploy.sh` (pasos de publicar y verificar).
- La compilación se hace **en el servidor** (necesita ~1–2 GB de memoria libre). Una alternativa futura es compilar en GitHub y subir el resultado.
- Hay **un solo entorno** (producción): no existe un entorno de prueba aparte (*staging*). Si lo querés, se agrega con otra carpeta, otro puerto y otra base.
- El push, la cámara y el GPS requieren https; el certificado se renueva solo con certbot.
- Esto **no despliega a Vercel**: `vercel.json` y `npm run vercel-build` siguen en el repositorio pero no se usan en el servidor propio.
- El flujo se validó aquí con simulaciones (los scripts con comandos simulados, el YAML y las migraciones en una base real), pero **la primera ejecución real en GitHub y en el servidor es la prueba definitiva**.
