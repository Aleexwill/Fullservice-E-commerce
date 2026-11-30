import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/auth';
import { can } from '@/lib/roles';
import { parseBody, CreateUserSchema } from '@/lib/schemas';

async function requireAdmin(request: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token).catch(() => null);
  if (!session || !can(session.role, 'canManageUsers')) return null;
  return session;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });

  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, name: true, role: true, isActive: true, esTercerizado: true, mustChangePassword: true, createdAt: true },
    });
    const cuentas = await prisma.personalTercerizado.groupBy({ by: ['userId'], where: { activo: true }, _count: { _all: true } });
    const n = new Map(cuentas.map(c => [c.userId, c._count._all]));
    return NextResponse.json({ users: users.map(u => ({ ...u, personalCount: n.get(u.id) ?? 0 })) });
  } catch (error) {
    console.error('Error GET /api/usuarios:', error);
    const msg = error instanceof Error ? error.message : 'Error desconocido';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });

  const parsed = await parseBody(request, CreateUserSchema);
  if (parsed.error) return parsed.error;
  const { email, name, role, password, esTercerizado } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) return NextResponse.json({ error: 'Ya existe un usuario con ese email' }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email: email.toLowerCase(), name, role, passwordHash, mustChangePassword: true, esTercerizado: esTercerizado === true },
    select: { id: true, email: true, name: true, role: true, isActive: true, esTercerizado: true, mustChangePassword: true, createdAt: true },
  });

  return NextResponse.json({ user }, { status: 201 });
}
