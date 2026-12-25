import { switchPreview } from '../utils/battleEngine'
import { getTypeEffectiveness } from '../data/typeChart'
import React from 'react'
import { Users } from 'lucide-react'
import { statNames, statusNames } from '../utils/moveRules'
import { PokemonInstance, PokemonType, StageKey, ThemeMode } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'
import { ItemBadgeIcon } from './TypeIcons'

interface TeamRosterPanelProps {
  team: PokemonInstance[]
  transferUid?: string
  activeIndex: number
  switchMode: boolean
  disabled: boolean
  themeMode?: ThemeMode
  foeTypes?: PokemonType[]
  entry: { rocks: boolean, tactical: boolean, forced: boolean, charge: number, burst: boolean }
  onSelectSwitch: (index: number) => void
}

function getMatchupHint(mon: PokemonInstance, foeTypes?: PokemonType[]) {
  if (!foeTypes?.length) return null
  const worstIncoming = foeTypes.reduce((max, t) => Math.max(max, getTypeEffectiveness(t, mon.types)), 0)
  const hasSuperMove = mon.moves.some(
    (m) => m.category !== 'Status' && m.pp > 0 && getTypeEffectiveness(m.type, foeTypes) >= 2,
  )
  if (hasSuperMove && worstIncoming <= 1) return { kind: 'good' as const, label: 'Avantajlı' }
  if (worstIncoming >= 2) return { kind: 'weak' as const, label: 'Zayıf' }
  if (worstIncoming <= 0.5) return { kind: 'resist' as const, label: 'Dirençli' }
  return null
}

function getHpColor(ratio: number) {
  if (ratio > 0.5) return 'bg-[#2BC766]'
  if (ratio > 0.22) return 'bg-[#F5B82E]'
  return 'bg-[#EF4444]'
}

export const TeamRosterPanel: React.FC<TeamRosterPanelProps> = ({
  team,
  transferUid,
  activeIndex,
  switchMode,
  disabled,
  themeMode = 'pastel',
  foeTypes,
  entry, onSelectSwitch,
}) => {
  const isCyber = themeMode === 'cyber'
  return (
    <aside className="team-panel game-panel battle-scroll" style={{ '--team-size': team.length } as React.CSSProperties}>
      <div className="flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 font-extrabold text-[15px]">
          <Users size={17} className="text-teal-500" /> Takımın
          <span className="text-ui-bases opacity-70">{team.filter(mon => !mon.fainted).length}/{team.length}</span>
        </h2>
        {switchMode && (
          <span className="text-[11px] font-bold text-teal-600 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full animate-pulse">
            {entry.forced ? 'Yeni Pokémon seç' : 'Değiştir'}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5" data-team-roster="true">
        {team.map((mon, idx) => {
          const isOut = idx === activeIndex
          const ratio = mon.maxHp > 0 ? mon.currentHp / mon.maxHp : 0
          const canSwitchTo = !isOut && !mon.fainted && !disabled
          const incoming = switchPreview(mon, entry.rocks, entry.tactical, entry.forced, entry.charge)
          const activeStages = (Object.entries(mon.stages) as [StageKey, number][]).filter(
            ([, v]) => v !== 0,
          )

          return (
            <button
              key={mon.uid}
              style={mon.uid === transferUid ? { outline: '2px solid #38bdf8', outlineOffset: -2 } : undefined}
              data-shield-transfer={mon.uid === transferUid || undefined}
              type="button"
              disabled={!canSwitchTo}
              onClick={() => canSwitchTo && onSelectSwitch(idx)}
              title={
                isOut
                  ? `${mon.name} şu anda savaşta`
                  : mon.fainted
                  ? `${mon.name} bayıldı`
                  : `${mon.name} ile değiştir (${mon.types.join('/')}) — ${mon.ability.name}`
              }
              className={`group relative w-full text-left rounded-xl px-2 py-1.5 transition-all duration-200 ${
                isOut
                  ? isCyber
                    ? 'bg-teal-950/60 border-2 border-cyan-400 text-slate-100 shadow-[0_2px_12px_rgba(34,211,238,0.2)]'
                    : 'bg-[#EEF9FA] border-2 border-[#39C3C9] text-slate-800 shadow-[0_2px_10px_rgba(57,195,201,0.16)]'
                  : switchMode && canSwitchTo
                  ? isCyber
                    ? 'bg-slate-900 border-2 border-teal-400 text-slate-100 hover:bg-slate-800 cursor-pointer'
                    : 'bg-white border-2 border-teal-400 hover:bg-teal-50/70 shadow-md cursor-pointer ring-2 ring-teal-200/70'
                  : mon.fainted
                  ? isCyber
                    ? 'bg-slate-900/40 border border-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
                    : 'bg-white/60 border border-slate-200/70 opacity-60 cursor-not-allowed'
                  : isCyber
                  ? 'bg-slate-900/90 border border-slate-700/80 text-slate-100 hover:border-cyan-500/60 cursor-pointer'
                  : 'bg-white/95 border border-slate-200/80 hover:border-teal-300 hover:shadow-sm cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {/* Sprite + Item Badge */}
                <div className="relative w-10 h-10 flex-shrink-0 flex items-center justify-center">
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    shiny={mon.shiny}
                    name={mon.name}
                    side="icon"
                    fillTarget={0.8}
                    fainted={mon.fainted}
                    className="w-10 h-10"
                  />
                  <div
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center"
                    title={mon.item.name}
                  >
                    <ItemBadgeIcon kind={mon.item.iconKind} className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Info + HP */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`font-bold text-ui-sm truncate ${isCyber ? 'text-slate-100' : 'text-slate-800'}`}>
                      {mon.name} <small>Lv. {mon.level}</small>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {!isOut && !mon.fainted && (() => {
                        const m = getMatchupHint(mon, foeTypes)
                        return m ? (
                          <span className="matchup-chip" data-matchup={m.kind}>
                            {m.label}
                          </span>
                        ) : null
                      })()}
                      {mon.fainted ? <span className="text-xs font-bold">Baygın</span> : isOut ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#1C8E99] text-white text-[10px] font-extrabold tracking-wide">
                        AKTİF
                      </span>
                    ) : switchMode && canSwitchTo ? (
                      <span className="px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[10px] font-mono font-bold">
                        {idx + 1}
                      </span>
                    ) : null}
                    {!mon.fainted && mon.status !== 'none' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold">
                        {statusNames[mon.status]}
                      </span>
                    )}
                    </div>
                  </div>

                  {/* HP Bar */}
                  <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200/90 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getHpColor(ratio)}`}
                      style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }}
                    />
                  </div>

                  {/* HP / Item text */}
                  <div className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium leading-tight truncate opacity-80">
                      {mon.currentHp}/{mon.maxHp} HP · {mon.item.name}
                    </span>
                  </div>

                  {/* Active stat boosts if any */}
                  {canSwitchTo && (
                    <div data-switch-preview className="text-[11px] font-bold leading-snug">
                      {entry.forced ? 'Zorunlu · Ücretsiz' : incoming.assist
                        ? `−1 yük · Tam kalkan${incoming.speedGain ? ' · +1 hız' : ''}`
                        : 'Yük harcanmaz'}
                      {entry.burst && ' · Patlama sona erer'}
                      {entry.rocks && (incoming.loss ? ` · Kaya −${incoming.loss} HP · ${incoming.hp ? incoming.hp + ' HP kalır' : 'Bayılır!'}` : ' · Botlar korur')}
                    </div>
                  )}
                  {activeStages.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {activeStages.map(([k, v]) => (
                        <span
                          key={k}
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            v > 0
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {v > 0 ? `+${v}` : v} {statNames[k]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Keyboard Shortcut Legend */}
      <div className="team-keys px-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        <span className="inline-flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 shadow-2xs font-mono text-[10px] font-semibold text-slate-700">
            1-4
          </kbd>
          <span>seç</span>
        </span>
        {!entry.forced && <span className="inline-flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 shadow-2xs font-mono text-[10px] font-semibold text-slate-700">
            S
          </kbd>
          <span>geri</span>
        </span>}
      </div>
    </aside>
  )
}
