/**
 * Decorative doodles for the empty space beside page titles, themed per section.
 * Purely decorative: aria-hidden, no pointer events, hidden on small screens so phones stay clean.
 */
import type { ReactNode } from 'react';
import {
  Airliner, Birds, Camera, Cloud, CoachBus, Compass, Envelope, FoldedMap, HotAirBalloon, Mountains,
  PalmTree, PaperPlane, Passport, RailSignal, Signpost, Suitcase, TicketStub, TrainDoodle,
} from './Doodles';

export type DoodleTheme = 'flight' | 'train' | 'bus' | 'tour' | 'destinations' | 'checkout' | 'bookings' | 'profile' | 'contact' | 'lost';

const SCENES: Record<DoodleTheme, ReactNode> = {
  flight: (
    <>
      <PaperPlane className="animate-float absolute top-0 right-[34%] w-48 text-sky-500/40" />
      <Airliner className="animate-float-slow absolute top-6 right-2 w-44 text-teal-600/45" />
      <Cloud className="animate-float-slow absolute top-1 right-[22%] w-20 text-sky-400/35" />
      <Cloud className="absolute bottom-0 right-[48%] w-16 text-sky-400/25" />
      <Birds className="absolute bottom-2 right-[16%] w-16 text-slate-400/40" />
    </>
  ),
  train: (
    <>
      <TrainDoodle className="absolute bottom-0 right-6 w-72 text-red-500/40" />
      <RailSignal className="absolute bottom-1 right-[44%] h-24 text-teal-600/40" />
      <Mountains className="absolute bottom-6 right-[50%] w-44 text-slate-400/30" />
      <Cloud className="animate-float-slow absolute top-0 right-[30%] w-20 text-sky-400/30" />
    </>
  ),
  bus: (
    <>
      <CoachBus className="animate-float-slow absolute bottom-0 right-6 w-64 text-emerald-600/40" />
      <Signpost className="absolute bottom-0 right-[42%] h-24 text-amber-500/45" />
      <PalmTree className="absolute bottom-0 right-[52%] w-16 text-teal-600/30" />
      <Cloud className="animate-float-slow absolute top-0 right-[26%] w-20 text-sky-400/30" />
    </>
  ),
  tour: (
    <>
      <Compass className="animate-float absolute top-2 right-[40%] w-20 text-amber-500/45" />
      <HotAirBalloon className="animate-float-slow absolute top-0 right-6 w-16 text-orange-500/45" />
      <Camera className="absolute bottom-0 right-[20%] w-24 -rotate-6 text-teal-600/40" />
      <PalmTree className="absolute bottom-0 right-[54%] w-16 text-emerald-600/30" />
    </>
  ),
  destinations: (
    <>
      <FoldedMap className="animate-float-slow absolute top-1 right-[18%] w-44 text-teal-600/45" />
      <HotAirBalloon className="animate-float absolute top-0 right-2 w-14 text-orange-500/40" />
      <Mountains className="absolute bottom-0 right-[46%] w-48 text-slate-400/30" />
    </>
  ),
  checkout: (
    <>
      <TicketStub className="animate-float absolute top-2 right-[22%] w-36 -rotate-6 text-teal-600/45" />
      <Suitcase className="absolute bottom-0 right-4 w-16 rotate-6 text-amber-500/45" />
      <PaperPlane className="absolute top-0 right-[46%] w-40 text-sky-500/30" />
    </>
  ),
  bookings: (
    <>
      <Suitcase className="animate-float-slow absolute bottom-0 right-[30%] w-16 -rotate-6 text-amber-500/45" />
      <TicketStub className="absolute top-1 right-4 w-36 rotate-6 text-teal-600/45" />
      <Passport className="absolute bottom-0 right-[48%] h-20 -rotate-12 text-navy-500/35" />
      <Birds className="absolute top-0 right-[42%] w-16 text-slate-400/40" />
    </>
  ),
  profile: (
    <>
      <Passport className="animate-float absolute top-0 right-6 h-24 rotate-6 text-navy-500/40" />
      <Compass className="absolute bottom-0 right-[30%] w-16 text-amber-500/40" />
    </>
  ),
  contact: (
    <>
      <Envelope className="animate-float absolute top-2 right-6 w-28 rotate-6 text-teal-600/45" />
      <PaperPlane className="absolute top-0 right-[30%] w-44 text-sky-500/40" />
    </>
  ),
  lost: (
    <>
      <Compass className="animate-float absolute top-0 left-1/2 w-24 -translate-x-1/2 text-amber-500/50" />
      <FoldedMap className="absolute top-10 left-[12%] w-36 -rotate-6 text-teal-600/35" />
      <Signpost className="absolute top-6 right-[12%] h-28 text-slate-400/40" />
    </>
  ),
};

export function PageDoodles({ theme, className = '' }: { theme: DoodleTheme; className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 select-none md:block ${className}`} aria-hidden>
      {SCENES[theme]}
    </div>
  );
}
