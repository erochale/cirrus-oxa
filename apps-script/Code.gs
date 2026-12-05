/**
 * Bitácora y Agenda - Cirrus OXA (N56RR)
 * Backend en Google Apps Script. Se pega en Extensiones > Apps Script
 * del mismo Google Sheets que contiene la bitácora.
 */

// ======================= CONFIGURACIÓN =======================
var SPREADSHEET_ID = '';                 // Vacío si el script está vinculado a la hoja
var LOG_SHEET_NAME = 'Bitácora de Vuelo';
var LOG_HEADER_ROW = 9;                  // Fila de encabezados (se autodetecta si difiere)
var PILOT_PIN = '2026';                  // PIN de Modo Piloto (cámbielo)
var WHATSAPP_RECIPIENTS = [
  // Cada número activa CallMeBot y recibe su propia apikey.
  { phone: 'PHONE', apikey: 'APIKEY' }
];
// =============================================================

var STATE_SHEET = 'App_State';
var HIST_SHEET = 'Historial_Periodos';
var HIST_LEGS_SHEET = 'Historial_Vuelos';
var USERS = ['Rodrigo', 'Rafa', 'Sociedad'];
var HEADERS = ['Fecha', 'Usuario', 'Origen', 'Destino', 'Horas de vuelo', 'Notas / Comentarios'];

function doGet() {
  return respond_(function () {
    return withLock_(function () { return { state: publicState_(load_()) }; });
  });
}

function doPost(e) {
  return respond_(function () {
    var req = JSON.parse(e.postData.contents);
    var handlers = {
      createTrip: createTrip_, updateTrip: updateTrip_, cancelTrip: cancelTrip_,
      verifyPin: function () { return null; },
      logHours: logHours_, updateLeg: updateLeg_, deleteLeg: deleteLeg_,
      addBlock: addBlock_, removeBlock: removeBlock_,
      updateConfig: updateConfig_, closePeriod: closePeriod_
    };
    var open = ['createTrip', 'updateTrip', 'cancelTrip'];
    if (!handlers.hasOwnProperty(req.action)) fail_('Acción no reconocida.');
    if (open.indexOf(req.action) === -1) requirePin_(req.pin);

    var result = withLock_(function () {
      var message = handlers[req.action](load_(), req.payload || {});
      SpreadsheetApp.flush();
      return { message: message, state: publicState_(load_()) };
    });
    // El aviso se envía fuera del bloqueo para no frenar a otros usuarios.
    var out = { state: result.state };
    if (result.message && !sendWhatsAppAlert(result.message)) {
      out.warning = 'Los cambios se guardaron, pero no se pudo enviar el aviso por WhatsApp.';
    }
    return out;
  });
}

// ======================= WHATSAPP =======================
function sendWhatsAppAlert(message) {
  var ok = true;
  var sent = 0;
  WHATSAPP_RECIPIENTS.forEach(function (r) {
    if (!r.phone || r.phone === 'PHONE' || !r.apikey || r.apikey === 'APIKEY') return;
    try {
      var url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(r.phone) +
        '&text=' + encodeURIComponent(message) + '&apikey=' + encodeURIComponent(r.apikey);
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (res.getResponseCode() >= 300) ok = false; else sent++;
    } catch (err) {
      console.error('CallMeBot: ' + err);
      ok = false;
    }
  });
  return ok && sent > 0;
}

/** Ejecutar manualmente una vez para autorizar permisos y probar el aviso. */
function probarWhatsApp() {
  console.log(sendWhatsAppAlert('CIRRUS OXA (N56RR) - Prueba de notificación'));
}

function tripMessage_(title, t) {
  var fbo = fboList_(t.fbo, true);
  return [
    'CIRRUS OXA (N56RR) - ' + title,
    'Usuario: ' + t.user,
    'Ruta: ' + t.origin + ' - ' + t.destination + ' (' + (t.type === 'round' ? 'Ida y Vuelta' : 'Solo Ida') + ')',
    'Salida: ' + human_(t.start),
    'Regreso: ' + (t.type === 'round' ? human_(t.end) : 'No aplica'),
    'FBO: ' + (fbo.length ? fbo.join(', ') : 'Ninguno')
  ].join('\n');
}

// ======================= RESERVAS =======================
function createTrip_(db, p) {
  var t = cleanTrip_(p);
  t.id = uid_('T');
  assertFree_(db, t, null);
  t.legIds = [];
  appendTripLegs_(db, t);
  db.trips.push(t);
  save_(db);
  return tripMessage_('Nueva Reserva', t);
}

function updateTrip_(db, p) {
  var old = findTrip_(db, p.id);
  assertNoLogged_(db, old);
  var t = cleanTrip_(p);
  t.id = old.id;
  assertFree_(db, t, old.id);
  removeLegRows_(db, old.legIds);
  t.legIds = [];
  appendTripLegs_(db, t);
  db.trips = db.trips.map(function (x) { return x.id === t.id ? t : x; });
  save_(db);
  return tripMessage_('Reserva Modificada', t);
}

function cancelTrip_(db, p) {
  var t = findTrip_(db, p.id);
  assertNoLogged_(db, t);
  removeLegRows_(db, t.legIds);
  db.trips = db.trips.filter(function (x) { return x.id !== t.id; });
  save_(db);
  return tripMessage_('Reserva Cancelada', t);
}

function cleanTrip_(p) {
  var t = {
    user: p.user,
    type: p.type === 'oneway' ? 'oneway' : 'round',
    origin: icao_(p.origin),
    destination: icao_(p.destination),
    start: dateTime_(p.start),
    end: null,
    fbo: {
      transporte: !!(p.fbo && p.fbo.transporte),
      catering: !!(p.fbo && p.fbo.catering),
      otro: !!(p.fbo && p.fbo.otro),
      otroText: ''
    }
  };
  if (USERS.indexOf(t.user) === -1) fail_('Seleccione quién vuela.');
  if (t.origin === t.destination) fail_('El origen y el destino deben ser distintos.');
  if (t.type === 'round') {
    t.end = dateTime_(p.end);
    if (t.end <= t.start) fail_('El regreso debe ser posterior a la salida.');
  }
  if (t.fbo.otro) t.fbo.otroText = String(p.fbo.otroText || '').trim().slice(0, 120);
  return t;
}

/** Impide reservas encimadas con otros viajes pendientes o con bloqueos. */
function assertFree_(db, t, ignoreId) {
  var a1 = t.start, a2 = t.end || t.start;
  db.blocks.forEach(function (b) {
    if (a1.slice(0, 10) <= b.end && a2.slice(0, 10) >= b.start) {
      fail_('La aeronave no está disponible en esas fechas: ' + b.reason + '.');
    }
  });
  db.trips.forEach(function (o) {
    if (o.id === ignoreId) return;
    var b1 = o.start, b2 = o.end || o.start;
    if ((a1 < b2 && a2 > b1) || a1 === b1) {
      fail_('El horario se cruza con un vuelo de ' + o.user + ' (' + human_(o.start) + ').');
    }
  });
}

function assertNoLogged_(db, t) {
  var logged = db.legs.some(function (l) { return t.legIds.indexOf(l.id) > -1 && l.hours !== null; });
  if (logged) fail_('Este viaje ya tiene horas registradas. Solicite el cambio al piloto en Modo Piloto.');
}

function appendTripLegs_(db, t) {
  var parts = [{ when: t.start, from: t.origin, to: t.destination, label: 'Salida' }];
  if (t.type === 'round') parts.push({ when: t.end, from: t.destination, to: t.origin, label: 'Regreso' });
  parts.forEach(function (x) {
    var id = uid_('L');
    var fbo = fboList_(t.fbo, false);
    var notes = x.label + ' ' + x.when.slice(11, 16) + (fbo.length ? ' | FBO: ' + fbo.join(', ') : '');
    appendRow_(db.sheet, db.pos, [sheetDate_(x.when.slice(0, 10)), t.user, x.from, x.to, '', safeText_(notes)], id);
    t.legIds.push(id);
  });
}

// ======================= MODO PILOTO =======================
function logHours_(db, p) {
  var leg = findLeg_(db, p.legId);
  if (leg.hours !== null) fail_('Este tramo ya tiene horas registradas.');
  db.sheet.getRange(leg.row, db.pos.col + 4).setValue(hours_(p.hours));
  save_(db);
  return null;
}

function updateLeg_(db, p) {
  var leg = findLeg_(db, p.legId);
  if (USERS.indexOf(p.user) === -1) fail_('Seleccione un usuario válido.');
  var date = date_(p.date);
  var from = icao_(p.origin), to = icao_(p.destination);
  var hours = (p.hours === null || p.hours === '') ? '' : hours_(p.hours);
  var routeChanged = date !== leg.date || p.user !== leg.user || from !== leg.origin ||
    to !== leg.destination || (p.time || null) !== leg.time;
  var current = tripOfLeg_(db, leg.id);
  if (current && current.type === 'round') {
    var when = date + 'T' + (p.time || leg.time || '12:00');
    if (current.legIds.indexOf(leg.id) === 0 ? when >= current.end : when <= current.start) {
      fail_('El regreso debe ser posterior a la salida.');
    }
  }

  db.sheet.getRange(leg.row, db.pos.col, 1, 6).setValues([[
    sheetDate_(date), p.user, from, to, hours, safeText_(String(p.notes || '').slice(0, 300))
  ]]);

  var trip = tripOfLeg_(db, leg.id);
  if (!trip) return null;
  var i = trip.legIds.indexOf(leg.id);
  var key = i === 0 ? 'start' : 'end';
  var time = /^\d\d:\d\d$/.test(p.time || '') ? p.time : (trip[key] || '').slice(11, 16) || '12:00';
  trip[key] = date + 'T' + time;
  trip.user = p.user;
  if (i === 0) { trip.origin = from; trip.destination = to; }
  // Un viaje con dos tramos comparte usuario.
  trip.legIds.forEach(function (id) {
    var other = db.legs.filter(function (l) { return l.id === id; })[0];
    if (other) db.sheet.getRange(other.row, db.pos.col + 1).setValue(p.user);
  });
  save_(db);
  return routeChanged ? tripMessage_('Reserva Modificada', trip) : null;
}

function deleteLeg_(db, p) {
  var leg = findLeg_(db, p.legId);
  var trip = tripOfLeg_(db, leg.id);
  var message = null;
  removeLegRows_(db, [leg.id]);
  if (trip) {
    var i = trip.legIds.indexOf(leg.id);
    var before = JSON.parse(JSON.stringify(trip));
    trip.legIds.splice(i, 1);
    if (!trip.legIds.length) {
      db.trips = db.trips.filter(function (x) { return x.id !== trip.id; });
      message = tripMessage_('Reserva Cancelada', before);
    } else {
      if (i === 0) {
        trip.start = trip.end;
        trip.origin = before.destination;
        trip.destination = before.origin;
      }
      trip.type = 'oneway';
      trip.end = null;
      message = tripMessage_('Reserva Modificada', trip);
    }
    save_(db);
  }
  return message;
}

function addBlock_(db, p) {
  var b = { id: uid_('B'), start: date_(p.start), end: date_(p.end), reason: String(p.reason || '').trim().slice(0, 80) };
  if (!b.reason) fail_('Indique el motivo del bloqueo.');
  if (b.end < b.start) fail_('La fecha final no puede ser anterior a la inicial.');
  db.blocks.push(b);
  save_(db);
  return null;
}

function removeBlock_(db, p) {
  db.blocks = db.blocks.filter(function (b) { return b.id !== p.id; });
  save_(db);
  return null;
}

function updateConfig_(db, p) {
  if (p.ttaf !== undefined) {
    var ttaf = Number(p.ttaf);
    if (!isFinite(ttaf) || ttaf < periodHours_(db)) fail_('El TTAF no puede ser menor que las horas del periodo actual.');
    db.config.ttafBase = round_(ttaf - periodHours_(db));
  }
  if (p.target !== undefined) {
    var target = Number(p.target);
    if (!isFinite(target) || target <= 0) fail_('La meta del periodo debe ser mayor que cero.');
    db.config.target = target;
  }
  save_(db);
  return null;
}

/** Archiva los tramos volados y deja en la bitácora solo los pendientes. */
function closePeriod_(db) {
  var done = db.legs.filter(function (l) { return l.hours !== null; });
  if (!done.length) fail_('No hay horas registradas en el periodo actual.');
  var total = periodHours_(db);
  var by = USERS.map(function (u) {
    return round_(done.reduce(function (s, l) { return s + (l.user === u ? l.hours : 0); }, 0));
  });
  var closed = new Date();
  var ttaf = round_(db.config.ttafBase + total);

  var hist = ensureSheet_(db.ss, HIST_SHEET,
    ['Fecha de cierre', 'Horas del periodo', 'Meta', 'Rodrigo', 'Rafa', 'Sociedad', 'TTAF al cierre']);
  hist.appendRow([closed, total, db.config.target].concat(by, [ttaf]));
  var legsSheet = ensureSheet_(db.ss, HIST_LEGS_SHEET, ['Fecha de cierre'].concat(HEADERS));
  done.forEach(function (l) {
    legsSheet.appendRow([closed, sheetDate_(l.date), l.userRaw, l.origin, l.destination, l.hours, safeText_(l.notes)]);
  });
  SpreadsheetApp.flush();

  db.config.currentLocation = currentLocation_(db);
  db.config.ttafBase = ttaf;
  var ids = done.map(function (l) { return l.id; });
  removeLegRows_(db, ids);
  db.trips.forEach(function (t) {
    var rest = t.legIds.filter(function (id) { return ids.indexOf(id) === -1; });
    if (rest.length && rest.length < t.legIds.length) {
      // Queda solo el regreso pendiente.
      var o = t.origin;
      t.origin = t.destination; t.destination = o;
      t.start = t.end; t.end = null; t.type = 'oneway';
    }
    t.legIds = rest;
  });
  db.trips = db.trips.filter(function (t) { return t.legIds.length; });
  save_(db);
  return null;
}

// ======================= LECTURA / ESCRITURA =======================
function load_() {
  var ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!sheet) fail_('No existe la pestaña "' + LOG_SHEET_NAME + '".');
  var pos = findHeader_(sheet);
  var tz = ss.getSpreadsheetTimeZone();
  var db = {
    ss: ss, sheet: sheet, pos: pos, tz: tz, trips: [], blocks: [], legs: [],
    config: { ttafBase: 0, target: 50, currentLocation: 'MMAS' }
  };

  var st = ensureSheet_(ss, STATE_SHEET, ['Tipo', 'ID', 'JSON'], true);
  if (st.getLastRow() > 1) {
    st.getRange(2, 1, st.getLastRow() - 1, 3).getValues().forEach(function (r) {
      if (!r[2]) return;
      var data = JSON.parse(r[2]);
      if (r[0] === 'trip') db.trips.push(data);
      if (r[0] === 'Maintenance_Blocks') db.blocks.push(data);
      if (r[0] === 'Config') {
        db.config.ttafBase = Number(data.TTAF_Base) || 0;
        db.config.target = Number(data.Period_Target_Hours) || 50;
        db.config.currentLocation = data.Current_Location || 'MMAS';
      }
    });
  }

  var n = sheet.getLastRow() - pos.row;
  if (n > 0) {
    var range = sheet.getRange(pos.row + 1, pos.col, n, 6);
    var values = range.getValues();
    var notes = sheet.getRange(pos.row + 1, pos.col, n, 1).getNotes();
    var seen = {};
    values.forEach(function (v, i) {
      var date = readDate_(v[0], tz);
      if (!date || (!v[2] && !v[3])) return;
      var id = String(notes[i][0] || '').match(/ID:(L[\w-]+)/);
      id = id ? id[1] : '';
      if (!id || seen[id]) {                    // Fila capturada o copiada a mano
        id = uid_('L');
        sheet.getRange(pos.row + 1 + i, pos.col).setNote('ID:' + id);
      }
      seen[id] = true;
      var raw = String(v[1]).trim();
      var user = USERS.filter(function (u) { return raw.toLowerCase().indexOf(u.toLowerCase()) === 0; })[0] || raw;
      var hours = (v[4] === '' || v[4] === null) ? null : Number(String(v[4]).replace(',', '.'));
      db.legs.push({
        id: id, row: pos.row + 1 + i, date: date, user: user, userRaw: raw,
        origin: String(v[2]).trim().toUpperCase(), destination: String(v[3]).trim().toUpperCase(),
        hours: (hours === null || !isFinite(hours)) ? null : hours, notes: String(v[5] || ''),
        time: null, tripId: null
      });
    });
  }

  // La hoja manda: los cambios manuales de fecha, usuario o ruta se reflejan en el viaje.
  var byId = {};
  db.legs.forEach(function (l) { byId[l.id] = l; });
  db.trips = db.trips.filter(function (t) {
    t.legIds = t.legIds.filter(function (id) { return byId[id]; });
    if (!t.legIds.length) return false;
    if (t.type === 'round' && t.legIds.length < 2) { t.type = 'oneway'; t.end = null; }
    t.legIds.forEach(function (id, i) {
      var l = byId[id], key = i === 0 ? 'start' : 'end';
      t[key] = l.date + 'T' + ((t[key] || '').slice(11, 16) || '12:00');
      l.time = t[key].slice(11, 16);
      l.tripId = t.id;
      if (i === 0) { t.user = l.user; t.origin = l.origin; t.destination = l.destination; }
    });
    return true;
  });
  return db;
}

function save_(db) {
  var st = db.ss.getSheetByName(STATE_SHEET);
  var rows = [['Config', 'config', JSON.stringify({
    TTAF: round_(db.config.ttafBase + periodHours_(load_legsOnly_(db))),
    TTAF_Base: db.config.ttafBase,
    Period_Target_Hours: db.config.target,
    Current_Location: db.config.currentLocation
  })]];
  db.trips.forEach(function (t) { rows.push(['trip', t.id, JSON.stringify(t)]); });
  db.blocks.forEach(function (b) { rows.push(['Maintenance_Blocks', b.id, JSON.stringify(b)]); });
  if (st.getLastRow() > 1) st.getRange(2, 1, st.getLastRow() - 1, 3).clearContent();
  st.getRange(2, 1, rows.length, 3).setValues(rows);
}

/** Relee las horas de la hoja para que el TTAF guardado quede al día. */
function load_legsOnly_(db) {
  var n = db.sheet.getLastRow() - db.pos.row;
  if (n <= 0) return { legs: [] };
  var values = db.sheet.getRange(db.pos.row + 1, db.pos.col, n, 6).getValues();
  return {
    legs: values.filter(function (v) { return readDate_(v[0], db.tz) && v[4] !== ''; })
      .map(function (v) { return { hours: Number(String(v[4]).replace(',', '.')) || 0 }; })
  };
}

function publicState_(db) {
  return {
    legs: db.legs.map(function (l) {
      return {
        id: l.id, date: l.date, user: l.user, origin: l.origin, destination: l.destination,
        hours: l.hours, notes: l.notes, time: l.time, tripId: l.tripId
      };
    }),
    trips: db.trips,
    blocks: db.blocks,
    config: {
      ttaf: round_(db.config.ttafBase + periodHours_(db)),
      target: db.config.target,
      currentLocation: currentLocation_(db)
    }
  };
}

function periodHours_(db) {
  return round_(db.legs.reduce(function (s, l) { return s + (l.hours || 0); }, 0));
}

function currentLocation_(db) {
  var done = db.legs.filter(function (l) { return l.hours !== null; });
  done.sort(function (a, b) {
    var x = a.date + (a.time || ''), y = b.date + (b.time || '');
    return x < y ? -1 : x > y ? 1 : a.row - b.row;
  });
  return done.length ? done[done.length - 1].destination : db.config.currentLocation;
}

function findHeader_(sheet) {
  var rows = Math.min(Math.max(sheet.getLastRow(), LOG_HEADER_ROW), 30);
  var cols = Math.max(sheet.getLastColumn(), 6);
  var values = sheet.getRange(1, 1, rows, cols).getValues();
  for (var r = 0; r < values.length; r++) {
    for (var c = 0; c + 1 < values[r].length; c++) {
      if (String(values[r][c]).trim().toLowerCase() === 'fecha' &&
          String(values[r][c + 1]).trim().toLowerCase() === 'usuario') {
        return { row: r + 1, col: c + 1 };
      }
    }
  }
  fail_('No se encontraron los encabezados "Fecha" y "Usuario" en la bitácora.');
}

/** Escribe después del último tramo sin tocar columnas ajenas a la tabla. */
function appendRow_(sheet, pos, values, id) {
  var tz = sheet.getParent().getSpreadsheetTimeZone();
  var last = pos.row;
  var n = sheet.getLastRow() - pos.row;
  if (n > 0) {
    sheet.getRange(pos.row + 1, pos.col, n, 1).getValues().forEach(function (v, i) {
      if (readDate_(v[0], tz)) last = pos.row + 1 + i;
    });
  }
  if (last >= sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);
  var target = sheet.getRange(last + 1, pos.col, 1, 6);
  var occupied = target.getValues()[0].some(function (v) { return v !== ''; });
  if (occupied) {                               // Por ejemplo, una fila de totales
    target.insertCells(SpreadsheetApp.Dimension.ROWS);
    target = sheet.getRange(last + 1, pos.col, 1, 6);
  }
  target.setValues([values]);
  sheet.getRange(last + 1, pos.col).setNumberFormat('dd/mm/yyyy').setNote('ID:' + id);
  sheet.getRange(last + 1, pos.col + 4).setNumberFormat('0.0');
}

function removeLegRows_(db, ids) {
  var n = db.sheet.getLastRow() - db.pos.row;
  if (n <= 0) return;
  var notes = db.sheet.getRange(db.pos.row + 1, db.pos.col, n, 1).getNotes();
  for (var i = notes.length - 1; i >= 0; i--) {
    var m = String(notes[i][0]).match(/ID:(L[\w-]+)/);
    if (m && ids.indexOf(m[1]) > -1) {
      db.sheet.getRange(db.pos.row + 1 + i, db.pos.col, 1, 6).deleteCells(SpreadsheetApp.Dimension.ROWS);
    }
  }
  // Las filas se desplazaron: se actualizan las referencias en memoria.
  db.legs = db.legs.filter(function (l) { return ids.indexOf(l.id) === -1; });
  var fresh = db.sheet.getLastRow() - db.pos.row;
  if (fresh > 0) {
    var after = db.sheet.getRange(db.pos.row + 1, db.pos.col, fresh, 1).getNotes();
    after.forEach(function (note, i) {
      db.legs.forEach(function (l) { if (note[0] === 'ID:' + l.id) l.row = db.pos.row + 1 + i; });
    });
  }
}

function ensureSheet_(ss, name, headers, hidden) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    if (hidden) sheet.hideSheet();
  }
  return sheet;
}

// ======================= UTILIDADES =======================
function respond_(fn) {
  var body;
  try {
    body = fn();
    body.ok = true;
  } catch (err) {
    console.error(err);
    body = { ok: false, error: err.userMessage || 'Error interno del servidor. Revise las ejecuciones en Apps Script.' };
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function requirePin_(pin) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pinFails')) || 0;
  if (fails >= 5) fail_('Demasiados intentos. Espere 10 minutos.');
  if (String(pin) !== PILOT_PIN) {
    cache.put('pinFails', String(fails + 1), 600);
    fail_('PIN incorrecto.');
  }
  cache.remove('pinFails');
}

function fail_(message) {
  var err = new Error(message);
  err.userMessage = message;
  throw err;
}

function findTrip_(db, id) {
  var t = db.trips.filter(function (x) { return x.id === id; })[0];
  if (!t) fail_('El viaje ya no existe. Actualice la pantalla.');
  return t;
}

function findLeg_(db, id) {
  var l = db.legs.filter(function (x) { return x.id === id; })[0];
  if (!l) fail_('El tramo ya no existe. Actualice la pantalla.');
  return l;
}

function tripOfLeg_(db, legId) {
  return db.trips.filter(function (t) { return t.legIds.indexOf(legId) > -1; })[0];
}

function fboList_(f, plain) {
  var out = [];
  if (f.transporte) out.push('Transporte');
  if (f.catering) out.push('Catering');
  if (f.otro) out.push(!plain && f.otroText ? 'Otro: ' + f.otroText : 'Otro');
  return out;
}

function icao_(v) {
  var s = String(v || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(s)) fail_('Seleccione un aeropuerto válido (código OACI de 4 caracteres).');
  return s;
}

function date_(v) {
  if (!/^\d{4}-\d\d-\d\d$/.test(v || '')) fail_('Fecha no válida.');
  return v;
}

function dateTime_(v) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v || '')) fail_('Fecha y hora no válidas.');
  return v;
}

function hours_(v) {
  var h = Number(String(v).replace(',', '.'));
  if (!isFinite(h) || h <= 0 || h > 24) fail_('Capture horas decimales entre 0.1 y 24.');
  return round_(h);
}

/** Evita que un texto libre se interprete como fórmula. */
function safeText_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }

function round_(n) { return Math.round(n * 10) / 10; }

function uid_(prefix) { return prefix + '-' + Utilities.getUuid().slice(0, 8); }

function human_(dt) {
  return dt.slice(8, 10) + '/' + dt.slice(5, 7) + '/' + dt.slice(0, 4) + ' ' + dt.slice(11, 16);
}

function sheetDate_(ymd) {
  var ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  return Utilities.parseDate(ymd + ' 12:00', ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm');
}

function readDate_(v, tz) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  var m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : null;
}
