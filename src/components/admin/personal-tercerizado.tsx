'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';

interface Persona { id: string; nombre: string; documento: string | null; telefono: string; activo: boolean; creadoPor?: string }
const L = 'mb-1 block font-body text-caption text-steel-400';

/** Nómina de personas de una empresa tercerizada: la empresa tilda de esta lista quiénes están presentes cada día. */
export function PersonalTercerizado({ empresa, onClose, onChanged }: { empresa: { id: string; name: string }; onClose: () => void; onChanged: () => void }) {
  const [filas, setFilas] = useState<Persona[] | null>(null);
  const [nombre, setNombre] = useState(''); const [doc, setDoc] = useState('');
  const [masivo, setMasivo] = useState(''); const [verMasivo, setVerMasivo] = useState(false);
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('');

  const cargar = useCallback(() => fetch(`/api/tercerizados?userId=${encodeURIComponent(empresa.id)}`).then(r => r.json()).then(j => Array.isArray(j) ? setFilas(j) : setErr(j.error || 'Error')).catch(() => setErr('Error al cargar')), [empresa.id]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);

  async function llamar(url: string, method: string, body?: object) {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'No se pudo guardar');
    return j;
  }
  async function agregar(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setMsg('');
    try { await llamar('/api/tercerizados', 'POST', { userId: empresa.id, nombre, documento: doc || null }); setNombre(''); setDoc(''); await cargar(); onChanged(); } catch (x) { setErr((x as Error).message); }
  }
  async function agregarVarios() {
    setErr(''); setMsg('');
    const lineas = masivo.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 200);
    let ok = 0; const fallos: string[] = [];
    for (const l of lineas) {
      const [n, d] = l.split(/[,;\t]/).map(x => x.trim());
      try { await llamar('/api/tercerizados', 'POST', { userId: empresa.id, nombre: n, documento: d || null }); ok++; } catch (x) { fallos.push(`${n}: ${(x as Error).message}`); }
    }
    setMsg(`${ok} persona(s) agregadas`); if (fallos.length) setErr(fallos.slice(0, 5).join(' · ')); setMasivo(''); await cargar(); onChanged();
  }
  async function alternar(p: Persona) { try { await llamar(`/api/tercerizados/${p.id}`, 'PATCH', { activo: !p.activo }); await cargar(); onChanged(); } catch (x) { setErr((x as Error).message); } }
  async function quitar(p: Persona) {
    if (!confirm(`¿Quitar a ${p.nombre} de la nómina? Los días ya registrados conservan su nombre.`)) return;
    try { await llamar(`/api/tercerizados/${p.id}`, 'DELETE'); await cargar(); onChanged(); } catch (x) { setErr((x as Error).message); }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-start sm:overflow-y-auto sm:p-4" role="dialog" aria-modal="true" aria-label={`Personal de ${empresa.name}`} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-4 sm:my-6 sm:max-h-none sm:max-w-xl sm:rounded-b-xl sm:p-5">
        <div className="mb-1 flex items-center justify-between gap-2"><h2 className="font-display text-h3 text-arctic">Personal de {empresa.name}</h2><button onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 items-center justify-center text-steel-400 hover:text-arctic"><X className="h-5 w-5" /></button></div>
        <p className="mb-3 font-body text-caption text-steel-500">Al marcar la llegada, la empresa tilda de esta lista quiénes están presentes ese día y envía la foto del grupo.</p>
        <form onSubmit={agregar} className="mb-3 grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
          <div><label htmlFor="pt-n" className={L}>Nombre y apellido</label><input id="pt-n" required minLength={3} maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} className="input w-full text-base sm:text-sm" /></div>
          <div><label htmlFor="pt-d" className={L}>CI (opcional)</label><input id="pt-d" maxLength={30} value={doc} onChange={e => setDoc(e.target.value)} className="input w-full text-base sm:text-sm" /></div>
          <button className="btn-primary min-h-[44px] self-end">Agregar</button>
        </form>
        <button type="button" onClick={() => setVerMasivo(v => !v)} className="mb-2 font-body text-caption text-blue-bright">{verMasivo ? 'Ocultar' : 'Cargar varias personas a la vez'}</button>
        {verMasivo && (
          <div className="mb-3">
            <label htmlFor="pt-m" className={L}>Una persona por línea: nombre, CI (el CI es opcional)</label>
            <textarea id="pt-m" rows={5} value={masivo} onChange={e => setMasivo(e.target.value)} className="input w-full text-base sm:text-sm" placeholder={'Juan Pérez, 1234567\nMaría Gómez'} />
            <button type="button" disabled={!masivo.trim()} onClick={agregarVarios} className="btn-secondary mt-1 min-h-[44px]">Agregar todas</button>
          </div>)}
        {msg && <p role="status" className="mb-2 text-caption text-success-bright">{msg}</p>}
        {err && <p role="alert" className="mb-2 text-caption text-danger-bright">{err}</p>}
        {filas === null ? <p className="text-steel-400">Cargando…</p> : filas.length === 0 ? <p className="py-4 text-center text-body-sm text-steel-400">Todavía no hay personas cargadas.</p> : (
          <ul className="divide-y divide-steel-700/60">{filas.map(p => (
            <li key={p.id} className="flex items-center gap-2 py-2">
              <div className={`min-w-0 flex-1 ${p.activo ? '' : 'opacity-50'}`}><p className="truncate text-body-sm text-arctic">{p.nombre}</p><p className="text-caption text-steel-500">{p.documento ? `CI ${p.documento}` : 'Sin CI'}{!p.activo && ' · inactiva'}{p.creadoPor && ` · cargada por ${p.creadoPor}`}</p></div>
              <button onClick={() => alternar(p)} className="min-h-[44px] px-2 font-body text-caption text-steel-300 hover:text-arctic">{p.activo ? 'Desactivar' : 'Activar'}</button>
              <button onClick={() => quitar(p)} aria-label={`Quitar a ${p.nombre}`} className="flex h-11 w-11 items-center justify-center text-steel-500 hover:text-danger-bright"><Trash2 className="h-4 w-4" /></button>
            </li>))}</ul>)}
      </div>
    </div>
  );
}
