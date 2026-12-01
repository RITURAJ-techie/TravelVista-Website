/**
 * Drawn travel scenes used instead of stock photos for flights, trains, buses and tours.
 * Each destination shows its famous landmark with a red map-pin marker; the travel mode
 * adds a train on a track, a plane with a dotted flight path, a coach on a road, or a walking trail.
 * Pure inline SVG: works offline and never shows an unrelated photo.
 */
import { useId, type ReactNode } from 'react';
import type { OfferingType } from '../lib/types';

type Palette = { sky: [string, string]; ground: string; accent: string };
const PALETTES: Record<string, Palette> = {
  goa: { sky: ['#7dd3fc', '#fef3c7'], ground: '#fde68a', accent: '#0ea5e9' },
  jaipur: { sky: ['#fed7aa', '#ffe4e6'], ground: '#f5d0a9', accent: '#db2777' },
  agra: { sky: ['#c7d2fe', '#fde4cf'], ground: '#d9f99d', accent: '#64748b' },
  manali: { sky: ['#bae6fd', '#f0f9ff'], ground: '#bbf7d0', accent: '#0f766e' },
  kerala: { sky: ['#a7f3d0', '#ecfeff'], ground: '#86efac', accent: '#0d9488' },
  varanasi: { sky: ['#fdba74', '#fbcfe8'], ground: '#e7c58f', accent: '#b45309' },
  default: { sky: ['#bfdbfe', '#ccfbf1'], ground: '#cbd5e1', accent: '#0f766e' },
};

/* ------------------------------------------------------------------ landmarks (centred near x=200, ground y=150) */

function HawaMahal() {
  const tiers = [
    { x: 145, w: 110, y: 92, h: 58 },
    { x: 157, w: 86, y: 74, h: 18 },
    { x: 169, w: 62, y: 60, h: 14 },
    { x: 181, w: 38, y: 48, h: 12 },
  ];
  return (
    <g>
      {tiers.map((t, i) => (
        <g key={i}>
          <rect x={t.x} y={t.y} width={t.w} height={t.h} fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5" />
          {Array.from({ length: Math.floor(t.w / 12) }).map((_, j) => (
            <path key={j} d={`M${t.x + 4 + j * 12} ${t.y + t.h - 3}v-${Math.min(8, t.h - 6)}a3 3 0 0 1 6 0v${Math.min(8, t.h - 6)}z`} fill="#fdf2f8" stroke="#be185d" strokeWidth="0.8" />
          ))}
          {i > 0 && [t.x + 4, t.x + t.w - 4].map((cx) => <path key={cx} d={`M${cx - 5} ${t.y}a5 5 0 0 1 10 0z`} fill="#f472b6" stroke="#be185d" strokeWidth="1" />)}
        </g>
      ))}
      {[105, 115, 125, 135].map((y) => (
        <line key={y} x1="145" x2="255" y1={y} y2={y} stroke="#be185d" strokeWidth="0.6" opacity="0.5" />
      ))}
      <path d="M192 48a8 8 0 0 1 16 0z" fill="#f472b6" stroke="#be185d" strokeWidth="1.2" />
    </g>
  );
}

function TajMahal() {
  return (
    <g stroke="#94a3b8" strokeWidth="1.3">
      <rect x="112" y="140" width="176" height="10" fill="#f1f5f9" />
      {[124, 268].map((x) => (
        <g key={x}>
          <rect x={x} y="70" width="8" height="70" fill="#f8fafc" />
          <path d={`M${x - 2} 70a6 6 0 0 1 12 0z`} fill="#f8fafc" />
          <line x1={x + 4} y1="58" x2={x + 4} y2="64" />
        </g>
      ))}
      <rect x="156" y="96" width="88" height="44" fill="#f8fafc" />
      <path d="M188 140v-26a12 12 0 0 1 24 0v26z" fill="#e2e8f0" />
      {[164, 228].map((x) => (
        <path key={x} d={`M${x} 140v-14a4 4 0 0 1 8 0v14z`} fill="#e2e8f0" />
      ))}
      <path d="M172 96c-6-26 12-42 28-52 16 10 34 26 28 52z" fill="#ffffff" />
      <line x1="200" y1="44" x2="200" y2="30" strokeWidth="1.8" />
      {[164, 236].map((x) => (
        <path key={x} d={`M${x - 9} 96c-2-10 4-16 9-18 5 2 11 8 9 18z`} fill="#ffffff" />
      ))}
    </g>
  );
}

function Palm({ x, flip = false }: { x: number; flip?: boolean }) {
  const s = flip ? -1 : 1;
  return (
    <g transform={`translate(${x} 0) scale(${s} 1)`}>
      <path d="M0 150c2-30 6-55 14-80" stroke="#92400e" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M14 70c-14-8-30-6-38 4 12-3 24-2 34 2M14 70c10-12 28-14 38-6-12 0-24 2-32 8M14 70c-4-14 0-28 12-34-4 12-6 22-8 32M14 70c14-2 28 6 32 18-10-8-22-12-30-14M14 70c-12 2-24 12-26 24 8-10 18-16 24-20" fill="#16a34a" stroke="#15803d" strokeWidth="1.5" />
    </g>
  );
}

function GoaScene() {
  return (
    <g>
      <g stroke="#92400e" strokeWidth="1.3">
        <rect x="168" y="84" width="64" height="58" fill="#fef3c7" />
        <path d="M164 84l36-26 36 26z" fill="#fde68a" />
        <path d="M193 142v-18a7 7 0 0 1 14 0v18z" fill="#b45309" />
        {[176, 216].map((x) => (
          <path key={x} d={`M${x} 118v-10a4 4 0 0 1 8 0v10z`} fill="#fde68a" />
        ))}
        <circle cx="200" cy="74" r="5" fill="#fff7ed" />
        <path d="M200 58v-10M196 52h8" strokeWidth="1.6" />
      </g>
      <Palm x={118} />
      <Palm x={290} flip />
    </g>
  );
}

function KeralaScene() {
  return (
    <g>
      <g stroke="#78350f" strokeWidth="1.4">
        <path d="M132 128q68 22 136 0l-10 12q-58 14-116 0z" fill="#92400e" />
        <path d="M148 128q52-46 104 0z" fill="#fcd34d" />
        {[160, 176, 192, 208, 224, 240].map((x) => (
          <line key={x} x1={x} y1="128" x2={x + 2} y2={110 + Math.abs(200 - x) / 4} strokeWidth="0.8" />
        ))}
        <rect x="184" y="114" width="12" height="10" fill="#fef3c7" />
      </g>
      <Palm x={96} />
      <Palm x={318} flip />
      <Palm x={350} />
    </g>
  );
}

function ManaliScene() {
  return (
    <g>
      {[110, 140, 268, 300, 330].map((x, i) => (
        <path key={x} d={`M${x} 150l12-${30 + (i % 2) * 8} 12 ${30 + (i % 2) * 8}z`} fill="#15803d" stroke="#14532d" strokeWidth="1" />
      ))}
      <g stroke="#451a03" strokeWidth="1.3">
        <rect x="186" y="112" width="28" height="38" fill="#b45309" />
        <path d="M172 114l28-16 28 16z" fill="#78350f" />
        <path d="M178 100l22-14 22 14z" fill="#78350f" />
        <path d="M184 87l16-12 16 12z" fill="#78350f" />
        <path d="M190 75l10-22 10 22z" fill="#92400e" />
        <path d="M195 150v-16a5 5 0 0 1 10 0v16z" fill="#451a03" />
      </g>
    </g>
  );
}

function VaranasiScene() {
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={70 + i * 8} y={112 + i * 5} width={260 - i * 16} height="6" fill="#d6a26b" stroke="#92400e" strokeWidth="0.8" />
      ))}
      <g stroke="#7c2d12" strokeWidth="1.3">
        {[
          [150, 0.85],
          [200, 1.15],
          [250, 0.9],
        ].map(([x, k]) => (
          <g key={x} transform={`translate(${x} 112) scale(${k})`}>
            <rect x="-16" y="-14" width="32" height="14" fill="#fdba74" />
            <path d="M-14 -14q0-30 14-46 14 16 14 46z" fill="#f97316" />
            <path d="M0 -60v-10" />
            <path d="M0 -70l10 3-10 4" fill="#ef4444" />
          </g>
        ))}
      </g>
      {[110, 160, 205, 250, 300].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="142" rx="4" ry="1.6" fill="#b45309" />
          <circle cx={x} cy="139" r="1.8" fill="#fde047" />
        </g>
      ))}
    </g>
  );
}

function CitySkyline() {
  return (
    <g fill="#94a3b8" stroke="#475569" strokeWidth="1">
      {[[120, 90], [150, 70], [178, 100], [205, 60], [232, 85], [258, 105]].map(([x, y]) => (
        <rect key={x} x={x} y={y} width="24" height={150 - y} />
      ))}
    </g>
  );
}

/** Full-width background bands (not scaled) */
const BACKDROPS: Record<string, ReactNode> = {
  goa: (
    <g>
      <rect x="0" y="128" width="400" height="22" fill="#38bdf8" />
      <path d="M0 132q20-4 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" stroke="#e0f2fe" strokeWidth="1.5" fill="none" />
    </g>
  ),
  kerala: (
    <g>
      <rect x="0" y="124" width="400" height="26" fill="#2dd4bf" />
      <path d="M0 132q25-5 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" stroke="#ccfbf1" strokeWidth="1.5" fill="none" />
    </g>
  ),
  manali: (
    <g>
      <path d="M0 150L70 66l40 38 40-56 60 74 50-42 60 52 80-18v36z" fill="#94a3b8" />
      <path d="M70 66l14 16 10-6 16 26M150 48l18 22 12-8 20 24M260 78l14 14 10-4" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
  ),
  varanasi: <rect x="0" y="134" width="400" height="16" fill="#1e40af" />,
};

const LANDMARKS: Record<string, { node: ReactNode; top: number }> = {
  jaipur: { node: <HawaMahal />, top: 40 },
  agra: { node: <TajMahal />, top: 30 },
  goa: { node: <GoaScene />, top: 46 },
  kerala: { node: <KeralaScene />, top: 82 },
  manali: { node: <ManaliScene />, top: 52 },
  varanasi: { node: <VaranasiScene />, top: 40 },
};

/* ------------------------------------------------------------------ travel modes */

function TrainOnTrack() {
  const coach = (x: number, key: number) => (
    <g key={key}>
      <rect x={x} y="150" width="50" height="20" rx="3" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
      <rect x={x} y="161" width="50" height="3" fill="#fef3c7" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={x + 5 + i * 11} y="153" width="7" height="6" rx="1" fill="#bfdbfe" />
      ))}
      <circle cx={x + 10} cy="172" r="3.5" fill="#1f2937" />
      <circle cx={x + 40} cy="172" r="3.5" fill="#1f2937" />
    </g>
  );
  return (
    <g>
      <rect x="0" y="176" width="400" height="24" fill="#a8a29e" />
      {Array.from({ length: 34 }).map((_, i) => (
        <rect key={i} x={i * 12} y="177" width="7" height="5" fill="#78350f" />
      ))}
      <line x1="0" y1="176.5" x2="400" y2="176.5" stroke="#374151" strokeWidth="2.5" />
      {[20, 74, 128].map((x, i) => coach(x, i))}
      <g>
        <path d="M182 170v-20h44c10 0 18 8 20 20z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
        <rect x="182" y="161" width="62" height="3" fill="#fef3c7" />
        <path d="M222 152h6c6 0 10 3 12 8h-18z" fill="#bfdbfe" />
        <rect x="188" y="153" width="9" height="6" rx="1" fill="#bfdbfe" />
        <circle cx="194" cy="172" r="3.5" fill="#1f2937" />
        <circle cx="232" cy="172" r="3.5" fill="#1f2937" />
        <circle cx="244" cy="166" r="2" fill="#fde047" />
      </g>
    </g>
  );
}

function PlaneInSky() {
  return (
    <g>
      <path d="M18 132C70 120 90 80 150 70s120-20 168-46" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 7" strokeLinecap="round" opacity="0.9" />
      <g transform="translate(316 24) rotate(-24) scale(0.95)">
        <path d="M-34 -3h44c8 0 14 2 14 3s-6 3-14 3h-44c-4 0-6-1-6-3s2-3 6-3z" fill="#ffffff" stroke="#1e3a8a" strokeWidth="1.3" />
        <path d="M-6 0l-14 22h7l20-22zM-6 0l-12-16h6l17 16z" fill="#14b8a6" stroke="#0f766e" strokeWidth="1" />
        <path d="M-36 0l-8-11h6l9 11z" fill="#14b8a6" stroke="#0f766e" strokeWidth="1" />
        {[-20, -12, -4, 4].map((x) => (
          <circle key={x} cx={x} cy="-0.5" r="1.1" fill="#1e3a8a" />
        ))}
      </g>
      <g fill="#ffffff" opacity="0.85">
        <path d="M40 54a10 10 0 0 1 19-4 8 8 0 0 1 9 12H38a6 6 0 0 1 2-8z" />
        <path d="M300 96a8 8 0 0 1 15-3 6 6 0 0 1 7 10h-24a5 5 0 0 1 2-7z" />
      </g>
    </g>
  );
}

function BusOnRoad() {
  return (
    <g>
      <rect x="0" y="172" width="400" height="28" fill="#475569" />
      <line x1="0" y1="186" x2="400" y2="186" stroke="#f8fafc" strokeWidth="2" strokeDasharray="14 10" />
      <g stroke="#134e4a" strokeWidth="1.3">
        <path d="M40 174v-38c0-5 4-8 8-8h128c10 0 16 6 18 14l4 22v10z" fill="#14b8a6" />
        <rect x="40" y="156" width="158" height="4" fill="#fef3c7" stroke="none" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={50 + i * 20} y="134" width="15" height="14" rx="2" fill="#e0f2fe" />
        ))}
        <path d="M172 134h6c6 0 9 4 10 10l1 4h-17z" fill="#e0f2fe" />
        <rect x="160" y="150" width="9" height="22" fill="#0f766e" />
        <circle cx="68" cy="175" r="7" fill="#1f2937" />
        <circle cx="68" cy="175" r="2.5" fill="#cbd5e1" stroke="none" />
        <circle cx="170" cy="175" r="7" fill="#1f2937" />
        <circle cx="170" cy="175" r="2.5" fill="#cbd5e1" stroke="none" />
        <circle cx="196" cy="166" r="2" fill="#fde047" stroke="none" />
      </g>
    </g>
  );
}

function TourTrail() {
  return (
    <g>
      <path d="M20 196C60 178 70 160 110 162s80 6 90-8" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
      <g transform="translate(330 152)">
        <line x1="0" y1="0" x2="0" y2="-34" stroke="#1e293b" strokeWidth="2" />
        <path d="M0 -34l20 6-20 7z" fill="#14b8a6" />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ the red map pin */

function MapPin({ x, y, label }: { x: number; y: number; label?: string }) {
  return (
    <g className="scene-pin" style={{ transformOrigin: `${x}px ${y}px` }}>
      <ellipse cx={x} cy={y + 1} rx="6" ry="2" fill="#000" opacity="0.18" />
      <path d={`M${x} ${y}c-8-10-12-15-12-21a12 12 0 1 1 24 0c0 6-4 11-12 21z`} fill="#ef4444" stroke="#991b1b" strokeWidth="1.3" />
      <circle cx={x} cy={y - 21} r="4.5" fill="#ffffff" />
      {label && (
        <g>
          <rect x={x + 15} y={y - 33} width={label.length * 6.4 + 14} height="18" rx="9" fill="#0b1f3a" opacity="0.88" />
          <text x={x + 22} y={y - 20.5} fontSize="10.5" fontWeight="700" fill="#ffffff" fontFamily="Inter, system-ui, sans-serif">
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

const LANDMARK_SCALE = 0.85;

export function TravelScene({ slug, mode, label, className = '', vehicle = true }: { slug: string; mode: OfferingType; label?: string; className?: string; vehicle?: boolean }) {
  const id = useId().replace(/:/g, '');
  const pal = PALETTES[slug] ?? PALETTES.default;
  const landmark = LANDMARKS[slug] ?? { node: <CitySkyline />, top: 58 };
  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className={`block ${className}`} role="img" aria-label={`${label ?? slug} ${mode} illustration`}>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.sky[0]} />
          <stop offset="1" stopColor={pal.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill={`url(#sky${id})`} />
      <circle cx="70" cy="44" r="16" fill="#fde047" opacity="0.85" />
      <rect x="0" y="150" width="400" height="50" fill={pal.ground} />
      {BACKDROPS[slug]}
      {/* Landmark scaled to 85% around its base so the pin above it never touches the card's top edge */}
      <g transform={`translate(200 150) scale(${LANDMARK_SCALE}) translate(-200 -150)`}>{landmark.node}</g>
      {/* vehicle=false when a Train/Flight/Bus sticker is shown on top instead */}
      {vehicle && mode === 'train' && <TrainOnTrack />}
      {vehicle && mode === 'flight' && <PlaneInSky />}
      {vehicle && mode === 'bus' && (
        <g transform="translate(-26 0)">
          <BusOnRoad />
        </g>
      )}
      {vehicle && mode === 'tour' && <TourTrail />}
      <MapPin x={200} y={150 - (150 - landmark.top) * LANDMARK_SCALE - 2} label={label} />
    </svg>
  );
}
