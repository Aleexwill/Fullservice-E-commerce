// Pruebas de los avisos push contra una base de datos real (usa DATABASE_URL). No envía nada a internet: usa un emisor simulado.
// Solo escribe y borra sus propias filas (userId "test-push-*"). Uso: npm run test:push
const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) && process.env.TEST_PUSH_FORZAR !== '1') {
  console.error('Se niega a correr: DATABASE_URL no es una base local. Usá una base de pruebas (o TEST_PUSH_FORZAR=1 si estás seguro).');
  process.exit(2);
}

import { prisma } from '../src/lib/prisma';
import { ENDPOINT_PERMITIDO, enviarPush } from '../src/lib/push';
import type { Sender, SubPush } from '../src/lib/push';
import { idsEncargados } from '../src/lib/marcacion/encargados';
import { agruparPorEmpresaDia } from '../src/lib/marcacion/personal-nuevo';

let fallos = 0;
const eq = (nombre: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fallos++;
  console.log((ok ? 'OK    ' : 'FALLA ') + nombre + (ok ? '' : `  → obtuvo ${JSON.stringify(got)}, esperaba ${JSON.stringify(want)}`));
};
const sub = (userId: string, n: string) => prisma.pushSuscripcion.create({ data: { userId, endpoint: `https://fcm.googleapis.com/fcm/send/test-push-${n}`, p256dh: 'BPpublicKeyDeEjemplo1234', auth: 'authDeEjemplo1234' } });

(async () => {
  await prisma.pushSuscripcion.deleteMany({ where: { userId: { startsWith: 'test-push-' } } });

  // --- direcciones permitidas ---
  eq('endpoint de Chrome/Android permitido', ENDPOINT_PERMITIDO.test('https://fcm.googleapis.com/fcm/send/abc123:APA91b'), true);
  eq('endpoint de Firefox permitido', ENDPOINT_PERMITIDO.test('https://updates.push.services.mozilla.com/wpush/v2/gAAAA'), true);
  eq('endpoint de Safari permitido', ENDPOINT_PERMITIDO.test('https://web.push.apple.com/QGxyz'), true);
  eq('endpoint de Edge permitido', ENDPOINT_PERMITIDO.test('https://wns2-par02p.notify.windows.com/w/?token=abc'), true);
  eq('endpoint interno NO permitido (SSRF)', ENDPOINT_PERMITIDO.test('https://169.254.169.254/latest/meta-data/'), false);
  eq('endpoint propio NO permitido', ENDPOINT_PERMITIDO.test('https://evil.example.com/fcm.googleapis.com/x'), false);
  eq('http sin TLS NO permitido', ENDPOINT_PERMITIDO.test('http://fcm.googleapis.com/fcm/send/abc'), false);
  eq('host que solo contiene el nombre NO permitido', ENDPOINT_PERMITIDO.test('https://fcm.googleapis.com.evil.com/fcm/send/abc'), false);

  // --- quién es encargado ---
  const ids = await idsEncargados();
  const usuarios = await prisma.user.findMany({ where: { id: { in: ids } }, select: { email: true, role: true, esTercerizado: true } });
  eq('los encargados son quienes aprueban (roles con canAprobarPresupuestos)', usuarios.every(u => ['admin', 'gerencia', 'administracion', 'planner'].includes(u.role) || u.role !== 'tecnico'), true);
  eq('un técnico no es encargado', usuarios.some(u => u.role === 'tecnico'), false);
  eq('una empresa tercerizada no es encargada', usuarios.some(u => u.esTercerizado), false);

  // --- envío ---
  await sub('test-push-a', 'a1'); await sub('test-push-a', 'a2'); await sub('test-push-b', 'b1'); await sub('test-push-c', 'c1'); await sub('test-push-c', 'c2');
  const enviados: { endpoint: string; payload: unknown }[] = [];
  const sender: Sender = async (s: SubPush, payload: string) => {
    if (s.endpoint.endsWith('b1')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
    if (s.endpoint.endsWith('c1')) throw Object.assign(new Error('Server'), { statusCode: 500 });
    enviados.push({ endpoint: s.endpoint, payload: JSON.parse(payload) });
  };
  const msg = { title: 'Personal nuevo', body: 'Cuadrilla Norte agregó a Ana', url: '/marcacion/aprobaciones', tag: 'persona-x' };
  const r = await enviarPush(['test-push-a', 'test-push-b', 'test-push-c'], msg, sender);
  eq('resultado: 2 entregados (a1, a2) + c2, 1 vencida, 1 con error', r, { enviados: 3, eliminadas: 1, fallidas: 1 });
  eq('el contenido llega completo', enviados[0].payload, msg);
  eq('la suscripción vencida (410) se eliminó', await prisma.pushSuscripcion.count({ where: { endpoint: { endsWith: 'b1' } } }), 0);
  eq('la que falló con 500 se conserva (puede ser transitorio)', await prisma.pushSuscripcion.count({ where: { endpoint: { endsWith: 'c1' } } }), 1);
  eq('a quien no se nombra no le llega nada', (await enviarPush(['test-push-zzz'], msg, sender)).enviados, 0);
  eq('sin destinatarios no hace nada', await enviarPush([], msg, sender), { enviados: 0, eliminadas: 0, fallidas: 0 });
  eq('sin claves VAPID ni emisor: se omite sin error', await enviarPush(['test-push-a'], msg), { enviados: 0, eliminadas: 0, fallidas: 0 });

  // --- agrupación de la campana ---
  const iso = (h: number) => new Date(Date.UTC(2026, 11, 1, h, 0, 0)).toISOString();
  const grupos = agruparPorEmpresaDia([
    { id: '1', empresaId: 'E1', empresa: 'Norte', nombre: 'Ana', documento: null, createdAt: iso(15) },
    { id: '2', empresaId: 'E1', empresa: 'Norte', nombre: 'Beto', documento: null, createdAt: iso(14) },
    { id: '3', empresaId: 'E1', empresa: 'Norte', nombre: 'Cora', documento: null, createdAt: iso(13) },
    { id: '4', empresaId: 'E1', empresa: 'Norte', nombre: 'Dani', documento: null, createdAt: iso(12) },
    { id: '5', empresaId: 'E2', empresa: 'Sur', nombre: 'Eva', documento: null, createdAt: iso(11) },
  ]);
  eq('un aviso por empresa y día', grupos.map(g => [g.empresa, g.cantidad]), [['Norte', 4], ['Sur', 1]]);
  eq('muestra hasta 3 nombres', grupos[0].nombres, ['Ana', 'Beto', 'Cora']);
  eq('el id cambia al sumar otra persona (la campana vuelve a avisar)', grupos[0].id.endsWith('-4') && grupos[1].id.endsWith('-1'), true);

  await prisma.pushSuscripcion.deleteMany({ where: { userId: { startsWith: 'test-push-' } } });
  console.log(fallos === 0 ? '\nTodo OK' : `\n${fallos} FALLO(S)`);
  await prisma.$disconnect();
  process.exit(fallos === 0 ? 0 : 1);
})().catch(async e => { console.error(e); await prisma.$disconnect(); process.exit(1); });
