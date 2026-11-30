import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody } from '@/lib/schemas';
import { PersonaSchema } from '@/lib/tercerizados';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const a = await requireRole('canManageUsers');
  if (a instanceof NextResponse) return a;
  const p = await parseBody(request, PersonaSchema.partial().extend({ activo: z.boolean().optional() }));
  if (p.error) return p.error;
  const cur = await prisma.personalTercerizado.findUnique({ where: { id: params.id } });
  if (!cur) return NextResponse.json({ error: 'Persona no encontrada' }, { status: 404 });
  const { documento, ...resto } = p.data;
  const doc = documento === undefined ? undefined : (documento?.trim() || null);
  if (doc && await prisma.personalTercerizado.findFirst({ where: { userId: cur.userId, documento: doc, id: { not: cur.id } } })) return NextResponse.json({ error: 'Ya hay una persona con ese documento en esta empresa' }, { status: 409 });
  const r = await prisma.personalTercerizado.update({ where: { id: cur.id }, data: { ...resto, ...(doc !== undefined && { documento: doc }) } });
  return NextResponse.json(r);
}

/** Se elimina de la nómina; los días ya registrados conservan el nombre (se guarda una copia en cada jornada). */
export async function DELETE(_r: NextRequest, { params }: { params: { id: string } }) {
  const a = await requireRole('canManageUsers');
  if (a instanceof NextResponse) return a;
  const r = await prisma.personalTercerizado.deleteMany({ where: { id: params.id } });
  if (!r.count) return NextResponse.json({ error: 'Persona no encontrada' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
