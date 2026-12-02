// Configuración de PM2. `cwd` apunta a la carpeta `current` (enlace a la versión publicada): al cambiar el enlace y recargar, arranca la versión nueva.
// Variable DEPLOY_BASE: carpeta base del servidor (por defecto /srv/fullservice).
const base = process.env.DEPLOY_BASE || '/srv/fullservice';
module.exports = {
  apps: [{
    name: 'fullservice',
    cwd: `${base}/current`,
    script: 'node_modules/next/dist/bin/next',
    args: `start -p ${process.env.PORT || 3000}`,
    exec_mode: 'fork',
    instances: 1,
    max_memory_restart: '1G',
    kill_timeout: 8000,
    env: { NODE_ENV: 'production', APP_VERSION: process.env.APP_VERSION || '' },
  }],
};
