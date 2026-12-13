import React from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { PokemonInstance } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'

interface EvolutionModalProps {
  fromMon: PokemonInstance | null
  toMon: PokemonInstance | null
  onClose: () => void
}

export const EvolutionModal: React.FC<EvolutionModalProps> = ({ fromMon, toMon, onClose }) => {
  if (!fromMon || !toMon) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pokémon Evolution Ceremony"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-gradient-to-b from-indigo-950 via-slate-900 to-teal-950 border-2 border-amber-300/70 shadow-[0_0_50px_rgba(251,191,36,0.35)] p-6 text-center text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-xs font-extrabold mb-3">
          <Sparkles className="w-3.5 h-3.5" /> EVRİM TAMAMLANDI!
        </div>

        <h2 className="text-xl font-black tracking-tight">
          {fromMon.name}, {toMon.name} formuna evrimleşti!
        </h2>

        <div className="my-6 flex items-center justify-center gap-5">
          <div className="flex flex-col items-center opacity-60 scale-90">
            <PokemonSprite speciesId={fromMon.speciesId} shiny={fromMon.shiny} name={fromMon.name} side="front" className="w-20 h-20" />
            <span className="text-xs font-bold mt-1">{fromMon.name}</span>
          </div>
          <ArrowRight className="w-6 h-6 text-amber-300 animate-pulse" />
          <div className="flex flex-col items-center relative">
            <div className="absolute -inset-3 rounded-full bg-amber-400/20 blur-md animate-pulse" />
            <PokemonSprite speciesId={toMon.speciesId} shiny={toMon.shiny} name={toMon.name} side="front" className="w-28 h-28 relative z-10" />
            <span className="text-sm font-extrabold text-amber-300 mt-1">{toMon.name}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-xs space-y-1">
          <div>
            HP: <strong>{fromMon.maxHp}</strong> → <strong className="text-emerald-300">{toMon.maxHp}</strong> ·
            Atk: <strong>{fromMon.stats.atk}</strong> → <strong className="text-emerald-300">{toMon.stats.atk}</strong> ·
            SpA: <strong>{fromMon.stats.spa}</strong> → <strong className="text-emerald-300">{toMon.stats.spa}</strong>
          </div>
          <div className="text-teal-200">
            #{String(toMon.dexNumber).padStart(4, '0')} {toMon.name} Pokédex’e kaydedildi!
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-amber-950 font-black text-sm shadow-lg hover:brightness-105"
        >
          Harika! Maceraya Devam Et
        </button>
      </div>
    </div>
  )
}
