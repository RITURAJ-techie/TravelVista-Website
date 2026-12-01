/**
 * Travel classes per mode. Every dated offering has one or more fare classes
 * (table `fare_classes`), each with its own price, capacity and booked count.
 *
 * `factor` = typical price relative to the mode's reference class (3A for trains,
 * Economy for flights, AC Seater for buses). It is used to derive the other
 * classes' prices from one known price, roughly matching real fare ratios.
 */
export type Mode = 'flight' | 'train' | 'bus' | 'tour';

export interface FareClassDef {
  code: string;
  label: string;
  short: string;
  factor: number;
  capacity: number; // default seats/berths per departure
  note?: string;
}

export const FARE_CLASS_CATALOG: Record<Mode, FareClassDef[]> = {
  train: [
    { code: 'UR', label: 'Unreserved (General)', short: 'UR', factor: 0.15, capacity: 120, note: 'No seat number. Board any General coach.' },
    { code: 'SL', label: 'Sleeper', short: 'SL', factor: 0.38, capacity: 144 },
    { code: 'CC', label: 'AC Chair Car', short: 'CC', factor: 0.9, capacity: 78 },
    { code: '3A', label: 'AC 3 Tier', short: '3A', factor: 1, capacity: 128 },
    { code: '2A', label: 'AC 2 Tier', short: '2A', factor: 1.42, capacity: 54 },
    { code: 'EC', label: 'Executive Chair Car', short: 'EC', factor: 1.75, capacity: 56 },
    { code: '1A', label: 'AC First Class', short: '1A', factor: 2.4, capacity: 18 },
  ],
  flight: [
    { code: 'ECONOMY', label: 'Economy', short: 'Economy', factor: 1, capacity: 40 },
    { code: 'PREMIUM_ECONOMY', label: 'Premium Economy', short: 'Premium', factor: 1.7, capacity: 12 },
    { code: 'BUSINESS', label: 'Business Class', short: 'Business', factor: 3.4, capacity: 8 },
    { code: 'FIRST', label: 'First Class', short: 'First', factor: 6, capacity: 4 },
  ],
  bus: [
    { code: 'SEATER', label: 'Non-AC Seater', short: 'Seater', factor: 0.65, capacity: 40 },
    { code: 'AC_SEATER', label: 'AC Seater (Chair Car)', short: 'AC Seater', factor: 1, capacity: 40 },
    { code: 'SLEEPER', label: 'Non-AC Sleeper', short: 'Sleeper', factor: 0.9, capacity: 30 },
    { code: 'AC_SLEEPER', label: 'AC Sleeper', short: 'AC Sleeper', factor: 1.35, capacity: 30 },
  ],
  tour: [{ code: 'STANDARD', label: 'Standard package', short: 'Standard', factor: 1, capacity: 15 }],
};

export const ALL_FARE_CLASS_CODES = [...new Set(Object.values(FARE_CLASS_CATALOG).flat().map((c) => c.code))];

export function fareClassDef(mode: Mode, code: string) {
  return FARE_CLASS_CATALOG[mode].find((c) => c.code === code);
}

/** Price of `target` class derived from a known price of `base` class (rounded to whole rupees, in paise). */
export function derivePricePaise(mode: Mode, baseCode: string, basePaise: number, target: string) {
  const base = fareClassDef(mode, baseCode)?.factor ?? 1;
  const t = fareClassDef(mode, target)?.factor ?? 1;
  return Math.max(100, Math.round((basePaise * t) / base / 100) * 100);
}

/** Display order index within the mode's catalog */
export const classOrder = (mode: Mode, code: string) => FARE_CLASS_CATALOG[mode].findIndex((c) => c.code === code);
