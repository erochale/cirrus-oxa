import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { cityOf } from '../lib/airports';
import { MONTHS, WEEKDAYS, addDays, addMonths, fmtDateTime, fmtHours, fmtLong, fmtShort, monthWeeks, startOfWeek, todayYmd } from '../lib/dates';
import { USERS, calendarEvents, entityTag } from '../lib/model';
import { Badge, FboTags, Segmented, Sheet, icon } from './ui';

// Asigna cada evento de la semana a un carril para que las cintas no se encimen.
function layout(week, events) {
  const lanes = [];
  return events
    .filter((e) => e.from <= week[6] && e.to >= week[0])
    .sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to))
    .map((e) => {
      const start = e.from < week[0] ? 0 : week.indexOf(e.from);
      const end = e.to > week[6] ? 6 : week.indexOf(e.to);
      let lane = lanes.findIndex((last) => last < start);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = end;
      return { e, start, end, lane, before: e.from < week[0], after: e.to > week[6] };
    });
}

function ribbonText(e, detailed) {
  if (e.kind === 'block') return e.block.reason;
  const x = e.trip || e.leg;
  const route = `${x.origin} — ${x.destination}`;
  return detailed ? `${e.user}: ${route}` : route;
}

function Week({ week, events, month, detailed, onDay }) {
  const bars = layout(week, events);
  const laneCount = Math.max(detailed ? 4 : 3, ...bars.map((b) => b.lane + 1));
  return (
    <div className="relative grid grid-cols-7 border-t border-slate-200/70"
      style={{ gridTemplateRows: `2.25rem repeat(${laneCount}, ${detailed ? '3.25rem' : '1.5rem'}) 0.5rem` }}>
      {week.map((d, i) => {
        const blocked = events.some((e) => e.kind === 'block' && e.from <= d && e.to >= d);
        return (
          <button key={d} type="button" onClick={() => onDay(d)} aria-label={fmtLong(d)}
            style={{ gridColumn: i + 1, gridRow: '1 / -1' }}
            className={`flex items-start justify-center border-l border-slate-200/70 pt-1.5 first:border-l-0 hover:bg-white/60 ${blocked ? 'hatch bg-slate-200/50' : ''}`}>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-sm tabular-nums ${d === todayYmd() ? 'bg-ink font-semibold text-white' : month && d.slice(0, 7) !== month ? 'text-slate-400' : ''}`}>
              {+d.slice(8)}
            </span>
          </button>
        );
      })}
      {bars.map(({ e, start, end, lane, before, after }) => (
        <div key={e.key} data-ribbon={e.kind} style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 2 }}
          className={`pointer-events-none z-10 my-0.5 flex min-w-0 items-center overflow-hidden border px-0.5 text-[10px] sm:px-1.5 font-medium tabular-nums sm:text-xs ${entityTag(e.user)} ${before ? 'rounded-l-none border-l-0' : 'ml-0.5 rounded-l-lg'} ${after ? 'rounded-r-none border-r-0' : 'mr-0.5 rounded-r-lg'}`}>
          {/* En pantallas angostas solo cabe el destino. */}
          <span className="w-full overflow-hidden whitespace-nowrap text-center sm:hidden">{e.kind === 'block' ? 'Mtto' : (e.trip || e.leg).destination}</span>
          <span className={`hidden ${detailed ? 'break-words leading-tight sm:line-clamp-3' : 'truncate sm:block'}`}>{ribbonText(e, detailed)}</span>
        </div>
      ))}
    </div>
  );
}

function DayDetail({ day, events, onBook, onClose }) {
  const list = events.filter((e) => e.from <= day && e.to >= day);
  const blocked = list.some((e) => e.kind === 'block');
  return (
    <Sheet title={fmtLong(day)} onClose={onClose}>
      {list.length === 0 && <p className="mb-4 text-sm text-mute">Aeronave disponible. Sin vuelos ni bloqueos.</p>}
      <ul className="mb-4 space-y-3">
        {list.map((e) => {
          if (e.kind === 'block') {
            return (
              <li key={e.key} className={`rounded-2xl border p-4 ${entityTag('Mantenimiento')}`}>
                <p className="font-semibold">Mantenimiento / No Disponible</p>
                <p className="text-sm">{e.block.reason}</p>
                <p className="text-xs tabular-nums">{fmtShort(e.from)} a {fmtShort(e.to)}</p>
              </li>
            );
          }
          const x = e.trip || e.leg;
          return (
            <li key={e.key} className="rounded-2xl border border-slate-200 bg-white/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold tabular-nums">{x.origin} — {x.destination}</p>
                <Badge user={e.user} />
              </div>
              <p className="text-sm text-mute">{cityOf(x.origin)} ({x.origin}) a {cityOf(x.destination)} ({x.destination})</p>
              <div className="mt-2 text-sm tabular-nums">
                {e.trip ? (
                  <>
                    <p>Salida: {fmtDateTime(e.trip.start)}</p>
                    <p>{e.trip.end ? `Regreso: ${fmtDateTime(e.trip.end)}` : 'Solo Ida'}</p>
                    {e.from < day && e.to > day && <p className="mt-1 font-medium">Aeronave fuera de base</p>}
                  </>
                ) : <p>{e.leg.hours === null ? 'Hora no especificada' : `Horas de vuelo: ${fmtHours(e.leg.hours)}`}</p>}
              </div>
              {e.trip && <div className="mt-2 flex flex-wrap gap-2"><FboTags fbo={e.trip.fbo} /></div>}
            </li>
          );
        })}
      </ul>
      {day < todayYmd() ? null : blocked
        ? <p className="text-sm text-mute">No es posible programar vuelos en esta fecha.</p>
        : <button type="button" className="btn-primary w-full" onClick={() => onBook(day)}><Plus {...icon} />Programar vuelo en esta fecha</button>}
    </Sheet>
  );
}

export default function CalendarView({ state, onBook }) {
  const [mode, setMode] = useState('month');
  const [cursor, setCursor] = useState(todayYmd());
  const [day, setDay] = useState(null);
  const events = calendarEvents(state);
  const first = startOfWeek(cursor);
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const weeks = mode === 'month' ? monthWeeks(cursor) : [week];
  const move = (n) => setCursor(mode === 'month' ? addMonths(cursor, n) : addDays(cursor, n * 7));
  const title = mode === 'month'
    ? `${MONTHS[+cursor.slice(5, 7) - 1]} ${cursor.slice(0, 4)}`
    : `${fmtShort(week[0])} a ${fmtShort(week[6])} ${week[6].slice(0, 4)}`;

  return (
    <section className="glass overflow-hidden" aria-label="Calendario">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <h2 className="mr-auto text-xl font-semibold tabular-nums">{title}</h2>
        <div className="w-44"><Segmented label="Vista" value={mode} onChange={setMode}
          options={[{ value: 'month', label: 'Mes' }, { value: 'week', label: 'Semana' }]} /></div>
        <div className="flex gap-1">
          <button type="button" className="btn-soft !p-2" onClick={() => move(-1)} aria-label="Anterior"><ChevronLeft {...icon} /></button>
          <button type="button" className="btn-soft !py-2" onClick={() => setCursor(todayYmd())}>Hoy</button>
          <button type="button" className="btn-soft !p-2" onClick={() => move(1)} aria-label="Siguiente"><ChevronRight {...icon} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 pb-2 text-center text-xs font-medium text-mute">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>
      {weeks.map((w) => (
        <Week key={w[0]} week={w} events={events} detailed={mode === 'week'} month={mode === 'month' ? cursor.slice(0, 7) : null} onDay={setDay} />
      ))}
      <div className="flex flex-wrap gap-2 border-t border-slate-200/70 p-4">
        {USERS.map((u) => <Badge key={u} user={u} />)}
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${entityTag('Mantenimiento')}`}>Mantenimiento / No Disponible</span>
      </div>
      {day && <DayDetail day={day} events={events} onClose={() => setDay(null)} onBook={(d) => { setDay(null); onBook(d); }} />}
    </section>
  );
}
