// Notificaciones push (Web Push). Si faltan las claves VAPID, el envío se omite sin romper nada: la campana sigue funcionando.
import type * as WebPush from 'web-push';
import { prisma } from '@/lib/prisma';

export interface PushPayload { title: string; body: string; url: string; tag?: string }
export interface SubPush { endpoint: string; keys: { p256dh: string; auth: string } }
export type Sender = (sub: SubPush, payload: string) => Promise<unknown>;

export const pushConfigurado = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
export const clavePublicaPush = () => process.env.VAPID_PUBLIC_KEY ?? '';

/** Solo se aceptan los servicios push de los navegadores: el servidor envía a la dirección guardada, así que no puede ser cualquier URL. */
export const ENDPOINT_PERMITIDO = /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|[\w-]+\.push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com|[\w.-]*push\.apple\.com)\/[\w\-./~%+=:?&@]+$/;

let wp: typeof WebPush | null = null;
const senderReal: Sender = async (sub, payload) => {
  if (!wp) {
    const m = (await import('web-push')) as typeof WebPush & { default?: typeof WebPush };
    wp = m.default ?? m; // según el empaquetado, el módulo CommonJS llega como `default` o como el propio objeto
    wp.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@fullservice.com.py', process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  }
  return wp.sendNotification(sub, payload, { TTL: 3600, urgency: 'high', timeout: 5000 });
};

/** Envía el aviso a todos los teléfonos suscritos de esas personas. Las suscripciones vencidas (404/410) se eliminan solas. */
export async function enviarPush(userIds: string[], payload: PushPayload, sender?: Sender): Promise<{ enviados: number; eliminadas: number; fallidas: number }> {
  const res = { enviados: 0, eliminadas: 0, fallidas: 0 };
  if (!sender && !pushConfigurado()) return res;
  if (userIds.length === 0) return res;
  const subs = await prisma.pushSuscripcion.findMany({ where: { userId: { in: userIds } } });
  const cuerpo = JSON.stringify(payload);
  await Promise.all(subs.map(async s => {
    try {
      await (sender ?? senderReal)({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, cuerpo);
      res.enviados++;
    } catch (e) {
      const code = (e as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) { await prisma.pushSuscripcion.deleteMany({ where: { id: s.id } }); res.eliminadas++; }
      else { res.fallidas++; console.error('push:', code ?? (e as Error)?.message); }
    }
  }));
  return res;
}
