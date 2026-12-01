export type OfferingType = 'flight' | 'hotel' | 'tour';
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
  counts?: { flight: number; hotel: number; tour: number };
}

export interface Flight {
  id: number;
  destinationId: number;
  airline: string;
  flightNumber: string;
  departureCity: string;
  arrivalCity: string;
  durationMinutes: number;
  isActive: boolean;
}
export interface Hotel {
  id: number;
  destinationId: number;
  name: string;
  address: string;
  starRating: number;
  amenities: string;
  description: string;
  imageUrl: string;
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
  isActive: boolean;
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
  flight: Flight | null;
  hotel: Hotel | null;
  tour: TourPackage | null;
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
  canModify: boolean;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  offering: Offering;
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
