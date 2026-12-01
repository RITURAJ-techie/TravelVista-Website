import type { Offering } from '../lib/types';
import { TravelScene } from './TravelScene';
import { SmartImage } from './ui';

/**
 * Picture for an offering. Flights, trains and buses always use the drawn landmark scene;
 * a tour uses its cover photo if an admin set one, otherwise the drawn scene.
 */
export function OfferingImage({ offering: o, className = '', label = true }: { offering: Offering; className?: string; label?: boolean }) {
  if (o.type === 'tour' && o.imageUrl) {
    return <SmartImage src={o.imageUrl} alt={o.title} className={className} fallback={<TravelScene slug={o.destination.slug} mode="tour" label={o.destination.name} className={className} />} />;
  }
  return <TravelScene slug={o.destination.slug} mode={o.type} label={label ? o.destination.name : undefined} className={`object-cover ${className}`} />;
}
