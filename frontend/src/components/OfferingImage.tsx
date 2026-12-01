import { assetUrl } from '../lib/api';
import type { Offering } from '../lib/types';
import { ModeSticker } from './ModeSticker';
import { TravelScene } from './TravelScene';
import { SmartImage } from './ui';

/**
 * Picture for an offering: a real photo of the destination (or the tour's own cover photo) with a
 * Train / Flight / Bus / Tour sticker on top. If no photo has been uploaded yet, a drawn scene of the
 * destination's landmark is shown instead (it can never be an unrelated stock photo).
 */
export function OfferingImage({
  offering: o,
  className = '',
  size = 'md',
  label = true,
  sticker = true,
}: {
  offering: Offering;
  className?: string;
  size?: 'md' | 'lg';
  label?: boolean;
  sticker?: boolean;
}) {
  const photo = (o.type === 'tour' && o.imageUrl) || o.destination.imageUrl;
  const route = o.route ? `${o.route.departureCity} → ${o.destination.name}` : o.destination.name;
  const scene = <TravelScene slug={o.destination.slug} mode={o.type} vehicle={!sticker} label={label ? o.destination.name : undefined} className="h-full w-full" />;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {photo ? <SmartImage src={assetUrl(photo)} alt={`${o.destination.name}`} className="h-full w-full" fallback={scene} /> : scene}
      {photo && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />}
      {sticker && (
        <div className={`absolute ${size === 'lg' ? 'bottom-4 left-4' : 'bottom-2.5 left-2.5'}`}>
          <ModeSticker mode={o.type} route={route} size={size} />
        </div>
      )}
    </div>
  );
}
