'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/marcacion/client';

interface Persona { id: string; nombre: string; documento: string | null; activo: boolean; creadoPor: string }

/** La empresa tercerizada (o su encargado) carga y administra a su propio personal desde el teléfono. */
export function GestionPersonal({ onClose, onCambio }: { onClose: () => void; onCambio: (nuevoId?: string) => void }) {
  const [filas, setFilas] = useState<Persona[] | null>(null);
  const [nombre, setNombre] = useState(''); const [doc, setDoc] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const cargar = useCallback(async () => { try { setFilas(await api<Persona[]>('/api/marcacion/personal')); } catch (e) { setErr(e instanceof Error ? e.message : 'Error'); } }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);

  async function agregar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api<Persona>('/api/marcacion/personal', { method: 'POST', body: JSON.stringify({ nombre, documento: doc || null }) });
      setNombre(''); setDoc(''); await cargar(); onCambio(r.id);
    } catch (x) { setErr(x instanceof Error ? x.message : 'No se pudo agregar'); } finally { setBusy(false); }
  }
  async function alternar(p: Persona) {
    setErr('');
    try { await api(`/api/marcacion/personal/${p.id}`, { method: 'PATCH', body: JSON.stringify({ activo: !p.activo }) }); await cargar(); onCambio(); }
    catch (x) { setErr(x instanceof Error ? x.message : 'No se pudo cambiar'); }
  }

  return (
    <div className="mc-modal" role="dialog" aria-modal="true" aria-label="Mi personal" onClick={e => e.target === e.currentTarget && onClose()}>
      <div>
        <div className="mc-row"><h2 className="mc-h" style={{ margin: 0 }}>Mi personal</h2><button className="mc-pick" style={{ minHeight: 44 }} onClick={onClose}>Cerrar</button></div>
        <p className="mc-mut">Agregá a las personas que trabajan a tu cargo. Después las tildás cuando estén presentes.</p>
        <form onSubmit={agregar}>
          <div className="mc-field"><label htmlFor="gp-n">Nombre y apellido</label><input id="gp-n" className="mc-input" required minLength={3} maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} autoComplete="off" /></div>
          <div className="mc-field"><label htmlFor="gp-d">Cédula (opcional)</label><input id="gp-d" className="mc-input" inputMode="numeric" maxLength={30} value={doc} onChange={e => setDoc(e.target.value)} autoComplete="off" /></div>
          <button className="mc-btn" disabled={busy || nombre.trim().length < 3}>{busy ? 'Agregando…' : 'Agregar persona'}</button>
        </form>
        {err && <div className="mc-err" role="alert">{err}</div>}
        <h3 className="mc-h4">Personas cargadas{filas ? ` (${filas.filter(f => f.activo).length} activas)` : ''}</h3>
        {filas === null ? <p className="mc-mut">Cargando…</p> : filas.length === 0 ? <p className="mc-mut">Todavía no hay personas.</p> : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {filas.map(p => (
              <li key={p.id} className="mc-row" style={{ minHeight: 52, borderBottom: '1px solid var(--line)' }}>
                <div style={{ opacity: p.activo ? 1 : .5 }}>{p.nombre}<span className="mc-mut" style={{ display: 'block' }}>{p.documento ? `CI ${p.documento}` : 'Sin CI'}{!p.activo ? ' · inactiva' : ''}</span></div>
                <button className="mc-pick" style={{ minHeight: 44 }} onClick={() => alternar(p)}>{p.activo ? 'Dar de baja' : 'Reactivar'}</button>
              </li>))}
          </ul>)}
      </div>
    </div>
  );
}
