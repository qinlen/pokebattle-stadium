import React from 'react'
import { ArrowRight, Check, Clock } from 'lucide-react'
import { ThemeMode, TimelineSlot } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'

interface ChronoTimelineBarProps {
  slots: TimelineSlot[]
  tacticalMode: boolean
  themeMode: ThemeMode
  resolvedIndex?: number
}

export const ChronoTimelineBar: React.FC<ChronoTimelineBarProps> = ({
  slots,
  tacticalMode,
  themeMode,
  resolvedIndex = 0,
}) => {
  if (!tacticalMode) return null
  const isCyber = themeMode === 'cyber'
  const hiddenCount = Math.max(0, slots.length - 3)

  return (
    <div
      className={`rounded-xl px-2 py-0.5 border flex items-center justify-between gap-2 transition-colors ${
        isCyber
          ? 'bg-slate-900/85 border-cyan-500/30 text-slate-100'
          : 'bg-white/90 border-slate-200/80 text-slate-700 shadow-2xs'
      }`}
    >
      <div className="flex items-center gap-1.5 flex-shrink-0 chrono-label">
        <Clock className={`w-3.5 h-3.5 ${isCyber ? 'text-cyan-400' : 'text-teal-600'}`} />
        <span className="text-[11px] font-extrabold tracking-wide uppercase">Tahmini sıra</span>
      </div>

      <div className="flex items-center gap-1 overflow-hidden py-0.5 chrono-slots">
        {slots.slice(0, 4).map((slot, index) => {
          const isPlayer = slot.side === 'player'
          const resolved = index < resolvedIndex
          return (
            <React.Fragment key={slot.id}>
              <div
                title={`${slot.name} · ${resolved ? 'Hamle tamamlandı' : slot.label}`}
                data-index={index}
                data-resolved={resolved || undefined}
                className={`chrono-chip inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[11px] font-bold transition-all flex-shrink-0 ${
                  resolved
                    ? isCyber
                      ? 'bg-slate-800/60 border-slate-600/60 text-slate-400'
                      : 'bg-slate-100/80 border-slate-200 text-slate-400'
                    : slot.isHighlighted
                    ? 'bg-amber-400/20 border-amber-400 text-amber-600 scale-[1.03] shadow-2xs'
                    : isPlayer
                    ? isCyber
                      ? 'bg-teal-500/15 border-teal-400/40 text-teal-200'
                      : 'bg-teal-50/90 border-teal-200 text-teal-900'
                    : isCyber
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    : 'bg-rose-50/90 border-rose-200 text-rose-900'
                }`}
              >
                {resolved ? (
                  <Check className="w-3 h-3 flex-shrink-0" />
                ) : (
                  <PokemonSprite
                    speciesId={slot.speciesId}
                    shiny={slot.shiny}
                    name={slot.name}
                    side="icon"
                    className="w-4 h-4"
                  />
                )}
                <span className="chrono-name">{isPlayer ? 'Sen' : 'Rakip'}</span>
              </div>
              {index < 3 && (
                <ArrowRight
                  data-arrow-after={index}
                  className="chrono-arrow w-3 h-3 opacity-35 flex-shrink-0"
                />
              )}
            </React.Fragment>
          )
        })}
        {hiddenCount > 0 && (
          <span className="chrono-more" title={`Sırada ${slots.length} hamle var`}>
            +{hiddenCount}
          </span>
        )}
      </div>
    </div>
  )
}
