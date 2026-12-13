import React from 'react'
import { ArrowRight, Clock, Zap } from 'lucide-react'
import { ThemeMode, TimelineSlot } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'

interface ChronoTimelineBarProps {
  slots: TimelineSlot[]
  tacticalMode: boolean
  themeMode: ThemeMode
}

export const ChronoTimelineBar: React.FC<ChronoTimelineBarProps> = ({
  slots,
  tacticalMode,
  themeMode,
}) => {
  if (!tacticalMode) return null
  const isCyber = themeMode === 'cyber'

  return (
    <div
      className={`w-full rounded-2xl px-3.5 py-2 border flex items-center justify-between gap-2 transition-colors ${
        isCyber
          ? 'bg-slate-900/85 border-cyan-500/30 text-slate-100'
          : 'bg-white/90 border-slate-200/80 text-slate-700 shadow-2xs'
      }`}
    >
      <div className="flex items-center gap-1.5 flex-shrink-0 chrono-label">
        <Clock className={`w-3.5 h-3.5 ${isCyber ? 'text-cyan-400' : 'text-teal-600'}`} />
        <span className="text-[11px] font-extrabold tracking-wide uppercase">Chrono Order</span>
      </div>

      <div className="flex items-center gap-1 overflow-hidden py-0.5 chrono-slots">
        {slots.slice(0, 4).map((slot, index) => {
          const isPlayer = slot.side === 'player'
          return (
            <React.Fragment key={slot.id}>
              <div
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[11px] font-bold transition-all flex-shrink-0 ${
                  slot.isHighlighted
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
                <PokemonSprite
                  speciesId={slot.speciesId}
                  shiny={slot.shiny}
                  name={slot.name}
                  side="icon"
                  className="w-4 h-4"
                />
                <span className="max-w-[64px] truncate chrono-name">
                  {index === 0 ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Zap className="w-2.5 h-2.5 text-amber-500" />
                      {slot.label}
                    </span>
                  ) : (
                    slot.name
                  )}
                </span>
              </div>
              {index < 3 && (
                <ArrowRight className="w-3 h-3 opacity-35 flex-shrink-0" />
              )}
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}
