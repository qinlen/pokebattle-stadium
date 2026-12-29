import { useI18n } from '../i18n'
import { BattleOutcomeSummary } from './BattleOutcomeSummary'
import type { BattleOutcomeReport } from '../utils/battleOutcome'
import { ItemIcon } from './ItemIcon'
import { TypeIcon } from './TypeIcons'
import { IndividualSummary } from './IndividualSummary'
import { MechanicHint } from './MechanicHint'
import React, { useRef } from 'react'
import {
  Compass,
  Flag,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react'
import { getEffectivenessBadge, TYPE_STYLES } from '../data/typeChart'
import { moveUnavailable, describeMove } from '../utils/moveRules'
import {
  BattlePhase,
  MoveInstance,
  MovePreview,
  PokemonInstance,
  PokemonType,
  StageKey,
  ThemeMode,
} from '../types/battle'
import { boostForMoveset, damageRange, powerLabel, statNames, statusNames } from '../utils/moveRules'
import { MoveIcon, MoveText } from './MoveIcon'

export interface MegaStatPreview {
  name: string
  megaName: string
  turns: number
  rows: { key: string; label: string; before: number; after: number }[]
  bstBefore: number
  bstAfter: number
}

interface MoveDeckProps {
  canSwitch: boolean
  casting?: string
  moves: MoveInstance[]
  skillRanks?: PokemonInstance['skillRanks']
  movePreviews: MovePreview[]
  foeHp: number
  foeTypes: PokemonType[]
  disabled: boolean
  phase: BattlePhase
  firstTurn: boolean
  promptText: string
  switchMode: boolean
  tacticalMode: boolean
  themeMode: ThemeMode
  timeline?: React.ReactNode
  overdriveCharge: number
  overdriveActive: boolean
  hasActed?: boolean
  alreadyAwakened: boolean
  megaPreview?: MegaStatPreview | null
  megaPreviewOpen?: boolean
  onPreviewStart?: () => void
  onPreviewEnd?: () => void
  canCatchWild?: boolean
  quickBall?: { ball: 'pokeball' | 'greatball' | 'ultraball'; count: number; chance: number } | null
  onQuickThrowBall?: () => void
  isRpgBattle?: boolean
  mirrorEligibleIds?: Set<string>
  mirrorActive?: boolean
  onHoverMove: (index: number | null) => void
  onUseMove: (index: number) => void
  onInspectMove: (move: MoveInstance) => void
  onToggleSwitch: () => void
  onOpenBattleBag?: () => void
  catchResult?: { mon: PokemonInstance; pcIndex: number; summary: string }
  battleOutcome?: BattleOutcomeReport | null
  onInspectCatch: () => void
  onCompareCatch?: () => void
  onRun: () => void
  onEndAction?: () => void
  onReplay?: () => void
  onTriggerOverdrive: () => void
  bondComboReady?: boolean
  bondComboArmed?: boolean
  bondPartnerName?: string
  onToggleBondCombo?: () => void
}

function ShieldPips({ points }: { points: number }) {
  return (
    <svg viewBox="0 0 12 14" width="11" height="12" aria-hidden="true" focusable="false">
      <path d="M6 1 1.5 2.6v4.1c0 3 1.9 5 4.5 6.3 2.6-1.3 4.5-3.3 4.5-6.3V2.6L6 1Z"
        fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      {points >= 1 && <path d="M4.6 4.6v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
      {points >= 2 && <path d="M7.4 4.6v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
    </svg>
  )
}

function statusSummary(move: MoveInstance, moves: MoveInstance[], lang = 'tr') {
  if (move.statusEffect) return statusNames[move.statusEffect.condition]
  if (move.setsHazard) return lang === 'en' ? 'Stealth Rock' : 'Kaya tuzağı'
  if (move.healPercent) return lang === 'en' ? 'Restore HP' : 'Can yeniler'
  const changes = boostForMoveset(move, moves) || move.foeStatChange
  if (changes) {
    const keys = Object.keys(changes) as StageKey[]
    return keys.map(key => (lang === 'en' ? key.toUpperCase() : statNames[key].replace('fiziksel ', '')) + (changes[key]! > 0 ? ' ↑' : ' ↓')).join(' · ')
  }
  if (lang === 'en') return { raindance: 'Rain', sunnyday: 'Sun', sandstorm: 'Sandstorm', leechseed: 'Drain HP' }[move.id] || 'Status move'
  return { raindance: 'Yağmur', sunnyday: 'Güneş', sandstorm: 'Kum fırtınası', leechseed: 'Can emer' }[move.id] || 'Durum hamlesi'
}

function moveDescription(move: MoveInstance, moves: MoveInstance[], rank: number) {
  const text = describeMove(move, rank, moves).replace(/\s+/g, ' ').trim()
  const fallback = move.category === 'Status' ? statusSummary(move, moves) : 'Hasar verir.'
  const source = text || fallback
  return source.length > 96 ? `${source.slice(0, 93).trimEnd()}…` : source
}

export const MoveDeck: React.FC<MoveDeckProps> = ({
  canSwitch, casting,
  moves,
  skillRanks,
  movePreviews,
  foeHp,
  foeTypes,
  disabled,
  phase,
  firstTurn,
  promptText,
  switchMode,
  tacticalMode,
  themeMode,
  timeline,
  overdriveCharge,
  overdriveActive,
  hasActed,
  alreadyAwakened,
  megaPreview,
  megaPreviewOpen,
  onPreviewStart,
  onPreviewEnd,
  canCatchWild,
  quickBall = null,
  onQuickThrowBall,
  isRpgBattle,
  mirrorEligibleIds,
  mirrorActive = false,
  onHoverMove,
  onUseMove,
  onInspectMove,
  onToggleSwitch,
  onOpenBattleBag,
  catchResult,
  battleOutcome = null,
  onInspectCatch,
  onCompareCatch,
  onRun,
  onEndAction,
  onReplay,
  onTriggerOverdrive,
  bondComboReady = false,
  bondComboArmed = false,
  bondPartnerName,
  onToggleBondCombo,
}) => {
  const { t, lang, typeName } = useI18n()
  const pct = (n: number) => lang === 'tr' ? `%${n}` : `${n}%`
  const canOverdrive = overdriveCharge >= 3 && !overdriveActive && !disabled
  const isCyber = themeMode === 'cyber'
  const isFinished = phase === 'VICTORY' || phase === 'DEFEAT'
  const holdTimer = useRef<number | null>(null)
  const previewShown = useRef(false)
  const suppressClick = useRef(false)

  const clearHold = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  const startHold = () => {
    if (!megaPreview || disabled) return
    clearHold()
    previewShown.current = false
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null
      previewShown.current = true
      onPreviewStart?.()
    }, 320)
  }

  const endHold = () => {
    clearHold()
    if (!previewShown.current) return
    previewShown.current = false
    suppressClick.current = true
    onPreviewEnd?.()
  }

  const endActions = isFinished ? (
    <>
      {catchResult && <button data-inspect-catch type="button" onClick={onInspectCatch}
        className="rounded-xl px-3 py-1.5 text-xs font-bold bg-[var(--accent)] text-white">
        {catchResult.pcIndex < 0 ? 'İncele' : 'PC’de incele'}
      </button>}
      {onCompareCatch && (
        <button type="button" onClick={onCompareCatch}
          className="px-3 py-1.5 rounded-xl font-bold text-xs bg-[var(--accent)] text-[var(--paper)]">
          Karşılaştır
        </button>
      )}
      {onReplay && (
        <button type="button" onClick={onReplay} data-replay-open
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--rule)] bg-[var(--soft)] text-[var(--ink)] text-xs font-extrabold hover:underline">
          <Play size={14} /> Savaşı tekrar izle
        </button>
      )}
      {onEndAction && (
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
    </>
  ) : null

  return (
    <div className="move-deck game-panel" data-wild={isRpgBattle && canCatchWild}>
      <div className="move-head" tabIndex={isFinished ? 0 : undefined} data-idle={phase === 'IDLE'} data-finished={isFinished}>
        {isFinished && battleOutcome ? (
          <>
            <div className="outcome-desktop-bar" data-outcome-desktop-bar>
              <div className="outcome-desktop-summary">
                <span className="outcome-desktop-dot" data-outcome={battleOutcome.outcome} aria-hidden="true" />
                <strong className="outcome-desktop-title">{battleOutcome.title}</strong>
                {battleOutcome.subtitle && (
                  <span className="outcome-desktop-sub">· {battleOutcome.subtitle}</span>
                )}
              </div>
              <div className="outcome-actions">{endActions}</div>
            </div>
            <div className="outcome-mobile-only">
              <BattleOutcomeSummary report={battleOutcome} catchMon={catchResult?.mon}>
                {endActions}
              </BattleOutcomeSummary>
            </div>
          </>
        ) : (
        <>
        {catchResult ? (
          <div role="status" className="catch-summary">
            <div className="catch-head">
              <strong>{catchResult.mon.shiny && '✦ Shiny '}{catchResult.mon.name} yakalandı!</strong>
              <span className="catch-where">{catchResult.pcIndex < 0 ? 'Takıma eklendi' : `PC ${catchResult.pcIndex + 1} konumuna gönderildi`}</span>
            </div>
            <IndividualSummary mon={catchResult.mon} />
            <small><MoveText text={catchResult.summary} /></small>
          </div>
        ) : (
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
          <MechanicHint enabled={firstTurn && !mirrorActive && tacticalMode && !switchMode && phase === 'IDLE' && !promptText.includes('Shiny')}
            prompt={switchMode && phase === 'IDLE' ? 'Takımından bir Pokémon seç.' : promptText} />
        </div>)}

        {!isFinished && timeline && <div className="chrono-slot" role="group" aria-label="Tahmini sıra" tabIndex={0}>{timeline}</div>}
        <div className="stance-controls relative">
          {!isFinished && bondComboReady && onToggleBondCombo && (
            <button
              type="button"
              onClick={onToggleBondCombo}
              disabled={disabled}
              data-bond-combo-btn
              title={`Yoldaşın ${bondPartnerName ?? ''} sonraki saldırıya katılır: ekstra hasar + 1 kalkan kırma!`}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-all cursor-pointer ${
                bondComboArmed
                  ? 'bg-gradient-to-r from-cyan-400 via-violet-500 to-amber-400 text-white border-amber-300 shadow-md'
                  : 'bg-gradient-to-r from-teal-500/20 to-violet-500/20 border-teal-400/60 text-teal-700 dark:text-cyan-200 animate-pulse'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {bondComboArmed ? 'Yankı Hazır!' : 'Can Dostu Yankısı'}
            </button>
          )}
          {/* Awaken / Overdrive Charge Pill */}
          {!isFinished && (
            <button
              type="button"
              onPointerDown={startHold}
              onPointerUp={endHold}
              onPointerLeave={endHold}
              onPointerCancel={endHold}
              onClick={() => {
                if (suppressClick.current) {
                  suppressClick.current = false
                  return
                }
                if (canOverdrive) onTriggerOverdrive()
              }}
              disabled={!canOverdrive && !megaPreview}
              aria-describedby={megaPreviewOpen ? 'mega-preview-panel' : undefined}
              title={
                overdriveActive
                  ? 'Uyanış Aktif (+%35 Güç)!'
                  : canOverdrive
                  ? 'Mega / Apex Uyanışı için tıkla (veya E tuşu). Basılı tut: stat önizlemesi.'
                  : megaPreview
                  ? `Basılı tut: mega öncesi/sonrası statlar · Uyanış Şarjı ${overdriveCharge}/3`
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
                <span>{overdriveActive ? t('battle.activePower') : t('battle.awaken', { n: overdriveCharge })}</span>
              )}
            </button>
          )}

          {megaPreviewOpen && megaPreview && (
            <div
              id="mega-preview-panel"
              data-mega-preview="open"
              role="status"
              aria-live="polite"
              className="mega-preview absolute right-0 top-full mt-2 z-40 w-[19rem] rounded-2xl border-2 border-[var(--warn-line)] bg-[var(--paper)] p-3 text-left shadow-[var(--shadow-2)]"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs font-black text-[var(--ink)]">
                  {megaPreview.name} → {megaPreview.megaName}
                </strong>
                <span className="rounded-full bg-[var(--warn-soft)] text-[var(--warn)] border border-[var(--warn-line)] px-1.5 py-0.5 text-[10px] font-black whitespace-nowrap">
                  {megaPreview.turns} tur
                </span>
              </div>
              <table className="mt-2 w-full text-[11px] tabular-nums">
                <caption className="sr-only">Mega öncesi ve sonrası statlar</caption>
                <thead>
                  <tr className="text-[9px] uppercase tracking-wide text-[var(--muted)]">
                    <th scope="col" className="text-left font-bold pb-0.5">Stat</th>
                    <th scope="col" className="text-right font-bold pb-0.5">Önce</th>
                    <th scope="col" className="text-right font-bold pb-0.5">Sonra</th>
                    <th scope="col" className="text-right font-bold pb-0.5">Fark</th>
                  </tr>
                </thead>
                <tbody>
                  {megaPreview.rows.map((row) => {
                    const delta = row.after - row.before
                    return (
                      <tr key={row.key} data-mega-stat={row.key} className="border-t border-[var(--rule)]">
                        <th scope="row" className="text-left font-bold py-0.5 text-[var(--ink)]">{row.label}</th>
                        <td className="text-right py-0.5 text-[var(--muted)]">{row.before}</td>
                        <td className="text-right py-0.5 font-extrabold text-[var(--ink)]">{row.after}</td>
                        <td className={`text-right py-0.5 font-black ${delta > 0 ? 'text-[var(--success)]' : delta < 0 ? 'text-[var(--danger)]' : 'text-[var(--muted)]'}`}>
                          {delta > 0 ? '+' : delta < 0 ? '−' : '±'}{Math.abs(delta)}
                        </td>
                      </tr>
                    )
                  })}
                  <tr data-mega-stat="bst" className="border-t-2 border-[var(--rule)]">
                    <th scope="row" className="text-left font-black py-0.5 text-[var(--ink)]">BST</th>
                    <td className="text-right py-0.5 text-[var(--muted)]">{megaPreview.bstBefore}</td>
                    <td className="text-right py-0.5 font-black text-[var(--ink)]">{megaPreview.bstAfter}</td>
                    <td className="text-right py-0.5 font-black text-[var(--success)]">
                      +{megaPreview.bstAfter - megaPreview.bstBefore}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-1.5 text-[10px] font-bold text-[var(--muted)]">
                E bırakınca kapanır · Uyandırmak için kısa bas.
              </p>
            </div>
          )}

          {endActions}
        </div>
        </>
        )}
      </div>

      {!isFinished && <div className="move-cards" role="group" aria-label={t('battle.moves')} data-count={moves.length}>
        {moves.map((move, idx) => {
          const style = TYPE_STYLES[move.type]
          const badge = getEffectivenessBadge(move.type, move.category, foeTypes)
          const preview = movePreviews[idx]
          const reason = moveUnavailable(move, hasActed)
          const unavailable = disabled || !!reason
          const status = move.category === 'Status'
          const showPreview = preview && !status && !isFinished
          const immune = showPreview && preview.effectiveness === 0
          const blocked = preview?.immuneReason === 'Durum etkisi var' ? t('battle.occupied')
            : preview?.immuneReason === 'Bağışık' ? t('battle.immune') : preview?.immuneReason
          const result = reason ? reason : status ? blocked ?? (move.statusEffect ? t(`condition.${move.statusEffect.condition}`) : statusSummary(move, moves, lang))
            : immune ? (preview.immuneReason ? `${preview.immuneReason} · etkisiz` : t('battle.ineffective')) : showPreview ? damageRange(preview)
            : move.category === 'Physical' ? 'Fiziksel' : 'Özel'
          const effect = immune || reason || (status && preview?.immuneReason) ? ''
            : showPreview && preview.isLethal ? t('battle.KO')
            : showPreview && preview.maxDamage >= foeHp && foeHp > 0 ? t('battle.mayKO')
            : tacticalMode && showPreview && preview.triggeredReaction ? t('condition.resonance')
            : move.id === 'struggle' ? t('battle.recoil') : badge.kind === 'not-very' ? t('battle.weak')
            : lang === 'en' ? badge.label.replace('Süper', 'Super') : badge.label
          const shieldBreak = tacticalMode && showPreview && move.pp > 0 ? preview.shieldBreak : 0
          const breaksShield = shieldBreak > 0 && preview.breaksShield

          const rank = skillRanks?.[move.id] ?? 1
          const description = moveDescription(move, moves, rank)
          const accuracy = preview && preview.accuracy < 100 ? ` · İsabet %${Math.round(preview.accuracy)}` : ''
          const kind = status ? 'Durum' : 'Güç ' + powerLabel(move, rank)
          const mirrorOk = mirrorEligibleIds ? mirrorEligibleIds.has(move.id) : null
          return (
            <div key={move.id} className={`move-card${rank >= 3 ? ' is-rank-3' : ''}`} data-rank={rank}
              data-availability={reason ? 'unavailable' : immune ? 'immune' : badge.kind}
              data-casting={casting === move.id || undefined}
              data-bond-armed={bondComboArmed && !status && !reason ? 'true' : undefined}
              data-mirror-eligible={mirrorOk === null ? undefined : String(mirrorOk)}
              style={{ '--type-color': style.iconColor } as React.CSSProperties}>
              <button type="button" className="move-action" disabled={unavailable}
                title={`${typeName(move.type)} · ${kind}${accuracy} · ${reason || description}`}
                aria-keyshortcuts={String(idx + 1)}
                onFocus={() => onHoverMove(idx)} onBlur={() => onHoverMove(null)}
                onMouseEnter={() => !unavailable && onHoverMove(idx)} onMouseLeave={() => onHoverMove(null)}
                onClick={() => onUseMove(idx)}>
                <span className="skill-orb">
                  <MoveIcon move={move} />
                  <kbd title="Klavye kısayolu">{idx + 1}</kbd>
                </span>
                <span className="skill-title">
                  <span className="move-name">{move.name}</span>
                  <span className="move-rank" aria-label={`Kademe ${rank}/3`} title={`Kademe ${rank}/3`}>
                    {[1, 2, 3].map((n) => <i key={n} className={n <= rank ? 'on' : ''} />)}
                  </span>
                </span>
                <span className="skill-spec">
                  <span className="skill-type inline-flex items-center gap-1"><TypeIcon type={move.type} className="w-3 h-3" />{typeName(move.type)}</span>
                  <span
                    className="move-cat-chip"
                    data-move-cat={move.category}
                    title={move.category === 'Physical' ? 'Fiziksel saldırı (ATK vs DEF)' : move.category === 'Special' ? 'Özel saldırı (SPA vs SPD)' : 'Durum / destek hamlesi'}
                  >
                    {move.category === 'Physical' ? (
                      <><Swords size={11} aria-hidden="true" /><span className="cat-full">{t('battle.phyFull')}</span><span className="cat-short">{t('battle.phy')}</span></>
                    ) : move.category === 'Special' ? (
                      <><Sparkles size={11} aria-hidden="true" /><span className="cat-full">{t('battle.speFull')}</span><span className="cat-short">{t('battle.spe')}</span></>
                    ) : (
                      <><Shield size={11} aria-hidden="true" /><span className="cat-full">{t('battle.staFull')}</span><span className="cat-short">{t('battle.sta')}</span></>
                    )}
                  </span>
                  {move.id !== 'struggle' && <span className="move-pp" data-low={move.pp <= 3} title={t('battle.ppHint')}>PP {move.pp}/{move.maxPp}</span>}
                  {accuracy && <span className="skill-accuracy" title={t('battle.accuracy')}>◎{pct(Math.round(preview.accuracy))}</span>}
                  {(shieldBreak > 0 || (showPreview && preview.opensSecondShield)) && (
                    <span className="move-shield" data-shield-break={shieldBreak}
                      data-shield-break-warn={breaksShield ? 'true' : undefined}>
                      {!preview.opensSecondShield && <span className="move-shield-badge" role="img" aria-label={`Bu hamle ${shieldBreak} kalkan puanı kırar`}
                        title={`Bu hamle ${shieldBreak} kalkan puanı kırar`}>
                        <ShieldPips points={shieldBreak} />
                        <b>−{shieldBreak}</b>
                      </span>}
                      {breaksShield && <span className="move-shield-warn">kırar</span>}
                      {preview.opensSecondShield && <span className="move-shield-warn" title="Fazla puan ikinci kalkana taşınmaz">2. faz</span>}
                    </span>
                  )}
                </span>
                <span className="sr-only" data-move-desc={move.id} data-move-status={status ? 'true' : 'false'}>
                  {kind} · {description}
                </span>
                <span className="move-meta">
                  <strong title={showPreview ? 'İsabet ederse beklenen hasar (kritik hariç)' : undefined}>{result}</strong>
                  {effect && <span className="move-effect" data-kind={showPreview && (preview.triggeredReaction || preview.isLethal || preview.breaksShield) ? 'bonus' : badge.kind}
                    title={showPreview && preview.triggeredReaction || badge.label}>
                    {showPreview && preview.triggeredReaction && <Zap size={12} />}{effect}
                  </span>}
                  {mirrorActive && mirrorOk !== null && (
                    <span className="move-mirror ml-auto" data-mirror-ok={String(mirrorOk)}>
                      {mirrorOk ? 'Ayna kopyalar' : 'Ayna kopyalamaz'}
                    </span>
                  )}
                </span>
              </button>
              <button type="button" className="inspect-move" title={`${move.name} açıklaması`}
                aria-label={`${move.name} açıklaması`} onClick={() => onInspectMove(move)}>
                <Info size={16} />
              </button>
            </div>
          )
        })}
      </div>}

      {!isFinished && <div className="move-dock">
        {isRpgBattle && canCatchWild && quickBall && onQuickThrowBall ? (
          <button
            type="button"
            disabled={disabled}
            data-quick-ball={quickBall.ball}
            onClick={onQuickThrowBall}
            aria-label={`${t('battle.quickChance', { p: quickBall.chance })} · ${t('battle.stock', { n: quickBall.count })} · ${t('battle.oneTurnCost')} [C]`}
            title={`${t('battle.quickChance', { p: quickBall.chance })} · ${t('battle.stock', { n: quickBall.count })} · ${t('battle.oneTurnCost')} [C]`}
            className={`dock-quick-ball h-10 rounded-xl px-2.5 bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-105 text-white border border-rose-300 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <ItemIcon item={quickBall.ball} className="size-5 shrink-0" />
            <span className="quick-ball-label">{t('battle.quickCatch')}</span>
            <span className="quick-ball-chance tabular-nums">{pct(quickBall.chance)}</span>
            <span className="quick-ball-sep" aria-hidden="true">·</span>
            <span className="quick-ball-count tabular-nums">
              {quickBall.count}
              <em className="quick-ball-unit"> {t('battle.ballUnit')}</em>
            </span>
            <kbd className="px-1 py-0.5 rounded bg-black/25 text-[10px] font-mono">C</kbd>
          </button>
        ) : null}
        {isRpgBattle && onOpenBattleBag ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onOpenBattleBag}
            aria-label={canCatchWild ? 'Çanta ve Toplar · Poké Ball Fırlat [B]' : 'Savaş Çantası [B]'}
            className={`dock-bag h-10 rounded-xl px-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-105 text-amber-950 border border-amber-500 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all ${
              disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <ItemIcon item="bag" className="size-5 shrink-0" />
            <span>{canCatchWild ? t('battle.bagAndBalls') : t('battle.battleBag')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white/60 text-[10px] font-mono">B</kbd>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleSwitch}
          aria-pressed={switchMode}
          disabled={disabled || !canSwitch}
          title={canSwitch ? 'Pokémon değiştir [S]' : 'Savaşa girebilecek yedek yok'}
          className={`dock-switch h-10 rounded-xl px-3 font-extrabold text-xs flex items-center justify-center gap-1.5 border transition-all ${
            switchMode
              ? 'bg-[var(--accent)] text-[var(--paper)] border-[var(--accent-line)] ring-2 ring-[var(--accent-line)]'
              : 'bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent)] border-[var(--accent-line)]'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${switchMode ? 'animate-spin' : ''}`} />
          <span>{t('battle.switch')}</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/80 text-teal-900 text-[10px] font-mono">S</kbd>
        </button>

        {isRpgBattle && <button
          type="button"
          onClick={onRun}
          disabled={phase === 'ANIMATING'}
          className={`dock-run h-10 rounded-xl px-3 border font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
            isCyber
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-rose-950/50'
              : 'bg-slate-50 hover:bg-rose-50 text-slate-700 border-slate-200'
          }`}
        >
          <Flag className="w-3.5 h-3.5 text-rose-500" />
          <span>{t('battle.flee')}</span>
        </button>}
      </div>}
    </div>
  )
}
