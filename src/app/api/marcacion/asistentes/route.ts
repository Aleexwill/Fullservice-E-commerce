import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hoy, userKeyOf, esTercerizadoUser, validarAsistentes, JORNADA_INCLUDE, toJornada } from '@/lib/marcacion/server';

/** La empresa tercerizada corrige quiénes están presentes hoy (por ejemplo, alguien que llegó después). Solo mientras la jornada está abierta. */
export async function POST(request: NextRequest) {
  const session = await requireAuth();
  if (session instanceof NextResponse) return session;
  const userKey = userKeyOf(session);
  if (!(await esTercerizadoUser(userKey))) return NextResponse.json({ error: 'Solo para empresas tercerizadas' }, { status: 403 });
  try {
    const body = await request.json().catch(() => ({}));
    const j = await prisma.jornada.findUnique({ where: { userKey_fecha: { userKey, fecha: hoy() } } });
    if (!j || j.estado === 'CERRADA') return NextResponse.json({ error: 'No hay una jornada abierta' }, { status: 409 });
    const asistentes = await validarAsistentes(userKey, body?.ids);
    if (typeof asistentes === 'string') return NextResponse.json({ error: asistentes }, { status: 400 });
    await prisma.jornada.update({ where: { id: j.id }, data: { asistentes: asistentes as unknown as object[] } });
    const saved = await prisma.jornada.findUniqueOrThrow({ where: { id: j.id }, include: JORNADA_INCLUDE });
    return NextResponse.json({ ok: true, jornada: toJornada(saved) });
  } catch (e) {
    console.error('POST /api/marcacion/asistentes:', e);
    return NextResponse.json({ error: 'No se pudo guardar el listado' }, { status: 500 });
  }
}
