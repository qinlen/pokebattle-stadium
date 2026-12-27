import { StatusDetails } from './StatusBadge'
import { ItemIcon } from './ItemIcon'
import { MoveIcon } from './MoveIcon'
import React, { useState } from 'react'
import { Dices, Flame, Shield, Sparkles, Swords, X } from 'lucide-react'
import { FULL_POKEDEX, getAbilityDefinition } from '../data/fullPokedexDb'
import { DEFAULT_PLAYER_TEAM, OPPONENT_PRESETS } from '../data/pokemonData'
import { typeNames, TYPE_STYLES } from '../data/typeChart'
import {
  BotDifficulty,
  GameMode,
  MoveInstance,
  MovePreview,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
} from '../types/battle'
import { getEffectiveStat } from '../utils/battleEngine'
import { ivQuality, statRows } from '../utils/pokemonStats'
import { damageRange, describeMove, rankBonusText, powerLabel } from '../utils/moveRules'
import { PokemonSprite, ShinyBadge } from './PokemonSprite'
import { ItemBadgeIcon, TypeIcon } from './TypeIcons'
import {
  GACHA_GOLD_COST, GACHA_PITY_LIMIT,
  gachaCost,
  loadGachaState,
  rarityStyle,
  rollGacha,
  saveGachaState,
  threadFill,
  threadLabel,
  type GachaCost,
  type GachaState,
} from '../utils/gacha'

interface MoveInfoModalProps {
  move: MoveInstance | null
  moves: MoveInstance[]
  rank?: number
  foeHp: number
  preview?: MovePreview
  onClose: () => void
}

export const MoveInfoModal: React.FC<MoveInfoModalProps> = ({ move, moves, rank = 1, preview, foeHp, onClose }) => {
  if (!move) return null
  const style = TYPE_STYLES[move.type]
  const category = { Physical: 'Fiziksel', Special: 'Özel', Status: 'Durum' }[move.category]

  return (
    <div
      role="dialog" aria-modal="true" aria-label={move.name}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[90vh] rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 flex items-center justify-between"
          style={{ background: style.cardBg, color: style.text }}
        >
          <div className="flex items-center gap-2.5">
            <MoveIcon move={move} size={46} />
            <div>
              <h3 className="font-extrabold text-base leading-tight">{move.name}</h3>
              <span className="inline-flex items-center gap-1 text-xs font-semibold opacity-90">
                <TypeIcon type={move.type} className="w-3.5 h-3.5" />
                {typeNames[move.type]} · {category} · Kademe {rank}
              </span>
            </div>
          </div>
          <button
            type="button"
            data-back aria-label="Kapat"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[var(--elev-1)] text-[var(--ink)] flex items-center justify-center hover:bg-[var(--paper)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[var(--soft)] border border-[var(--rule)] p-2.5">
              <div className="text-[10px] font-bold text-[var(--muted)] uppercase">Güç</div>
              <div className="text-base font-extrabold text-[var(--ink)]">
                {powerLabel(move, rank)}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--soft)] border border-[var(--rule)] p-2.5">
              <div className="text-[10px] font-bold text-[var(--muted)] uppercase">İsabet</div>
              <div className="text-base font-extrabold text-[var(--ink)]" data-current-accuracy={preview?.accuracy}>%{Math.round(preview?.accuracy ?? move.accuracy)}</div>
              {preview && preview.accuracy !== move.accuracy && <small>Temel %{move.accuracy} · {move.alwaysHits || move.category === 'Status' && preview.accuracy === 100 ? 'Garantili' : 'İsabet / kaçınma'}</small>}
            </div>
            <div className="rounded-xl bg-[var(--soft)] border border-[var(--rule)] p-2.5">
              <div className="text-[10px] font-bold text-[var(--muted)] uppercase">Kullanım (PP)</div>
              <div className="text-base font-extrabold text-[var(--ink)]">
                {move.id === 'struggle' ? '—' : `${move.pp}/${move.maxPp}`}
              </div>
            </div>
          </div>

          <p className="text-sm text-[var(--ink)] leading-relaxed">{describeMove(move, rank, moves)}</p>
          {(move.selfStatChange || move.foeStatChange) && (
            <p className="text-xs text-[var(--muted)]">
              İlk kademe artışı %30 güçlendirir, ilk düşüş yaklaşık %23 zayıflatır.
              En fazla 4 kademe değişir. Sahadan ayrılınca sıfırlanır.
            </p>
          )}
          {rank > 1 && (
            <p className="text-xs font-semibold text-[var(--special)]">R{rank} toplam bonusu · {rankBonusText(move, rank)}</p>
          )}
          {move.category === 'Status' && preview?.immuneReason && <p className="text-sm font-bold">Etkisiz · {preview.immuneReason}</p>}
          {preview && move.category !== 'Status' && (
            <p className="text-xs font-semibold text-[var(--ink)]">
              {preview.effectiveness === 0
                ? 'Bu rakip hamleye bağışık.'
                : <>Rakip {foeHp} HP · Tahmini hasar {damageRange(preview)}. Kritik vuruş hariç.{' '}
                  {preview.isLethal ? 'Bu durumda bayıltır. ' : preview.maxDamage >= foeHp ? 'Bayıltabilir. ' : ''}
                  {preview.effectiveness !== 1 && <>Hasar ×{preview.effectiveness}. </>}
                  {preview.opensSecondShield ? 'İkinci kalkan açılır. Fazla puan taşınmaz.' :
                    preview.shieldBreak > 0 && `Kalkandan ${preview.shieldBreak} puan kırar.`}
                </>}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

interface PokemonInfoModalProps {
  speed?: number
  mon: PokemonInstance | null
  isFoe: boolean
  onClose: () => void
}

export const PokemonInfoModal: React.FC<PokemonInfoModalProps> = ({ mon, isFoe, speed, onClose }) => {
  if (!mon) return null

  return (
    <div
      role="dialog" aria-modal="true" aria-label={mon.name}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[var(--soft)] to-[var(--accent-soft)] border-b border-[var(--rule)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon" className="w-12 h-12" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-[var(--muted)]">
                  #{String(mon.dexNumber).padStart(4, '0')}
                </span>
                <h3 className="font-extrabold text-lg text-[var(--ink)]">{mon.name}</h3>
                {mon.shiny && <ShinyBadge />}
                <span className="text-xs font-bold text-[var(--muted)]">Lv. {mon.level}</span>
                {mon.gen && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--elev-2)] text-[var(--muted)] text-[10px] font-bold">
                    Gen {mon.gen}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                {mon.types.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border"
                    style={{
                      background: TYPE_STYLES[t].cardBg,
                      borderColor: TYPE_STYLES[t].cardBorder,
                      color: TYPE_STYLES[t].text,
                    }}
                  >
                    <TypeIcon type={t} className="w-3 h-3" />
                    {typeNames[t]}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-back aria-label="Kapat"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] flex items-center justify-center hover:bg-[var(--soft)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <StatusDetails mon={mon} />
          {/* Ability & Item */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)] uppercase">
                <Shield className="w-3.5 h-3.5 text-[var(--accent)]" /> Yetenek
              </div>
              <div className="mt-1 font-bold text-sm text-[var(--ink)]">{mon.ability.name}</div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{getAbilityDefinition(mon.ability.name).description}</p>
            </div>
            <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)] uppercase">
                {(!isFoe || mon.itemConsumed) && <ItemBadgeIcon kind={mon.item.iconKind} className="inline-block size-6" />} Tutulan Eşya
              </div>
              <div data-item-state>{isFoe && !mon.itemConsumed ? <p>Eşya gizli</p> : <>
              <div className="mt-1 font-bold text-sm text-[var(--ink)]">{mon.item.name}</div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{mon.item.description}</p>
              {['berry', 'sash'].includes(mon.item.id) && <p className="text-xs font-bold">{mon.itemConsumed ? 'Kullanıldı' : 'Hazır'}{!isFoe && ' · Kampta yenilenir.'}</p>}
              </>}</div>
            </div>
          </div>

          {/* Base Stats & Effective Stats */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-[var(--muted)] uppercase mb-2">
              <span>{isFoe ? 'Tahmini Savaş Statları' : 'Canlı Savaş Statları'}</span>
              {mon.baseStats && (
                <span className="font-mono text-[var(--muted)]">
                  {!isFoe && mon.ivs && `IV %${ivQuality(mon.ivs).percent} · `}BST {mon.bst || Object.values(mon.baseStats).reduce((a, b) => a + b, 0)}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {statRows.map(({ key: k, label }) => {
                if (k === 'hp') return null
                const val = k === 'spe' && speed !== undefined ? speed : getEffectiveStat(mon, k)
                const baseVal = mon.baseStats?.[k]
                const stage = mon.stages[k]
                const pct = Math.min(100, Math.round((val / 340) * 100))
                return (
                  <div key={k} className="flex items-center gap-2.5 text-xs">
                    <span className="w-20 font-bold text-[var(--muted)]">{label}</span>
                    {baseVal !== undefined && (
                      <span className="w-12 whitespace-nowrap font-mono text-[10px] text-[var(--muted)] text-right">
                        Baz {baseVal}
                      </span>
                    )}
                    <div className="flex-1 h-2 rounded-full bg-[var(--elev-2)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--success)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono font-bold text-[var(--ink)]">{val}</span>
                    {stage !== 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 rounded ${
                          stage > 0 ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                        }`}
                      >
                        {stage > 0 ? `+${stage}` : stage}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

interface SettingsGachaModalProps {
  open: boolean
  gameMode: GameMode
  onChangeGameMode: (mode: GameMode) => void
  onStartGauntlet: () => void
  onResetMatch: () => void
  difficulty: BotDifficulty
  selectedOpponentId: string
  crystals: number
  gold: number
  onSpendGacha: (cost: GachaCost) => void
  onClose: () => void
  onStartCustomBattle: (
    playerTeam: PokemonTemplate[],
    opponent: OpponentPreset,
    difficulty: BotDifficulty,
  ) => void
}

export const SettingsGachaModal: React.FC<SettingsGachaModalProps> = ({
  open,
  gameMode,
  onChangeGameMode,
  onStartGauntlet,
  onResetMatch,
  difficulty,
  selectedOpponentId,
  crystals,
  gold,
  onSpendGacha,
  onClose,
  onStartCustomBattle,
}) => {
  const [mode, setMode] = useState(gameMode)
  const [diff, setDiff] = useState<BotDifficulty>(difficulty)
  const [oppId, setOppId] = useState<string>(selectedOpponentId)
  const [draftedTeam, setDraftedTeam] = useState<PokemonTemplate[]>(DEFAULT_PLAYER_TEAM)
  const [gachaBanner, setGachaBanner] = useState<string | null>(null)
  const [gachaState, setGachaState] = useState<GachaState>(() => loadGachaState())
  const [lastPull, setLastPull] = useState<{
    speciesId: string
    name: string
    dexNumber: number
    rarity?: string
    guaranteed: boolean
    slot: number
  } | null>(null)

  React.useEffect(() => {
    if (!open) return
    setMode(gameMode)
    setDiff(difficulty)
    setOppId(OPPONENT_PRESETS.find(p => p.id === selectedOpponentId)?.id ?? OPPONENT_PRESETS[0].id)
  }, [open, gameMode, difficulty, selectedOpponentId])

  if (!open) return null

  const cost = gachaCost({ evoCrystal: crystals, gold })
  const costLabel = !cost ? 'Yetersiz kaynak' : cost.kind === 'crystal' ? `${cost.amount} Evrim Kristali` : `${cost.amount} Altın`

  const rollGachaSlot = () => {
    if (!cost) {
      setGachaBanner(`1 Evrim Kristali veya ${GACHA_GOLD_COST} altın gerekiyor.`)
      return
    }
    const existingIds = new Set(draftedTeam.map((m) => m.speciesId))
    const available = FULL_POKEDEX.filter((m) => !existingIds.has(m.speciesId))
    const pool = available.length > 0 ? available : FULL_POKEDEX
    const { pick, guaranteed, state } = rollGacha(pool, gachaState)
    const next = [...draftedTeam]
    const replaceIdx = Math.floor(Math.random() * 3) + 1
    next[replaceIdx] = pick
    setDraftedTeam(next)
    setGachaState(state)
    saveGachaState(state)
    onSpendGacha(cost)
    setLastPull({
      speciesId: pick.speciesId,
      name: pick.name,
      dexNumber: pick.dexNumber,
      rarity: pick.rarity,
      guaranteed,
      slot: replaceIdx + 1,
    })
    setGachaBanner(`${pick.name}, ${replaceIdx + 1}. yuvaya çağrıldı!`)
  }

  const pinType = (type: PokemonType | null) => {
    const next: GachaState = { ...gachaState, pinnedType: type }
    setGachaState(next)
    saveGachaState(next)
  }

  const resetDefaultTeam = () => {
    setDraftedTeam(DEFAULT_PLAYER_TEAM)
    setLastPull(null)
    setGachaBanner('Klasik Rayquaza / Girafarig / Tentacool / Porygon takımı geri yüklendi.')
  }

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Arena hazırlığı"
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
            <h3 className="font-extrabold text-lg text-[var(--ink)]">Arena hazırlığı</h3>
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
          <div className="grid sm:grid-cols-[2fr_3fr] gap-3">
            <fieldset className="min-w-0">
              <legend className="text-xs font-extrabold text-[var(--muted)]">Savaş modu</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {(['classic', 'tactical'] as const).map(value => (
                  <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                    className="py-2 rounded-xl text-sm font-bold bg-[var(--soft)] text-[var(--muted)] aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--paper)]">
                    {value === 'classic' ? 'Klasik' : 'Taktik'}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="text-xs font-extrabold text-[var(--muted)]">Rakip zorluğu</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(['Easy', 'Pro', 'Master'] as const).map(d => (
                  <button key={d} type="button" aria-pressed={diff === d} onClick={() => setDiff(d)}
                    className="py-2 rounded-xl text-sm font-bold bg-[var(--soft)] text-[var(--muted)] aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--paper)]">
                    {{ Easy: 'Kolay', Pro: 'Pro', Master: 'Usta' }[d]}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Opponent Selector */}
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
              Rakip Eğitmen Seç
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {OPPONENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={oppId === preset.id}
                  onClick={() => setOppId(preset.id)}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    oppId === preset.id
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-line)] ring-2 ring-[var(--accent-line)]'
                      : 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--rule)]'
                  }`}
                >
                  <div className="font-extrabold text-sm text-[var(--ink)]">{preset.name}</div>
                  <div className="text-xs text-[var(--muted)]">{preset.title} · 4 Pokémon</div>
                </button>
              ))}
            </div>
          </div>

          {/* Gacha Summon Squad */}
          <div>
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Arena takımı
              </label>
              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={resetDefaultTeam}
                  className="text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  Klasik Takım
                </button>
                <button
                  type="button"
                  onClick={rollGachaSlot}
                  disabled={!cost}
                  data-gacha-cost={cost ? `${cost.amount} ${cost.kind}` : 'none'}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-extrabold text-xs shadow-[var(--shadow-1)] hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Dices className="w-3.5 h-3.5" /> Gacha · {costLabel}
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--muted)]">
              <span><ItemIcon item="evoCrystal" /> {crystals} kristal · <ItemIcon item="gold" /> {gold} altın</span>
              <span className="ml-auto" data-gacha-pity={gachaState.pity}>
                İplik {gachaState.pity}/{GACHA_PITY_LIMIT}
              </span>
            </div>
            <div className="mt-1.5" data-gacha-thread={gachaState.pity}>
              <div className="flex items-center gap-px sm:gap-1" aria-hidden="true">
                {Array.from({ length: GACHA_PITY_LIMIT }, (_, knot) => (
                  <span key={knot}
                    className={`h-2 flex-1 rounded-full border transition-all ${knot < gachaState.pity
                      ? 'border-[var(--cta-to)] bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)]'
                      : 'border-[var(--rule)] bg-[var(--soft)]'}`}
                    style={knot < gachaState.pity ? { height: `${2 + threadFill(gachaState.pity) * 4}px` } : undefined} />
                ))}
              </div>
              <p className="mt-1 text-[11px] font-bold text-[var(--muted)]">{threadLabel(gachaState.pity, gachaState.pinnedType)}</p>
            </div>
            <label className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--muted)]">
              Kader İpliği türü
              <select
                data-gacha-pin={gachaState.pinnedType ?? 'none'}
                value={gachaState.pinnedType ?? ''}
                onChange={event => pinType((event.target.value || null) as PokemonType | null)}
                className="min-h-9 rounded-lg border border-[var(--rule)] bg-[var(--soft)] px-2 text-xs font-bold text-[var(--ink)]"
              >
                <option value="">Sabit tür yok</option>
                {(Object.keys(typeNames) as PokemonType[]).map(type => (
                  <option key={type} value={type}>{typeNames[type]}</option>
                ))}
              </select>
            </label>

            {gachaBanner && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-[var(--warn-soft)] border border-[var(--warn-line)] text-[var(--warn)] text-xs font-bold">
                {gachaBanner}
              </div>
            )}

            {lastPull && (
              <div
                data-gacha-result={lastPull.speciesId}
                className="mt-2 flex items-center gap-3 rounded-2xl border p-2.5"
                style={{ background: rarityStyle(lastPull.rarity).bg, borderColor: rarityStyle(lastPull.rarity).border }}
              >
                <PokemonSprite speciesId={lastPull.speciesId} name={lastPull.name} side="icon" className="w-12 h-12" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold text-sm" style={{ color: rarityStyle(lastPull.rarity).color }}>
                      {lastPull.name}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase"
                      style={{ background: rarityStyle(lastPull.rarity).border, color: '#fff' }}
                    >
                      {rarityStyle(lastPull.rarity).label}
                    </span>
                    {lastPull.guaranteed && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[var(--ink)] text-[var(--paper)] text-[10px] font-black uppercase">
                        Garanti
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-bold" style={{ color: rarityStyle(lastPull.rarity).color }}>
                    #{String(lastPull.dexNumber).padStart(4, '0')} · {lastPull.slot}. yuva
                  </div>
                </div>
              </div>
            )}

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {draftedTeam.map((m) => (
                <div
                  key={m.speciesId}
                  className="rounded-2xl border border-[var(--rule)] bg-[var(--soft)] p-2.5 flex flex-col items-center text-center"
                >
                  <PokemonSprite speciesId={m.speciesId} name={m.name} side="icon" className="w-11 h-11" />
                  <div className="mt-1 font-bold text-xs text-[var(--ink)]">{m.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1 text-[11px] text-[var(--muted)]">
                    {m.types.map(type => (
                      <span key={type} className="inline-flex items-center gap-0.5">
                        <TypeIcon type={type} className="w-3 h-3" />{typeNames[type]}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-[var(--rule)] pt-2 text-right">
            <button type="button" onClick={onResetMatch}
              className="text-xs font-bold text-[var(--danger)] py-2 hover:underline">Maçı sıfırla</button>
          </div>
        </div>

        <div className="p-3 sm:px-5 shrink-0 bg-[var(--soft)] border-t border-[var(--rule)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeGameMode(mode)
              onClose()
              onStartGauntlet()
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl font-bold text-sm bg-[var(--warn-soft)] text-[var(--warn)] hover:brightness-105"
          >
            <Flame className="w-4 h-4" /> Gauntlet
          </button>
          <button
            type="button"
            onClick={() => {
              const opp = OPPONENT_PRESETS.find((o) => o.id === oppId) || OPPONENT_PRESETS[0]
              onChangeGameMode(mode)
              onStartCustomBattle(draftedTeam, opp, diff)
              onClose()
            }}
            className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:brightness-105 text-[var(--paper)] font-bold text-sm shadow-[var(--shadow-1)]"
          >
            <Swords className="w-4 h-4" /> Savaşı Başlat
          </button>
        </div>
      </div>
    </div>
  )
}
