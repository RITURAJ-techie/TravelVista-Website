const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 389900 paise -> "₹3,899"; 3149790 paise -> "₹31,497.90" */
export const formatINR = (paise: number) => (paise % 100 === 0 ? inrWhole : inrPaise).format(paise / 100);

const TZ = 'Asia/Kolkata';
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true });
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m}m`;
}

export const nights = (startIso: string, endIso: string) =>
  Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 86_400_000);

/** <input type="datetime-local"> value in IST from an ISO string */
export function toIstInput(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16);
}
/** datetime-local value (interpreted as IST) -> ISO string */
export const fromIstInput = (value: string) => new Date(`${value}:00+05:30`).toISOString();

/** Display order everywhere in the UI */
export const OFFERING_TYPES = ['flight', 'train', 'bus', 'tour'] as const;
export const typeLabel = { flight: 'Flight', train: 'Train', bus: 'Bus', tour: 'Tour package' } as const;
export const typePlural = { flight: 'Flights', train: 'Trains', bus: 'Buses', tour: 'Tours' } as const;
export const typePath = { flight: '/flights', train: '/trains', bus: '/buses', tour: '/tours' } as const;
/** What one unit of capacity is called */
export const unitNoun = { flight: 'seat', train: 'seat', bus: 'seat', tour: 'spot' } as const;
export const isTransport = (t: string) => t !== 'tour';
