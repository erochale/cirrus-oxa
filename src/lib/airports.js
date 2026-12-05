import raw from '../data/airports.json';

export const AIRPORTS = raw.map(([icao, city, name, region, country, alias, rank]) => ({
  icao, city, name, region, country, rank,
}));

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const index = raw.map(([icao, city, name, , , alias], i) => ({
  a: AIRPORTS[i], icao: icao.toLowerCase(), city: norm(city),
  text: norm(`${icao} ${city} ${name} ${alias}`),
}));
const byIcao = new Map(AIRPORTS.map((a) => [a.icao, a]));

// Orden fijo para las búsquedas del área metropolitana de la Ciudad de México.
const METRO = ['MMJC', 'MMTO', 'MMSM', 'MMMX'];

export const airport = (icao) => byIcao.get(icao);
export const cityOf = (icao) => byIcao.get(icao)?.city || icao;

export function searchAirports(query, limit = 8) {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  if (['cdmx', 'mexico city', 'ciudad de mexico'].some((m) => m.startsWith(q) && q.length >= 4)) {
    return METRO.map(airport);
  }
  const words = q.split(/\s+/);
  return index
    .filter((e) => words.every((w) => e.text.includes(w)))
    .map((e) => ({
      e,
      score: (e.icao === q ? 0 : e.city === q ? 1 : e.city.startsWith(q) ? 2 : 3) * 10
        + (e.a.country === 'MX' ? 0 : 3) + e.a.rank,
    }))
    .sort((x, y) => x.score - y.score)
    .slice(0, limit)
    .map((x) => x.e.a);
}

export const FAVORITES = [
  ['MMJC', 'Atizapán'], ['KSAT', 'San Antonio'], ['MMQT', 'Querétaro'], ['MMSM', 'Santa Lucía'],
  ['MMAS', 'Aguascalientes'], ['MMTO', 'Toluca'], ['MMMY', 'Monterrey'], ['MMMX', 'CDMX'],
];
