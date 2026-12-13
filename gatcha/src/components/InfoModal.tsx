import React, { useState } from 'react'
import { Dices, Shield, Sparkles, Swords, X } from 'lucide-react'
import { FULL_POKEDEX, getAbilityDefinition } from '../data/fullPokedexDb'
import { DEFAULT_PLAYER_TEAM, OPPONENT_PRESETS } from '../data/pokemonData'
import { typeNames, TYPE_STYLES } from '../data/typeChart'
import {
  BotDifficulty,
  MoveInstance,
  MovePreview,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
} from '../types/battle'
import { getEffectiveStat } from '../utils/battleEngine'
import { ivQuality, statRows } from '../utils/pokemonStats'
import { damageRange, describeMove, rankBonusText, powerLabel } from '../utils/moveRules'
import { PokemonSprite, ShinyBadge } from './PokemonSprite'
import { ItemBadgeIcon, TypeIcon } from './TypeIcons'

interface MoveInfoModalProps {
  move: MoveInstance | null
  moves: MoveInstance[]
  rank?: number
  preview?: MovePreview
  onClose: () => void
}

export const MoveInfoModal: React.FC<MoveInfoModalProps> = ({ move, moves, rank = 1, preview, onClose }) => {
  if (!move) return null
  const style = TYPE_STYLES[move.type]
  const category = { Physical: 'Fiziksel', Special: 'Özel', Status: 'Durum' }[move.category]

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[90vh] rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 flex items-center justify-between"
          style={{ background: style.cardBg, color: style.text }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm"
              style={{ color: style.iconColor }}
            >
              <TypeIcon type={move.type} className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">{move.name}</h3>
              <span className="text-xs font-semibold opacity-90">
                {typeNames[move.type]} · {category} · Kademe {rank}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/85 text-slate-700 flex items-center justify-center hover:bg-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Güç</div>
              <div className="text-base font-extrabold text-slate-800">
                {powerLabel(move, rank)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] font-bold text-slate-400 uppercase">İsabet</div>
              <div className="text-base font-extrabold text-slate-800">%{move.accuracy}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Kullanım (PP)</div>
              <div className="text-base font-extrabold text-slate-800">
                {move.id === 'struggle' ? '—' : `${move.pp}/${move.maxPp}`}
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{describeMove(move, rank, moves)}</p>
          {(move.selfStatChange || move.foeStatChange) && (
            <p className="text-xs text-slate-600">
              İlk kademe artışı %30 güçlendirir, ilk düşüş yaklaşık %23 zayıflatır.
              En fazla 4 kademe değişir. Sahadan ayrılınca sıfırlanır.
            </p>
          )}
          {rank > 1 && (
            <p className="text-xs font-semibold text-violet-700">R{rank} toplam bonusu · {rankBonusText(move, rank)}</p>
          )}
          {preview && move.category !== 'Status' && (
            <p className="text-xs font-semibold text-slate-700">
              {preview.effectiveness === 0
                ? 'Bu rakip hamleye bağışık.'
                : <>İsabet ederse rakip {damageRange(preview)} kaybeder. Kritik vuruş hariç.</>}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

interface PokemonInfoModalProps {
  mon: PokemonInstance | null
  isFoe: boolean
  onClose: () => void
}

export const PokemonInfoModal: React.FC<PokemonInfoModalProps> = ({ mon, isFoe, onClose }) => {
  if (!mon) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-gradient-to-r from-slate-50 to-teal-50/70 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon" className="w-12 h-12" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-slate-400">
                  #{String(mon.dexNumber).padStart(4, '0')}
                </span>
                <h3 className="font-extrabold text-lg text-slate-900">{mon.name}</h3>
                {mon.shiny && <ShinyBadge />}
                <span className="text-xs font-bold text-slate-500">Lv. {mon.level}</span>
                {mon.gen && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                    Gen {mon.gen}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                {mon.types.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border"
                    style={{
                      background: TYPE_STYLES[t].cardBg,
                      borderColor: TYPE_STYLES[t].cardBorder,
                      color: TYPE_STYLES[t].text,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Ability & Item */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                <Shield className="w-3.5 h-3.5 text-teal-600" /> Yetenek
              </div>
              <div className="mt-1 font-bold text-sm text-slate-800">{mon.ability.name}</div>
              <p className="mt-0.5 text-xs text-slate-500">{getAbilityDefinition(mon.ability.name).description}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase">
                <ItemBadgeIcon kind={mon.item.iconKind} className="w-3.5 h-3.5" /> Tutulan Eşya
              </div>
              <div className="mt-1 font-bold text-sm text-slate-800">{mon.item.name}</div>
              <p className="mt-0.5 text-xs text-slate-500">{mon.item.description}</p>
            </div>
          </div>

          {/* Base Stats & Effective Stats */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase mb-2">
              <span>{isFoe ? 'Tahmini Savaş Statları' : 'Canlı Savaş Statları'}</span>
              {mon.baseStats && (
                <span className="font-mono text-slate-500">
                  {!isFoe && mon.ivs && `IV %${ivQuality(mon.ivs).percent} · `}BST {mon.bst || Object.values(mon.baseStats).reduce((a, b) => a + b, 0)}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {statRows.map(({ key: k, label }) => {
                if (k === 'hp') return null
                const val = getEffectiveStat(mon, k)
                const baseVal = mon.baseStats?.[k]
                const stage = mon.stages[k]
                const pct = Math.min(100, Math.round((val / 340) * 100))
                return (
                  <div key={k} className="flex items-center gap-2.5 text-xs">
                    <span className="w-20 font-bold text-slate-500">{label}</span>
                    {baseVal !== undefined && (
                      <span className="w-12 whitespace-nowrap font-mono text-[10px] text-slate-500 text-right">
                        Baz {baseVal}
                      </span>
                    )}
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono font-bold text-slate-700">{val}</span>
                    {stage !== 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 rounded ${
                          stage > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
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
  difficulty: BotDifficulty
  selectedOpponentId: string
  onClose: () => void
  onStartCustomBattle: (
    playerTeam: PokemonTemplate[],
    opponent: OpponentPreset,
    difficulty: BotDifficulty,
  ) => void
}

export const SettingsGachaModal: React.FC<SettingsGachaModalProps> = ({
  open,
  difficulty,
  selectedOpponentId,
  onClose,
  onStartCustomBattle,
}) => {
  const [diff, setDiff] = useState<BotDifficulty>(difficulty)
  const [oppId, setOppId] = useState<string>(selectedOpponentId)
  const [draftedTeam, setDraftedTeam] = useState<PokemonTemplate[]>(DEFAULT_PLAYER_TEAM)
  const [gachaBanner, setGachaBanner] = useState<string | null>(null)

  if (!open) return null

  const rollGachaSlot = () => {
    const existingIds = new Set(draftedTeam.map((m) => m.speciesId))
    const available = FULL_POKEDEX.filter((m) => !existingIds.has(m.speciesId))
    const pool = available.length > 0 ? available : FULL_POKEDEX
    const summoned = pool[Math.floor(Math.random() * pool.length)]
    const next = [...draftedTeam]
    const replaceIdx = Math.floor(Math.random() * 3) + 1
    next[replaceIdx] = summoned
    setDraftedTeam(next)
    setGachaBanner(`Summoned #${String(summoned.dexNumber).padStart(4, '0')} ${summoned.rarity || 'Standard'} ${summoned.name} into Slot ${replaceIdx + 1}!`)
  }

  const resetDefaultTeam = () => {
    setDraftedTeam(DEFAULT_PLAYER_TEAM)
    setGachaBanner('Restored classic Rayquaza / Girafarig / Tentacool / Porygon squad.')
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50/70 via-white to-teal-50/70">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <h3 className="font-extrabold text-lg text-slate-900">Arena Ayarları & Gacha Takım Seçimi</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Bot Difficulty */}
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Bot Yapay Zekâ Zorluğu
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(['Easy', 'Pro', 'Master'] as BotDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiff(d)}
                  className={`py-2 px-3 rounded-xl font-bold text-sm border transition-all ${
                    diff === d
                      ? 'bg-[#1D243B] text-white border-[#1D243B] shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Bot · {d}
                </button>
              ))}
            </div>
          </div>

          {/* Opponent Selector */}
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Rakip Eğitmen Seç
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {OPPONENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setOppId(preset.id)}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    oppId === preset.id
                      ? 'bg-teal-50/70 border-teal-400 ring-2 ring-teal-200'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="font-extrabold text-sm text-slate-900">{preset.name}</div>
                  <div className="text-xs text-slate-500">{preset.title} · 4 Pokémon</div>
                </button>
              ))}
            </div>
          </div>

          {/* Gacha Summon Squad */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Aktif Takımın
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetDefaultTeam}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  Klasik Takım
                </button>
                <button
                  type="button"
                  onClick={rollGachaSlot}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-amber-950 font-extrabold text-xs shadow-sm hover:brightness-105"
                >
                  <Dices className="w-3.5 h-3.5" /> Gacha Çekilişi
                </button>
              </div>
            </div>

            {gachaBanner && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                {gachaBanner}
              </div>
            )}

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {draftedTeam.map((m) => (
                <div
                  key={m.speciesId}
                  className="rounded-2xl border border-slate-200 bg-slate-50/80 p-2.5 flex flex-col items-center text-center"
                >
                  <PokemonSprite speciesId={m.speciesId} name={m.name} side="icon" className="w-11 h-11" />
                  <div className="mt-1 font-bold text-xs text-slate-800">{m.name}</div>
                  <div className="text-[10px] text-slate-500">{m.types.join(' / ')}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl font-bold text-sm text-slate-600 hover:bg-slate-200/60"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => {
              const opp = OPPONENT_PRESETS.find((o) => o.id === oppId) || OPPONENT_PRESETS[0]
              onStartCustomBattle(draftedTeam, opp, diff)
              onClose()
            }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1D243B] hover:bg-slate-800 text-white font-bold text-sm shadow-sm"
          >
            <Swords className="w-4 h-4" /> Savaşı Başlat
          </button>
        </div>
      </div>
    </div>
  )
}
