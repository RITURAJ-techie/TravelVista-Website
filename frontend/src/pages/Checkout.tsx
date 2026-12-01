import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { OfferingImage } from '../components/OfferingImage';
import { Alert, BackLink, ErrorState, Spinner } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { api, ApiError, errorMessage } from '../lib/api';
import { formatDateTime, formatINR, typeLabel } from '../lib/format';
import type { Booking, Offering, PriceBreakdown } from '../lib/types';

const MAX_QTY = 10;
type Outcome = 'success' | 'failure';
type Result = { kind: 'success'; booking: Booking } | { kind: 'failed'; message: string; reference?: string };

export default function Checkout() {
  const { offeringId } = useParams();
  const [quantity, setQuantity] = useState(1);
  const [outcome, setOutcome] = useState<Outcome>('success');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [result, setResult] = useState<Result>();

  // Server-calculated price breakdown (the browser never computes the amount to charge)
  const quote = useApi<{ offering: Offering; price: PriceBreakdown; taxPercent: number }>('/bookings/quote', { offeringId: Number(offeringId), quantity });

  const pay = async () => {
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const r = await api<{ booking: Booking }>('/bookings', { method: 'POST', body: { offeringId: Number(offeringId), quantity, simulatePayment: outcome } });
      setResult({ kind: 'success', booking: r.booking });
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        const body = e.body as { booking?: Booking };
        setResult({ kind: 'failed', message: e.message, reference: body.booking?.reference });
      } else {
        setSubmitError(errorMessage(e));
        quote.reload(); // refresh availability (e.g. someone else just took the last spot)
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (result?.kind === 'success') {
    const b = result.booking;
    return (
      <div className="container-page max-w-xl py-12">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 text-3xl text-teal-700">✓</div>
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Booking confirmed!</h1>
          <p className="mt-1 text-slate-600">Your simulated payment of {formatINR(b.totalPaise)} was successful.</p>
          <div className="mt-6 rounded-xl border-2 border-dashed border-teal-300 bg-teal-50 p-4">
            <p className="text-xs font-semibold tracking-widest text-teal-800 uppercase">Booking reference</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-navy-900" data-testid="booking-reference">{b.reference}</p>
          </div>
          <p className="mt-4 text-sm text-slate-600">Quantity {b.quantity} · Total {formatINR(b.totalPaise)}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/my-bookings" className="btn-primary"><Icon name="ticket" /> View my bookings</Link>
            <Link to="/" className="btn-outline">Back to home</Link>
          </div>
        </div>
      </div>
    );
  }

  if (result?.kind === 'failed') {
    return (
      <div className="container-page max-w-xl py-12">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-3xl text-red-700">✕</div>
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Payment failed</h1>
          <p className="mt-2 text-slate-600">{result.message}</p>
          {result.reference && <p className="mt-2 text-sm text-slate-500">Attempt reference: <span className="font-mono">{result.reference}</span> (shown in My Bookings as “Payment failed”)</p>}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button className="btn-primary" onClick={() => { setResult(undefined); setOutcome('success'); quote.reload(); }}><Icon name="refresh" /> Try again</button>
            <Link to={`/offerings/${offeringId}`} className="btn-outline">Back to offering</Link>
          </div>
        </div>
      </div>
    );
  }

  if (quote.loading && !quote.data) return <Spinner label="Preparing checkout…" />;
  if (quote.error && !quote.data) return <div className="container-page py-10"><ErrorState message={quote.error} onRetry={quote.reload} /></div>;
  const { offering: o, price, taxPercent } = quote.data!;
  const maxQty = Math.max(1, Math.min(MAX_QTY, o.remaining));
  const unitWord = o.type === 'tour' ? 'Travellers' : 'Seats';

  return (
    <div className="container-page max-w-4xl py-8">
      <BackLink to={`/offerings/${o.id}`}>Back to details</BackLink>
      <h1 className="text-2xl font-bold text-navy-900">Checkout</h1>
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card flex gap-4 p-4">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg"><OfferingImage offering={o} label={false} className="h-20 w-28" /></div>
            <div>
              <p className="text-xs font-semibold text-teal-700">{typeLabel[o.type]}</p>
              <p className="font-semibold text-navy-900">{o.title}</p>
              <p className="text-sm text-slate-600">{o.subtitle}</p>
              <p className="text-sm text-slate-600">{formatDateTime(o.startAt)} → {formatDateTime(o.endAt)}</p>
            </div>
          </div>

          {!o.bookable && <Alert kind="error" title="Not available">{o.remaining <= 0 ? 'This offering is sold out.' : 'This offering can no longer be booked.'}</Alert>}

          <div className="card p-5">
            <label className="label" htmlFor="qty">{unitWord}</label>
            <div className="flex items-center gap-3">
              <button className="btn-outline btn-icon" aria-label="Decrease" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1}><Icon name="minus" /></button>
              <input
                id="qty"
                type="number"
                className="input w-20 text-center"
                min={1}
                max={maxQty}
                value={quantity}
                onChange={(e) => setQuantity(Math.min(maxQty, Math.max(1, Number(e.target.value) || 1)))}
              />
              <button className="btn-outline btn-icon" aria-label="Increase" onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))} disabled={quantity >= maxQty}><Icon name="plus" /></button>
              <span className="text-sm text-slate-500">{o.remaining} left · max {maxQty} per booking</span>
            </div>
          </div>

          <fieldset className="card p-5">
            <legend className="px-1 font-semibold text-navy-900">Simulated payment</legend>
            <p className="mb-3 text-sm text-slate-600">
              This is a demo. No card or UPI details are collected — choose how the payment gateway should respond.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['success', 'failure'] as const).map((v) => (
                <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-all duration-200 ${outcome === v ? (v === 'success' ? 'border-teal-500 bg-teal-50 shadow-md shadow-teal-600/10' : 'border-amber-400 bg-amber-50 shadow-md shadow-amber-500/10') : 'border-slate-200 hover:border-slate-300'}`}>
                  <input type="radio" name="outcome" value={v} checked={outcome === v} onChange={() => setOutcome(v)} className="mt-1 accent-teal-600" />
                  <span>
                    <span className="block text-sm font-semibold text-navy-900">{v === 'success' ? 'Payment succeeds' : 'Payment fails'}</span>
                    <span className="text-xs text-slate-500">{v === 'success' ? 'Booking is confirmed' : 'Declined — nothing is reserved'}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="card h-fit p-5 md:sticky md:top-20">
          <h2 className="font-semibold text-navy-900">Price breakdown</h2>
          <dl className="mt-3 space-y-2 text-sm" aria-busy={quote.loading}>
            <div className="flex justify-between"><dt className="text-slate-600">{formatINR(price.unitPricePaise)} × {price.quantity}</dt><dd>{formatINR(price.subtotalPaise)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">GST ({taxPercent}%)</dt><dd>{formatINR(price.taxPaise)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-900"><dt>Total</dt><dd data-testid="total">{formatINR(price.totalPaise)}</dd></div>
          </dl>
          {submitError && <div className="mt-4"><Alert kind="error">{submitError}</Alert></div>}
          <button className="btn-primary btn-lg mt-5 w-full" onClick={pay} disabled={submitting || quote.loading || !o.bookable || quantity > o.remaining}>
            {submitting ? (
              <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Processing…</>
            ) : (
              <><Icon name="lock" className="h-5 w-5" /> Pay {formatINR(price.totalPaise)}</>
            )}
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">Simulated payment · no real money is charged</p>
        </aside>
      </div>
    </div>
  );
}
