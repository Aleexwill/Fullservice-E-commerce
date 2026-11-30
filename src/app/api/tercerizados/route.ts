import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseBody } from '@/lib/schemas';
import { PersonaSchema } from '@/lib/tercerizados';

export const dynamic = 'force-dynamic';

/** Nómina de una empresa tercerizada. ?userId=<empresa> (administración de usuarios). */
export async function GET(request: NextRequest) {
  const a = await requireRole('canManageUsers');
  if (a instanceof NextResponse) return a;
  const userId = new URL(request.url).searchParams.get('userId');
  if (!userId) return NextResponse.json({ error: 'Falta la empresa' }, { status: 400 });
  const filas = await prisma.personalTercerizado.findMany({ where: { userId }, orderBy: [{ activo: 'desc' }, { nombre: 'asc' }] });
  return NextResponse.json(filas);
}

export async function POST(request: NextRequest) {
  const a = await requireRole('canManageUsers');
  if (a instanceof NextResponse) return a;
  const p = await parseBody(request, PersonaSchema.extend({ userId: z.string().min(1).max(60) }));
  if (p.error) return p.error;
  const emp = await prisma.user.findUnique({ where: { id: p.data.userId }, select: { esTercerizado: true } });
  if (!emp?.esTercerizado) return NextResponse.json({ error: 'El usuario no está marcado como tercerizado' }, { status: 400 });
  const doc = p.data.documento?.trim() || null;
  if (doc && await prisma.personalTercerizado.findFirst({ where: { userId: p.data.userId, documento: doc } })) return NextResponse.json({ error: 'Ya hay una persona con ese documento en esta empresa' }, { status: 409 });
  const r = await prisma.personalTercerizado.create({ data: { userId: p.data.userId, nombre: p.data.nombre, documento: doc, telefono: p.data.telefono ?? '', creadoPor: a.displayName ?? a.username } });
  return NextResponse.json(r, { status: 201 });
}
