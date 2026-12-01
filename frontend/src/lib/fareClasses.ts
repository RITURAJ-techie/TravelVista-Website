import type { OfferingType } from './types';

/** All classes a mode can have, in display order (mirrors backend/src/lib/fareClasses.ts). */
export const CLASS_CATALOG: Record<OfferingType, { code: string; label: string; short: string; blurb: string }[]> = {
  train: [
    { code: 'UR', label: 'Unreserved (General)', short: 'UR', blurb: 'No seat number, any General coach' },
    { code: 'SL', label: 'Sleeper', short: 'SL', blurb: 'Non-AC berths' },
    { code: 'CC', label: 'AC Chair Car', short: 'CC', blurb: 'AC reclining seats' },
    { code: '3A', label: 'AC 3 Tier', short: '3A', blurb: 'AC berths, 6 per bay' },
    { code: '2A', label: 'AC 2 Tier', short: '2A', blurb: 'AC berths with curtains' },
    { code: 'EC', label: 'Executive Chair Car', short: 'EC', blurb: 'Premium AC seats' },
    { code: '1A', label: 'AC First Class', short: '1A', blurb: 'Lockable private cabins' },
  ],
  flight: [
    { code: 'ECONOMY', label: 'Economy', short: 'Economy', blurb: 'Standard seat, cabin bag' },
    { code: 'PREMIUM_ECONOMY', label: 'Premium Economy', short: 'Premium', blurb: 'Extra legroom, priority boarding' },
    { code: 'BUSINESS', label: 'Business Class', short: 'Business', blurb: 'Wide seats, lounge, meals' },
    { code: 'FIRST', label: 'First Class', short: 'First', blurb: 'Private suite, chauffeur' },
  ],
  bus: [
    { code: 'SEATER', label: 'Non-AC Seater', short: 'Seater', blurb: 'Budget push-back seat' },
    { code: 'AC_SEATER', label: 'AC Seater (Chair Car)', short: 'AC Seater', blurb: 'AC reclining seat' },
    { code: 'SLEEPER', label: 'Non-AC Sleeper', short: 'Sleeper', blurb: 'Flat berth, non-AC' },
    { code: 'AC_SLEEPER', label: 'AC Sleeper', short: 'AC Sleeper', blurb: 'Flat berth with AC and curtains' },
  ],
  tour: [{ code: 'STANDARD', label: 'Standard package', short: 'Standard', blurb: 'Everything listed in the package' }],
};
