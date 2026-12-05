import React from 'react';
import { MapPin } from 'lucide-react';
import { BASE_ICAO, TAIL } from '../config';
import { cityOf } from '../lib/airports';
import { fmtHours } from '../lib/dates';
import { ENTITY, periodStats } from '../lib/model';
import { icon } from './ui';

export default function StatusCard({ state }) {
  const s = periodStats(state);
  const loc = state.config.currentLocation;
  const progress = Math.min(100, (s.total / s.target) * 100);
  return (
    <section className="glass p-5 sm:p-6" aria-label="Estado de la aeronave">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-mute">Cirrus {TAIL}  |  Ubicación Actual</p>
          <p className="mt-1 flex items-center gap-2 text-lg font-semibold">
            <MapPin {...icon} className="shrink-0 text-mute" />
            {loc === BASE_ICAO ? 'En base' : 'En tránsito'}: {cityOf(loc)} ({loc})
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-medium text-mute">Horas Totales de la Aeronave (TTAF)</p>
          <p className="text-3xl font-semibold tabular-nums">{fmtHours(state.config.ttaf)} <span className="text-base font-normal text-mute">hrs</span></p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold">Horas del Periodo Actual</h3>
            <p className="text-sm tabular-nums"><strong>{fmtHours(s.total)}</strong> <span className="text-mute">de {fmtHours(s.target)} hrs</span></p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200/80" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del periodo">
            <div className="h-full rounded-full bg-ink/70" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm text-mute tabular-nums">
            {s.remaining > 0 ? `Faltan ${fmtHours(s.remaining)} hrs para servicio`
              : s.remaining === 0 ? 'Servicio requerido' : `Servicio excedido por ${fmtHours(-s.remaining)} hrs`}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold">Distribución de Uso del Periodo (%)</h3>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full border border-white/60 bg-slate-200/60">
            {s.by.map((x) => <div key={x.user} className={ENTITY[x.user].bar} style={{ width: `${x.pct}%` }} />)}
          </div>
          <dl className="mt-3 space-y-1.5 text-sm tabular-nums">
            {s.by.map((x) => (
              <div key={x.user} className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${ENTITY[x.user].bar}`} />
                <dt className="flex-1">{x.user}</dt>
                <dd className="text-mute">{fmtHours(x.hours)} hrs</dd>
                <dd className="w-16 text-right font-semibold">{x.pct.toFixed(1)}%</dd>
              </div>
            ))}
            {s.other > 0 && <p className="text-xs text-mute">{fmtHours(s.other)} hrs sin usuario reconocido en la bitácora.</p>}
          </dl>
        </div>
      </div>
    </section>
  );
}
