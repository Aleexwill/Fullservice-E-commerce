export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hoy, toAsistentes } from '@/lib/marcacion/server';
import { diasEntre, hhmm, minutosLocal } from '@/lib/marcacion/reglas';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Empresas tercerizadas por día: dónde estuvieron, a qué hora, cuántas personas (con nombres) y el estado de la foto de equipo. */
export async function GET(request: NextRequest) {
  const a = await requireRole('canViewReports');
  if (a instanceof NextResponse) return a;
  const q = new URL(request.url).searchParams;
  const h = hoy();
  const desde = q.get('desde') ?? `${h.slice(0, 7)}-01`;
  const hasta = q.get('hasta') ?? h;
  if (!FECHA.test(desde) || !FECHA.test(hasta) || hasta < desde) return NextResponse.json({ error: 'Rango de fechas inválido' }, { status: 400 });
  if (diasEntre(desde, hasta).length > 93) return NextResponse.json({ error: 'El rango no puede superar 93 días' }, { status: 400 });
  const empresa = q.get('empresa');
  try {
    const [jornadas, empresas] = await Promise.all([
      prisma.jornada.findMany({
        where: { esTercerizado: true, fecha: { gte: desde, lte: hasta }, ...(empresa ? { userKey: empresa } : {}) },
        include: { marcas: { orderBy: { createdAt: 'asc' } }, epps: { orderBy: { createdAt: 'desc' }, take: 1 } },
        orderBy: [{ fecha: 'desc' }, { userName: 'asc' }],
      }),
      prisma.user.findMany({ where: { esTercerizado: true }, select: { id: true, name: true, isActive: true }, orderBy: { name: 'asc' } }),
    ]);
    const filas = jornadas.map(j => {
      const llegada = j.marcas.find(m => m.tipo === 'LLEGADA_LUGAR');
      const salida = j.marcas.find(m => m.tipo === 'SALIDA_LUGAR');
      const personas = toAsistentes(j.asistentes);
      const lm = llegada ? minutosLocal(llegada.createdAt) : null, sm = salida ? minutosLocal(salida.createdAt) : null;
      return {
        fecha: j.fecha, empresaId: j.userKey, empresa: j.userName, sitio: j.sitioNombre, otRef: j.otRef,
        llegada: lm !== null ? hhmm(lm) : '', salida: sm !== null ? hhmm(sm) : '',
        permanenciaMin: lm !== null && sm !== null && sm >= lm ? sm - lm : null,
        fueraDeRango: !!llegada?.fueraDeRango,
        cantidad: personas.length, personas,
        equipo: j.epps[0]?.estado ?? 'SIN_FOTO', estado: j.estado,
      };
    });
    return NextResponse.json({ desde, hasta, filas, empresas: empresas.map(e => ({ id: e.id, nombre: e.name })), totalPersonasDia: filas.reduce((s, f) => s + f.cantidad, 0) });
  } catch (e) {
    console.error('GET /api/marcacion/reportes/tercerizados:', e);
    return NextResponse.json({ error: 'Error al generar el reporte' }, { status: 500 });
  }
}
