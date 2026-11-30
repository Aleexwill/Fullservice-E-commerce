/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useState } from 'react';
import { MarcacionHeader } from '@/components/marcacion/header';
import { GestionPersonal } from '@/components/marcacion/gestion-personal';
import { api, comprimirImagen, hora, obtenerPosicion } from '@/lib/marcacion/client';
import { EPP_ITEMS, ESTADO_LABEL, formatDist } from '@/lib/marcacion/shared';
import type { EppMap, EstadoResponse, JornadaDTO, PersonaTercDTO } from '@/lib/marcacion/shared';

/** Jornada de una empresa tercerizada: llegada al lugar con las personas presentes y foto del grupo (aprueba el encargado) y salida. */
export function JornadaTercerizada({ data, recargar }: { data: EstadoResponse; recargar: () => Promise<void> }) {
  const j: JornadaDTO | null = data.jornada;
  const estado = j?.estado ?? 'FUERA';
  const personal: PersonaTercDTO[] = data.tercerizado?.personal ?? [];
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sitioId, setSitioId] = useState('');
  const [otRef, setOtRef] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [decl, setDecl] = useState<EppMap>({});
  const [editando, setEditando] = useState(false);
  const [gestion, setGestion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const epp = j?.epp ?? null;
  const esperando = estado === 'EN_LUGAR' && epp?.estado === 'PENDIENTE';

  // Al abrir la edición del día, se parte de los presentes ya declarados
  useEffect(() => { if (editando) setSel(new Set((j?.asistentes ?? []).map(a => a.id))); }, [editando, j?.asistentes]);

  // Al cargar una persona nueva se actualiza la nómina y queda tildada como presente
  const cambioPersonal = async (nuevoId?: string) => { await recargar(); if (nuevoId) setSel(s => new Set(s).add(nuevoId)); };
  const alternar = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const todos = () => setSel(s => (s.size === personal.length ? new Set() : new Set(personal.map(p => p.id))));

  async function accion(fn: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await fn(); await recargar(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar'); } finally { setBusy(false); }
  }
  const llegada = () => accion(async () => {
    const p = await obtenerPosicion();
    await api('/api/marcacion/marcas', { method: 'POST', body: JSON.stringify({ tipo: 'LLEGADA_LUGAR', lat: p.lat, lng: p.lng, precisionM: p.precisionM, sitioId, otRef, asistentes: [...sel] }) });
  });
  const salida = () => accion(async () => {
    const p = await obtenerPosicion();
    await api('/api/marcacion/marcas', { method: 'POST', body: JSON.stringify({ tipo: 'SALIDA_LUGAR', lat: p.lat, lng: p.lng, precisionM: p.precisionM }) });
  });
  const enviarFoto = () => accion(async () => {
    await api('/api/marcacion/epp', { method: 'POST', body: JSON.stringify({ foto, declarado: decl }) });
    setFoto(null); setDecl({});
  });
  const guardarPresentes = () => accion(async () => {
    await api('/api/marcacion/asistentes', { method: 'POST', body: JSON.stringify({ ids: [...sel] }) });
    setEditando(false);
  });
  async function elegirFoto(f: File | undefined) {
    if (!f) return;
    try { setFoto(await comprimirImagen(f)); setError(''); } catch { setError('No se pudo leer la foto'); }
  }

  const lista = (items: { id: string; nombre: string; documento: string | null }[], marcable: boolean) => (
    <ul className="mc-list" style={{ listStyle: 'none', padding: 0, margin: '6px 0' }}>
      {items.map(p => (
        <li key={p.id}>
          {marcable
            ? <label className="mc-chk" style={{ minHeight: 44 }}><input type="checkbox" checked={sel.has(p.id)} onChange={() => alternar(p.id)} />{p.nombre}{p.documento ? <span className="mc-mut"> · CI {p.documento}</span> : null}</label>
            : <div className="mc-chk" style={{ minHeight: 36 }}>✓ {p.nombre}{p.documento ? <span className="mc-mut"> · CI {p.documento}</span> : null}</div>}
        </li>))}
    </ul>
  );

  let cuerpo: React.ReactNode;
  let boton: React.ReactNode;

  if (estado === 'FUERA') {
    cuerpo = (<>
      <h1 className="mc-h">Hola, {data.user.name}</h1>
      <p className="mc-mut">Cuando lleguen al lugar de trabajo, elegí dónde están y tildá quiénes están presentes hoy. Después se envía la foto del grupo.</p>
      <div className="mc-field"><label htmlFor="t-sitio">Lugar de trabajo</label>
        <select id="t-sitio" className="mc-input" value={sitioId} onChange={e => setSitioId(e.target.value)}>
          <option value="">Elegí un lugar…</option>
          {data.sitios.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select>
        {data.sitios.length === 0 && <p className="mc-mut" style={{ marginTop: 6 }}>No hay lugares cargados. Un administrador puede agregarlos en Sitios.</p>}
      </div>
      <div className="mc-field"><label htmlFor="t-ot">Orden de trabajo (opcional)</label>
        <input id="t-ot" className="mc-input" maxLength={60} value={otRef} onChange={e => setOtRef(e.target.value)} placeholder="Ej: OT-2184" />
      </div>
      <div className="mc-row" style={{ marginTop: 8 }}><b>Personas presentes hoy</b><button type="button" className="mc-pick" style={{ minHeight: 44 }} onClick={todos} disabled={personal.length === 0}>{sel.size === personal.length && personal.length > 0 ? 'Quitar todas' : 'Marcar todas'}</button></div>
      {personal.length === 0
        ? <div className="mc-card"><h4>Todavía no cargaste personas</h4><span className="mc-mut">Agregá a quienes trabajan a tu cargo para poder marcarlas.</span></div>
        : lista(personal, true)}
      <button type="button" className="mc-pick" style={{ width: '100%', minHeight: 48, marginTop: 4 }} onClick={() => setGestion(true)}>+ Agregar o administrar mi personal</button>
    </>);
    boton = <button className="mc-btn" disabled={busy || !sitioId || sel.size === 0} onClick={llegada}>{sel.size === 0 ? 'Elegí quiénes están presentes' : `Marcar llegada · ${sel.size} persona${sel.size === 1 ? '' : 's'}`}</button>;
  } else if (estado === 'EN_LUGAR') {
    const c1 = epp?.estado === 'PENDIENTE' ? 'd' : epp?.estado === 'RECHAZADA' ? 'x' : 'c';
    cuerpo = (<>
      <h1 className="mc-h">Foto del grupo</h1>
      <ol className="mc-steps">
        <li className="d"><b className="n">✓</b><div>Llegada confirmada<span>{j?.sitioNombre} · {j?.asistentes.length} persona(s)</span></div></li>
        <li className={c1}><b className="n">{c1 === 'd' ? '✓' : c1 === 'x' ? '✕' : '2'}</b><div>Foto de todo el grupo<span>Que se vea a cada persona, de cuerpo completo</span></div></li>
        <li className={esperando ? 'c' : ''}><b className="n">3</b><div>Aprobación del encargado<span>Sin aprobación no se inicia el trabajo</span></div></li>
      </ol>
      {j && <details style={{ margin: '8px 0' }}><summary className="mc-mut">Ver quiénes declaraste ({j.asistentes.length})</summary>{lista(j.asistentes, false)}</details>}
      {esperando ? (
        <div className="mc-wait"><div className="mc-ring" /><b>Esperando al encargado</b><span className="mc-mut">Se actualiza solo cuando revise la foto.</span></div>
      ) : (<>
        {epp?.estado === 'RECHAZADA' && <div className="mc-err"><b>Foto rechazada{epp.revisorName ? ` por ${epp.revisorName}` : ''}:</b> {epp.motivo}. Corregí y volvé a enviarla.</div>}
        <div className={`mc-photo ${foto ? 'f' : ''}`}>{foto ? <img src={foto} alt="Foto del grupo con su equipo de seguridad" /> : <span>Todas las personas juntas, con casco, chaleco, botas, guantes y lentes</span>}</div>
        <div className="mc-two" style={{ gridTemplateColumns: '1fr' }}>
          <label className="mc-pick">{foto ? 'Tomar otra foto' : 'Tomar foto del grupo'}<input type="file" accept="image/*" capture="environment" onChange={e => elegirFoto(e.target.files?.[0])} /></label>
        </div>
        <p className="mc-mut" style={{ marginTop: 6 }}>Marcá el equipo que lleva TODO el grupo</p>
        {EPP_ITEMS.map(it => <label key={it.key} className="mc-chk"><input type="checkbox" checked={!!decl[it.key]} onChange={e => setDecl(d => ({ ...d, [it.key]: e.target.checked }))} />{it.label}</label>)}
      </>)}
    </>);
    boton = esperando ? <button className="mc-btn" disabled>Esperando al encargado…</button> : <button className="mc-btn or" disabled={busy || !foto} onClick={enviarFoto}>Enviar a aprobación</button>;
  } else if (estado === 'TRABAJANDO') {
    cuerpo = (<>
      <h1 className="mc-h">Trabajando en el lugar</h1>
      <p className="mc-mut">{j?.sitioNombre}{j?.otRef ? ` · ${j.otRef}` : ''}</p>
      <div className="mc-card"><h4>Grupo aprobado</h4><span className="mc-mut">Aprobado por {epp?.revisorName || 'el encargado'}.</span></div>
      <div className="mc-row" style={{ marginTop: 8 }}><b>Presentes ({j?.asistentes.length ?? 0})</b>{!editando && <button type="button" className="mc-pick" style={{ minHeight: 44 }} onClick={() => setEditando(true)}>Cambiar</button>}</div>
      {editando ? (<>
        <p className="mc-mut">Si se sumó o se fue alguien, corregí el listado.</p>
        {lista(personal, true)}
        <button type="button" className="mc-pick" style={{ width: '100%', minHeight: 48 }} onClick={() => setGestion(true)}>+ Agregar persona nueva</button>
        <div className="mc-two"><button className="mc-btn" disabled={busy || sel.size === 0} onClick={guardarPresentes}>Guardar</button><button className="mc-pick" onClick={() => setEditando(false)}>Cancelar</button></div>
      </>) : lista(j?.asistentes ?? [], false)}
    </>);
    boton = <button className="mc-btn" disabled={busy || editando} onClick={salida}>Salir del lugar</button>;
  } else {
    const a = j?.marcas[0], z = j?.marcas[j.marcas.length - 1];
    cuerpo = (<>
      <h1 className="mc-h">Jornada cerrada</h1>
      <div className="mc-stats"><div><b>{a ? hora(a.createdAt) : '—'}</b><span>Llegada</span></div><div><b>{z ? hora(z.createdAt) : '—'}</b><span>Salida</span></div></div>
      <p className="mc-mut">{j?.sitioNombre} · {j?.asistentes.length ?? 0} persona(s)</p>
      {j && lista(j.asistentes, false)}
    </>);
    boton = <button className="mc-btn" disabled>Jornada cerrada</button>;
  }

  const chipTono = estado === 'CERRADA' ? 'g' : estado === 'EN_LUGAR' ? 'o' : 'b';
  return (
    <div className="mc-app">
      <MarcacionHeader titulo="Empresa tercerizada" chip={{ texto: estado === 'EN_LUGAR' ? 'Verificando equipo' : ESTADO_LABEL[estado], tono: chipTono }} />
      <div className="mc-main">
        {cuerpo}
        {error && <div className="mc-err" role="alert">{error}</div>}
        {j && j.marcas.length > 0 && (<>
          <h2 className="mc-h4">Marcaciones de hoy</h2>
          <ul className="mc-log">
            {j.marcas.map(mk => (
              <li key={mk.id}><span className="mc-mono">{hora(mk.createdAt)}</span>
                <div>{mk.tipo === 'LLEGADA_LUGAR' ? 'Llegada al lugar' : 'Salida del lugar'}<span className="s">GPS{mk.sitioNombre ? ` · ${mk.sitioNombre}` : ''}{mk.distanciaM !== null ? ` · a ${formatDist(mk.distanciaM)}` : ''}{mk.fueraDeRango ? ' · fuera de rango' : ''}</span></div>
              </li>
            ))}
          </ul>
        </>)}
      </div>
      <div className="mc-act">{boton}</div>
      {gestion && <GestionPersonal onClose={() => setGestion(false)} onCambio={cambioPersonal} />}
    </div>
  );
}
