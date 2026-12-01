import { prisma } from '@/lib/prisma';

export interface PersonaNueva { id: string; empresaId: string; empresa: string; nombre: string; documento: string | null; createdAt: string }
export interface GrupoPersonasNuevas { id: string; empresa: string; cantidad: number; nombres: string[]; createdAt: string }

/** Personas que las propias empresas tercerizadas agregaron a su nómina en los últimos días. */
export async function personasNuevas(dias = 7): Promise<PersonaNueva[]> {
  const filas = await prisma.personalTercerizado.findMany({ where: { cargadaPorEmpresa: true, createdAt: { gte: new Date(Date.now() - dias * 86_400_000) } }, orderBy: { createdAt: 'desc' }, take: 200 });
  if (filas.length === 0) return [];
  const empresas = await prisma.user.findMany({ where: { id: { in: [...new Set(filas.map(f => f.userId))] } }, select: { id: true, name: true } });
  const nombre = new Map(empresas.map(e => [e.id, e.name]));
  return filas.map(f => ({ id: f.id, empresaId: f.userId, empresa: nombre.get(f.userId) ?? 'Empresa', nombre: f.nombre, documento: f.documento, createdAt: f.createdAt.toISOString() }));
}

const dia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion' }).format(new Date(iso));

/** Un aviso por empresa y día ("Cuadrilla Norte agregó 3 personas"), no uno por persona. */
export function agruparPorEmpresaDia(filas: PersonaNueva[]): GrupoPersonasNuevas[] {
  const g = new Map<string, GrupoPersonasNuevas>();
  for (const f of filas) {
    const k = `${f.empresaId}|${dia(f.createdAt)}`;
    const x = g.get(k) ?? { id: `personas-${f.empresaId}-${dia(f.createdAt)}`, empresa: f.empresa, cantidad: 0, nombres: [], createdAt: f.createdAt };
    x.cantidad++; if (x.nombres.length < 3) x.nombres.push(f.nombre);
    if (f.createdAt > x.createdAt) x.createdAt = f.createdAt;
    g.set(k, x);
  }
  // El id incluye la cantidad: si la empresa agrega a otra persona el mismo día, la campana lo vuelve a mostrar aunque se haya descartado el anterior
  for (const x of g.values()) x.id = `${x.id}-${x.cantidad}`;
  return [...g.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
