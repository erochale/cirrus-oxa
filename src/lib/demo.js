// Modo demostración: replica en el navegador las acciones de Code.gs.
import { DEMO_PIN } from '../config';
import { addDays, fmtDateTime, todayYmd } from './dates';
import { fboTags } from './model';

const KEY = 'cirrus-oxa-demo-v1';
let memory = null;
const uid = (p) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const round = (n) => Math.round(n * 10) / 10;
const fail = (m) => { throw new Error(m); };

function legsFor(t) {
  const parts = [[t.start, t.origin, t.destination, 'Salida']];
  if (t.type === 'round') parts.push([t.end, t.destination, t.origin, 'Regreso']);
  return parts.map(([when, origin, destination, label]) => {
    const fbo = fboTags(t.fbo);
    return {
      id: uid('L'), tripId: t.id, date: when.slice(0, 10), time: when.slice(11, 16), user: t.user,
      origin, destination, hours: null,
      notes: `${label} ${when.slice(11, 16)}${fbo.length ? ` | FBO: ${fbo.join(', ')}` : ''}`,
    };
  });
}

function seed() {
  const d = (n) => addDays(todayYmd(), n);
  const db = { legs: [], trips: [], blocks: [], base: 1400.8, target: 50, location: 'MMAS' };
  const add = (user, destination, from, to, hours = [], fbo = {}) => {
    const t = {
      id: uid('T'), user, type: to === null ? 'oneway' : 'round', origin: 'MMAS', destination,
      start: `${d(from)}T08:00`, end: to === null ? null : `${d(to)}T18:00`,
      fbo: { transporte: false, catering: false, otro: false, otroText: '', ...fbo },
    };
    const legs = legsFor(t);
    legs.forEach((l, i) => { l.hours = hours[i] ?? null; });
    t.legIds = legs.map((l) => l.id);
    db.trips.push(t);
    db.legs.push(...legs);
  };
  add('Rodrigo', 'MMJC', -24, -23, [1.6, 1.5]);
  add('Rafa', 'KSAT', -18, -15, [3.1, 3.3]);
  add('Sociedad', 'MMQT', -11, -11, [1.0, 1.1]);
  add('Rodrigo', 'MMSM', -6, -5, [1.7, 1.8]);
  add('Rafa', 'MMQT', -2, -2, [2.3, 2.3]);
  add('Rodrigo', 'MMJC', 2, 2, [], { transporte: true });
  add('Rafa', 'KSAT', 7, 10, [], { transporte: true, catering: true });
  add('Sociedad', 'MMSM', 16, null, [], { catering: true });
  db.blocks.push({ id: uid('B'), start: d(12), end: d(14), reason: 'Servicio 50 hrs' });
  return db;
}

function read() {
  if (memory) return memory;
  try { memory = JSON.parse(localStorage.getItem(KEY)); } catch { memory = null; }
  memory = memory || seed();
  return memory;
}
function write(db) {
  memory = db;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* almacenamiento no disponible */ }
}

const periodHours = (db) => round(db.legs.reduce((s, l) => s + (l.hours || 0), 0));
function location(db) {
  const done = db.legs.filter((l) => l.hours !== null)
    .sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`));
  return done.length ? done[done.length - 1].destination : db.location;
}
const view = (db) => JSON.parse(JSON.stringify({
  legs: db.legs, trips: db.trips, blocks: db.blocks,
  config: { ttaf: round(db.base + periodHours(db)), target: db.target, currentLocation: location(db) },
}));

function assertFree(db, t, ignore) {
  const a1 = t.start;
  const a2 = t.end || t.start;
  const block = db.blocks.find((b) => a1.slice(0, 10) <= b.end && a2.slice(0, 10) >= b.start);
  if (block) fail(`La aeronave no está disponible en esas fechas: ${block.reason}.`);
  const clash = db.trips.find((o) => o.id !== ignore
    && ((a1 < (o.end || o.start) && a2 > o.start) || a1 === o.start));
  if (clash) fail(`El horario se cruza con un vuelo de ${clash.user} (${fmtDateTime(clash.start)}).`);
}

function cleanTrip(p) {
  if (!p.destination || !p.origin) fail('Seleccione origen y destino.');
  if (p.origin === p.destination) fail('El origen y el destino deben ser distintos.');
  if (p.type === 'round' && !(p.end > p.start)) fail('El regreso debe ser posterior a la salida.');
  return { ...p, end: p.type === 'round' ? p.end : null, fbo: { ...p.fbo, otroText: p.fbo.otro ? p.fbo.otroText.trim() : '' } };
}

const findTrip = (db, id) => db.trips.find((t) => t.id === id) || fail('El viaje ya no existe.');
const findLeg = (db, id) => db.legs.find((l) => l.id === id) || fail('El tramo ya no existe.');
function assertNoLogged(db, t) {
  if (db.legs.some((l) => t.legIds.includes(l.id) && l.hours !== null)) {
    fail('Este viaje ya tiene horas registradas. Solicite el cambio al piloto en Modo Piloto.');
  }
}
function parseHours(v) {
  const h = Number(String(v).replace(',', '.'));
  if (!(h > 0 && h <= 24)) fail('Capture horas decimales entre 0.1 y 24.');
  return round(h);
}

const actions = {
  createTrip(db, p) {
    const t = { ...cleanTrip(p), id: uid('T') };
    assertFree(db, t);
    const legs = legsFor(t);
    t.legIds = legs.map((l) => l.id);
    db.trips.push(t);
    db.legs.push(...legs);
  },
  updateTrip(db, p) {
    const old = findTrip(db, p.id);
    assertNoLogged(db, old);
    const t = { ...cleanTrip(p), id: old.id };
    assertFree(db, t, old.id);
    const legs = legsFor(t);
    t.legIds = legs.map((l) => l.id);
    db.legs = db.legs.filter((l) => !old.legIds.includes(l.id)).concat(legs);
    db.trips = db.trips.map((x) => (x.id === t.id ? t : x));
  },
  cancelTrip(db, p) {
    const t = findTrip(db, p.id);
    assertNoLogged(db, t);
    db.legs = db.legs.filter((l) => !t.legIds.includes(l.id));
    db.trips = db.trips.filter((x) => x.id !== t.id);
  },
  verifyPin() {},
  logHours(db, p) {
    const leg = findLeg(db, p.legId);
    if (leg.hours !== null) fail('Este tramo ya tiene horas registradas.');
    leg.hours = parseHours(p.hours);
  },
  updateLeg(db, p) {
    const leg = findLeg(db, p.legId);
    if (!p.origin || !p.destination) fail('Seleccione origen y destino.');
    const hours = p.hours === '' || p.hours === null ? null : parseHours(p.hours);
    const trip = db.trips.find((t) => t.legIds.includes(leg.id));
    if (trip) {
      const i = trip.legIds.indexOf(leg.id);
      const when = `${p.date}T${p.time || leg.time || '12:00'}`;
      if (trip.type === 'round' && (i === 0 ? when >= trip.end : when <= trip.start)) fail('El regreso debe ser posterior a la salida.');
      trip[i === 0 ? 'start' : 'end'] = when;
      trip.user = p.user;
      if (i === 0) { trip.origin = p.origin; trip.destination = p.destination; }
      db.legs.forEach((l) => { if (trip.legIds.includes(l.id)) l.user = p.user; });
    }
    Object.assign(leg, { date: p.date, time: p.time || leg.time, user: p.user, origin: p.origin, destination: p.destination, hours, notes: p.notes });
  },
  deleteLeg(db, p) {
    const leg = findLeg(db, p.legId);
    db.legs = db.legs.filter((l) => l.id !== leg.id);
    const trip = db.trips.find((t) => t.legIds.includes(leg.id));
    if (!trip) return;
    const i = trip.legIds.indexOf(leg.id);
    trip.legIds.splice(i, 1);
    if (!trip.legIds.length) { db.trips = db.trips.filter((t) => t !== trip); return; }
    if (i === 0) Object.assign(trip, { start: trip.end, origin: trip.destination, destination: trip.origin });
    Object.assign(trip, { type: 'oneway', end: null });
  },
  addBlock(db, p) {
    if (!p.reason.trim()) fail('Indique el motivo del bloqueo.');
    if (p.end < p.start) fail('La fecha final no puede ser anterior a la inicial.');
    db.blocks.push({ id: uid('B'), start: p.start, end: p.end, reason: p.reason.trim() });
  },
  removeBlock(db, p) { db.blocks = db.blocks.filter((b) => b.id !== p.id); },
  updateConfig(db, p) {
    if (p.ttaf !== undefined) {
      if (!(Number(p.ttaf) >= periodHours(db))) fail('El TTAF no puede ser menor que las horas del periodo actual.');
      db.base = round(Number(p.ttaf) - periodHours(db));
    }
    if (p.target !== undefined) {
      if (!(Number(p.target) > 0)) fail('La meta del periodo debe ser mayor que cero.');
      db.target = Number(p.target);
    }
  },
  closePeriod(db) {
    const done = db.legs.filter((l) => l.hours !== null);
    if (!done.length) fail('No hay horas registradas en el periodo actual.');
    db.history = [...(db.history || []), { closed: todayYmd(), total: periodHours(db), legs: done }];
    db.location = location(db);
    db.base = round(db.base + periodHours(db));
    const ids = done.map((l) => l.id);
    db.legs = db.legs.filter((l) => !ids.includes(l.id));
    db.trips = db.trips.filter((t) => {
      const rest = t.legIds.filter((id) => !ids.includes(id));
      if (rest.length && rest.length < t.legIds.length) {
        Object.assign(t, { origin: t.destination, destination: t.origin, start: t.end, end: null, type: 'oneway' });
      }
      t.legIds = rest;
      return rest.length > 0;
    });
  },
};

export async function demoRequest(action, payload, pin) {
  const db = JSON.parse(JSON.stringify(read()));
  if (action !== 'getState') {
    if (!['createTrip', 'updateTrip', 'cancelTrip'].includes(action) && pin !== DEMO_PIN) fail('PIN incorrecto.');
    actions[action](db, payload);
  }
  write(db);
  return { state: view(db) };
}
