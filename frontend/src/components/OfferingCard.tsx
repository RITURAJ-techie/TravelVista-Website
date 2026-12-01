import { Link } from 'react-router-dom';
import { formatDate, formatDuration, formatINR, formatTime } from '../lib/format';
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
        <OfferingImage offering={o} label={false} className="h-44 w-full transition duration-500 group-hover:scale-[1.03]" />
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
        {o.fareClasses.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1" aria-label="Classes">
            {o.fareClasses.map((c) => (
              <span key={c.code} title={`${c.label}: ${formatINR(c.pricePaise)}${c.remaining <= 0 ? ' (sold out)' : ''}`} className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${c.remaining > 0 ? 'bg-slate-50 text-slate-700 ring-slate-200' : 'bg-slate-50 text-slate-300 line-through ring-slate-100'}`}>
                {c.short}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            {o.fareClasses.length > 1 && <p className="text-xs text-slate-500">from</p>}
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
