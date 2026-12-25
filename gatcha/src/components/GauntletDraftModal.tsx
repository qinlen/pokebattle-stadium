import React, { useMemo } from 'react'
import { Award, ShieldCheck, Sparkles, Trophy, X } from 'lucide-react'
import { RelicDefinition } from '../types/battle'
import { TACTICAL_RELICS } from '../utils/battleEngine'

interface GauntletDraftModalProps {
  open: boolean
  round: number
  activeRelics: RelicDefinition[]
  onSelectRelic: (relic: RelicDefinition) => void
  onClose: () => void
}

export const GauntletDraftModal: React.FC<GauntletDraftModalProps> = ({
  open,
  round,
  activeRelics,
  onSelectRelic,
  onClose,
}) => {
  const choices = useMemo(() => {
    const ownedIds = new Set(activeRelics.map((r) => r.id))
    const pool = TACTICAL_RELICS.filter((r) => !ownedIds.has(r.id))
    const source = pool.length >= 3 ? pool : TACTICAL_RELICS
    return [...source].sort(() => Math.random() - 0.5).slice(0, 3)
  }, [activeRelics])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Arena Gauntlet Relic Draft"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-full rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-y-auto">
        <div className="px-6 py-4 bg-gradient-to-r from-amber-50 via-white to-teal-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="font-extrabold text-lg text-slate-900">
                Arena Gauntlet — Tur {round}/5 Tamamlandı!
              </h3>
              <p className="text-xs text-slate-500">
                Sıradaki rakibe karşı takımını güçlendirmek için 1 Tactical Relic seç.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Relic Draft"
            className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-500 flex items-center justify-center hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map((relic) => (
            <button
              key={relic.id}
              type="button"
              onClick={() => onSelectRelic(relic)}
              className="group rounded-2xl border-2 border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 p-4 text-left transition-all hover:-translate-y-1 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">
                    {relic.badge}
                  </span>
                </div>
                <h4 className="mt-3 font-extrabold text-sm text-slate-900 group-hover:text-teal-700">
                  {relic.name}
                </h4>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {relic.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-[11px] font-extrabold text-teal-600">
                <ShieldCheck className="w-3.5 h-3.5" /> Relic Kuşan
              </div>
            </button>
          ))}
        </div>

        {activeRelics.length > 0 && (
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-500" /> Kuşanılan Relic’ler:
            </span>
            {activeRelics.map((r) => (
              <span
                key={r.id}
                className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
              >
                {r.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
