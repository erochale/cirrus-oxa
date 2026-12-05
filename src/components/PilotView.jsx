import React, { useEffect, useState } from 'react';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import { cityOf } from '../lib/airports';
import { fmtDate, fmtHours, todayYmd } from '../lib/dates';
import { USERS, periodStats } from '../lib/model';
import AirportField from './AirportField';
import DateField from './DateField';
import { Badge, Confirm, Segmented, Sheet, icon } from './ui';

const byDate = (a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`);
const Card = ({ title, children }) => (
  <section className="glass p-5" aria-label={title}><h2 className="mb-3 text-lg font-semibold">{title}</h2>{children}</section>
);
const LegTitle = ({ leg }) => (
  <div className="min-w-0 flex-1">
    <p className="font-semibold tabular-nums">{leg.origin} — {leg.destination}</p>
    <p className="text-xs text-mute tabular-nums">{fmtDate(leg.date)}{leg.time ? ` ${leg.time}` : ''}  |  {cityOf(leg.origin)} — {cityOf(leg.destination)}</p>
  </div>
);

function PendingRow({ leg, busy, run, ask }) {
  const [hours, setHours] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const save = () => run('logHours', { legId: leg.id, hours }, 'Horas registradas.');
    if (leg.date > todayYmd()) {
      ask({ title: 'Vuelo con fecha futura', action: 'Registrar Horas', onConfirm: save, text: `Este tramo está programado para el ${fmtDate(leg.date)}. Confirme que ya se realizó.` });
    } else save();
  };
  return (
    <li className="rounded-2xl border border-slate-200/80 bg-white/60 p-3">
      <div className="flex items-start gap-3"><LegTitle leg={leg} /><Badge user={leg.user} /></div>
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input className="field !py-2 tabular-nums" inputMode="decimal" placeholder="Horas (ej. 1.5)" aria-label="Horas de vuelo"
          value={hours} onChange={(e) => setHours(e.target.value.replace(/[^\d.,]/g, ''))} />
        <button type="submit" className="btn-primary shrink-0" disabled={busy || !hours}>Registrar Horas</button>
      </form>
    </li>
  );
}

function LegEditor({ leg, busy, run, onClose }) {
  const [f, setF] = useState({ ...leg, legId: leg.id, time: leg.time || '', hours: leg.hours ?? '' });
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const save = async (e) => {
    e.preventDefault();
    const { legId, date, time, user, origin, destination, hours, notes } = f;
    if (await run('updateLeg', { legId, date, time: time || null, user, origin, destination, hours, notes }, 'Tramo actualizado.')) onClose();
  };
  return (
    <Sheet title="Editar tramo" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Segmented label="Usuario" value={f.user} onChange={(user) => set({ user })} options={USERS.map((u) => ({ value: u, label: u }))} />
        {leg.time
          ? <DateField label="Fecha y hora" withTime value={`${f.date}T${f.time}`} onChange={(v) => set({ date: v.slice(0, 10), time: v.slice(11) })} />
          : <DateField label="Fecha" value={f.date} onChange={(date) => set({ date })} />}
        <AirportField label="Origen" value={f.origin} onChange={(origin) => set({ origin })} />
        <AirportField label="Destino" value={f.destination} onChange={(destination) => set({ destination })} />
        <label className="block"><span className="label">Horas de vuelo (vacío si está pendiente)</span>
          <input className="field tabular-nums" inputMode="decimal" value={f.hours} onChange={(e) => set({ hours: e.target.value.replace(/[^\d.,]/g, '') })} /></label>
        <label className="block"><span className="label">Notas / Comentarios</span>
          <textarea className="field" rows={2} maxLength={300} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
        <button type="submit" className="btn-primary w-full" disabled={busy}>Guardar Cambios</button>
      </form>
    </Sheet>
  );
}

function Blocks({ state, busy, run, ask }) {
  const [f, setF] = useState({ start: '', end: '', reason: '' });
  const add = async (e) => {
    e.preventDefault();
    if (await run('addBlock', f, 'Bloqueo agregado.')) setF({ start: '', end: '', reason: '' });
  };
  return (
    <Card title="Bloqueos de Mantenimiento / No Disponibilidad">
      <form onSubmit={add} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <DateField label="Fecha inicio" value={f.start} onChange={(start) => setF({ ...f, start, end: f.end < start ? start : f.end })} />
          <DateField label="Fecha fin" value={f.end} onChange={(end) => setF({ ...f, end })} />
        </div>
        <label className="block"><span className="label">Motivo</span>
          <input className="field" maxLength={80} value={f.reason} placeholder="Servicio 50 hrs" onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
        <div className="flex flex-wrap gap-2">
          {['Servicio 50 hrs', 'Inspección Anual', 'Tripulación no disponible'].map((r) => (
            <button key={r} type="button" className="chip" onClick={() => setF({ ...f, reason: r })}>{r}</button>
          ))}
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy || !f.start || !f.end || !f.reason.trim()}>Agregar Bloqueo</button>
      </form>
      <ul className="mt-4 space-y-2">
        {[...state.blocks].sort((a, b) => a.start.localeCompare(b.start)).map((b) => (
          <li key={b.id} className="hatch flex items-center gap-3 rounded-2xl border border-[#D1D5DB] bg-[#E5E7EB]/80 p-3 text-[#374151]">
            <div className="flex-1"><p className="text-sm font-semibold">{b.reason}</p>
              <p className="text-xs tabular-nums">{fmtDate(b.start)} a {fmtDate(b.end)}</p></div>
            <button type="button" className="btn-soft !p-2" disabled={busy} aria-label="Eliminar bloqueo"
              onClick={() => ask({ title: 'Eliminar bloqueo', action: 'Eliminar', text: `Se eliminará el bloqueo "${b.reason}".`, onConfirm: () => run('removeBlock', { id: b.id }, 'Bloqueo eliminado.') })}>
              <Trash2 {...icon} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Counters({ state, busy, run, ask }) {
  const [ttaf, setTtaf] = useState('');
  const [target, setTarget] = useState('');
  useEffect(() => { setTtaf(String(state.config.ttaf)); setTarget(String(state.config.target)); }, [state.config.ttaf, state.config.target]);
  const s = periodStats(state);
  const row = (label, value, setValue, payload) => (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run('updateConfig', payload, 'Contador actualizado.'); }}>
      <label className="min-w-0 flex-1"><span className="label">{label}</span>
        <input className="field !py-2 tabular-nums" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ''))} /></label>
      <button type="submit" className="btn-soft" disabled={busy || !value}>Guardar</button>
    </form>
  );
  return (
    <Card title="Gestión de Contadores y Periodo">
      <div className="space-y-3">
        {row('Horas Totales de la Aeronave (TTAF)', ttaf, setTtaf, { ttaf: Number(ttaf) })}
        {row('Meta de Horas del Periodo', target, setTarget, { target: Number(target) })}
        <button type="button" className="btn-soft w-full" disabled={busy || s.total === 0}
          onClick={() => ask({
            title: 'Cerrar y Reiniciar Periodo', action: 'Cerrar periodo',
            text: `Se archivarán ${fmtHours(s.total)} hrs y sus tramos en el historial. El periodo volverá a 0.0 hrs. El TTAF y los vuelos pendientes se conservan.`,
            onConfirm: () => run('closePeriod', {}, 'Periodo archivado y reiniciado.'),
          })}>
          Cerrar y Reiniciar Periodo
        </button>
      </div>
    </Card>
  );
}

export default function PilotView({ state, busy, run, onLock }) {
  const [confirm, setConfirm] = useState(null);
  const [editing, setEditing] = useState(null);
  const [limit, setLimit] = useState(10);
  const pending = state.legs.filter((l) => l.hours === null).sort(byDate);
  const all = [...state.legs].sort((a, b) => byDate(b, a));

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" className="btn-soft" onClick={onLock}><Lock {...icon} />Bloquear</button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card title="Cierre de Vuelos Pendientes">
            {pending.length === 0 && <p className="text-sm text-mute">No hay tramos pendientes de horas.</p>}
            <ul className="space-y-2">{pending.map((l) => <PendingRow key={l.id} leg={l} busy={busy} run={run} ask={setConfirm} />)}</ul>
          </Card>
          <Blocks state={state} busy={busy} run={run} ask={setConfirm} />
          <Counters state={state} busy={busy} run={run} ask={setConfirm} />
        </div>
        <Card title="Gestión Total de Vuelos">
          {all.length === 0 && <p className="text-sm text-mute">La bitácora del periodo está vacía.</p>}
          <ul className="divide-y divide-slate-200/80">
            {all.slice(0, limit).map((l) => (
              <li key={l.id} className="py-3">
                <div className="flex items-start gap-2"><LegTitle leg={l} /><Badge user={l.user} /></div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="mr-auto text-sm tabular-nums">{l.hours === null ? 'Pendiente' : `${fmtHours(l.hours)} hrs`}</span>
                  <button type="button" className="btn-soft !py-1.5" disabled={busy} onClick={() => setEditing(l)}><Pencil {...icon} size={15} />Editar</button>
                  <button type="button" className="btn-soft !py-1.5" disabled={busy}
                    onClick={() => setConfirm({ title: 'Eliminar tramo', action: 'Eliminar', text: `Se eliminará el tramo ${l.origin} — ${l.destination} del ${fmtDate(l.date)}${l.hours !== null ? ` y se restarán ${fmtHours(l.hours)} hrs de los contadores` : ''}.`, onConfirm: () => run('deleteLeg', { legId: l.id }, 'Tramo eliminado.') })}>
                    <Trash2 {...icon} size={15} />Eliminar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {all.length > limit && <button type="button" className="btn-soft mt-2 w-full" onClick={() => setLimit(limit + 20)}>Ver más</button>}
        </Card>
      </div>
      {editing && <LegEditor leg={editing} busy={busy} run={run} onClose={() => setEditing(null)} />}
      {confirm && <Confirm {...confirm} onClose={() => setConfirm(null)} />}
    </div>
  );
}
