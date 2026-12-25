import { Trophy } from 'lucide-react'
import meadowBadge from '../assets/badges/meadow-badge.png'
import tidalBadge from '../assets/badges/tidal-badge.png'
import tectonicBadge from '../assets/badges/tectonic-badge.png'
import infernoBadge from '../assets/badges/inferno-badge.png'
import astralBadge from '../assets/badges/astral-badge.png'
import apexBadge from '../assets/badges/apex-badge.png'

export const badgeArt: Record<string, string> = {
  'meadow-badge': meadowBadge,
  'tidal-badge': tidalBadge,
  'tectonic-badge': tectonicBadge,
  'inferno-badge': infernoBadge,
  'astral-badge': astralBadge,
  'apex-badge': apexBadge,
}

export function BadgeIcon({
  badgeId,
  alt = '',
  className = 'w-14 h-14',
}: {
  badgeId?: string | null
  alt?: string
  className?: string
}) {
  const src = badgeId ? badgeArt[badgeId] : undefined
  if (!src) {
    return (
      <Trophy
        aria-hidden={!alt}
        className={`shrink-0 text-amber-500 ${className}`}
        data-badge-icon="fallback"
      />
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      data-badge-icon={badgeId ?? undefined}
      className={`object-contain select-none ${className}`}
    />
  )
}
