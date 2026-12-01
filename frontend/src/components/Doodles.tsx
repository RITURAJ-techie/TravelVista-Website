/**
 * Hand-drawn style travel doodles used as decoration in empty space.
 * All are stroke-only SVGs that inherit `currentColor`, so the parent picks the colour
 * (e.g. text-white/30 on the navy hero, text-teal-600/25 on light backgrounds).
 * They are decorative only: aria-hidden and pointer-events-none.
 */
import type { ReactNode } from 'react';

type P = { className?: string };

function Svg({ className = '', viewBox, children }: { className?: string; viewBox: string; children: ReactNode }) {
  return (
    <svg viewBox={viewBox} className={`pointer-events-none select-none ${className}`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

/** Paper plane with a looping dashed flight path */
export const PaperPlane = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 240 120">
    <path d="M6 100c30-4 46-22 40-38-6-15-28-10-24 6 5 20 52 26 88 4 22-13 40-30 62-40" strokeDasharray="5 8" />
    <path d="M176 30l52-22-20 50-12-14-20 10z" />
    <path d="M196 44l12-36" />
  </Svg>
);

export const HotAirBalloon = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 100 140">
    <path d="M50 8C26 8 12 26 14 46c2 20 22 38 30 50h12c8-12 28-30 30-50C88 26 74 8 50 8z" />
    <path d="M50 8c-10 10-14 26-12 42 2 16 6 34 6 46M50 8c10 10 14 26 12 42-2 16-6 34-6 46" />
    <path d="M16 40c20 6 48 6 68 0" />
    <path d="M44 96l-2 14M56 96l2 14" />
    <rect x="40" y="110" width="20" height="14" rx="3" />
  </Svg>
);

export const Mountains = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 220 110">
    <circle cx="168" cy="28" r="14" />
    <path d="M150 28h-8M168 6v-2M186 28h8M155 15l-5-5M181 15l5-5" />
    <path d="M4 104l52-66 26 30 30-46 44 58 18-20 42 44" />
    <path d="M44 54l12-16 10 12M100 34l12-12 14 18" />
    <path d="M2 106c40-6 80 6 120-2s70 4 96 0" />
  </Svg>
);

export const PalmTree = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 120 150">
    <path d="M60 52c-4 30-2 60 6 92" />
    <path d="M60 52C46 30 22 28 8 40c18-2 32 2 44 14" />
    <path d="M60 52c10-26 36-34 54-24-18 2-32 10-42 24" />
    <path d="M60 52c-8-18-6-36 6-46 0 14 2 28-2 44" />
    <path d="M60 52c18-8 38-2 48 14-14-6-30-8-44-4" />
    <path d="M60 52c-18-6-36 4-42 20 12-10 28-14 40-12" />
    <path d="M30 146c20-6 48-6 70 0" />
  </Svg>
);

export const Compass = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="40" />
    <circle cx="50" cy="50" r="32" strokeDasharray="3 6" />
    <path d="M50 22l8 28-8 28-8-28z" />
    <path d="M50 4v8M50 88v8M4 50h8M88 50h8" />
  </Svg>
);

export const Camera = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 110 80">
    <rect x="6" y="18" width="98" height="56" rx="10" />
    <path d="M34 18l8-12h26l8 12" />
    <circle cx="55" cy="46" r="17" />
    <circle cx="55" cy="46" r="8" />
    <path d="M86 30h8" />
  </Svg>
);

export const Suitcase = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 100 110">
    <rect x="10" y="26" width="80" height="70" rx="10" />
    <path d="M36 26V14a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v12" />
    <path d="M30 26v70M70 26v70" />
    <circle cx="24" cy="102" r="5" />
    <circle cx="76" cy="102" r="5" />
    <path d="M42 52l6 6 10-12" />
  </Svg>
);

export const TrainDoodle = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 220 90">
    <path d="M8 70h44V30a10 10 0 0 1 10-10h40l16 20v30" />
    <rect x="66" y="28" width="18" height="14" rx="2" />
    <path d="M118 70h90V36a8 8 0 0 0-8-8h-74a8 8 0 0 0-8 8z" />
    <path d="M136 38h16v14h-16zM166 38h16v14h-16z" />
    <circle cx="34" cy="76" r="8" />
    <circle cx="96" cy="76" r="8" />
    <circle cx="146" cy="76" r="8" />
    <circle cx="188" cy="76" r="8" />
    <path d="M30 20c-6-6 0-12 6-10 2-8 14-8 16 0" />
    <path d="M2 88h216" strokeDasharray="10 6" />
  </Svg>
);

export const Cloud = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 120 60">
    <path d="M20 50h78a16 16 0 0 0 0-32 24 24 0 0 0-44-6A18 18 0 0 0 20 50z" />
  </Svg>
);

export const Birds = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 100 50">
    <path d="M6 24c6-8 14-8 18 0 4-8 12-8 18 0" />
    <path d="M52 12c4-5 9-5 12 0 3-5 8-5 12 0" />
    <path d="M62 38c3-4 7-4 10 0 3-4 7-4 10 0" />
  </Svg>
);

/** A dashed "route on a map" doodle with pins, used as a section divider */
export const RouteLine = ({ className }: P) => (
  <Svg className={className} viewBox="0 0 800 70">
    <path d="M30 40C120 4 190 64 280 34s170-26 250 4 160 20 240-10" strokeDasharray="7 9" />
    {[30, 280, 530, 770].map((x, i) => (
      <g key={x} transform={`translate(${x} ${[40, 34, 38, 28][i]})`}>
        <path d="M0 0c-8-10-12-16-12-22a12 12 0 0 1 24 0c0 6-4 12-12 22z" transform="translate(0 -6)" />
        <circle cx="0" cy="-28" r="4" />
      </g>
    ))}
  </Svg>
);
