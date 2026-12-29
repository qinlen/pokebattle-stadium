import { MoveIcon } from './MoveIcon'
import { EvolutionArt } from './AdventureArt'
import { ItemIcon } from './ItemIcon'
import React, { useState } from 'react'
import { ArrowUpCircle, Columns3, Shield, Sparkles, Star, Swords, X } from 'lucide-react'
import { abilityPrice, evolvedAbility, supportedAbility, findPokedexTemplate, getAbilityDefinition, getMoveById, statsAtLevel } from '../data/fullPokedexDb'
import { ITEMS } from '../data/pokemonData'
import { usePokedexLore } from '../data/pokedexLore'
import { TYPE_STYLES, typeNames } from '../data/typeChart'
import { PokemonInstance } from '../types/battle'
import { ivQuality, PERFECT_IVS, statRows } from '../utils/pokemonStats'
import { ShinyBadge } from './PokemonSprite'
import { PokemonPortrait } from './PokemonPortrait'
import { describeMove, rankBonusText, powerLabel, rankedMove } from '../utils/moveRules'
import { CRYSTAL_EARLY_LEVELS } from '../utils/progression'
import { RarityBadge, IndividualOdds } from './RarityBadge'
import { chanceLabel, tierLabel } from '../data/encounters'
import { ItemBadgeIcon, TypeIcon } from './TypeIcons'

interface PokemonInspectorModalProps {
  mon: PokemonInstance | null
  skillShards: number
  evoCrystals: number
  gold: number
  abilityChangeCost?: number
  itemChangeCost?: number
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
  gold,
  abilityChangeCost = 1,
  itemChangeCost = 250,
  onClose,
  onCompare,
  onUpgradeSkill,
  onSwapMoveFromPool,
  onChangeAbility,
  onChangeItem,
  onTriggerEvolution,
}) => {
  const [swapSlot, setSwapSlot] = useState<number | null>(null)
  const [ability, setAbility] = useState('')
  const [item, setItem] = useState('')
  const [upgrade, setUpgrade] = useState('')
  const lore = usePokedexLore()

  if (!mon) return null

  const template = findPokedexTemplate(mon.speciesId)
  const abilities = [...new Set([mon.ability.name, template?.ability.name ?? mon.ability.name,
    ...(lore?.abilities[mon.speciesId] ?? mon.allAbilities ?? [])])]
  const working = abilities.filter(supportedAbility)
  const price = abilityPrice(mon, ability, abilityChangeCost)
  const canChangeItem = gold >= itemChangeCost

  const proposed = Object.values(ITEMS).find(it => it.id === item && item !== mon.item.id)
  const payment = (balance: number, cost: number, unit: string, cancel: () => void, pay: () => void) => (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
      <span className="w-full">{balance >= cost ? `${balance} → ${balance - cost} ${unit}` : `${cost - balance} ${unit} eksik`}</span>
      <button className="min-h-11 px-2" onClick={cancel}>Vazgeç</button>
      <button type="button" disabled={balance < cost} className="min-h-11 px-3 rounded-xl bg-violet-700 text-white disabled:opacity-50"
        onClick={() => { cancel(); pay() }}>{cost === 0 ? 'Ücretsiz geri dön' : `Uygula · ${cost} ${unit}`}</button>
    </div>
  )

  const evoTargetId = mon.evos?.[0]
  const branched = (mon.evos?.length ?? 0) > 1
  const evoTargetTpl = evoTargetId ? findPokedexTemplate(evoTargetId) : undefined
  const canEvolveByLevel = Boolean(evoTargetTpl && mon.evoLevel && mon.level >= mon.evoLevel)
  const crystalLevel = Math.max(1, (mon.evoLevel ?? 16) - CRYSTAL_EARLY_LEVELS)
  const canEvolveWithCrystal = Boolean(evoTargetTpl && evoCrystals > 0 && mon.level >= crystalLevel)

  const missing = [
    mon.level < crystalLevel && (crystalLevel - mon.level) + ' seviye',
    !evoCrystals && '1 Evrim Kristali',
  ].filter(Boolean).join(' ve ')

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
      aria-label={`${mon.name} birey kartı`} data-inspected-uid={mon.uid}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="pokemon-inspector w-full max-w-[1024px] max-h-[94dvh] rounded-3xl bg-[var(--paper)] border border-[var(--rule)] shadow-2xl overflow-y-auto [scrollbar-gutter:stable] battle-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 sm:gap-5 px-3 py-4 sm:px-6 bg-gradient-to-r from-[var(--accent-soft)] via-[var(--paper)] to-[var(--special-soft)] border-b border-[var(--rule)]">
          <PokemonPortrait speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} dexNumber={mon.dexNumber}
            size={116} fit="contain" className="max-w-[76px] max-h-[76px] sm:max-w-none sm:max-h-none" />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
              <span className="font-mono text-[var(--muted)]">#{String(mon.dexNumber).padStart(4, '0')}</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">Lv. {mon.level}</span>
              <RarityBadge mon={mon} />
              {mon.shiny && <ShinyBadge />}
            </div>
            <h3 className="text-lg sm:text-2xl leading-tight font-extrabold text-[var(--ink)] [overflow-wrap:anywhere]">{mon.name}</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              {mon.types.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-extrabold"
                  style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}>
                  <TypeIcon type={t} className="w-3 h-3" /> {typeNames[t]}
                </span>
              ))}
            </div>
            {mon.caughtBiome && <p className="text-xs font-semibold text-[var(--muted)]">
              {mon.caughtBall && <ItemIcon item={mon.caughtBall} className="inline-block size-5 mr-1" />}
              Yakalanma yeri · {mon.caughtBiome}
            </p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            data-back aria-label="Kapat"
            className="md:col-start-4 self-start w-9 h-9 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] flex items-center justify-center hover:bg-[var(--soft)]"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="col-span-full md:col-span-1 md:col-start-3 md:row-start-1 flex items-center justify-between gap-2 sm:gap-5 flex-wrap rounded-2xl bg-[#1D243B] text-white p-3 sm:p-4">
            <div>
              <div className="font-extrabold text-sm sm:text-base text-teal-200">IV %{quality.percent} · {quality.label}</div>
              <div className="mt-1 text-xs text-slate-200">Bireysel kalite · {quality.total}/186 puan</div>
              <IndividualOdds mon={mon} />
              <div className="mt-1 text-xs text-sky-200">
                Kalkan {mon.shield}/{mon.maxShield} · {mon.shieldBreaks ? `Kırılma sayısı ${mon.shieldBreaks}` : 'Hiç kırılmadı'}
              </div>
              {mon.shiny && <div className="text-xs font-bold text-amber-200">✦ Shiny · {quality.perfect} stat 31/31</div>}
            </div>
            <button onClick={onCompare} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-300 text-teal-950 font-extrabold text-xs sm:text-sm px-3 py-2.5 hover:bg-teal-200">
              <Columns3 size={15} /> Karşılaştır
            </button>
          </div>
        </header>

        <div className="battle-scroll p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
          {/* XP & Evolution Banner */}
          <div className={`grid grid-cols-1 gap-4 sm:gap-5 ${branched ? '' : 'md:grid-cols-2'}`}>
            <div className={`rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-3 sm:p-4 grid content-center gap-3 text-sm font-bold text-[var(--ink)] ${branched ? 'sm:grid-cols-2 sm:gap-x-5' : ''}`}>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  Deneyim (XP)
                  <span className="font-mono">
                    {mon.level >= 100 ? 'MAKS.' : `${mon.xp || 0} / ${mon.nextLevelXp}`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--rule)] overflow-hidden">
                  <div className="h-full bg-sky-500 transition-all" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">Can (HP)<span className="font-mono">{mon.currentHp} / {mon.maxHp}</span></div>
                <div className="h-2 rounded-full bg-[var(--rule)] overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${100 * mon.currentHp / mon.maxHp}%` }} />
                </div>
              </div>
              {mon.encounterTier && mon.encounterChance !== undefined && (
                <div className="col-span-full text-xs font-normal text-[var(--muted)]">Karşılaşma · {tierLabel[mon.encounterTier]} · Görülme {chanceLabel(mon.encounterChance)}</div>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--warn-soft)] border border-[var(--warn-line)] p-3 sm:p-4 grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              {evoTargetTpl ? (
                <>
                  <div className="col-span-full text-xs font-extrabold uppercase text-[var(--warn)]">
                    Sonraki Evrim · Lv. {mon.evoLevel || 16}
                  </div>
                  <EvolutionArt ids={mon.evos} shiny={mon.shiny} />
                  <div className="space-y-1 text-xs">
                    <div className="text-[var(--muted)]">
                      {mon.evos?.length === 1 && <p>Yetenek · {mon.ability.name} → {evolvedAbility(mon, evoTargetTpl).name}</p>}
                      <ItemIcon item="evoCrystal" /> Kristalle Lv. {crystalLevel} · {evoCrystals} kristal
                    </div>
                    {!canEvolveByLevel && !canEvolveWithCrystal && (
                      <p className="mt-1 text-xs font-bold text-[var(--warn)]">Erken evrim için {missing} eksik.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canEvolveByLevel && !canEvolveWithCrystal}
                    onClick={() => onTriggerEvolution(mon.uid)}
                    className={`px-3 py-2.5 rounded-xl font-extrabold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                      canEvolveByLevel || canEvolveWithCrystal
                        ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-amber-950 shadow-sm hover:brightness-105'
                        : 'bg-[var(--soft)] text-[var(--muted)] cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {canEvolveByLevel ? 'Evrimleştir!' : 'Kristal Kullan'}
                  </button>
                </>
              ) : (
                <div className="text-xs font-bold text-[var(--muted)]">
                  Son Evrim Aşamasına Ulaşıldı ★
                </div>
              )}
            </div>
          </div>

          {/* Stats + Ability/Item */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-3 sm:p-4 text-xs sm:text-sm tabular-nums">
              <div className="flex justify-between items-center mb-3 text-base font-extrabold text-[var(--ink)]">
                Statlar <span className="text-[var(--accent)]" title="Türün temel stat toplamı (Base Stat Total)">BST {mon.bst ?? '—'}</span>
              </div>
              <div className="grid grid-cols-[auto_auto_auto_1fr] gap-x-2 sm:gap-x-4 gap-y-2.5 text-right items-center">
                <div className="contents text-xs font-bold text-[var(--muted)]">
                  <span className="text-left">Özellik</span><span>Baz</span><span>Lv.{mon.level}</span><span>IV / 31</span>
                </div>
                {statRows.map(({ key, label, color }) => (
                  <div key={key} className="contents">
                    <span className="text-left font-bold text-[var(--ink)]">{label}</span>
                    <span className="text-[var(--muted)]">{mon.baseStats?.[key] ?? '—'}</span>
                    <strong className="text-[var(--ink)]">{key === 'hp' ? mon.maxHp : mon.stats[key]}</strong>
                    <div className="flex items-center gap-1">
                      <div className="flex-1 h-2 rounded-full bg-[var(--rule)] overflow-hidden">
                        <div className={`h-full rounded-full ${color}`} style={{ width: `${ivs[key] / 31 * 100}%` }} />
                      </div>
                      <strong className={`w-8 ${ivs[key] === 31 ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>{ivs[key] === 31 && '★'}{ivs[key]}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-[var(--muted)] leading-relaxed">
                BST, türün baz statları toplamıdır. IV bu Pokémon'a özeldir ve evrimde korunur. ★ 31 en yüksek değerdir.
              </p>
              {nextLevelDeltas.length > 0 && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  <span className="col-span-full text-xs font-extrabold text-[var(--accent)]">
                    Lv.{mon.level} → {mon.level + 1}
                  </span>
                  {nextLevelDeltas.map((delta) => (
                    <span
                      key={delta.key}
                      className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold tabular-nums"
                    >
                      {delta.label} +{delta.delta}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 md:grid-cols-1">
              <div className="min-w-0 rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-4">
                <label htmlFor="inspector-ability" className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--accent)]" /> Yetenek
                </label>
                <select
                  id="inspector-ability"
                  value={ability || mon.ability.name}
                  onChange={e => setAbility(e.target.value)}
                  className="my-2.5 w-full px-3 py-2 rounded-xl border border-[var(--rule)] text-sm font-bold text-[var(--ink)] bg-[var(--paper)] disabled:opacity-50"
                >
                  {abilities.map((ab) => (
                    <option key={ab} value={ab}>
                      {ab}{!supportedAbility(ab) && " · Savaş dışı pasif"}
                    </option>
                  ))}
                </select>
                <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                  <b>{mon.ability.name} · </b>{getAbilityDefinition(mon.ability.name).description}
                </p>
                {!supportedAbility(mon.ability.name) && (
                  <p className="text-xs font-bold">
                    {working.length ? 'Çalışan seçenekler · ' + working.map(name =>
                      name + (abilityPrice(mon, name, abilityChangeCost) === 0 ? ' (ücretsiz)' : '')).join(', ')
                      : lore ? 'Bu türde henüz çalışan bir yetenek yok.' : 'Seçenekler yükleniyor…'}
                  </p>
                )}
                {ability && ability !== mon.ability.name && <>
                  <p className="text-[13px] mt-2"><b>{ability} · </b>{getAbilityDefinition(ability).description}</p>
                  {price !== null ? payment(skillShards, price, 'Beceri Parçası', () => setAbility(''), () => onChangeAbility(mon.uid, ability))
                    : <p className="mt-2 text-xs font-bold text-[var(--warn)]">Bu seçenek savaşta kullanılamaz. Parça harcanmaz.</p>}
                </>}
                <p className="mt-1.5 text-[11px] font-bold text-[var(--muted)]"><ItemIcon item="skillShard" /> Mevcut · {skillShards} Beceri Parçası</p>
              </div>

              <div className="min-w-0 rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-4">
                <label htmlFor="inspector-item" className="text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <ItemBadgeIcon kind={mon.item.iconKind} className="size-7" /> Tutulan eşya
                </label>
                <select
                  id="inspector-item"
                  value={item || mon.item.id}
                  onChange={e => setItem(e.target.value)}
                  className="my-2.5 w-full px-3 py-2 rounded-xl border border-[var(--rule)] text-sm font-bold text-[var(--ink)] bg-[var(--paper)] disabled:opacity-50"
                >
                  {Object.values(ITEMS).map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
                <div className={proposed ? 'grid sm:grid-cols-2 gap-2 text-[13px]' : 'text-[13px]'}>
                  <p className="text-[var(--muted)]"><b>{mon.item.name} · </b>{mon.item.description}</p>
                  {proposed && <p><ItemBadgeIcon kind={proposed.iconKind} className="inline-block size-6 mr-1" /><b>{proposed.name} · </b>{proposed.description}</p>}
                </div>
                {['berry', 'sash'].includes(mon.item.id) && <p className="text-xs font-bold mt-2">
                  {mon.itemConsumed ? 'Kullanıldı' : 'Hazır'} · Kampta ücretsiz yenilenir.
                </p>}
                {proposed && <>
                  {payment(gold, itemChangeCost, 'altın', () => setItem(''), () => onChangeItem(mon.uid, proposed.id))}
                </>}
                <p className={`mt-1.5 text-[11px] font-bold ${canChangeItem ? 'text-[var(--muted)]' : 'text-[var(--danger)]'}`}>
                  Değişim maliyeti: {itemChangeCost} G · Altın: {gold} G
                </p>
              </div>
            </div>
          </div>

          {/* Skill Evolution & Move Swapper */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-base font-extrabold text-[var(--ink)]">
                <Swords className="w-4 h-4 text-[var(--special)]" /> Hamleler ve rütbeler
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--special-soft)] text-[var(--special)] text-[11px] font-extrabold">
                <ItemIcon item="skillShard" /> Beceri Parçası: {skillShards}
              </span>
            </div>

            <p className="mb-2 text-xs text-[var(--muted)]">
              İlk kademe artışı %30 güçlendirir. Kademe sınırı ±4’tür. Pokémon sahadan ayrılınca kademeler sıfırlanır.
            </p>
            {upcoming.length > 0 && (
              <p className="mb-2 text-xs font-semibold text-[var(--accent)]">
                Bu formda Lv. {upcoming[0][1]} · {upcoming.filter(([, level]) => level === upcoming[0][1]).map(([id]) => (
                  <span key={id} className="inline-block mr-2"><MoveIcon move={id} size={22} />{getMoveById(id)?.name}</span>
                ))}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {mon.moves.map((mv, idx) => {
                const rank = mon.skillRanks?.[mv.id] || 1
                const canRankUp = rank < 3
                const next = rankedMove(getMoveById(mv.id) ?? mv, rank + 1, mv.maxPp - mv.pp)
                return (
                  <div
                    key={mv.id}
                    className="rounded-2xl border border-[var(--rule)] p-3 sm:p-4 bg-[var(--paper)] flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MoveIcon move={mv} size={36} />
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-extrabold"
                            style={{
                              background: TYPE_STYLES[mv.type].cardBg,
                              color: TYPE_STYLES[mv.type].text,
                            }}
                          >
                            {typeNames[mv.type]}
                          </span>
                          <span className="font-extrabold text-sm text-[var(--ink)]">{mv.name}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--muted)]">
                          Güç {powerLabel(mv, rank)} · İsabet %{mv.accuracy} · PP {mv.pp}/{mv.maxPp}
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn)] text-[11px] font-black">
                        {Array.from({ length: rank }).map((_, i) => (
                          <Star key={i} className="w-2.5 h-2.5 fill-amber-500 text-[var(--warn)]" />
                        ))}
                        <span>R{rank}</span>
                      </span>
                    </div>

                    <p className="flex-1 text-[13px] leading-relaxed text-[var(--ink)]">{describeMove(mv, rank, mon.moves)}</p>
                    <div className="text-xs font-semibold text-[var(--special)]">
                      {rank > 1 && <div>R{rank} toplam bonusu · {rankBonusText(mv, rank)}</div>}
                      {rank < 3 && <div>R{rank + 1} olunca · {rankBonusText(mv, rank + 1)}</div>}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--rule)]">
                      <button
                        type="button"
                        onClick={() => setSwapSlot(swapSlot === idx ? null : idx)}
                        className="py-2 text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        {swapSlot === idx ? 'Vazgeç' : 'Hamleyi değiştir'}
                      </button>

                      <button
                        type="button"
                        disabled={!canRankUp}
                        onClick={() => setUpgrade(mv.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-extrabold transition-all ${
                          canRankUp ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-2xs'
                            : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        }`}
                      >
                        <ArrowUpCircle className="w-3 h-3" />
                        {rank >= 3 ? 'En yüksek rütbe' : `R${rank + 1} yükseltmesi (1 Beceri Parçası)`}
                      </button>
                    </div>
                    {upgrade === mv.id && canRankUp && <div className="text-xs">
                      Güç {powerLabel(mv, rank)} → {powerLabel(mv, rank + 1)} · PP {mv.pp}/{mv.maxPp} → {next.pp}/{next.maxPp}
                      <p>{rankBonusText(mv, rank + 1)}</p>
                      {payment(skillShards, 1, 'Beceri Parçası', () => setUpgrade(''), () => onUpgradeSkill(mon.uid, mv.id))}
                    </div>}
                  </div>
                )
              })}
            </div>

            {swapSlot !== null && poolMoves.length > 0 && (
              <div className="mt-2.5 p-3 rounded-2xl bg-[var(--soft)] border border-[var(--rule)]">
                <div className="text-[11px] font-extrabold text-[var(--muted)] mb-2">
                  <MoveIcon move={mon.moves[swapSlot]} size={24} />{mon.moves[swapSlot].name} yerine bir hamle seç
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
                            ? 'bg-[var(--soft)] text-[var(--muted)] border-[var(--rule)]'
                            : 'bg-[var(--paper)] hover:bg-teal-50 border-[var(--rule)] text-[var(--ink)]'
                        }`}
                      >
                        <MoveIcon move={pm} size={30} />{pm.name} · {typeNames[pm.type]} · R{rank}{alreadyHas && ' · Takılı'}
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
                  <div className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
                    <strong>Bu formda ileride öğrenecekleri</strong>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {upcoming.map(([id, level]) => (
                        <li key={id} className="flex items-center gap-1">
                          <MoveIcon move={id} size={24} />
                          <span className="shrink-0 tabular-nums">Lv. {level}</span>
                          {getMoveById(id)?.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
