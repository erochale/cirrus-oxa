import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { cityOf } from '../lib/airports';
import { fmtDateTime } from '../lib/dates';
import { isLogged, upcomingTrips } from '../lib/model';
import { Badge, Confirm, FboTags, icon } from './ui';

export default function Upcoming({ state, busy, onEdit, onCancel }) {
  const [target, setTarget] = useState(null);
  const trips = upcomingTrips(state);
  return (
    <section aria-label="Próximos Vuelos">
      <h2 className="mb-3 px-1 text-lg font-semibold">Próximos Vuelos</h2>
      {trips.length === 0 && <p className="glass p-5 text-sm text-mute">No hay vuelos programados.</p>}
      <ul className="space-y-3">
        {trips.map((t) => {
          const locked = isLogged(state, t);
          return (
            <li key={t.id} className="glass p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-semibold tabular-nums">{t.origin} — {t.destination}</p>
                  <p className="text-sm text-mute">{cityOf(t.origin)} — {cityOf(t.destination)}  |  {t.type === 'round' ? 'Ida y Vuelta' : 'Solo Ida'}</p>
                </div>
                <Badge user={t.user} />
              </div>
              <div className="mt-2 text-sm tabular-nums">
                <p><span className="text-mute">Salida:</span> {fmtDateTime(t.start)}</p>
                {t.end && <p><span className="text-mute">Regreso:</span> {fmtDateTime(t.end)}</p>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <FboTags fbo={t.fbo} />
                <span className="flex-1" />
                {locked ? <span className="text-xs text-mute">En curso: cambios desde Modo Piloto</span> : (
                  <>
                    <button type="button" className="btn-soft !py-1.5" disabled={busy} onClick={() => onEdit(t)}><Pencil {...icon} size={15} />Editar</button>
                    <button type="button" className="btn-soft !py-1.5" disabled={busy} onClick={() => setTarget(t)}><Trash2 {...icon} size={15} />Cancelar</button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {target && (
        <Confirm title="Cancelar vuelo" action="Cancelar vuelo" onClose={() => setTarget(null)} onConfirm={() => onCancel(target.id)}
          text={`Se cancelará el vuelo de ${target.user}, ${target.origin} — ${target.destination}, con salida el ${fmtDateTime(target.start)}.`} />
      )}
    </section>
  );
}
