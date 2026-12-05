// Las fechas se manejan como texto local "AAAA-MM-DD" y "AAAA-MM-DDTHH:mm"
// para que la zona horaria del dispositivo nunca desplace un vuelo.
export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const LONG_DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const pad = (n) => String(n).padStart(2, '0');
export const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
export const todayYmd = () => toYmd(new Date());
export const nowLocal = () => { const d = new Date(); return `${toYmd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const addDays = (s, n) => { const d = fromYmd(s); d.setDate(d.getDate() + n); return toYmd(d); };
export const addMonths = (s, n) => { const d = fromYmd(s); return toYmd(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
export const startOfWeek = (s) => addDays(s, -((fromYmd(s).getDay() + 6) % 7));

export const fmtDate = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
export const fmtDateTime = (s) => (s ? `${fmtDate(s)} ${s.slice(11, 16)}` : '');
export const fmtShort = (s) => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1].slice(0, 3).toLowerCase()}`;
export const fmtLong = (s) => {
  const d = fromYmd(s);
  const t = `${LONG_DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`;
  return t[0].toUpperCase() + t.slice(1);
};

export const monthWeeks = (s) => {
  const first = `${s.slice(0, 8)}01`;
  const next = addMonths(first, 1);
  const weeks = [];
  for (let day = startOfWeek(first); day < next; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  return weeks;
};

export const fmtHours = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
