import React from 'react'
import { ArrowRight, Backpack, Sparkles, Trophy, XCircle } from 'lucide-react'
import type { PokemonInstance } from '../types/battle'
import type { BattleOutcomeReport } from '../utils/battleOutcome'
import { BadgeIcon } from './BadgeIcon'
import { IndividualSummary } from './IndividualSummary'
import { ItemIcon } from './ItemIcon'
import { PokemonSprite } from './PokemonSprite'
import './BattleOutcomeSummary.css'

interface BattleOutcomeSummaryProps {
  report: BattleOutcomeReport
  catchMon?: PokemonInstance
  variant?: 'deck' | 'stage'
  children?: React.ReactNode
}

const OUTCOME_BADGE: Record<BattleOutcomeReport['outcome'], string> = {
  victory: 'ZAFER',
  catch: 'YAKALANDI',
  defeat: 'YENİLGİ',
}

function formatSigned(amount: number) {
  const abs = Math.abs(amount).toLocaleString('tr-TR')
  return amount < 0 ? `−${abs}` : `+${abs}`
}

export const BattleOutcomeSummary: React.FC<BattleOutcomeSummaryProps> = ({
  report,
  catchMon,
  variant = 'deck',
  children,
}) => {
  const isDefeat = report.outcome === 'defeat'
  const isStage = variant === 'stage'
  const Icon = isDefeat ? XCircle : report.outcome === 'catch' ? Sparkles : Trophy
  const hasFooter = report.spentItems.length > 0 || report.notes.length > 0
  const showHeader = isStage ? Boolean(report.subtitle || children) : true

  return (
    <section
      className="battle-outcome"
      data-battle-outcome={report.outcome}
      data-variant={variant}
      role="status"
      aria-live="polite"
    >
      {/* 1. Üst şerit: durum rozeti, başlık, alt başlık ve aksiyon butonları */}
      {showHeader && (
        <div className="outcome-header">
          <div className="outcome-title-group">
            {!isStage && (
              <>
                <span className="outcome-pill">
                  <Icon size={12} aria-hidden="true" />
                  {OUTCOME_BADGE[report.outcome]}
                </span>
                <strong className="outcome-title">{report.title}</strong>
              </>
            )}
            {report.subtitle && <span className="outcome-subtitle">{report.subtitle}</span>}
          </div>
          {children && <div className="outcome-actions">{children}</div>}
        </div>
      )}

      {/* 2. Yakalama IV / birey özeti */}
      {catchMon && (
        <div className="outcome-catch-strip">
          <IndividualSummary mon={catchMon} />
        </div>
      )}

      {/* 3. Ödüller & Ganimet */}
      {report.rewards.length > 0 && (
        <div className="outcome-rewards" data-outcome-rewards aria-label="Ödüller ve ganimet">
          {report.rewards.map((reward) => {
            const negative = (reward.amount ?? 0) < 0
            return (
              <div
                key={reward.id}
                className="outcome-reward-chip"
                data-highlight={reward.highlight ? 'true' : undefined}
                data-negative={negative ? 'true' : undefined}
                data-reward-item={reward.item ?? reward.badge?.id}
              >
                {reward.badge ? (
                  <BadgeIcon badgeId={reward.badge.id} alt={reward.badge.name} className="outcome-reward-icon" />
                ) : reward.item ? (
                  <ItemIcon item={reward.item} className="outcome-reward-icon" />
                ) : null}
                <span className="outcome-reward-text">
                  <strong>
                    {reward.amount !== undefined ? `${formatSigned(reward.amount)} ` : ''}
                    {reward.label}
                  </strong>
                  {reward.sublabel && <small>{reward.sublabel}</small>}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* 4. Takım gelişimi ızgarası */}
      {report.party.length > 0 && (
        <div
          className="outcome-party"
          data-outcome-party
          data-count={report.party.length}
          aria-label="Takım gelişimi"
        >
          {report.party.map((mon) => {
            const leveled = mon.toLevel > mon.fromLevel
            const xpPercent = mon.xpNext > 0 ? Math.min(100, Math.round((mon.xpCurrent / mon.xpNext) * 100)) : 100
            const hasSpecial = leveled || mon.learnedMoves.length > 0 || Boolean(mon.evolvedTo)
            return (
              <article
                key={mon.uid}
                className="outcome-party-card"
                data-leveled={leveled ? 'true' : undefined}
                data-special={hasSpecial ? 'true' : undefined}
                data-outcome-mon={mon.uid}
              >
                <div className="outcome-party-sprite">
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    dexNumber={mon.dexNumber}
                    shiny={mon.shiny}
                    name={mon.name}
                    side="icon"
                    className="w-8 h-8"
                  />
                </div>
                <div className="outcome-party-body">
                  <div className="outcome-party-top">
                    <span className="outcome-party-name">
                      {mon.shiny && <span className="outcome-shiny" aria-label="Shiny">✦</span>}
                      {mon.name}
                    </span>
                    <span className="outcome-party-level" data-level-up={leveled ? 'true' : undefined}>
                      {leveled ? (
                        <>
                          Lv.{mon.fromLevel} <ArrowRight size={10} aria-hidden="true" /> Lv.{mon.toLevel}
                        </>
                      ) : (
                        <>Lv.{mon.toLevel}</>
                      )}
                    </span>
                  </div>

                  {(mon.xpGained > 0 || mon.ppUsed > 0) && (
                    <div className="outcome-party-xp">
                      {mon.xpGained > 0 && (
                        <>
                          <span className="outcome-xp-value">+{mon.xpGained.toLocaleString('tr-TR')} XP</span>
                          <span
                            className="outcome-xp-track"
                            title={`XP ${mon.xpCurrent.toLocaleString('tr-TR')} / ${mon.xpNext.toLocaleString('tr-TR')}`}
                          >
                            <b style={{ width: `${xpPercent}%` }} />
                          </span>
                        </>
                      )}
                      {mon.ppUsed > 0 && (
                        <span className="outcome-tag outcome-tag-pp">−{mon.ppUsed} PP</span>
                      )}
                    </div>
                  )}

                  {(mon.evolvedTo || mon.learnedMoves.length > 0) && (
                    <div className="outcome-party-tags">
                      {mon.evolvedTo && (
                        <span className="outcome-tag outcome-tag-evo">Evrim: {mon.evolvedTo}</span>
                      )}
                      {mon.learnedMoves.length > 0 && (
                        <span className="outcome-tag outcome-tag-move">
                          Yeni hamle: {mon.learnedMoves.join(', ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* 5. Alt şerit: harcanan eşyalar ve notlar */}
      {hasFooter && (
        <div className="outcome-footer" data-outcome-footer>
          {report.spentItems.length > 0 && (
            <span className="outcome-spent-group">
              <Backpack size={12} aria-hidden="true" />
              <span>Harcanan:</span>
              {report.spentItems.map((entry) => (
                <span key={entry.item} className="outcome-spent-chip">
                  <ItemIcon item={entry.item} className="outcome-spent-icon" />
                  <b>{entry.label} −{entry.spent}</b>
                  <small>(Kalan {entry.remaining})</small>
                </span>
              ))}
            </span>
          )}
          {report.notes.length > 0 && (
            <span className="outcome-notes">
              {report.notes.map((note, idx) => (
                <span key={idx} className="outcome-note-chip">{note}</span>
              ))}
            </span>
          )}
        </div>
      )}
    </section>
  )
}
