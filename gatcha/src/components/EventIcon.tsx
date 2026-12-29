import { Search, TrendingUp } from 'lucide-react'
import { isWild, type EventKind } from '../services/liveOps'
import { ItemIcon } from './ItemIcon'

export function EventIcon({ kind, className }: { kind?: EventKind; className?: string }) {
  if (!kind || kind === 'none') return null
  if (kind === 'exp') return <TrendingUp size={18} className={className} aria-hidden />
  if (isWild(kind)) return <Search size={18} className={className} aria-hidden />
  return <ItemIcon item={kind === 'gold' || kind === 'shiny' ? kind : 'summonOrb'} className={className} />
}

export function WeightBadge({ factor, wild = false }: { factor: number; wild?: boolean }) {
  if (factor <= 1) return null
  return <span data-weight-badge className="weight-badge inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--accent-line)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-extrabold leading-none text-[var(--accent)]">
    <EventIcon kind={wild ? 'wild_species' : 'species'} className="weight-badge-icon size-3.5 shrink-0" />×{factor}
  </span>
}
