import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, LayoutDashboard, Lock, RefreshCw, X } from 'lucide-react';
import { TAIL } from './config';
import { DEMO, cachedState, request } from './lib/api';
import BookingForm from './components/BookingForm';
import CalendarView from './components/CalendarView';
import PilotView from './components/PilotView';
import PinPad from './components/PinPad';
import StatusCard from './components/StatusCard';
import Upcoming from './components/Upcoming';
import { icon } from './components/ui';

const TABS = [
  ['resumen', 'Resumen y Reservar', 'Resumen', LayoutDashboard],
  ['calendario', 'Calendario', 'Calendario', CalendarDays],
  ['piloto', 'Modo Piloto', 'Piloto', Lock],
];

export default function App() {
  const [tab, setTab] = useState('resumen');
  const [state, setState] = useState(cachedState);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null);
  const [prefill, setPrefill] = useState(null);
  const [pin, setPin] = useState(null);
  const working = useRef(false);

  const refresh = useCallback(async () => {
    if (working.current) return;
    try {
      const data = await request('getState');
      if (!working.current) setState(data.state);
    } catch (e) {
      setNotice({ error: true, text: e.message });
    }
  }, []);

  // Calendario en vivo: se actualiza al volver a la aplicación y cada minuto.
  useEffect(() => {
    refresh();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(onVisible, 60000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);

  useEffect(() => {
    if (!notice || notice.error) return undefined;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const run = async (action, payload, success) => {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const data = await request(action, payload, pin);
      setState(data.state);
      setNotice({ error: Boolean(data.warning), text: data.warning || success });
      return true;
    } catch (e) {
      setNotice({ error: true, text: e.message });
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  const unlock = async (code) => {
    const data = await request('verifyPin', {}, code);
    setState(data.state);
    setPin(code);
  };

  const goBooking = () => {
    setTab('resumen');
    setTimeout(() => document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const submitBooking = async (trip) => {
    const ok = await run(editing ? 'updateTrip' : 'createTrip', trip, editing ? 'Reserva modificada.' : 'Vuelo programado.');
    if (ok) { setEditing(null); setPrefill(null); }
    return ok;
  };

  return (
    <div className="mx-auto max-w-6xl px-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 sm:pb-10">
      <header className="mb-4 flex items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cirrus OXA <span className="font-normal text-mute">({TAIL})</span></h1>
          <p className="text-sm text-mute">Bitácora y Agenda{DEMO ? '  |  Modo demostración' : ''}</p>
        </div>
        <button type="button" className="btn-soft !p-2.5" onClick={refresh} aria-label="Actualizar"><RefreshCw {...icon} /></button>
      </header>

      <nav aria-label="Secciones"
        className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 flex gap-1 !bg-white/80 p-1.5 sm:sticky sm:inset-x-auto sm:bottom-auto sm:top-3 sm:mx-auto sm:mb-5 sm:w-fit">
        {TABS.map(([id, label, short, Icon]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 whitespace-nowrap text-[11px] font-medium transition sm:flex-row sm:gap-2 sm:px-5 sm:py-2 sm:text-sm ${tab === id ? 'bg-ink text-white' : 'text-mute hover:text-ink'}`}>
            <Icon {...icon} />
            <span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </nav>

      {notice && (
        <div role="status" className={`glass fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-3 !bg-white/95 p-4 text-sm font-medium ${notice.error ? 'text-[#7A2727]' : ''}`}>
          <span className="flex-1">{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso"><X {...icon} /></button>
        </div>
      )}

      <main>
        {!state ? <p className="glass p-6 text-center text-mute">Cargando bitácora...</p> : (
          <>
            {/* La reserva permanece montada para no perder lo capturado al cambiar de pestaña. */}
            <div className={tab === 'resumen' ? 'space-y-4' : 'hidden'}>
              <StatusCard state={state} />
              <div className="grid items-start gap-4 lg:grid-cols-2">
                <BookingForm location={state.config.currentLocation} editing={editing} prefill={prefill} busy={busy}
                  onSubmit={submitBooking} onCancelEdit={() => setEditing(null)} />
                <Upcoming state={state} busy={busy}
                  onEdit={(t) => { setEditing(t); goBooking(); }}
                  onCancel={async (id) => { if (await run('cancelTrip', { id }, 'Vuelo cancelado.') && editing?.id === id) setEditing(null); }} />
              </div>
            </div>
            {tab === 'calendario' && <CalendarView state={state} onBook={(d) => { setEditing(null); setPrefill({ date: d }); goBooking(); }} />}
            {tab === 'piloto' && (pin
              ? <PilotView state={state} busy={busy} run={run} onLock={() => setPin(null)} />
              : <PinPad onUnlock={unlock} />)}
          </>
        )}
      </main>
    </div>
  );
}
