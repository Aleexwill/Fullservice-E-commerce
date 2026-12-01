'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/marcacion/client';

interface Estado { configurado: boolean; publicKey: string; puedeRecibir: boolean; suscripto: boolean }

function aUint8(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** Botón para que el encargado active (o desactive) los avisos push en este teléfono. */
export function AvisosPush() {
  const [est, setEst] = useState<Estado | null>(null);
  const [soporta, setSoporta] = useState(true);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const cargar = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { setSoporta(false); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setEst(await api<Estado>(`/api/marcacion/push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ''}`));
    } catch { /* sin estado: no se muestra nada */ }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function activar() {
    if (!est) return;
    setBusy(true); setMsg('');
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') { setMsg('Los avisos están bloqueados. Habilitá las notificaciones de esta app en los ajustes del teléfono.'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aUint8(est.publicKey) as BufferSource });
      const j = sub.toJSON();
      await api('/api/marcacion/push', { method: 'POST', body: JSON.stringify({ endpoint: j.endpoint, keys: j.keys }) });
      setMsg('Listo: recibirás avisos en este teléfono.');
      await cargar();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'No se pudieron activar los avisos'); } finally { setBusy(false); }
  }
  async function desactivar() {
    setBusy(true); setMsg('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await api('/api/marcacion/push', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
      setMsg('Avisos desactivados en este teléfono.'); await cargar();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'No se pudo desactivar'); } finally { setBusy(false); }
  }

  if (!soporta) return <p className="mc-mut">Este navegador no admite avisos push. En iPhone, agregá la app a la pantalla de inicio para activarlos.</p>;
  if (!est || !est.puedeRecibir) return null;
  if (!est.configurado) return <p className="mc-mut">Los avisos push todavía no están configurados en el servidor.</p>;
  return (
    <div className="mc-card" style={{ margin: '8px 0' }}>
      <h4>Avisos en este teléfono</h4>
      <span className="mc-mut">{est.suscripto ? 'Activados: te avisamos cuando una empresa tercerizada agrega personal.' : 'Recibí una notificación cuando una empresa tercerizada agregue personal.'}</span>
      <div style={{ marginTop: 8 }}>
        {est.suscripto
          ? <button className="mc-pick" style={{ minHeight: 44 }} disabled={busy} onClick={desactivar}>Desactivar avisos</button>
          : <button className="mc-btn sm" disabled={busy} onClick={activar}>Activar avisos</button>}
      </div>
      {msg && <p className="mc-mut" role="status" style={{ marginTop: 6 }}>{msg}</p>}
    </div>
  );
}
