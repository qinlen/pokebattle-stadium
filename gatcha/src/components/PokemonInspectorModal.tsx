import React, { useState } from 'react'
import { ArrowUpCircle, Columns3, Shield, Sparkles, Star, Swords, X } from 'lucide-react'
import { findPokedexTemplate, getAbilityDefinition, getMoveById, statsAtLevel } from '../data/fullPokedexDb'
import { ITEMS } from '../data/pokemonData'
import { TYPE_STYLES } from '../data/typeChart'
import { PokemonInstance } from '../types/battle'
import { ivQuality, PERFECT_IVS, statRows } from '../utils/pokemonStats'
import { PokemonSprite, ShinyBadge } from './PokemonSprite'
import { describeMove, rankBonusText, powerLabel } from '../utils/moveRules'
import { CRYSTAL_EARLY_LEVELS } from '../utils/progression'
import { chanceLabel, tierLabel } from '../data/encounters'
import { ItemBadgeIcon, TypeIcon } from './TypeIcons'

interface PokemonInspectorModalProps {
  mon: PokemonInstance | null
  skillShards: number
  evoCrystals: number
  onClose: () => void
  onCompare: () => void
  onUpgradeSkill: (monUid: string, moveId: string) => void
  onSwapMoveFromPool: (monUid: string, slotIdx: number, newMoveId: string) => void
  onChangeAbility: (monUid: string, abilityName: string) => void
  onChangeItem: (monUid: string, itemId: string) => void
  onTriggerEvolution: (monUid: string) => void
}

export const PokemonInspectorModal: React.FC<PokemonInspectorModalProps> = ({
  mon,
  skillShards,
  evoCrystals,
  onClose,
  onCompare,
  onUpgradeSkill,
  onSwapMoveFromPool,
  onChangeAbility,
  onChangeItem,
  onTriggerEvolution,
}) => {
  const [swapSlot, setSwapSlot] = useState<number | null>(null)

  if (!mon) return null

  const evoTargetId = mon.evos?.[0]
  const evoTargetTpl = evoTargetId ? findPokedexTemplate(evoTargetId) : undefined
  const canEvolveByLevel = Boolean(evoTargetTpl && mon.evoLevel && mon.level >= mon.evoLevel)
  const crystalLevel = Math.max(1, (mon.evoLevel ?? 16) - CRYSTAL_EARLY_LEVELS)
  const canEvolveWithCrystal = Boolean(evoTargetTpl && evoCrystals > 0 && mon.level >= crystalLevel)

  const xpPct = mon.level >= 100 ? 100 : mon.nextLevelXp ? Math.min(99, Math.floor(((mon.xp || 0) / mon.nextLevelXp) * 100)) : 0
  const ivs = mon.ivs ?? PERFECT_IVS
  const quality = ivQuality(ivs)

  const poolMoves = (mon.learnsetPool || [])
    .map((id) => getMoveById(id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
  const learnset = findPokedexTemplate(mon.speciesId)?.learnset ?? {}
  const upcoming = Object.entries(learnset).filter(([id, level]) => level > mon.level && !mon.learnsetPool?.includes(id))

  const nextLevelStats = mon.level < 100 && mon.baseStats
    ? statsAtLevel(mon.baseStats, mon.level + 1, ivs)
    : null
  const nextLevelDeltas: { key: string; label: string; delta: number }[] = []
  if (nextLevelStats) {
    const hpDelta = nextLevelStats.maxHp - mon.maxHp
    if (hpDelta > 0) nextLevelDeltas.push({ key: 'hp', label: 'HP', delta: hpDelta })
    for (const row of statRows) {
      if (row.key === 'hp') continue
      const delta = nextLevelStats.stats[row.key] - mon.stats[row.key]
      if (delta > 0) nextLevelDeltas.push({ key: row.key, label: row.label, delta })
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detailed Inspector for ${mon.name}`}
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3 sm:px-6 py-3 bg-gradient-to-r from-teal-50/80 via-white to-violet-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-xs">
              <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="front" className="w-14 h-14" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-slate-400">
                  #{String(mon.dexNumber).padStart(4, '0')}
                </span>
                <h3 className="font-extrabold text-base sm:text-xl break-all text-slate-900">{mon.name}</h3>
                {mon.shiny && <ShinyBadge />}
                <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-xs font-extrabold">
                  Lv. {mon.level}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                {mon.types.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                    style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
                  >
                    <TypeIcon type={t} className="w-3 h-3" /> {t}
                  </span>
                ))}
                {mon.caughtBiome && (
                  <span className="text-[11px] font-semibold text-slate-400">
                    · Yakalanma Yeri: {mon.caughtBiome}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspector"
            className="w-8 h-8 shrink-0 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 sm:p-5 overflow-y-auto space-y-3 battle-scroll">
          <div className="flex items-center justify-between gap-2 flex-wrap rounded-2xl bg-[#1D243B] text-white px-3.5 py-2.5">
            <div>
              <div className="font-extrabold text-sm text-teal-200">IV %{quality.percent} · {quality.label}</div>
              <div className="text-[11px] text-slate-200">Bireysel kalite · {quality.total}/186 puan</div>
              {mon.shiny && <div className="text-xs font-bold text-amber-200">✦ Shiny · {quality.perfect} stat 31/31</div>}
            </div>
            <button onClick={onCompare} className="inline-flex items-center gap-1.5 rounded-xl bg-teal-300 text-teal-950 font-extrabold text-xs px-3 py-2 hover:bg-teal-200">
              <Columns3 size={15} /> Karşılaştır
            </button>
          </div>
          {/* XP & Evolution Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span>Deneyim (XP)</span>
                <span className="font-mono">
                  {mon.level >= 100 ? 'MAKS.' : `${mon.xp || 0} / ${mon.nextLevelXp}`}
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full bg-sky-500 transition-all" style={{ width: `${xpPct}%` }} />
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                HP: <strong>{mon.currentHp}/{mon.maxHp}</strong>
                {mon.encounterTier && mon.encounterChance !== undefined && (
                  <div>{mon.shiny && 'Türün sıklığı · '}{tierLabel[mon.encounterTier]} · Görülme {chanceLabel(mon.encounterChance)}</div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 flex items-center justify-between gap-2">
              {evoTargetTpl ? (
                <>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase text-amber-700">
                      Sonraki Evrim
                    </div>
                    <div className="font-extrabold text-sm text-slate-900">
                      {evoTargetTpl.name} (Lv. {mon.evoLevel || 16})
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Kristalle Lv. {crystalLevel} · {evoCrystals} kristal
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canEvolveByLevel && !canEvolveWithCrystal}
                    onClick={() => onTriggerEvolution(mon.uid)}
                    className={`px-3 py-2 rounded-xl font-extrabold text-xs flex items-center gap-1 transition-all ${
                      canEvolveByLevel || canEvolveWithCrystal
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-amber-950 shadow-sm hover:brightness-105'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {canEvolveByLevel ? 'Evrimleştir!' : 'Crystal Kullan'}
                  </button>
                </>
              ) : (
                <div className="text-xs font-bold text-slate-500">
                  Son Evrim Aşamasına Ulaşıldı ★
                </div>
              )}
            </div>
          </div>

          {/* Stats + Ability/Item */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-xs tabular-nums">
              <div className="flex justify-between items-center mb-2 font-extrabold text-slate-800">
                Statlar <span className="text-teal-700">BST {mon.bst ?? '—'}</span>
              </div>
              <div className="grid grid-cols-[1.15fr_34px_36px_1fr] gap-x-1.5 gap-y-2.5 text-right items-center">
                <div className="contents text-[11px] font-bold text-slate-500">
                  <span className="text-left">Özellik</span><span>Baz</span><span>Lv.{mon.level}</span><span>IV / 31</span>
                </div>
                {statRows.map(({ key, label, color }) => (
                  <div key={key} className="contents">
                    <span className="text-left text-[11px] font-bold text-slate-700">{label}</span>
                    <span className="text-slate-500">{mon.baseStats?.[key] ?? '—'}</span>
                    <strong className="text-slate-900">{key === 'hp' ? mon.maxHp : mon.stats[key]}</strong>
                    <div className="flex items-center gap-1">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className={`h-full rounded-full ${color}`} style={{ width: `${ivs[key] / 31 * 100}%` }} />
                      </div>
                      <strong className={`w-7 ${ivs[key] === 31 ? 'text-teal-700' : 'text-slate-700'}`}>{ivs[key] === 31 && '★'}{ivs[key]}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-slate-600 leading-relaxed">
                BST, türün baz statları toplamıdır. IV bu Pokémon'a özeldir ve evrimde korunur. ★ 31 en yüksek değerdir.
              </p>
              {nextLevelDeltas.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <span className="text-[10px] font-extrabold text-teal-700">
                    Lv.{mon.level} → {mon.level + 1}
                  </span>
                  {nextLevelDeltas.map((delta) => (
                    <span
                      key={delta.key}
                      className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold tabular-nums"
                    >
                      {delta.label} +{delta.delta}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
                <label className="text-[10px] font-extrabold uppercase text-slate-400 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-teal-600" /> Yetenek (Ability)
                </label>
                <select
                  value={mon.ability.name}
                  onChange={(e) => onChangeAbility(mon.uid, e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
                >
                  {(mon.allAbilities && mon.allAbilities.length > 0
                    ? mon.allAbilities
                    : [mon.ability.name]
                  ).map((ab) => (
                    <option key={ab} value={ab}>
                      {ab}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  {getAbilityDefinition(mon.ability.name).description}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
                <label className="text-[10px] font-extrabold uppercase text-slate-400 flex items-center gap-1">
                  <ItemBadgeIcon kind={mon.item.iconKind} className="w-3 h-3" /> Tutulan Eşya (Item)
                </label>
                <select
                  value={mon.item.id}
                  onChange={(e) => onChangeItem(mon.uid, e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
                >
                  {Object.values(ITEMS).map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">{mon.item.description}</p>
              </div>
            </div>
          </div>

          {/* Skill Evolution & Move Swapper */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-slate-500">
                <Swords className="w-3.5 h-3.5 text-violet-600" /> Hamleler ve rütbeler
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[11px] font-extrabold">
                Skill Shard: {skillShards}
              </span>
            </div>

            <p className="mb-2 text-xs text-slate-600">
              İlk kademe artışı %30 güçlendirir. Kademe sınırı ±4’tür. Pokémon sahadan ayrılınca kademeler sıfırlanır.
            </p>
            {upcoming.length > 0 && (
              <p className="mb-2 text-xs font-semibold text-teal-800">
                Bu formda Lv. {upcoming[0][1]} · {upcoming.filter(([, level]) => level === upcoming[0][1]).map(([id]) => getMoveById(id)?.name).join(', ')}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {mon.moves.map((mv, idx) => {
                const rank = mon.skillRanks?.[mv.id] || 1
                const canRankUp = rank < 3 && skillShards > 0
                return (
                  <div
                    key={mv.id}
                    className="rounded-2xl border border-slate-200 p-3 bg-white flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                            style={{
                              background: TYPE_STYLES[mv.type].cardBg,
                              color: TYPE_STYLES[mv.type].text,
                            }}
                          >
                            {mv.type}
                          </span>
                          <span className="font-extrabold text-sm text-slate-900">{mv.name}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">
                          Güç {powerLabel(mv, rank)} · İsabet %{mv.accuracy} · PP {mv.pp}/{mv.maxPp}
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                        {Array.from({ length: rank }).map((_, i) => (
                          <Star key={i} className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                        ))}
                        <span>R{rank}</span>
                      </span>
                    </div>

                    <p className="flex-1 text-xs leading-relaxed text-slate-700">{describeMove(mv, rank, mon.moves)}</p>
                    <div className="text-[11px] font-semibold text-violet-700">
                      {rank > 1 && <div>R{rank} toplam bonusu · {rankBonusText(mv, rank)}</div>}
                      {rank < 3 && <div>R{rank + 1} olunca · {rankBonusText(mv, rank + 1)}</div>}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setSwapSlot(swapSlot === idx ? null : idx)}
                        className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                      >
                        {swapSlot === idx ? 'Vazgeç' : 'Hamleyi değiştir'}
                      </button>

                      <button
                        type="button"
                        disabled={!canRankUp}
                        onClick={() => onUpgradeSkill(mon.uid, mv.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all ${
                          rank >= 3
                            ? 'bg-amber-50 text-amber-700'
                            : canRankUp
                            ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpCircle className="w-3 h-3" />
                        {rank >= 3 ? 'En yüksek rütbe' : `R${rank + 1} yükseltmesi (1 Shard)`}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {swapSlot !== null && poolMoves.length > 0 && (
              <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-extrabold text-slate-600 mb-2">
                  {mon.moves[swapSlot].name} yerine bir hamle seç
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {poolMoves.map((pm) => {
                    const alreadyHas = mon.moves.some((m) => m.id === pm.id)
                    const rank = mon.skillRanks?.[pm.id] || 1
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        disabled={alreadyHas}
                        onClick={() => {
                          onSwapMoveFromPool(mon.uid, swapSlot, pm.id)
                          setSwapSlot(null)
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs font-bold ${
                          alreadyHas
                            ? 'bg-slate-100 text-slate-500 border-slate-200'
                            : 'bg-white hover:bg-teal-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        {pm.name} · {pm.type} · R{rank}{alreadyHas && ' · Takılı'}
                        {learnset[pm.id] === 0 ? ' · Evrim' : learnset[pm.id] <= mon.level && ` · Lv. ${learnset[pm.id]}`}
                        <span className="block mt-1 text-[11px] font-semibold">
                          Güç {powerLabel(pm, rank)} · İsabet %{pm.accuracy}
                        </span>
                        <span className="block mt-1 font-normal leading-relaxed">
                          {describeMove(pm, rank, alreadyHas ? mon.moves : mon.moves.map((m, i) => i === swapSlot ? pm : m))}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {upcoming.length > 0 && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    <strong>Bu formda ileride öğrenecekleri</strong>{' '}
                    {upcoming.map(([id, level]) => `Lv. ${level} ${getMoveById(id)?.name}`).join(' · ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
