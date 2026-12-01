import { Link } from 'react-router-dom';
import { formatDate, formatDuration, formatINR, formatTime, typeLabel } from '../lib/format';
import type { Offering } from '../lib/types';
import { Icon } from './Icon';
import { OfferingImage } from './OfferingImage';
import { AvailabilityBadge } from './ui';

export function OfferingCard({ offering: o }: { offering: Offering }) {
  const priceNote = o.type === 'tour' ? 'per person' : 'per seat';
  return (
    <Link
      to={`/offerings/${o.id}`}
      className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/10 focus-visible:outline-2 focus-visible:outline-teal-600"
    >
      <div className="relative overflow-hidden">
        <OfferingImage offering={o} label={false} className="h-40 w-full transition duration-500 group-hover:scale-105" />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-navy-900/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Icon name={o.type} className="h-3.5 w-3.5" /> {typeLabel[o.type]}
        </span>
        <span className="absolute top-3 right-3">
          <AvailabilityBadge offering={o} />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-navy-900 group-hover:text-teal-700">{o.title}</h3>
        <p className="text-sm text-slate-600">{o.subtitle}</p>
        <div className="mt-3 space-y-1 text-sm text-slate-700">
          {o.route ? (
            <>
              <p className="flex items-center gap-1.5">
                <Icon name="calendar" className="h-4 w-4 text-teal-600" /> {formatDate(o.startAt)}
              </p>
              <p className="flex items-center gap-1.5">
                <Icon name="clock" className="h-4 w-4 text-teal-600" /> {formatTime(o.startAt)} → {formatTime(o.endAt)}
                <span className="text-slate-500">({formatDuration(o.route.durationMinutes)})</span>
              </p>
            </>
          ) : (
            <p className="flex items-center gap-1.5">
              <Icon name="calendar" className="h-4 w-4 text-teal-600" /> {formatDate(o.startAt)} → {formatDate(o.endAt)}
            </p>
          )}
        </div>
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="text-xl font-bold text-navy-900">{formatINR(o.pricePaise)}</p>
            <p className="text-xs text-slate-500">{priceNote} + 5% GST</p>
          </div>
          {o.bookable ? (
            <span className="btn-primary btn-sm">
              Book <Icon name="arrow-right" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          ) : (
            <span className="btn-outline btn-sm">View</span>
          )}
        </div>
      </div>
    </Link>
  );
}
