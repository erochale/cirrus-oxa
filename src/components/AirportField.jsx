import React, { useState } from 'react';
import { airport, searchAirports } from '../lib/airports';

const describe = (icao) => {
  const a = airport(icao);
  return a ? `${a.city} (${a.icao})` : icao;
};

export default function AirportField({ label, value, onChange }) {
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const results = query ? searchAirports(query) : [];
  const pick = (a) => { onChange(a.icao); setQuery(null); };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && query !== null) { e.preventDefault(); if (results[active]) pick(results[active]); }
    if (e.key === 'Escape') setQuery(null);
  };

  return (
    <div className="relative min-w-0">
      <label className="block scroll-mt-4">
        <span className="label">{label}</span>
        <input className="field" autoComplete="off" placeholder="Ciudad o aeropuerto"
          value={query ?? (value ? describe(value) : '')}
          onFocus={(e) => {
            setQuery(''); setActive(0);
            // En teléfono se sube el campo para que la lista no quede bajo el teclado o la barra.
            if (window.matchMedia('(max-width: 639px)').matches) e.target.closest('label').scrollIntoView({ block: 'start', behavior: 'smooth' });
          }}
          onBlur={() => setQuery(null)}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown} />
      </label>
      {query !== null && query.trim().length >= 2 && (
        <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-xl backdrop-blur-xl">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-mute">Sin resultados en México o Estados Unidos</li>}
          {results.map((a, i) => (
            <li key={a.icao}>
              <button type="button" onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => { pick(a); e.currentTarget.closest('.relative').querySelector('input').blur(); }}
                className={`w-full rounded-xl px-3 py-2 text-left ${i === active ? 'bg-slate-100' : 'hover:bg-slate-100'}`}>
                <span className="block text-sm font-medium">{a.city}</span>
                <span className="block truncate text-xs text-mute">{a.name}, {a.region}, {a.country === 'MX' ? 'México' : 'EE. UU.'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
