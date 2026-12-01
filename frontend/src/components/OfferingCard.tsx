import { Link } from 'react-router-dom';
import { formatDate, formatDuration, formatINR, formatTime, nights, typeLabel } from '../lib/format';
import type { Offering } from '../lib/types';
import { AvailabilityBadge, SmartImage } from './ui';

export function OfferingCard({ offering: o }: { offering: Offering }) {
  const priceNote = o.type === 'flight' ? 'per seat' : o.type === 'hotel' ? `per room · ${nights(o.startAt, o.endAt)} nights` : 'per person';
  return (
    <Link
      to={`/offerings/${o.id}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-teal-600"
    >
      <div className="relative">
        <SmartImage src={o.imageUrl} alt={o.title} className="h-40 w-full" />
        <span className="absolute top-3 left-3 rounded-full bg-navy-900/85 px-2.5 py-1 text-xs font-semibold text-white">{typeLabel[o.type]}</span>
        <span className="absolute top-3 right-3">
          <AvailabilityBadge offering={o} />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-navy-900 group-hover:text-teal-700">{o.title}</h3>
        <p className="text-sm text-slate-600">{o.subtitle}</p>
        <div className="mt-3 space-y-1 text-sm text-slate-700">
          {o.type === 'flight' && o.flight && (
            <p>
              🛫 {formatDate(o.startAt)} · {formatTime(o.startAt)} → {formatTime(o.endAt)}{' '}
              <span className="text-slate-500">({formatDuration(o.flight.durationMinutes)})</span>
            </p>
          )}
          {o.type === 'hotel' && (
            <p>
              🏨 {formatDate(o.startAt)} → {formatDate(o.endAt)}
            </p>
          )}
          {o.type === 'tour' && (
            <p>
              🧭 Starts {formatDate(o.startAt)} · ends {formatDate(o.endAt)}
            </p>
          )}
        </div>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="text-xl font-bold text-navy-900">{formatINR(o.pricePaise)}</p>
            <p className="text-xs text-slate-500">{priceNote} + 5% GST</p>
          </div>
          <span className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${o.bookable ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
            {o.bookable ? 'View & book' : 'View'}
          </span>
        </div>
      </div>
    </Link>
  );
}
