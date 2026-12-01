import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { InstagramEmbed } from '../components/InstagramEmbed';
import { ClassPicker, defaultClass } from '../components/ClassPicker';
import { OfferingImage } from '../components/OfferingImage';
import { AvailabilityBadge, BackLink, ErrorState, Spinner, Stars } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { formatDate, formatDateTime, formatDuration, formatINR, formatTime, typeLabel, typePath, unitNoun } from '../lib/format';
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
  const [picked, setPicked] = useState<string>();
  const { data, error, loading, reload } = useApi<{ offering: Offering; reviews: Review[]; rating: { average: number | null; count: number } | null }>(`/offerings/${id}`);
  if (loading) return <Spinner />;
  if (error || !data) return <div className="container-page py-10"><ErrorState message={error ?? 'Not found'} onRetry={reload} /></div>;
  const { offering: o, reviews, rating } = data;
  const back = typePath[o.type];
  const unit = unitNoun[o.type];
  const r = o.route;

  const multiClass = o.fareClasses.length > 1;
  const chosen = o.fareClasses.find((c) => c.code === picked) ?? defaultClass(o);
  const checkoutPath = `/checkout/${o.id}${chosen && multiClass ? `?class=${chosen.code}` : ''}`;
  let reason = '';
  if (!o.isActive || !o.parentActive) reason = 'This offering is no longer available.';
  else if (o.hasStarted) reason = 'This departure has already started.';
  else if (o.remaining <= 0) reason = `Sold out — all ${o.capacity} ${unit}s are booked.`;

  return (
    <div className="container-page py-8">
      <BackLink to={back}>Back to {o.type === 'tour' ? 'tours' : o.type === 'bus' ? 'buses' : `${o.type}s`}</BackLink>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <article>
          <OfferingImage offering={o} size="lg" className="aspect-[2/1] h-auto w-full rounded-2xl shadow-sm" />
          <div className="mt-6">
            <p className="text-sm font-semibold text-teal-700">{typeLabel[o.type]} · {o.destination.name}, {o.destination.state}</p>
            <h1 className="mt-1 text-3xl font-bold text-navy-900">{o.title}</h1>
            <p className="text-slate-600">{o.subtitle}</p>
            {rating && rating.count > 0 && (
              <p className="mt-2 text-sm text-slate-700"><Stars value={rating.average ?? 0} /> {rating.average} · {rating.count} review{rating.count === 1 ? '' : 's'}</p>
            )}
          </div>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {r && (
              <>
                <Fact label="Route" value={`${r.departureCity} → ${r.arrivalCity}`} />
                {r.departurePoint && <Fact label={o.type === 'train' ? 'From station' : o.type === 'flight' ? 'From airport' : 'Boarding point'} value={r.departurePoint} />}
                <Fact label="Departs" value={formatDateTime(o.startAt)} />
                <Fact label="Arrives" value={formatDate(o.endAt) === formatDate(o.startAt) ? formatTime(o.endAt) : formatDateTime(o.endAt)} />
                <Fact label="Duration" value={formatDuration(r.durationMinutes)} />
                <Fact label={o.type === 'flight' ? 'Airline' : 'Operator'} value={r.operator} />
                <Fact label={o.type === 'train' ? 'Train number' : o.type === 'bus' ? 'Bus service' : 'Flight number'} value={r.serviceNumber} />
                {o.fareClasses.length === 1 && <Fact label={o.type === 'flight' ? 'Cabin' : 'Class'} value={o.fareClasses[0].label} />}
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
          {r?.sourceNote && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
              <Icon name="clock" className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {r.sourceNote} Running days are not in the dataset, so demo dates are used.
            </p>
          )}
          {o.tour && (
            <div className="mt-6 space-y-2 text-slate-700">
              <p>{o.tour.description}</p>
              {o.tour.inclusions && <p><span className="font-semibold">Includes:</span> {o.tour.inclusions}</p>}
            </div>
          )}

          {o.tour?.instagramUrl && (
            <section className="mt-10">
              <h2 className="mb-3 text-xl font-bold text-navy-900">See it for yourself</h2>
              <InstagramEmbed url={o.tour.instagramUrl} title={`${o.tour.title} on Instagram`} />
            </section>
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
                {multiClass && <p className="text-xs text-slate-500">from</p>}
                <p className="text-3xl font-bold text-navy-900">{formatINR(chosen?.pricePaise ?? o.pricePaise)}</p>
                <p className="text-sm text-slate-500">per {o.unitLabel}{chosen && multiClass ? ` · ${chosen.label}` : ''} · + 5% GST</p>
              </div>
              <AvailabilityBadge offering={o} />
            </div>
            {multiClass && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold text-navy-900">Choose your class</p>
                <ClassPicker offering={o} selected={chosen?.code} onSelect={setPicked} disabled={!!reason} />
              </div>
            )}
            {reason ? (
              <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{reason}</p>
            ) : user?.role === 'admin' ? (
              <p className="mt-4 rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-800">You are logged in as an admin. Log in with a customer account to book.</p>
            ) : user ? (
              <Link to={checkoutPath} className="btn-primary btn-lg mt-4 w-full"><Icon name="ticket" className="h-5 w-5" /> Book {multiClass && chosen ? chosen.short : 'now'}</Link>
            ) : (
              <>
                <Link to="/login" state={{ from: checkoutPath }} className="btn-primary btn-lg mt-4 w-full"><Icon name="lock" className="h-5 w-5" /> Log in to book</Link>
                <p className="mt-2 text-center text-xs text-slate-500">
                  New here? <Link to="/register" state={{ from: checkoutPath }} className="font-semibold text-teal-700">Create an account</Link>
                </p>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
