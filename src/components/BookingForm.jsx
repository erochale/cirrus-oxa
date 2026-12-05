import React, { useEffect, useState } from 'react';
import { Car, Plus, Utensils } from 'lucide-react';
import { FAVORITES } from '../lib/airports';
import { addDays, todayYmd } from '../lib/dates';
import { ENTITY, USERS } from '../lib/model';
import AirportField from './AirportField';
import DateField from './DateField';
import { Segmented, icon } from './ui';

const emptyFbo = { transporte: false, catering: false, otro: false, otroText: '' };

function initial(location, trip, date) {
  if (trip) return { ...trip, end: trip.end || `${addDays(trip.start.slice(0, 10), 1)}T18:00`, fbo: { ...emptyFbo, ...trip.fbo } };
  const day = date || addDays(todayYmd(), 1);
  return { user: '', type: 'round', origin: location, destination: '', start: `${day}T09:00`, end: `${day}T18:00`, fbo: emptyFbo };
}

export default function BookingForm({ location, editing, prefill, busy, onSubmit, onCancelEdit }) {
  const [form, setForm] = useState(() => initial(location, editing, prefill?.date));
  const [error, setError] = useState('');
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(''); };

  useEffect(() => { setForm(initial(location, editing, prefill?.date)); setError(''); }, [editing, prefill]);
  // Al actualizarse la ubicación, se respeta lo que el usuario ya haya capturado.
  useEffect(() => { if (!editing) setForm((f) => (f.destination ? f : { ...f, origin: location })); }, [location]);

  const setStart = (start) => set({ start, ...(form.end < start ? { end: `${start.slice(0, 10)}T${form.end.slice(11)}` } : {}) });
  const toggleFbo = (key) => set({ fbo: { ...form.fbo, [key]: !form.fbo[key] } });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.user) return setError('Seleccione quién vuela.');
    if (!form.origin || !form.destination) return setError('Seleccione origen y destino.');
    if (form.origin === form.destination) return setError('El origen y el destino deben ser distintos.');
    if (form.type === 'round' && form.end <= form.start) return setError('El regreso debe ser posterior a la salida.');
    if (!editing && form.start.slice(0, 10) < todayYmd()) return setError('La fecha de salida ya pasó.');
    const { user, type, origin, destination, start, end, fbo } = form;
    const ok = await onSubmit({ id: editing?.id, user, type, origin, destination, start, end: type === 'round' ? end : null, fbo });
    if (ok && !editing) setForm(initial(location));
  };

  return (
    <form onSubmit={submit} className="glass relative z-10 scroll-mt-3 space-y-4 p-5 sm:p-6" id="reservar">
      <h2 className="text-lg font-semibold">{editing ? 'Editar Vuelo' : 'Programar Vuelo'}</h2>
      <div>
        <span className="label">¿Quién vuela?</span>
        <Segmented label="Usuario" value={form.user} onChange={(user) => set({ user })}
          options={USERS.map((u) => ({ value: u, label: u, active: ENTITY[u].tag }))} />
      </div>
      <div>
        <span className="label">Tipo de Trayecto</span>
        <Segmented label="Tipo de Trayecto" value={form.type} onChange={(type) => set({ type })}
          options={[{ value: 'round', label: 'Ida y Vuelta' }, { value: 'oneway', label: 'Solo Ida' }]} />
      </div>

      <AirportField label="Origen" value={form.origin} onChange={(origin) => set({ origin })} />
      <div>
        <span className="label">Favoritos Rápidos</span>
        <div className="mb-3 flex flex-wrap gap-2">
          {FAVORITES.filter(([code]) => code !== form.origin).map(([code, name]) => (
            <button key={code} type="button" onClick={() => set({ destination: code })} aria-pressed={form.destination === code}
              className={`chip ${form.destination === code ? '!border-ink !bg-ink !text-white' : ''}`}>
              {name} ({code})
            </button>
          ))}
        </div>
        <AirportField label="Destino" value={form.destination} onChange={(destination) => set({ destination })} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <DateField label="Fecha y Hora de Salida" withTime value={form.start} onChange={setStart} />
        {form.type === 'round' && <DateField label="Fecha y Hora de Regreso" withTime value={form.end} onChange={(end) => set({ end })} />}
      </div>

      <div>
        <span className="label">Servicios FBO (Opcional)</span>
        <div className="flex flex-wrap gap-2">
          {[['transporte', 'Transporte', Car], ['catering', 'Catering', Utensils], ['otro', 'Otro', Plus]].map(([key, text, Icon]) => (
            <button key={key} type="button" aria-pressed={form.fbo[key]} onClick={() => toggleFbo(key)}
              className={`chip inline-flex items-center gap-1.5 !px-4 !py-2 ${form.fbo[key] ? '!border-ink !bg-ink !text-white' : ''}`}>
              <Icon {...icon} size={15} />{text}
            </button>
          ))}
        </div>
        <div className={`grid transition-all duration-300 ${form.fbo.otro ? 'mt-3 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden">
            <input className="field" placeholder="Especificar servicio..." maxLength={120} aria-label="Especificar servicio"
              disabled={!form.fbo.otro} value={form.fbo.otroText} onChange={(e) => set({ fbo: { ...form.fbo, otroText: e.target.value } })} />
          </div>
        </div>
      </div>

      {error && <p role="alert" className="text-sm font-medium text-[#7A2727]">{error}</p>}
      <div className="flex gap-2">
        {editing && <button type="button" className="btn-soft" onClick={onCancelEdit}>Descartar</button>}
        <button type="submit" className="btn-primary flex-1 !py-3" disabled={busy}>
          {busy ? 'Guardando...' : editing ? 'Guardar Cambios' : 'Programar Vuelo'}
        </button>
      </div>
    </form>
  );
}
