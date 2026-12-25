import { MoveIcon } from './MoveIcon'
import React from 'react'
import { ArrowRight, Sparkles, TrendingUp } from 'lucide-react'
import { StatKey } from '../types/battle'
import { statRows } from '../utils/pokemonStats'
import { PokemonSprite } from './PokemonSprite'

export interface LevelUpEntry {
  uid: string
  name: string
  speciesId: string
  shiny?: boolean
  fromLevel: number
  toLevel: number
  gained: number
  statDeltas: { key: StatKey | 'hp'; label: string; delta: number }[]
  learned: string[]
  evolvedTo?: string
}

interface LevelUpSummaryProps {
  entries: LevelUpEntry[]
  onClose: () => void
}

export const LevelUpSummary: React.FC<LevelUpSummaryProps> = ({ entries, onClose }) => {
  if (entries.length === 0) return null
  const levelUps = entries.filter(entry => entry.toLevel > entry.fromLevel)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Seviye atlama özeti"
      className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] overflow-y-auto rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-teal-950 border-2 border-teal-400/50 shadow-[0_0_50px_rgba(45,212,191,0.25)] p-5 text-white"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-400/20 border border-teal-300/40 text-teal-200 text-xs font-extrabold mb-3">
          <TrendingUp className="w-3.5 h-3.5" /> SAVAŞ SONU
        </div>

        <h2 className="text-lg font-black tracking-tight">
          {levelUps.length > 0
            ? `${levelUps.length} Pokémon seviye atladı!`
            : 'Deneyim kazanıldı'}
        </h2>

        <div className="mt-4 space-y-2">
          {entries.map((entry) => {
            const leveled = entry.toLevel > entry.fromLevel
            return (
              <div
                key={entry.uid}
                className={`rounded-2xl border p-3 ${
                  leveled ? 'bg-white/10 border-teal-300/40' : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <PokemonSprite
                    speciesId={entry.speciesId}
                    shiny={entry.shiny}
                    name={entry.name}
                    side="icon"
                    className="w-11 h-11 flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong className="text-sm font-extrabold truncate">{entry.name}</strong>
                      {entry.evolvedTo && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-extrabold">
                          <Sparkles className="w-2.5 h-2.5" /> {entry.evolvedTo}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center flex-wrap gap-1.5 text-xs font-bold tabular-nums">
                      <span className={leveled ? 'text-white/70' : 'text-white'}>Lv.{entry.fromLevel}</span>
                      {leveled && (
                        <>
                          <ArrowRight className="w-3 h-3 text-teal-300" />
                          <span className="text-teal-300">Lv.{entry.toLevel}</span>
                        </>
                      )}
                      <span className="ml-auto text-[11px] font-extrabold text-amber-300">
                        +{entry.gained} XP
                      </span>
                    </div>
                  </div>
                </div>

                {entry.statDeltas.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 min-[400px]:grid-cols-3 gap-1">
                    {entry.statDeltas.map((delta) => (
                      <span
                        key={delta.key}
                        className="px-1.5 py-0.5 rounded bg-emerald-400/15 text-emerald-300 text-[10px] font-bold tabular-nums"
                      >
                        {delta.label} +{delta.delta}
                      </span>
                    ))}
                  </div>
                )}

                {entry.learned.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-sky-300">
                    Yeni hamle: {entry.learned.map(name => (
                      <span key={name} className="inline-flex items-center gap-1"><MoveIcon move={name} size={32} />{name}</span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 text-teal-950 font-black text-sm shadow-lg hover:brightness-105"
        >
          Devam Et
        </button>
      </div>
    </div>
  )
}

export function levelUpEntry(
  before: { uid: string; name: string; speciesId: string; shiny?: boolean; level: number; maxHp: number; stats: Record<StatKey, number> },
  after: { name: string; speciesId: string; level: number; maxHp: number; stats: Record<StatKey, number> },
  gained: number,
  learned: string[],
  evolvedTo?: string,
): LevelUpEntry {
  const statDeltas: LevelUpEntry['statDeltas'] = []
  if (after.level > before.level) {
    const hpDelta = after.maxHp - before.maxHp
    if (hpDelta > 0) statDeltas.push({ key: 'hp', label: 'HP', delta: hpDelta })
    for (const row of statRows) {
      if (row.key === 'hp') continue
      const delta = after.stats[row.key] - before.stats[row.key]
      if (delta > 0) statDeltas.push({ key: row.key, label: row.label, delta })
    }
  }
  return {
    uid: before.uid,
    name: after.name,
    speciesId: after.speciesId,
    shiny: before.shiny,
    fromLevel: before.level,
    toLevel: after.level,
    gained,
    statDeltas,
    learned,
    evolvedTo,
  }
}
