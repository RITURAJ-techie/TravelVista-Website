import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { OfferingImage } from '../components/OfferingImage';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { Icon } from '../components/Icon';
import { useApi } from '../hooks/useApi';
import { api, ApiError, errorMessage } from '../lib/api';
import { formatDateTime, formatINR, typeLabel } from '../lib/format';
import type { Booking, Payment, Review } from '../lib/types';

type Flash = { kind: 'success' | 'error'; text: string } | undefined;

function PaymentRows({ payments }: { payments: Payment[] }) {
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {payments.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div>
            <p className="font-medium text-navy-900">{p.description}</p>
            <p className="text-xs text-slate-500">{formatDateTime(p.createdAt)} · <span className="font-mono">{p.transactionRef}</span>{p.bookingReference && <> · {p.bookingReference}</>}</p>
          </div>
          <div className="text-right">
            <p className={`font-semibold ${p.status === 'failed' ? 'text-slate-400 line-through' : p.type === 'refund' ? 'text-teal-700' : 'text-navy-900'}`}>
              {p.type === 'refund' ? '+' : '−'} {formatINR(p.amountPaise)}
            </p>
            <p className={`text-xs ${p.status === 'failed' ? 'text-red-600' : 'text-slate-500'}`}>
              {p.type === 'refund' ? 'Refund' : 'Charge'} · {p.status === 'failed' ? 'Declined' : 'Successful'}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ChangeQuantity({ booking, onDone }: { booking: Booking; onDone: (f: Flash) => void }) {
  // You can add only as many as are still free in your own class (e.g. Sleeper)
  const max = Math.min(10, booking.quantity + (booking.fareClass?.remaining ?? booking.offering.remaining));
  const [qty, setQty] = useState(booking.quantity);
  const [outcome, setOutcome] = useState<'success' | 'failure'>('success');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const subtotal = booking.unitPricePaise * qty;
  const total = subtotal + Math.round(subtotal * 0.05);
  const diff = total - booking.totalPaise;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/bookings/${booking.id}`, { method: 'PATCH', body: { quantity: qty, simulatePayment: outcome } });
      onDone({ kind: 'success', text: `Booking ${booking.reference} updated to quantity ${qty}. ${diff > 0 ? `Charged ${formatINR(diff)}.` : `Refunded ${formatINR(-diff)}.`}` });
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) onDone({ kind: 'error', text: err.message });
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg bg-slate-50 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor={`q-${booking.id}`}>New quantity</label>
          <input id={`q-${booking.id}`} type="number" min={1} max={max} className="input w-24" value={qty} onChange={(e) => setQty(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} />
        </div>
        <p className="text-sm text-slate-600">
          {qty === booking.quantity ? 'No change' : diff > 0 ? <>Extra charge: <b>{formatINR(diff)}</b></> : <>Refund: <b className="text-teal-700">{formatINR(-diff)}</b></>}
          <span className="block text-xs text-slate-500">Max {max} (based on remaining availability). Final amount is calculated by the server.</span>
        </p>
      </div>
      {qty > booking.quantity && (
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-1"><input type="radio" checked={outcome === 'success'} onChange={() => setOutcome('success')} className="accent-teal-600" /> Payment succeeds</label>
          <label className="flex items-center gap-1"><input type="radio" checked={outcome === 'failure'} onChange={() => setOutcome('failure')} className="accent-teal-600" /> Payment fails</label>
        </div>
      )}
      {error && <Alert kind="error">{error}</Alert>}
      <div className="flex gap-2">
        <button className="btn-primary btn-sm" disabled={busy || qty === booking.quantity}><Icon name="check" className="h-3.5 w-3.5" /> {busy ? 'Saving…' : 'Confirm change'}</button>
        <button type="button" className="btn-outline btn-sm" onClick={() => onDone(undefined)}>Close</button>
      </div>
    </form>
  );
}

function ReviewForm({ booking, onDone }: { booking: Booking; onDone: (f: Flash) => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api('/reviews', { method: 'POST', body: { bookingId: booking.id, rating, comment } });
      onDone({ kind: 'success', text: 'Thank you! Your review has been published.' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg bg-slate-50 p-4">
      <div>
        <span className="label">Your rating</span>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className={`text-2xl ${n <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor={`c-${booking.id}`}>Your review</label>
        <textarea id={`c-${booking.id}`} className="input" rows={3} minLength={5} maxLength={1000} required value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you enjoy most?" />
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="flex gap-2">
        <button className="btn-primary btn-sm" disabled={busy}><Icon name="send" className="h-3.5 w-3.5" /> {busy ? 'Submitting…' : 'Submit review'}</button>
        <button type="button" className="btn-outline btn-sm" onClick={() => onDone(undefined)}>Close</button>
      </div>
    </form>
  );
}

function BookingCard({ booking: b, reviewed, onChanged }: { booking: Booking; reviewed: boolean; onChanged: (f: Flash) => void }) {
  const [mode, setMode] = useState<'none' | 'change' | 'review' | 'payments'>('none');
  const [cancelling, setCancelling] = useState(false);
  const o = b.offering;
  const canReview = o.type === 'tour' && b.displayStatus === 'Completed' && !reviewed;

  const cancel = async () => {
    if (!window.confirm(`Cancel booking ${b.reference}? The full amount paid will be refunded (simulated).`)) return;
    setCancelling(true);
    try {
      const r = await api<{ refundPaise: number }>(`/bookings/${b.id}/cancel`, { method: 'POST' });
      onChanged({ kind: 'success', text: `Booking ${b.reference} cancelled. Refund of ${formatINR(r.refundPaise)} issued.` });
    } catch (e) {
      onChanged({ kind: 'error', text: errorMessage(e) });
    } finally {
      setCancelling(false);
    }
  };
  const done = (f: Flash) => {
    setMode('none');
    if (f) onChanged(f);
  };

  return (
    <li className="card overflow-hidden">
      <div className="flex flex-col sm:flex-row">
        <OfferingImage offering={o} label={false} className="h-40 w-full shrink-0 sm:h-auto sm:w-56" />
        <div className="flex-1 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-teal-700">{typeLabel[o.type]} · {o.destination.name}</p>
              <Link to={`/offerings/${o.id}`} className="font-semibold text-navy-900 hover:underline">{o.title}</Link>
              <p className="text-sm text-slate-600">{formatDateTime(o.startAt)} → {formatDateTime(o.endAt)}</p>
            </div>
            <StatusBadge status={b.displayStatus} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <p><span className="text-slate-500">Reference</span> <span className="font-mono font-semibold">{b.reference}</span></p>
            {b.fareClass && b.offering.fareClasses.length > 1 && <p><span className="text-slate-500">Class</span> <b>{b.fareClass.label}</b></p>}
            <p><span className="text-slate-500">Quantity</span> <b>{b.quantity}</b></p>
            <p><span className="text-slate-500">Total</span> <b>{formatINR(b.totalPaise)}</b> <span className="text-xs text-slate-500">({formatINR(b.unitPricePaise)} × {b.quantity} + GST)</span></p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {b.canModify && <button className="btn-outline btn-sm" onClick={() => setMode(mode === 'change' ? 'none' : 'change')}><Icon name="edit" className="h-3.5 w-3.5" /> Change quantity</button>}
            {b.canModify && <button className="btn-danger btn-sm" onClick={cancel} disabled={cancelling}><Icon name="x" className="h-3.5 w-3.5" /> {cancelling ? 'Cancelling…' : 'Cancel booking'}</button>}
            {canReview && <button className="btn-primary btn-sm" onClick={() => setMode(mode === 'review' ? 'none' : 'review')}><Icon name="star" className="h-3.5 w-3.5" /> Rate & review</button>}
            {o.type === 'tour' && reviewed && <span className="self-center text-xs font-medium text-teal-700">✓ You reviewed this tour</span>}
            <button className="btn-ghost btn-sm" onClick={() => setMode(mode === 'payments' ? 'none' : 'payments')}>Payments ({b.payments.length})</button>
          </div>
          {mode === 'change' && <ChangeQuantity booking={b} onDone={done} />}
          {mode === 'review' && <ReviewForm booking={b} onDone={done} />}
          {mode === 'payments' && <div className="mt-3 rounded-lg bg-slate-50 px-4 py-2"><PaymentRows payments={b.payments} /></div>}
        </div>
      </div>
    </li>
  );
}

const FILTERS = ['All', 'Upcoming', 'Completed', 'Cancelled', 'Payment failed'] as const;

export default function MyBookings() {
  const { data, error, loading, reload } = useApi<{ bookings: Booking[] }>('/bookings');
  const reviews = useApi<{ reviews: Review[] }>('/reviews/mine');
  const payments = useApi<{ payments: Payment[] }>('/bookings/payments');
  const [flash, setFlash] = useState<Flash>();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [tab, setTab] = useState<'bookings' | 'payments'>('bookings');

  const onChanged = (f: Flash) => {
    setFlash(f);
    reload();
    reviews.reload();
    payments.reload();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const list = (data?.bookings ?? []).filter((b) => filter === 'All' || b.displayStatus === filter || (filter === 'Upcoming' && b.displayStatus === 'In progress'));
  const reviewedTourIds = new Set(reviews.data?.reviews.map((r) => r.tourPackageId));
  const net = (payments.data?.payments ?? []).filter((p) => p.status === 'success').reduce((s, p) => s + (p.type === 'charge' ? p.amountPaise : -p.amountPaise), 0);

  return (
    <div className="container-page max-w-5xl py-8">
      <PageHeader title="My bookings" subtitle="Manage your trips, change quantities, cancel and see your payment history." doodle="bookings" />
      {flash && <div className="mb-4"><Alert kind={flash.kind}>{flash.text}</Alert></div>}
      <div role="tablist" className="seg mb-4">
        {(['bookings', 'payments'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="seg-btn">
            {t === 'bookings' ? <><Icon name="ticket" /> Bookings</> : 'Payment history'}
          </button>
        ))}
      </div>

      {tab === 'payments' ? (
        payments.loading ? <Spinner /> : payments.error ? <ErrorState message={payments.error} onRetry={payments.reload} /> : !payments.data?.payments.length ? (
          <EmptyState title="No payments yet" />
        ) : (
          <div className="card p-4">
            <p className="mb-2 text-sm text-slate-600">Net paid (charges − refunds): <b className="text-navy-900">{formatINR(net)}</b></p>
            <PaymentRows payments={payments.data.payments} />
          </div>
        )
      ) : loading && !data ? (
        <Spinner label="Loading your bookings…" />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.bookings.length ? (
        <EmptyState title="No bookings yet" message="When you book a flight, stay or tour it will appear here." action={<Link to="/tours" className="btn-primary"><Icon name="tour" /> Explore tours</Link>} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className="chip">{f}</button>
            ))}
          </div>
          {list.length === 0 ? (
            <EmptyState title={`No ${filter.toLowerCase()} bookings`} />
          ) : (
            <ul className="space-y-4">
              {list.map((b) => (
                <BookingCard key={b.id} booking={b} reviewed={!!b.offering.tour && reviewedTourIds.has(b.offering.tour.id)} onChanged={onChanged} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
