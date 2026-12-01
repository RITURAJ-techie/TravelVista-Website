/**
 * Builds backend/src/db/data/trains.json from the open DataMeet Indian Railways dataset
 * (https://github.com/datameet/railways, licensed CC0 / public domain).
 *
 *   npm run data:trains                 # downloads the dataset (~100 MB) into backend/.cache/datameet
 *   npm run data:trains -- C:\path\dir   # or use a folder that already has trains.json, schedules.json, stations.json
 *
 * For every train it walks the real stop-by-stop schedule, finds segments from one of our
 * origin cities (Delhi, Mumbai, Bengaluru, Kolkata, Chennai) to one of our destinations
 * (Goa, Jaipur, Agra, Varanasi, Kerala), and keeps the 2 fastest trains per city pair
 * (journeys up to 26 hours).
 *
 * Timings come from the dataset (timetable snapshot, ~2016). The dataset has NO fares, so the
 * fare is ESTIMATED from the segment distance (sum of distances between consecutive stops)
 * with simple per-km rates similar to Indian Railways base fares. The seed labels them "est.".
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SOURCE = 'https://raw.githubusercontent.com/datameet/railways/master';
const FILES = ['trains.json', 'schedules.json', 'stations.json'];

const ORIGINS: Record<string, string[]> = {
  Delhi: ['NDLS', 'NZM', 'DLI', 'DEE', 'ANVT', 'DEC'],
  Mumbai: ['CSTM', 'LTT', 'BCT', 'MMCT', 'DR', 'BDTS', 'PNVL', 'TNA'],
  Bengaluru: ['SBC', 'YPR', 'BNC', 'KJM', 'BNCE'],
  Kolkata: ['HWH', 'KOAA', 'SDAH', 'SHM'],
  Chennai: ['MAS', 'MS', 'MSB'],
};
// destination slug -> station codes (Manali has no railway station)
const DESTINATIONS: Record<string, string[]> = {
  goa: ['MAO', 'KRMI', 'THVM', 'VSG'],
  jaipur: ['JP', 'GADJ'],
  agra: ['AGC', 'AF', 'RKM'],
  varanasi: ['BSB', 'BSBS', 'MUV'],
  kerala: ['ERS', 'ERN', 'TVC', 'ALLP', 'KTYM'],
};
const ALLOWED_TYPES = new Set(['Exp', 'SF', 'Raj', 'Drnt', 'Shtb', 'JShtb', 'GR', 'Mail', 'SKr', 'Hyd']);
const PREMIUM_TYPES = new Set(['Raj', 'Drnt', 'Shtb']); // catering included -> higher fare
const PER_PAIR = 2;
const MAX_MINUTES = 26 * 60; // skip journeys longer than ~a day

interface TrainProps {
  number: string; name: string; type: string; third_ac: number | boolean; chair_car: number | boolean;
  sleeper: number | boolean; second_ac: number | boolean; first_ac: number | boolean; first_class: number | boolean;
}

/** Classes a train runs, from the dataset's coach flags. Express/Mail trains also carry Unreserved (General) coaches. */
function trainClasses(p: TrainProps): string[] {
  const out: string[] = [];
  if (!PREMIUM_TYPES.has(p.type) && p.type !== 'GR') out.push('UR');
  if (p.sleeper) out.push('SL');
  if (p.chair_car) out.push('CC');
  if (p.third_ac) out.push('3A');
  if (p.second_ac) out.push('2A');
  const shatabdi = p.type === 'Shtb' || p.type === 'JShtb';
  // On Shatabdis the "first" class is the Executive Chair Car, not a sleeper 1A coach
  if (shatabdi && (p.first_ac || p.first_class)) out.push('EC');
  if (!shatabdi && p.first_ac) out.push('1A');
  return out.length ? out : ['UR'];
}
interface Stop { train_number: string; station_code: string; station_name: string; day: number | null; arrival: string; departure: string }

export interface TrainSeed {
  number: string;
  name: string;
  type: string;
  from: string; // city
  fromStation: string; // e.g. "NEW DELHI (NDLS)"
  to: string; // station name for display
  slug: string; // destination slug
  departure: string; // HH:MM IST
  minutes: number;
  distanceKm: number;
  cls: string;
  farePaise: number;
  capacity: number;
  /** All classes this train runs (UR, SL, CC, 3A, 2A, EC, 1A); `baseClass` is the one `farePaise` is for */
  classes: string[];
  baseClass: string;
}

async function loadDataset(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  for (const f of FILES) {
    const file = path.join(dir, f);
    if (existsSync(file)) continue;
    console.log(`Downloading ${f} ...`);
    const res = await fetch(`${SOURCE}/${f}`);
    if (!res.ok) throw new Error(`Download of ${f} failed: HTTP ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
  return { trains: read('trains.json'), schedules: read('schedules.json') as Stop[], stations: read('stations.json') };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
function haversineKm([lon1, lat1]: number[], [lon2, lat2]: number[]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bJn\b/, 'Jn');

/** Estimated fare in paise for a class and distance (dataset has no fares). */
export function estimateFarePaise(cls: 'SL' | '3A' | 'CC' | '2S', km: number, premium: boolean, superfast: boolean) {
  const perKm = { SL: 0.55, '3A': 1.45, CC: 1.25, '2S': 0.32 }[cls];
  const min = { SL: 150, '3A': 500, CC: 300, '2S': 60 }[cls];
  let rupees = Math.max(min, km * perKm) + (cls === 'SL' || cls === '2S' ? 20 : 40) + (superfast ? 45 : 0);
  if (premium) rupees *= 1.25;
  return Math.ceil(rupees / 5) * 5 * 100;
}

async function main() {
  const dir = process.argv[2] ?? path.resolve('.cache/datameet');
  const { trains, schedules, stations } = await loadDataset(dir);

  const coords = new Map<string, number[]>();
  for (const f of stations.features) if (f.geometry?.coordinates) coords.set(f.properties.code, f.geometry.coordinates);
  const props = new Map<string, TrainProps>();
  for (const f of trains.features) props.set(f.properties.number, f.properties);

  const stopsByTrain = new Map<string, Stop[]>();
  for (const s of schedules) {
    const list = stopsByTrain.get(s.train_number) ?? [];
    list.push(s);
    stopsByTrain.set(s.train_number, list);
  }
  const cityOf = new Map<string, string>();
  for (const [city, codes] of Object.entries(ORIGINS)) for (const c of codes) cityOf.set(c, city);
  const destOf = new Map<string, string>();
  for (const [slug, codes] of Object.entries(DESTINATIONS)) for (const c of codes) destOf.set(c, slug);

  const candidates: TrainSeed[] = [];
  for (const [number, stops] of stopsByTrain) {
    const p = props.get(number);
    if (!/^\d{5}$/.test(number)) continue; // skip slip coaches like 12463-Slip
    if (!p || !ALLOWED_TYPES.has(p.type) || /spl|special/i.test(p.name)) continue;
    if (stops.some((s) => s.day == null)) continue;
    if (stops.some((s, i) => i > 0 && (s.day as number) < (stops[i - 1].day as number))) continue;

    // best segment for this train: first origin stop -> first destination stop after it
    const i = stops.findIndex((s) => cityOf.has(s.station_code) && s.departure !== 'None');
    if (i < 0) continue;
    const j = stops.findIndex((s, k) => k > i && destOf.has(s.station_code));
    if (j < 0) continue;
    const a = stops[i];
    const b = stops[j];
    const arrival = b.arrival !== 'None' ? b.arrival : b.departure;
    const minutes = ((b.day as number) - (a.day as number)) * 1440 + toMinutes(arrival) - toMinutes(a.departure);
    if (minutes <= 0 || minutes > MAX_MINUTES) continue;

    let km = 0;
    let prev: number[] | undefined;
    for (const s of stops.slice(i, j + 1)) {
      const c = coords.get(s.station_code);
      if (c && prev) km += haversineKm(prev, c);
      if (c) prev = c;
    }
    km = Math.round(km * 1.08); // stops are close together, so a small curvature factor is enough
    if (km < 50) continue;

    const cls = p.third_ac ? '3A' : p.chair_car ? 'CC' : p.sleeper ? 'SL' : '2S';
    const clsName = { '3A': 'AC 3 Tier (3A)', CC: 'AC Chair Car (CC)', SL: 'Sleeper (SL)', '2S': 'Second Sitting (2S)' }[cls];
    candidates.push({
      number,
      name: p.name,
      type: p.type,
      from: cityOf.get(a.station_code)!,
      fromStation: `${title(a.station_name)} (${a.station_code})`,
      to: `${title(b.station_name)} (${b.station_code})`,
      slug: destOf.get(b.station_code)!,
      departure: a.departure.slice(0, 5),
      minutes,
      distanceKm: km,
      cls: clsName,
      farePaise: estimateFarePaise(cls, km, PREMIUM_TYPES.has(p.type), p.type !== 'Exp' && p.type !== 'Mail'),
      capacity: { '3A': 64, CC: 78, SL: 72, '2S': 90 }[cls],
      classes: trainClasses(p),
      baseClass: cls === '2S' ? 'UR' : cls,
    });
  }

  // keep the fastest PER_PAIR trains for each origin city -> destination
  const byPair = new Map<string, TrainSeed[]>();
  for (const c of candidates) {
    const key = `${c.from}->${c.slug}`;
    byPair.set(key, [...(byPair.get(key) ?? []), c]);
  }
  const chosen = [...byPair.values()]
    .flatMap((list) => list.sort((x, y) => x.minutes - y.minutes).slice(0, PER_PAIR))
    .sort((x, y) => x.slug.localeCompare(y.slug) || x.from.localeCompare(y.from) || x.minutes - y.minutes);

  const out = path.resolve('src/db/data/trains.json');
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(
    out,
    JSON.stringify(
      {
        source: 'DataMeet Indian Railways dataset - https://github.com/datameet/railways (CC0). Timetable snapshot c. 2016; fares are estimates.',
        generatedAt: new Date().toISOString().slice(0, 10),
        trains: chosen,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`Scanned ${stopsByTrain.size} trains, ${candidates.length} serve our routes. Wrote ${chosen.length} trains to ${out}`);
  for (const t of chosen) {
    console.log(`  ${t.number.padEnd(6)} ${t.name.slice(0, 42).padEnd(42)} ${t.from.padEnd(9)} -> ${t.to.padEnd(26)} ${String(Math.floor(t.minutes / 60)).padStart(2)}h${String(t.minutes % 60).padStart(2, '0')} ${String(t.distanceKm).padStart(5)} km  ${t.cls.padEnd(19)} ~Rs ${t.farePaise / 100}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
