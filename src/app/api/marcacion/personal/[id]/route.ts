import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody } from '@/lib/schemas';
import { PersonaSchema } from '@/lib/tercerizados';
import { esTercerizadoUser, userKeyOf } from '@/lib/marcacion/server';

/** La empresa corrige o desactiva a una persona de su nómina. No se elimina: el historial de jornadas conserva sus nombres. */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const s = await requireAuth();
  if (s instanceof NextResponse) return s;
  const userKey = userKeyOf(s);
  if (!(await esTercerizadoUser(userKey))) return NextResponse.json({ error: 'Solo para empresas tercerizadas' }, { status: 403 });
  const p = await parseBody(request, PersonaSchema.partial().extend({ activo: z.boolean().optional() }));
  if (p.error) return p.error;
  const cur = await prisma.personalTercerizado.findFirst({ where: { id: params.id, userId: userKey } }); // solo las suyas
  if (!cur) return NextResponse.json({ error: 'Persona no encontrada' }, { status: 404 });
  const { documento, ...resto } = p.data;
  const doc = documento === undefined ? undefined : (documento?.trim() || null);
  if (doc && await prisma.personalTercerizado.findFirst({ where: { userId: userKey, documento: doc, id: { not: cur.id } } })) return NextResponse.json({ error: 'Ya tenés una persona con ese documento' }, { status: 409 });
  const r = await prisma.personalTercerizado.update({ where: { id: cur.id }, data: { ...resto, ...(doc !== undefined && { documento: doc }) } });
  return NextResponse.json({ id: r.id, nombre: r.nombre, documento: r.documento, telefono: r.telefono, activo: r.activo, creadoPor: r.creadoPor });
}
