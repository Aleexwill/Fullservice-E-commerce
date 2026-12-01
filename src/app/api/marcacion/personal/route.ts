export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody } from '@/lib/schemas';
import { rateLimit } from '@/lib/rate-limit';
import { PersonaSchema } from '@/lib/tercerizados';
import { esTercerizadoUser, userKeyOf, userNameOf } from '@/lib/marcacion/server';
import { idsEncargados } from '@/lib/marcacion/encargados';
import { enviarPush } from '@/lib/push';

/** La empresa tercerizada (o su encargado, con el mismo usuario) ve toda su nómina, también las personas inactivas. */
export async function GET() {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const userKey = userKeyOf(s);
  if (!(await esTercerizadoUser(userKey))) return NextResponse.json({ error: 'Solo para empresas tercerizadas' }, { status: 403 });
  const filas = await prisma.personalTercerizado.findMany({ where: { userId: userKey }, orderBy: [{ activo: 'desc' }, { nombre: 'asc' }] });
  return NextResponse.json(filas.map(f => ({ id: f.id, nombre: f.nombre, documento: f.documento, telefono: f.telefono, activo: f.activo, creadoPor: f.creadoPor })));
}

/** La empresa agrega personas a su propio personal. */
export async function POST(request: NextRequest) {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const userKey = userKeyOf(s);
  if (!(await esTercerizadoUser(userKey))) return NextResponse.json({ error: 'Solo para empresas tercerizadas' }, { status: 403 });
  if (!rateLimit(`personal:${userKey}`, 60, 3_600_000).allowed) return NextResponse.json({ error: 'Cargaste muchas personas en poco tiempo. Probá más tarde.' }, { status: 429 });
  const p = await parseBody(request, PersonaSchema);
  if (p.error) return p.error;
  const doc = p.data.documento?.trim() || null;
  if (doc && await prisma.personalTercerizado.findFirst({ where: { userId: userKey, documento: doc } })) return NextResponse.json({ error: 'Ya tenés una persona con ese documento' }, { status: 409 });
  const r = await prisma.personalTercerizado.create({ data: { userId: userKey, nombre: p.data.nombre, documento: doc, telefono: p.data.telefono ?? '', creadoPor: userNameOf(s), cargadaPorEmpresa: true } });
  await avisarEncargados(userKey, userNameOf(s), r.id, r.nombre);
  return NextResponse.json({ id: r.id, nombre: r.nombre, documento: r.documento, telefono: r.telefono, activo: r.activo, creadoPor: r.creadoPor }, { status: 201 });
}

/** Aviso push a los encargados. Si la empresa carga varias personas seguidas, solo la primera dispara el push (la campana las agrupa). */
async function avisarEncargados(empresaId: string, empresa: string, personaId: string, nombre: string) {
  try {
    const seguidas = await prisma.personalTercerizado.count({ where: { userId: empresaId, cargadaPorEmpresa: true, id: { not: personaId }, createdAt: { gte: new Date(Date.now() - 120_000) } } });
    if (seguidas > 0) return;
    await enviarPush(await idsEncargados(), { title: 'Personal nuevo de una empresa', body: `${empresa} agregó a ${nombre}`, url: '/marcacion/aprobaciones', tag: `persona-${empresaId}` });
  } catch (e) { console.error('avisar encargados:', e); }
}
