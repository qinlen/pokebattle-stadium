import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Gem, Sparkles, X } from 'lucide-react'
import { PokemonInstance, PokemonTemplate } from '../types/battle'
import { statsAtLevel } from '../data/fullPokedexDb'
import { typeNames } from '../data/typeChart'
import { PokemonSprite } from './PokemonSprite'
import { soundEngine } from '../utils/soundEngine'

interface EvolutionModalProps {
  fromMon: PokemonInstance | null
  toMon: PokemonInstance | null
  onClose: () => void
}

type EvoStage = 'flash' | 'silhouette' | 'reveal'

const STAT_ROWS: { key: 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe'; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
]

function statValue(mon: PokemonInstance, key: 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe') {
  return key === 'hp' ? mon.maxHp : mon.stats[key]
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="text-[var(--muted)] font-bold tabular-nums">±0</span>
  const positive = value > 0
  return (
    <span
      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums border ${
        positive
          ? 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success-line)]'
          : 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger-line)]'
      }`}
    >
      {positive ? '+' : '−'}{Math.abs(value)}
    </span>
  )
}

export const EvolutionModal: React.FC<EvolutionModalProps> = ({ fromMon, toMon, onClose }) => {
  const [stage, setStage] = useState<EvoStage>('flash')
  const reduced = useRef(
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  const fromUid = fromMon?.uid ?? null
  const toUid = toMon?.uid ?? null

  useEffect(() => {
    if (!fromUid || !toUid) return
    soundEngine.playEvolution()
    setStage(reduced.current ? 'reveal' : 'flash')
    if (reduced.current) return
    const toSilhouette = window.setTimeout(() => setStage('silhouette'), 450)
    const toReveal = window.setTimeout(() => setStage('reveal'), 900)
    return () => {
      window.clearTimeout(toSilhouette)
      window.clearTimeout(toReveal)
    }
  }, [fromUid, toUid])

  const learned = useMemo(() => {
    if (!fromMon || !toMon) return []
    const before = new Set(fromMon.moves.map((m) => m.id))
    return toMon.moves.filter((m) => !before.has(m.id)).map((m) => m.name)
  }, [fromMon, toMon])

  if (!fromMon || !toMon) return null

  const fromBst = STAT_ROWS.reduce((sum, row) => sum + statValue(fromMon, row.key), 0)
  const toBst = STAT_ROWS.reduce((sum, row) => sum + statValue(toMon, row.key), 0)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pokémon Evolution Ceremony"
      data-evo-stage={stage}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative overflow-hidden w-full max-w-md max-h-[92vh] overflow-y-auto rounded-[var(--radius-l)] bg-[var(--paper)] border-2 border-[var(--warn-line)] shadow-[var(--shadow-2)] p-6 text-center text-[var(--ink)]"
        onClick={(e) => e.stopPropagation()}
      >
        {stage === 'flash' && <div className="evo-flash" aria-hidden="true" />}

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--warn-soft)] border border-[var(--warn-line)] text-[var(--warn)] text-xs font-extrabold mb-3">
          <Sparkles className="w-3.5 h-3.5" /> EVRİM TAMAMLANDI!
        </div>

        <h2 className="text-xl font-black tracking-tight">
          {fromMon.name}, {toMon.name} formuna evrimleşti!
        </h2>

        <div className="my-5 flex items-center justify-center gap-5">
          <div className="flex flex-col items-center opacity-60 scale-90">
            <PokemonSprite speciesId={fromMon.speciesId} shiny={fromMon.shiny} name={fromMon.name} side="front" className="w-20 h-20" />
            <span className="text-xs font-bold mt-1">{fromMon.name}</span>
          </div>
          <ArrowRight className="w-6 h-6 text-[var(--warn)] animate-pulse" />
          <div className="flex flex-col items-center relative">
            <div className="absolute -inset-3 rounded-full bg-[var(--warn)] blur-md animate-pulse" />
            <div className={stage === 'reveal' ? 'evo-reveal' : 'evo-silhouette'}>
              <PokemonSprite speciesId={toMon.speciesId} shiny={toMon.shiny} name={toMon.name} side="front" className="w-28 h-28 relative z-10" />
            </div>
            <span className="text-sm font-extrabold text-[var(--warn)] mt-1">{toMon.name}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--elev-1)] border border-[var(--rule)] p-3 text-left">
          <table className="w-full text-xs">
            <caption className="sr-only">Evrim öncesi ve sonrası statlar</caption>
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-[var(--muted)]">
                <th scope="col" className="text-left font-bold pb-1">Stat</th>
                <th scope="col" className="text-right font-bold pb-1">{fromMon.name}</th>
                <th scope="col" className="text-right font-bold pb-1">{toMon.name}</th>
                <th scope="col" className="text-right font-bold pb-1">Fark</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {STAT_ROWS.map((row) => {
                const before = statValue(fromMon, row.key)
                const after = statValue(toMon, row.key)
                return (
                  <tr key={row.key} className="border-t border-[var(--rule)]">
                    <th scope="row" className="text-left font-bold py-1">{row.label}</th>
                    <td className="text-right py-1 text-[var(--muted)]">{before}</td>
                    <td className="text-right py-1 font-extrabold">{after}</td>
                    <td className="text-right py-1"><Delta value={after - before} /></td>
                  </tr>
                )
              })}
              <tr className="border-t-2 border-[var(--rule)]">
                <th scope="row" className="text-left font-black py-1">BST</th>
                <td className="text-right py-1 text-[var(--muted)]">{fromBst}</td>
                <td className="text-right py-1 font-black">{toBst}</td>
                <td className="text-right py-1"><Delta value={toBst - fromBst} /></td>
              </tr>
            </tbody>
          </table>

          <div className="mt-2 pt-2 border-t border-[var(--rule)] space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-wide font-bold text-[var(--muted)]">Yetenek</span>
              <strong className="text-[var(--ink)]">{toMon.ability.name}</strong>
              {fromMon.ability.name !== toMon.ability.name && (
                <span className="text-[10px] text-[var(--muted)] line-through">{fromMon.ability.name}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-wide font-bold text-[var(--muted)]">Tür</span>
              {toMon.types.map((type) => (
                <span key={type} className="rounded-full bg-[var(--info-soft)] text-[var(--info)] border border-[var(--info-line)] px-1.5 py-0.5 text-[10px] font-bold">
                  {typeNames[type]}
                </span>
              ))}
            </div>
            {learned.length > 0 && (
              <div className="flex items-start gap-1.5">
                <span className="text-[10px] uppercase tracking-wide font-bold text-[var(--muted)] shrink-0 pt-0.5">Yeni hamle</span>
                <span className="text-[var(--success)] font-bold">{learned.join(', ')}</span>
              </div>
            )}
            <div className="text-[var(--accent)] font-bold">
              #{String(toMon.dexNumber).padStart(4, '0')} {toMon.name} Pokédex'e kaydedildi!
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-black text-sm shadow-[var(--shadow-2)] hover:brightness-105"
        >
          Harika! Maceraya Devam Et
        </button>
      </div>
    </div>
  )
}

interface EvolutionCostModalProps {
  mon: PokemonInstance | null
  crystals: number
  targets: PokemonTemplate[]
  onConfirm: () => void
  onClose: () => void
}

export const EvolutionCostModal: React.FC<EvolutionCostModalProps> = ({ mon, crystals, targets, onConfirm, onClose }) => {
  useEffect(() => {
    if (!mon) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mon, onClose])

  if (!mon) return null

  const remaining = Math.max(0, crystals - 1)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Evrim kristali onayı"
      data-evo-cost="open"
      data-crystals-before={crystals}
      data-crystals-after={remaining}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-[var(--radius-l)] bg-[var(--paper)] border-2 border-[var(--warn-line)] shadow-[var(--shadow-2)] p-5 text-[var(--ink)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--warn-soft)] border border-[var(--warn-line)] text-[var(--warn)] text-[11px] font-extrabold">
            <Gem className="w-3 h-3" /> KRISTAL HARCAMASI
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Onayı kapat"
            className="shrink-0 rounded-full p-1.5 border border-[var(--rule)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--elev-1)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="front" className="w-16 h-16 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-black tracking-tight">{mon.name} kristalle evrimleşsin mi?</h2>
            <p className="text-[11px] font-bold text-[var(--muted)]">
              Seviye {mon.level} · Gerekli seviye {mon.evoLevel ?? '—'}
            </p>
            <p className="text-[11px] font-bold text-[var(--muted)]">
              Hedef: {targets.map((target) => target.name).join(' / ') || '—'}
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-[var(--elev-1)] border border-[var(--rule)] p-3">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5 text-[var(--warn)]">
              <Gem className="w-3.5 h-3.5" /> 1 Evrim Kristali harcanacak
            </span>
            <span className="tabular-nums text-[var(--ink)]" data-crystal-preview="cost">
              {crystals} → {remaining}
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[var(--elev-2)] overflow-hidden">
            <div
              className="h-full bg-[var(--warn)]"
              style={{ width: `${crystals > 0 ? (remaining / crystals) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-2 text-[10px] font-bold text-[var(--muted)]">
            Kristal harcandıktan sonra evrim geri alınamaz.
          </p>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-2xl border border-[var(--rule)] bg-[var(--elev-1)] text-[var(--ink)] font-bold text-sm hover:bg-[var(--elev-2)]"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-[1.4] py-2.5 rounded-2xl bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-black text-sm shadow-[var(--shadow-2)] hover:brightness-105"
          >
            Kristali Harca
          </button>
        </div>
      </div>
    </div>
  )
}

interface EvolutionChoiceModalProps {
  mon: PokemonInstance | null
  options: PokemonTemplate[]
  onConfirm: (speciesId: string) => void
  onClose: () => void
}

export const EvolutionChoiceModal: React.FC<EvolutionChoiceModalProps> = ({ mon, options, onConfirm, onClose }) => {
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    setPicked(null)
  }, [mon?.uid])

  useEffect(() => {
    if (!mon) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mon, onClose])

  const previews = useMemo(() => {
    if (!mon) return []
    return options.map((option) => {
      const stats = option.baseStats ? statsAtLevel(option.baseStats, mon.level, mon.ivs).stats : mon.stats
      const maxHp = option.baseStats ? statsAtLevel(option.baseStats, mon.level, mon.ivs).maxHp : mon.maxHp
      const bst = maxHp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe
      return { option, stats, maxHp, bst }
    })
  }, [mon, options])

  if (!mon || options.length === 0) return null

  const currentBst = mon.maxHp + mon.stats.atk + mon.stats.def + mon.stats.spa + mon.stats.spd + mon.stats.spe

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Evrim hedefi seçimi"
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-[var(--radius-l)] bg-[var(--paper)] border-2 border-[var(--accent-line)] shadow-[var(--shadow-2)] p-5 text-[var(--ink)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-line)] text-[var(--accent)] text-[11px] font-extrabold">
              <Sparkles className="w-3 h-3" /> DALLANAN EVRİM
            </div>
            <h2 className="mt-2 text-lg font-black tracking-tight">{mon.name} hangi forma evrimleşsin?</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Seçim yapılmadan onay düğmesi etkinleşmez.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Seçimi kapat"
            className="shrink-0 rounded-full p-1.5 border border-[var(--rule)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--elev-1)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Evrim hedefleri">
          {previews.map(({ option, stats, maxHp, bst }) => {
            const selected = picked === option.speciesId
            return (
              <button
                key={option.speciesId}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  soundEngine.playClick()
                  setPicked(option.speciesId)
                }}
                className={`text-left rounded-2xl border-2 p-3 transition-colors ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--rule)] bg-[var(--elev-1)] hover:border-[var(--accent-line)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <PokemonSprite speciesId={option.speciesId} name={option.name} side="front" dexNumber={option.dexNumber} className="w-14 h-14 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <strong className="text-sm font-black truncate">{option.name}</strong>
                      {selected && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                    </div>
                    <div className="text-[10px] text-[var(--muted)] font-bold">#{String(option.dexNumber).padStart(4, '0')}</div>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {option.types.map((type) => (
                        <span key={type} className="rounded-full bg-[var(--info-soft)] text-[var(--info)] border border-[var(--info-line)] px-1.5 text-[10px] font-bold">
                          {typeNames[type]}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-0.5 text-[10px] tabular-nums">
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">HP</dt><dd className="font-bold">{maxHp}</dd></div>
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">Atk</dt><dd className="font-bold">{stats.atk}</dd></div>
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">Def</dt><dd className="font-bold">{stats.def}</dd></div>
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">SpA</dt><dd className="font-bold">{stats.spa}</dd></div>
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">SpD</dt><dd className="font-bold">{stats.spd}</dd></div>
                  <div className="flex justify-between"><dt className="text-[var(--muted)]">Spe</dt><dd className="font-bold">{stats.spe}</dd></div>
                </dl>
                <div className="mt-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[var(--muted)] font-bold">BST {bst}</span>
                  <Delta value={bst - currentBst} />
                </div>
              </button>
            )
          })}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-2xl border border-[var(--rule)] bg-[var(--elev-1)] text-[var(--ink)] font-bold text-sm hover:bg-[var(--elev-2)]"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={!picked}
            onClick={() => picked && onConfirm(picked)}
            className="flex-[1.4] py-2.5 rounded-2xl bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-black text-sm shadow-[var(--shadow-2)] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:brightness-100"
          >
            Evrimleştir
          </button>
        </div>
      </div>
    </div>
  )
}
