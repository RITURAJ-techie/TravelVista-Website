import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AvailabilityBadge, BackLink, ErrorState, SmartImage, Spinner, Stars } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { formatDate, formatDateTime, formatDuration, formatINR, formatTime, nights, typeLabel } from '../lib/format';
import type { Offering, Review } from '../lib/types';

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 font-semibold text-navy-900">{value}</dd>
    </div>
  );
}

export default function OfferingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<{ offering: Offering; reviews: Review[]; rating: { average: number | null; count: number } | null }>(`/offerings/${id}`);
  if (loading) return <Spinner />;
  if (error || !data) return <div className="container-page py-10"><ErrorState message={error ?? 'Not found'} onRetry={reload} /></div>;
  const { offering: o, reviews, rating } = data;
  const back = o.type === 'flight' ? '/flights' : o.type === 'hotel' ? '/hotels' : '/tours';
  const unit = o.type === 'flight' ? 'seat' : o.type === 'hotel' ? 'room' : 'spot';

  let reason = '';
  if (!o.isActive || !o.parentActive) reason = 'This offering is no longer available.';
  else if (o.hasStarted) reason = 'This departure has already started.';
  else if (o.remaining <= 0) reason = `Sold out — all ${o.capacity} ${unit}s are booked.`;

  return (
    <div className="container-page py-8">
      <BackLink to={back}>Back to {typeLabel[o.type].toLowerCase()}s</BackLink>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <article>
          <SmartImage src={o.imageUrl} alt={o.title} className="h-64 w-full rounded-2xl sm:h-80" />
          <div className="mt-6">
            <p className="text-sm font-semibold text-teal-700">{typeLabel[o.type]} · {o.destination.name}, {o.destination.state}</p>
            <h1 className="mt-1 text-3xl font-bold text-navy-900">{o.title}</h1>
            <p className="text-slate-600">{o.subtitle}</p>
            {rating && rating.count > 0 && (
              <p className="mt-2 text-sm text-slate-700"><Stars value={rating.average ?? 0} /> {rating.average} · {rating.count} review{rating.count === 1 ? '' : 's'}</p>
            )}
          </div>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {o.type === 'flight' && o.flight && (
              <>
                <Fact label="Route" value={`${o.flight.departureCity} → ${o.flight.arrivalCity}`} />
                <Fact label="Departs" value={formatDateTime(o.startAt)} />
                <Fact label="Arrives" value={formatTime(o.endAt)} />
                <Fact label="Duration" value={formatDuration(o.flight.durationMinutes)} />
                <Fact label="Airline" value={o.flight.airline} />
              </>
            )}
            {o.type === 'hotel' && o.hotel && (
              <>
                <Fact label="Check-in" value={formatDateTime(o.startAt)} />
                <Fact label="Check-out" value={formatDateTime(o.endAt)} />
                <Fact label="Stay" value={`${nights(o.startAt, o.endAt)} nights`} />
                <Fact label="Rating" value={<Stars value={o.hotel.starRating} />} />
                <Fact label="Address" value={o.hotel.address} />
              </>
            )}
            {o.type === 'tour' && o.tour && (
              <>
                <Fact label="Starts" value={formatDate(o.startAt)} />
                <Fact label="Ends" value={formatDate(o.endAt)} />
                <Fact label="Duration" value={`${o.tour.durationDays} days`} />
              </>
            )}
            <Fact label="Availability" value={`${o.remaining} of ${o.capacity} ${unit}s left`} />
          </dl>
          {o.hotel?.amenities && <p className="mt-6 text-slate-700"><span className="font-semibold">Amenities:</span> {o.hotel.amenities}</p>}
          {o.hotel?.description && <p className="mt-2 text-slate-700">{o.hotel.description}</p>}
          {o.tour && (
            <div className="mt-6 space-y-2 text-slate-700">
              <p>{o.tour.description}</p>
              {o.tour.inclusions && <p><span className="font-semibold">Includes:</span> {o.tour.inclusions}</p>}
            </div>
          )}

          {o.type === 'tour' && (
            <section className="mt-10">
              <h2 className="text-xl font-bold text-navy-900">Traveller reviews</h2>
              {reviews.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No reviews yet. Travellers can review this tour after completing it.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {reviews.map((r) => (
                    <li key={r.id} className="card p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-navy-900">{r.author}</p>
                        <Stars value={r.rating} />
                      </div>
                      <p className="mt-1 text-sm text-slate-700">{r.comment}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatDate(r.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </article>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-3xl font-bold text-navy-900">{formatINR(o.pricePaise)}</p>
                <p className="text-sm text-slate-500">per {o.type === 'hotel' ? 'room for the full stay' : o.unitLabel} · + 5% GST</p>
              </div>
              <AvailabilityBadge offering={o} />
            </div>
            {reason ? (
              <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{reason}</p>
            ) : user?.role === 'admin' ? (
              <p className="mt-4 rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-800">You are logged in as an admin. Log in with a customer account to book.</p>
            ) : user ? (
              <Link to={`/checkout/${o.id}`} className="btn-primary mt-4 w-full">Book now</Link>
            ) : (
              <>
                <Link to="/login" state={{ from: `/checkout/${o.id}` }} className="btn-primary mt-4 w-full">Log in to book</Link>
                <p className="mt-2 text-center text-xs text-slate-500">
                  New here? <Link to="/register" state={{ from: `/checkout/${o.id}` }} className="font-semibold text-teal-700">Create an account</Link>
                </p>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
