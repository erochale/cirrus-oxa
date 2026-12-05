import { APPS_SCRIPT_URL } from '../config';
import { demoRequest } from './demo';

export const DEMO = !APPS_SCRIPT_URL;
const CACHE_KEY = 'cirrus-oxa-last-state';

export function cachedState() {
  if (DEMO) return null;
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}

export async function request(action, payload = {}, pin) {
  if (DEMO) return demoRequest(action, payload, pin);
  let data;
  try {
    // text/plain evita la verificación CORS previa, que Apps Script no admite.
    const res = await fetch(APPS_SCRIPT_URL, action === 'getState'
      ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload, pin }) });
    data = await res.json();
  } catch {
    throw new Error(action === 'getState'
      ? 'Sin conexión con el servidor.'
      : 'No se confirmó la operación. Actualice y revise antes de volver a intentar.');
  }
  if (!data.ok) throw new Error(data.error);
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data.state)); } catch { /* sin almacenamiento */ }
  return data;
}
