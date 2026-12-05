import { nowLocal } from './dates';

export const USERS = ['Rodrigo', 'Rafa', 'Sociedad'];

export const ENTITY = {
  Rodrigo: { tag: 'bg-[#F4CCCC]/70 text-[#7A2727] border-[#E6B8B8]', bar: 'bg-[#E6B8B8]' },
  Rafa: { tag: 'bg-[#FCE5CD]/75 text-[#7C4A15] border-[#F2CFA8]', bar: 'bg-[#F2CFA8]' },
  Sociedad: { tag: 'bg-[#CFE2F3]/75 text-[#1E4976] border-[#B4D0EA]', bar: 'bg-[#B4D0EA]' },
  Mantenimiento: { tag: 'bg-[#E5E7EB]/80 text-[#374151] border-[#D1D5DB] hatch', bar: 'bg-[#D1D5DB]' },
};
export const entityTag = (user) => (ENTITY[user] || ENTITY.Mantenimiento).tag;

const round = (n) => Math.round(n * 10) / 10;

export function periodStats(state) {
  const total = round(state.legs.reduce((s, l) => s + (l.hours || 0), 0));
  const by = USERS.map((user) => {
    const hours = round(state.legs.reduce((s, l) => s + (l.user === user ? l.hours || 0 : 0), 0));
    return { user, hours, pct: total ? (hours / total) * 100 : 0 };
  });
  const other = round(total - by.reduce((s, x) => s + x.hours, 0));
  const target = state.config.target;
  return { total, by, other, target, remaining: round(target - total) };
}

export const fboTags = (f) => (f ? [
  f.transporte && 'Transporte',
  f.catering && 'Catering',
  f.otro && (f.otroText ? `Otro: ${f.otroText}` : 'Otro'),
].filter(Boolean) : []);

export const isLogged = (state, trip) => state.legs.some((l) => trip.legIds.includes(l.id) && l.hours !== null);

export function upcomingTrips(state) {
  const now = nowLocal();
  return state.trips
    .filter((t) => (t.end || t.start) >= now
      && state.legs.some((l) => t.legIds.includes(l.id) && l.hours === null))
    .sort((a, b) => a.start.localeCompare(b.start));
}

// Eventos del calendario: viajes, tramos capturados a mano en la hoja y bloqueos.
export function calendarEvents(state) {
  const trips = state.trips.map((t) => ({
    key: t.id, kind: 'trip', user: t.user, from: t.start.slice(0, 10), to: (t.end || t.start).slice(0, 10), trip: t,
  }));
  const loose = state.legs.filter((l) => !l.tripId).map((l) => ({
    key: l.id, kind: 'leg', user: l.user, from: l.date, to: l.date, leg: l,
  }));
  const blocks = state.blocks.map((b) => ({
    key: b.id, kind: 'block', user: 'Mantenimiento', from: b.start, to: b.end, block: b,
  }));
  return [...blocks, ...trips, ...loose];
}
