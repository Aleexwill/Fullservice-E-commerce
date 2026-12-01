export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody } from '@/lib/schemas';
import { rateLimit } from '@/lib/rate-limit';
import { clavePublicaPush, ENDPOINT_PERMITIDO, pushConfigurado } from '@/lib/push';
import { esEncargado } from '@/lib/marcacion/encargados';
import { userKeyOf } from '@/lib/marcacion/server';

const b64url = z.string().min(8).max(200).regex(/^[A-Za-z0-9_\-+/=]+$/);
const SubSchema = z.object({ endpoint: z.string().max(600).regex(ENDPOINT_PERMITIDO, 'Servicio de notificaciones no permitido'), keys: z.object({ p256dh: b64url, auth: b64url }) });

/** Estado de los avisos push: si el servidor los tiene configurados y si este usuario puede recibirlos. */
export async function GET(request: NextRequest) {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const userKey = userKeyOf(s);
  const endpoint = new URL(request.url).searchParams.get('endpoint');
  const [puede, suscripto] = await Promise.all([
    esEncargado(userKey),
    endpoint ? prisma.pushSuscripcion.findFirst({ where: { endpoint, userId: userKey }, select: { id: true } }) : null,
  ]);
  return NextResponse.json({ configurado: pushConfigurado(), publicKey: pushConfigurado() ? clavePublicaPush() : '', puedeRecibir: puede, suscripto: !!suscripto });
}

/** Un encargado activa los avisos en este teléfono. */
export async function POST(request: NextRequest) {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const userKey = userKeyOf(s);
  if (!rateLimit(`push:${userKey}`, 20, 3_600_000).allowed) return NextResponse.json({ error: 'Demasiados intentos' }, { status: 429 });
  if (!pushConfigurado()) return NextResponse.json({ error: 'Los avisos push no están configurados en el servidor' }, { status: 503 });
  if (!(await esEncargado(userKey))) return NextResponse.json({ error: 'Solo los encargados reciben estos avisos' }, { status: 403 });
  const p = await parseBody(request, SubSchema);
  if (p.error) return p.error;
  const ua = (request.headers.get('user-agent') ?? '').slice(0, 200);
  await prisma.pushSuscripcion.upsert({
    where: { endpoint: p.data.endpoint },
    create: { userId: userKey, endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth, userAgent: ua },
    update: { userId: userKey, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth, userAgent: ua },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Desactiva los avisos en este teléfono. */
export async function DELETE(request: NextRequest) {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const p = await parseBody(request, z.object({ endpoint: z.string().max(600) }));
  if (p.error) return p.error;
  await prisma.pushSuscripcion.deleteMany({ where: { endpoint: p.data.endpoint, userId: userKeyOf(s) } });
  return NextResponse.json({ ok: true });
}
