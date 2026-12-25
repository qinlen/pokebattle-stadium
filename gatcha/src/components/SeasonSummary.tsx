import { type CSSProperties, useLayoutEffect, useRef } from 'react'
import {
  ArrowRight,
  Award,
  Backpack,
  Compass,
  Crown,
  Footprints,
  Mountain,
  ShieldOff,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useMenuLayer } from '../hooks/useMenuLayer'
import type { RegionSeasons } from '../utils/saveSchema'
import type { SeasonReport } from '../utils/seasonReport'
import { BadgeIcon } from './BadgeIcon'
import { ItemIcon } from './ItemIcon'
import { MoveIcon } from './MoveIcon'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import './SeasonSummary.css'

const statRows = [
  ['shields', 'Kırılan kalkan', ShieldOff],
  ['copies', 'Kopyalanan hamle', Sparkles],
  ['parts', 'Kırılan parça', Mountain],
  ['trails', 'Tamamlanan iz', Footprints],
] as const

function formatAmount(amount: number) {
  return `+${amount.toLocaleString('tr-TR')}`
}

export function SeasonSummary({
  region,
  regionId,
  stats,
  reward,
  report,
  onClose,
}: {
  region: string
  regionId?: string
  reward?: string
  report?: SeasonReport | null
  stats: RegionSeasons[string]
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useMenuLayer(true, onClose, '[data-season-summary]')
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  const accent = report?.badge?.color ?? '#f59e0b'
  const badgeId = report?.badge?.id
  const badgeName = report?.badge?.name
  const totalBadges = report?.totalBadges ?? 6
  const badgeCount = report?.badgeCount ?? 0
  const displayRegion = report?.regionName ?? region
  const heading = badgeName ? `${badgeName} Kazanıldı!` : 'Bölge Zaferi!'

  return (
    <dialog
      ref={dialog}
      data-season-summary
      aria-labelledby="season-title"
      onCancel={e => { e.preventDefault(); onClose() }}
      className="season-dialog"
      style={{ '--badge-accent': accent } as CSSProperties}
    >
      {/* 1. Üst Tören Bandı: Rozet Madalyonu + Başlık + Yenilen Lider */}
      <header className="season-hero">
        <svg viewBox="0 0 100 100" className="season-pokeball-wm" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="7" />
          <path d="M6 50h30m28 0h30" stroke="currentColor" strokeWidth="7" />
          <circle cx="50" cy="50" r="14" fill="none" stroke="currentColor" strokeWidth="7" />
        </svg>

        <div className="season-sparkles" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>

        <div className="season-badge-col">
          <div className="season-medallion">
            <BadgeIcon badgeId={badgeId} alt={badgeName ?? 'Rozet'} className="season-badge-img" />
          </div>
          {report && totalBadges > 0 && (
            <div className="season-badge-count" aria-label={`${badgeCount} / ${totalBadges} rozet`}>
              <span className="season-badge-dots" aria-hidden="true">
                {Array.from({ length: totalBadges }).map((_, idx) => (
                  <span key={idx} data-filled={idx < badgeCount ? 'true' : 'false'} />
                ))}
              </span>
              <span>{badgeCount}/{totalBadges}</span>
            </div>
          )}
        </div>

        <div className="season-hero-info">
          <p className="season-region-kicker">
            <span className="season-region-dot" aria-hidden="true" />
            {displayRegion}
          </p>
          <h2 id="season-title" className="season-title">{heading}</h2>
          {report?.bossName ? (
            <div className="season-leader-chip">
              <TrainerAvatar regionId={report.regionId ?? regionId} leader className="w-6 h-6 shrink-0" />
              <span className="truncate">{report.bossName} yenildi · Bölge Zaferi</span>
            </div>
          ) : (
            <div className="season-leader-chip">
              <Trophy size={13} className="shrink-0 text-amber-500" aria-hidden="true" />
              <span>Sezon özeti</span>
            </div>
          )}
        </div>
      </header>

      <div className="season-body">
        {/* 2. Ganimet & Ödül Kartları */}
        {report && report.rewards.length > 0 && (
          <section aria-label="Kazanılan ödüller">
            <div className="season-section-label">
              <Trophy size={12} aria-hidden="true" /> Ganimet
            </div>
            <div className="season-rewards-grid">
              {report.rewards.map((item, idx) => (
                <div
                  key={item.item}
                  className="season-reward-card"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <ItemIcon item={item.item} className="w-8 h-8" />
                  <strong className="season-reward-amount">{formatAmount(item.amount)}</strong>
                  <span className="season-reward-label">{item.label}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Kazanan Takım Kartları */}
        {report && report.party.length > 0 && (
          <section aria-label="Takım ilerlemesi">
            <div className="season-section-label">
              <Sparkles size={12} aria-hidden="true" /> Takım İlerlemesi
            </div>
            <div className="season-party-list">
              {report.party.map((mon, idx) => {
                const leveled = mon.toLevel > mon.fromLevel
                return (
                  <div
                    key={mon.uid}
                    className="season-party-card"
                    data-leveled={leveled ? 'true' : 'false'}
                    style={{ animationDelay: `${idx * 55}ms` }}
                  >
                    <div className="season-party-sprite">
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        shiny={mon.shiny}
                        name={mon.name}
                        side="icon"
                        className="w-10 h-10"
                      />
                    </div>
                    <div className="season-party-main">
                      <div className="season-party-top">
                        <strong className="season-party-name">{mon.name}</strong>
                        {mon.xpGained > 0 && (
                          <span className="season-xp-pill">+{mon.xpGained.toLocaleString('tr-TR')} XP</span>
                        )}
                      </div>
                      <div className="season-party-meta">
                        <span className="season-lv-badge" data-leveled={leveled ? 'true' : 'false'}>
                          Lv.{mon.fromLevel}
                          {leveled && (
                            <>
                              <ArrowRight size={11} aria-hidden="true" />
                              Lv.{mon.toLevel}
                            </>
                          )}
                        </span>
                        {mon.evolvedTo && (
                          <span className="season-evo-chip">
                            <Sparkles size={10} aria-hidden="true" /> {mon.evolvedTo}
                          </span>
                        )}
                        {mon.learnedMoves.map(moveName => (
                          <span key={moveName} className="season-move-chip">
                            <MoveIcon move={moveName} size={18} />
                            {moveName}
                          </span>
                        ))}
                        {mon.ppUsed > 0 && (
                          <span className="season-pp-tag">−{mon.ppUsed} PP</span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* 4. Yeni Geçit Açıldı / Şampiyonluk / Ustalık */}
        {report?.unlockedRegion && (
          <section
            className="season-gate-card"
            style={{ '--gate-color': report.unlockedRegion.badgeColor } as CSSProperties}
            aria-label="Yeni bölge açıldı"
          >
            <div className="season-gate-icon" aria-hidden="true">
              <Compass size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Yeni Bölge Açıldı
              </p>
              <p className="truncate text-sm font-extrabold text-[var(--ink)]">
                {report.unlockedRegion.name}
              </p>
            </div>
          </section>
        )}

        {report?.journeyComplete && (
          <section
            className="season-gate-card"
            style={{ '--gate-color': '#f59e0b' } as CSSProperties}
            aria-label="Tüm rozetler tamamlandı"
          >
            <div className="season-gate-icon" aria-hidden="true">
              <Crown size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Tüm Rozetler Tamamlandı
              </p>
              <p className="text-sm font-extrabold text-[var(--ink)]">
                Şampiyonluk yolculuğunu taçlandırdın!
              </p>
            </div>
          </section>
        )}

        {report && report.masteryLabels.length > 0 && (
          <div className="season-mastery-row" aria-label="Kazanılan ustalıklar">
            {report.masteryLabels.map(label => (
              <span key={label} className="season-mastery-pill">
                <Award size={12} aria-hidden="true" /> Ustalık: {label}
              </span>
            ))}
          </div>
        )}

        {/* Yedek metin (yapılandırılmış rapor gelmezse) */}
        {!report && reward && (
          <p className="rounded-xl border border-[var(--rule)] bg-[var(--elev-1)] p-3 whitespace-pre-line text-xs font-bold">
            {reward}
          </p>
        )}

        {/* 5. Bölge Sezon İstatistikleri (2×2 kompakt ızgara) */}
        <section aria-label="Bölge istatistikleri">
          <div className="season-section-label">
            <Mountain size={12} aria-hidden="true" /> Bölge Kayıtları
          </div>
          <dl className="season-stats-grid">
            {statRows.map(([key, label, Icon]) => {
              const value = stats[key]
              return (
                <div key={key} className="season-stat-box" data-empty={value ? 'false' : 'true'}>
                  <dt>
                    <Icon size={14} aria-hidden="true" />
                    <span>{label}</span>
                  </dt>
                  <dd data-season-stat={key}>{value}</dd>
                </div>
              )
            })}
          </dl>
        </section>

        {/* 6. Kullanılan Çanta Eşyaları & Haritaya Dön */}
        <footer className="season-footer">
          {report && report.spentSupplies.length > 0 && (
            <div className="season-supplies-row" aria-label="Kullanılan eşyalar">
              <Backpack size={13} className="shrink-0" aria-hidden="true" />
              <span>Kullanılan:</span>
              {report.spentSupplies.map(entry => (
                <span key={entry.item} className="season-supply-chip">
                  <ItemIcon item={entry.item} className="w-4 h-4" />
                  <span>{entry.label} −{entry.spent}</span>
                </span>
              ))}
            </div>
          )}

          <button type="button" data-back onClick={onClose} className="season-cta">
            Haritaya dön
          </button>
        </footer>
      </div>
    </dialog>
  )
}
