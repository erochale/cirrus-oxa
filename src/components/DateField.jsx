// Selector propio: los nativos muestran meses y botones en el idioma del dispositivo.
import React, { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTHS, WEEKDAYS, addMonths, fmtDate, monthWeeks, todayYmd } from '../lib/dates';
import { Sheet, icon } from './ui';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export default function DateField({ label, value, onChange, withTime = false }) {
  const [open, setOpen] = useState(false);
  const date = value.slice(0, 10);
  const time = value.slice(11, 16) || '09:00';
  const [month, setMonth] = useState(date || todayYmd());
  const minutes = MINUTES.includes(time.slice(3)) ? MINUTES : [...MINUTES, time.slice(3)].sort();
  const emit = (d, t) => onChange(withTime ? `${d}T${t}` : d);

  return (
    <div className="min-w-0">
      <span className="label">{label}</span>
      <button type="button" className="field flex items-center justify-between gap-2 text-left tabular-nums"
        aria-label={label} onClick={() => { setMonth(date || todayYmd()); setOpen(true); }}>
        <span className={date ? '' : 'text-mute'}>{date ? `${fmtDate(date)}${withTime ? `  ${time}` : ''}` : 'Seleccionar'}</span>
        <CalendarDays {...icon} className="shrink-0 text-mute" />
      </button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" className="btn-soft !p-2" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior"><ChevronLeft {...icon} /></button>
            <span className="font-medium tabular-nums">{MONTHS[+month.slice(5, 7) - 1]} {month.slice(0, 4)}</span>
            <button type="button" className="btn-soft !p-2" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente"><ChevronRight {...icon} /></button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs text-mute">
            {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthWeeks(month).flat().map((d) => (
              <button key={d} type="button" aria-label={fmtDate(d)}
                onClick={() => { emit(d, time); if (!withTime) setOpen(false); }}
                className={`h-10 rounded-xl text-sm tabular-nums ${d === date ? 'bg-ink text-white' : d.slice(0, 7) === month.slice(0, 7) ? 'hover:bg-white' : 'text-slate-400'} ${d === todayYmd() && d !== date ? 'border border-slate-400' : ''}`}>
                {+d.slice(8)}
              </button>
            ))}
          </div>
          {withTime && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label><span className="label">Hora</span>
                <select className="field" value={time.slice(0, 2)} onChange={(e) => emit(date || todayYmd(), `${e.target.value}:${time.slice(3)}`)}>
                  {HOURS.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
              <label><span className="label">Minutos</span>
                <select className="field" value={time.slice(3)} onChange={(e) => emit(date || todayYmd(), `${time.slice(0, 2)}:${e.target.value}`)}>
                  {minutes.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
            </div>
          )}
          <button type="button" className="btn-primary mt-4 w-full" onClick={() => setOpen(false)}>Listo</button>
        </Sheet>
      )}
    </div>
  );
}
