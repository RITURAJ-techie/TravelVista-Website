export type OfferingType = 'flight' | 'bus' | 'train' | 'tour';
export type TransportMode = Exclude<OfferingType, 'tour'>;
export type Role = 'customer' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: string;
}

export interface Destination {
  id: number;
  name: string;
  slug: string;
  state: string;
  country: string;
  description: string;
  imageUrl: string;
  featured: boolean;
  isActive: boolean;
  counts?: Record<OfferingType, number>;
}

/** A flight, bus or train service. Its dated departures are offerings. */
export interface TransportRoute {
  id: number;
  mode: TransportMode;
  destinationId: number;
  operator: string;
  serviceNumber: string;
  serviceName: string | null;
  serviceClass: string;
  departureCity: string;
  departurePoint: string | null;
  arrivalCity: string;
  durationMinutes: number;
  sourceNote: string | null;
  isActive: boolean;
}
export interface TourPackage {
  id: number;
  destinationId: number;
  title: string;
  description: string;
  durationDays: number;
  inclusions: string;
  imageUrl: string;
  instagramUrl: string | null;
  isActive: boolean;
}

/** One travel class on an offering (Sleeper, 3A, Economy, AC Sleeper, Standard ...) with its own price and seats */
export interface FareClass {
  id: number;
  code: string;
  label: string;
  short: string;
  note?: string;
  pricePaise: number;
  capacity: number;
  bookedCount: number;
  remaining: number;
}

export interface Offering {
  id: number;
  type: OfferingType;
  title: string;
  subtitle: string;
  imageUrl: string;
  unitLabel: string;
  destination: Pick<Destination, 'id' | 'name' | 'slug' | 'state' | 'imageUrl'>;
  startAt: string;
  endAt: string;
  pricePaise: number;
  capacity: number;
  bookedCount: number;
  remaining: number;
  isActive: boolean;
  parentActive: boolean;
  hasStarted: boolean;
  hasEnded: boolean;
  bookable: boolean;
  route: TransportRoute | null;
  tour: TourPackage | null;
  fareClasses: FareClass[];
}

export interface Payment {
  id: number;
  bookingId: number;
  type: 'charge' | 'refund';
  status: 'success' | 'failed';
  amountPaise: number;
  method: string;
  description: string;
  transactionRef: string;
  createdAt: string;
  bookingReference?: string;
}

export interface Booking {
  id: number;
  reference: string;
  userId: number;
  offeringId: number;
  quantity: number;
  unitPricePaise: number;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  status: 'confirmed' | 'cancelled' | 'payment_failed';
  displayStatus: string;
  /** Trip phase of a confirmed booking (from dates, or set by an admin) */
  tripPhase: 'upcoming' | 'in_progress' | 'completed' | null;
  /** Set when an admin marked the trip by hand; null = follows the travel dates */
  tripPhaseOverride: 'upcoming' | 'completed' | null;
  canModify: boolean;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  offering: Offering;
  fareClass: FareClass | null;
  fareClassId: number;
  payments: Payment[];
  customer?: { id: number; name: string; email: string };
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  author?: string;
  bookingId?: number;
  tourPackageId?: number;
}

export interface PriceBreakdown {
  unitPricePaise: number;
  quantity: number;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
}
