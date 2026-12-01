import { prisma } from '@/lib/prisma';
import { can, ROLE_PERMISSIONS } from '@/lib/roles';
import type { Role } from '@/lib/roles';

/** Encargados = quienes aprueban (permiso canAprobarPresupuestos): la misma regla que ya usa la aprobación de equipo. */
async function permisoDeRolesPersonalizados(): Promise<Map<string, boolean>> {
  const rs = await prisma.customRole.findMany({ select: { name: true, permissions: true } });
  return new Map(rs.map(r => [r.name, (r.permissions as Record<string, boolean> | null)?.canAprobarPresupuestos === true]));
}

export async function idsEncargados(): Promise<string[]> {
  const [users, custom] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true, esTercerizado: false }, select: { id: true, role: true } }),
    permisoDeRolesPersonalizados(),
  ]);
  return users.filter(u => (u.role in ROLE_PERMISSIONS ? can(u.role as Role, 'canAprobarPresupuestos') : custom.get(u.role) === true)).map(u => u.id);
}

export async function esEncargado(userId: string): Promise<boolean> {
  const u = await prisma.user.findFirst({ where: { id: userId, isActive: true, esTercerizado: false }, select: { role: true } });
  if (!u) return false;
  if (u.role in ROLE_PERMISSIONS) return can(u.role as Role, 'canAprobarPresupuestos');
  return (await permisoDeRolesPersonalizados()).get(u.role) === true;
}
