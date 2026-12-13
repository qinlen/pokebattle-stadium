import React from 'react'
import {
  Compass,
  Flag,
  Gauge,
  Info,
  Package,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react'
import { getEffectivenessBadge, typeNames, TYPE_STYLES } from '../data/typeChart'
import {
  BattlePhase,
  MoveInstance,
  MovePreview,
  PokemonInstance,
  PokemonType,
  StageKey,
  StanceType,
  ThemeMode,
} from '../types/battle'
import { boostForMoveset, damageRange, powerLabel, statNames, statusNames } from '../utils/moveRules'
import { TypeIcon } from './TypeIcons'

interface MoveDeckProps {
  moves: MoveInstance[]
  skillRanks?: PokemonInstance['skillRanks']
  movePreviews: MovePreview[]
  foeTypes: PokemonType[]
  disabled: boolean
  phase: BattlePhase
  promptText: string
  switchMode: boolean
  tacticalMode: boolean
  themeMode: ThemeMode
  stance: StanceType
  overdriveCharge: number
  overdriveActive: boolean
  alreadyAwakened: boolean
  canCatchWild?: boolean
  isRpgBattle?: boolean
  onChangeStance: (s: StanceType) => void
  onHoverMove: (index: number | null) => void
  onUseMove: (index: number) => void
  onInspectMove: (move: MoveInstance) => void
  onToggleSwitch: () => void
  onOpenBattleBag?: () => void
  onRun: () => void
  onEndAction?: () => void
  onTriggerOverdrive: () => void
}

const STANCES: { id: StanceType; label: string; icon: React.FC<{ className?: string }>; hint: string }[] = [
  { id: 'assault', label: 'Saldırı', icon: Swords, hint: 'Fiziksel ve özel saldırı +%20' },
  { id: 'guard', label: 'Savunma', icon: Shield, hint: 'Savunma +%30, tur sonunda +1 kalkan' },
  { id: 'overclock', label: 'Hız', icon: Gauge, hint: 'Hız +%25, kritik şansı +12 puan' },
]

function statusSummary(move: MoveInstance, moves: MoveInstance[]) {
  if (move.statusEffect) return statusNames[move.statusEffect.condition]
  if (move.setsHazard) return 'Kaya tuzağı'
  if (move.healPercent) return 'Can yeniler'
  const changes = boostForMoveset(move, moves) || move.foeStatChange
  if (changes) {
    const keys = Object.keys(changes) as StageKey[]
    return keys.map(key => statNames[key].replace('fiziksel ', '') + (changes[key]! > 0 ? ' ↑' : ' ↓')).join(' · ')
  }
  return { raindance: 'Yağmur', sunnyday: 'Güneş', sandstorm: 'Kum fırtınası', leechseed: 'Can emer' }[move.id] || 'Durum hamlesi'
}

export const MoveDeck: React.FC<MoveDeckProps> = ({
  moves,
  skillRanks,
  movePreviews,
  foeTypes,
  disabled,
  phase,
  promptText,
  switchMode,
  tacticalMode,
  themeMode,
  stance,
  overdriveCharge,
  overdriveActive,
  alreadyAwakened,
  canCatchWild,
  isRpgBattle,
  onChangeStance,
  onHoverMove,
  onUseMove,
  onInspectMove,
  onToggleSwitch,
  onOpenBattleBag,
  onRun,
  onEndAction,
  onTriggerOverdrive,
}) => {
  const canOverdrive = overdriveCharge >= 3 && !overdriveActive && !disabled
  const isCyber = themeMode === 'cyber'
  const isFinished = phase === 'VICTORY' || phase === 'DEFEAT'

  return (
    <div className="move-deck game-panel">
      <div className="move-head">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
              phase === 'VICTORY'
                ? 'bg-emerald-500'
                : phase === 'DEFEAT'
                ? 'bg-rose-500'
                : 'bg-teal-500 animate-pulse'
            }`}
          />
          <span className="battle-prompt" role="status">{switchMode && phase === 'IDLE' ? 'Takımından bir Pokémon seç.' : promptText}</span>
        </div>

        <div className="stance-controls">
          {/* Compact Segmented Stance Pill */}
          {tacticalMode && !isFinished && (
            <div
              className={`inline-flex items-center p-0.5 rounded-xl border ${
                isCyber ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200/80'
              }`}
            >
              {STANCES.map((st) => {
                const Icon = st.icon
                const active = stance === st.id
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangeStance(st.id)}
                    aria-pressed={active}
                    title={`${st.label} Duruşu [Q]: ${st.hint}`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all ${
                      active
                        ? st.id === 'assault'
                          ? 'bg-rose-500 text-white shadow-2xs'
                          : st.id === 'guard'
                          ? 'bg-teal-600 text-white shadow-2xs'
                          : 'bg-violet-600 text-white shadow-2xs'
                        : isCyber
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{st.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Awaken / Overdrive Charge Pill */}
          {!isFinished && (
            <button
              type="button"
              onClick={canOverdrive ? onTriggerOverdrive : undefined}
              disabled={!canOverdrive}
              title={
                overdriveActive
                  ? 'Uyanış Aktif (+%35 Güç)!'
                  : canOverdrive
                  ? 'Mega / Apex Uyanışı için tıkla (veya E tuşu)!'
                  : `Uyanış Şarjı ${overdriveCharge}/3`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-all ${
                overdriveActive
                  ? 'bg-amber-400 text-amber-950 border-amber-500'
                  : canOverdrive
                  ? 'bg-gradient-to-r from-amber-300 to-orange-300 border-amber-500 text-amber-950 cursor-pointer animate-pulse shadow-xs'
                  : isCyber
                  ? 'bg-slate-800 border-slate-700 text-slate-400 cursor-default'
                  : 'bg-slate-50 border-slate-200 text-slate-500 cursor-default'
              }`}
            >
              {canOverdrive ? (
                <span className="inline-flex items-center gap-0.5">
                  <Sparkles className="w-3 h-3" /> {alreadyAwakened ? 'Patlama [E]' : 'Uyandır [E]'}
                </span>
              ) : (
                <span>{overdriveActive ? 'Uyanış aktif' : `Uyanış ${overdriveCharge}/3`}</span>
              )}
            </button>
          )}

          {/* Victory / Defeat Action */}
          {isFinished && onEndAction && (
            <button
              type="button"
              onClick={onEndAction}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#1D243B] hover:bg-slate-800 text-white text-xs font-extrabold shadow-sm"
            >
              {isRpgBattle ? (
                <>
                  <Compass className="w-3.5 h-3.5" /> Haritaya Dön
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Tekrar Oyna
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="move-cards">
        {moves.map((move, idx) => {
          const style = TYPE_STYLES[move.type]
          const badge = getEffectivenessBadge(move.type, move.category, foeTypes)
          const preview = movePreviews[idx]
          const unavailable = disabled || move.pp <= 0
          const status = move.category === 'Status'
          const showPreview = tacticalMode && preview && !status && !isFinished
          const immune = showPreview && preview.effectiveness === 0
          const result = move.pp <= 0 ? 'Kullanım bitti' : status ? statusSummary(move, moves)
            : immune ? 'Etkisiz' : showPreview ? damageRange(preview)
            : move.category === 'Physical' ? 'Fiziksel' : 'Özel'
          const effect = immune || move.pp <= 0 ? '' : showPreview && preview.triggeredReaction ? 'Rezonans'
            : showPreview && preview.isLethal ? 'Bitirici' : showPreview && preview.breaksShield ? 'Kalkan kırar'
            : move.id === 'struggle' ? 'Geri tepme' : badge.label

          return (
            <div key={move.id} className="move-card"
              style={{ '--type-color': style.iconColor } as React.CSSProperties}>
              <button type="button" className="move-action" disabled={unavailable}
                aria-keyshortcuts={String(idx + 1)}
                onFocus={() => onHoverMove(idx)} onBlur={() => onHoverMove(null)}
                onMouseEnter={() => !unavailable && onHoverMove(idx)} onMouseLeave={() => onHoverMove(null)}
                onClick={() => onUseMove(idx)}>
                <span className="move-title">
                  <kbd title="Klavye kısayolu">{idx + 1}</kbd>
                  <span className="move-name">{move.name}</span>
                </span>
                <span className="move-spec">
                  <span className="move-symbol"><TypeIcon type={move.type} className="w-4 h-4" /></span>
                  <span>{typeNames[move.type]}</span>
                  <span className="move-power">{status ? 'Durum' : 'Güç ' + powerLabel(move, skillRanks?.[move.id])}</span>
                  {move.id !== 'struggle' && <span className="move-pp" title="Kalan kullanım hakkı">PP {move.pp}/{move.maxPp}</span>}
                </span>
                <span className="move-meta">
                  <strong title={showPreview ? 'İsabet ederse beklenen hasar (kritik hariç)' : undefined}>{result}</strong>
                  {effect && <span className="move-effect" data-kind={showPreview && (preview.triggeredReaction || preview.isLethal || preview.breaksShield) ? 'bonus' : badge.kind}
                    title={showPreview && preview.triggeredReaction || badge.label}>
                    {showPreview && preview.triggeredReaction && <Zap size={12} />}{effect}
                  </span>}
                </span>
              </button>
              <button type="button" className="inspect-move" title={`${move.name} açıklaması`}
                aria-label={`${move.name} açıklaması`} onClick={() => onInspectMove(move)}>
                <Info size={16} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Sleek Bottom Action Dock */}
      <div className="move-dock">
        {canCatchWild && onOpenBattleBag ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onOpenBattleBag}
            className={`h-10 rounded-xl px-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-105 text-amber-950 border border-amber-500 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Poké Ball Fırlat</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/60 text-[10px] font-mono">B</kbd>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleSwitch}
          aria-pressed={switchMode}
          disabled={disabled}
          className={`h-10 rounded-xl px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 border transition-all ${
            switchMode
              ? 'bg-teal-600 text-white border-teal-700 ring-2 ring-teal-300'
              : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${switchMode ? 'animate-spin' : ''}`} />
          <span>Pokémon Değiştir</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/80 text-teal-900 text-[10px] font-mono">S</kbd>
        </button>

        <button
          type="button"
          onClick={onRun}
          className={`h-10 rounded-xl px-3 border font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
            isCyber
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-rose-950/50'
              : 'bg-slate-50 hover:bg-rose-50 text-slate-700 border-slate-200'
          }`}
        >
          <Flag className="w-3.5 h-3.5 text-rose-500" />
          <span>{isRpgBattle ? 'Haritaya Kaç' : 'Maçı Sıfırla'}</span>
        </button>
      </div>
    </div>
  )
}
