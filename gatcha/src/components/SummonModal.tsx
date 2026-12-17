import React, { useEffect, useMemo } from 'react'
import { Gem, Sparkles, X } from 'lucide-react'
import { typeNames } from '../data/typeChart'
import type { PokemonInstance, PokemonType } from '../types/battle'
import {
  GACHA_PITY_LIMIT,
  gachaCost,
  rarityOdds,
  rarityStyle,
  threadFill,
  threadLabel,
  type GachaState,
} from '../utils/gacha'
import { buildGachaPool } from '../utils/gachaPool'
import { PokemonSprite } from './PokemonSprite'

interface SummonModalProps {
  open: boolean
  crystals: number
  gold: number
  gacha: GachaState
  poolSize: number
  lastResult: { mon: PokemonInstance; guaranteed: boolean; placedInParty: boolean } | null
  onPull: () => void
  onPinType: (type: PokemonType | null) => void
  onClose: () => void
}

export const SummonModal: React.FC<SummonModalProps> = ({
  open,
  crystals,
  gold,
  gacha,
  poolSize,
  lastResult,
  onPull,
  onPinType,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const odds = useMemo(() => rarityOdds(), [])
  const rarityCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const entry of buildGachaPool()) counts[entry.rarity] = (counts[entry.rarity] ?? 0) + 1
    return counts
  }, [])

  if (!open) return null

  const cost = gachaCost({ evoCrystal: crystals, gold })
  const costLabel = !cost
    ? '1 Evrim Kristali veya 150 Altın gerekiyor'
    : cost.kind === 'crystal'
      ? `${cost.amount} Evrim Kristali`
      : `${cost.amount} Altın`
  const resultRarity = lastResult
    ? buildGachaPool().find((entry) => entry.speciesId === lastResult.mon.speciesId)?.rarity
    : undefined
  const style = rarityStyle(resultRarity)

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Çağırma"
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[94dvh] flex flex-col rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-3 shrink-0 border-b border-[var(--rule)] flex items-center justify-between bg-gradient-to-r from-[var(--indigo-soft)] via-[var(--paper)] to-[var(--accent-soft)]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[var(--warn)]" />
            <h3 className="font-extrabold text-lg text-[var(--ink)]">Çağırma Sunağı</h3>
          </div>
          <button
            type="button"
            data-back aria-label="Kapat"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] flex items-center justify-center hover:bg-[var(--soft)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-5 space-y-4 min-h-0 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--muted)]">
            <Gem className="w-3.5 h-3.5 text-[var(--warn)]" />
            <span data-summon-cost={cost ? `${cost.amount} ${cost.kind}` : 'none'}>{costLabel}</span>
            <span className="ml-auto">{crystals} kristal · {gold} altın</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--muted)]">
            <span data-gacha-pity={gacha.pity}>İplik {gacha.pity}/{GACHA_PITY_LIMIT}</span>
            <span className="ml-auto">{poolSize} tür havuzda</span>
          </div>
          <div data-gacha-thread={gacha.pity}>
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: GACHA_PITY_LIMIT }, (_, knot) => (
                <span key={knot}
                  className={`h-2 flex-1 rounded-full border transition-all ${knot < gacha.pity
                    ? 'border-[var(--cta-to)] bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)]'
                    : 'border-[var(--rule)] bg-[var(--soft)]'}`}
                  style={knot < gacha.pity ? { height: `${2 + threadFill(gacha.pity) * 4}px` } : undefined} />
              ))}
            </div>
            <p className="mt-1 text-[11px] font-bold text-[var(--muted)]">{threadLabel(gacha.pity, gacha.pinnedType)}</p>
          </div>

          <div data-gacha-odds className="rounded-2xl border border-[var(--rule)] bg-[var(--soft)] p-2.5">
            <div className="text-[11px] font-extrabold uppercase text-[var(--muted)]">Nadirlik oranları</div>
            <div className="mt-1.5 space-y-1">
              {odds.map((entry) => (
                <div key={entry.rarity} className="flex items-center gap-2 text-xs font-bold">
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase"
                    style={{ background: rarityStyle(entry.rarity).border, color: '#fff' }}
                  >
                    {entry.label}
                  </span>
                  <span className="text-[var(--ink)]">%{entry.percent}</span>
                  <span className="ml-auto text-[var(--muted)]">{rarityCounts[entry.rarity] ?? 0} tür</span>
                </div>
              ))}
            </div>
          </div>

          <label className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--muted)]">
            Kader İpliği türü
            <select
              data-summon-pin={gacha.pinnedType ?? 'none'}
              value={gacha.pinnedType ?? ''}
              onChange={event => onPinType((event.target.value || null) as PokemonType | null)}
              className="min-h-9 rounded-lg border border-[var(--rule)] bg-[var(--soft)] px-2 text-xs font-bold text-[var(--ink)]"
            >
              <option value="">Sabit yok</option>
              {(Object.keys(typeNames) as PokemonType[]).map(type => (
                <option key={type} value={type}>{typeNames[type]}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            data-summon-pull
            onClick={onPull}
            disabled={!cost}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-extrabold text-sm shadow-[var(--shadow-1)] hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" /> Çağır
          </button>

          {lastResult && (
            <div
              data-summon-result={lastResult.mon.speciesId}
              className="flex items-center gap-3 rounded-2xl border p-2.5"
              style={{ background: style.bg, borderColor: style.border }}
            >
              <PokemonSprite
                speciesId={lastResult.mon.speciesId}
                name={lastResult.mon.name}
                side="front"
                dexNumber={lastResult.mon.dexNumber}
                className="w-14 h-14"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-sm" style={{ color: style.color }}>{lastResult.mon.name}</span>
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase"
                    style={{ background: style.border, color: '#fff' }}
                  >
                    {style.label}
                  </span>
                  {lastResult.guaranteed && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--ink)] text-[var(--paper)] text-[10px] font-black uppercase">
                      Garanti
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold" style={{ color: style.color }}>
                  Lv. {lastResult.mon.level} · {lastResult.placedInParty ? 'Takıma eklendi' : 'PC kutusuna gönderildi'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
