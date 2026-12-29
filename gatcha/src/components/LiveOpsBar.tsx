import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, Clock, Gift, Megaphone, Sparkles, X } from 'lucide-react'
import type { AppLanguage } from '../services/authService'
import {
  announcementCategoryLabel,
  announcementScopeLabel,
  eventLabel, localizedNotice,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type GameAnnouncement,
  type PlayerGift,
} from '../services/liveOps'

import { useEventRates } from '../services/useLiveBulletin'
import { AnnouncementText } from './AnnouncementText'
import { BoostArrowIcon } from './BoostBadge'
import { EventIcon } from './EventIcon'

interface LiveOpsBarProps {
  themeMode: string
  announcements: GameAnnouncement[]
  gifts: PlayerGift[]
  language: AppLanguage
  canClaimSlot: boolean
  activeSlot: number
  hideAnnouncements?: boolean
  reopenSignal?: number
  onClaimGift: (giftId: string) => Promise<string | null>
}

const DISMISS_KEY = 'pokebattle.dismissedAnnouncements'

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function formatRewardLabel(key: string, amount: number, lang: AppLanguage): string {
  const labels: Record<string, [string, string]> = {
    gold: ['Altın', 'Gold'],
    pokeball: ['Poké Ball', 'Poké Ball'],
    greatball: ['Great Ball', 'Great Ball'],
    ultraball: ['Ultra Ball', 'Ultra Ball'],
    masterball: ['Master Ball', 'Master Ball'],
    potion: ['İksir', 'Potion'],
    superPotion: ['Süper İksir', 'Super Potion'],
    hyperPotion: ['Hiper İksir', 'Hyper Potion'],
    revive: ['Canlandırıcı', 'Revive'],
    skillShard: ['Beceri Parçası', 'Skill Shard'],
    evoCrystal: ['Evrim Kristali', 'Evo Crystal'],
    xpCandyS: ['Küçük XP Şekeri', 'Small XP Candy'],
    xpCandyM: ['Orta XP Şekeri', 'Medium XP Candy'],
    xpCandyL: ['Seviye Şekeri', 'Rare Candy'],
    summonShard: ['Çağırma Parçası', 'Summon Shard'],
    summonOrb: ['Özel Küre', 'Summon Orb'],
  }
  const pair = labels[key] ?? [key, key]
  return `+${amount.toLocaleString()} ${lang === 'en' ? pair[1] : pair[0]}`
}

export function LiveOpsBar({
  themeMode,
  announcements,
  gifts,
  language,
  canClaimSlot,
  activeSlot,
  hideAnnouncements = false,
  reopenSignal = 0,
  onClaimGift,
}: LiveOpsBarProps) {
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed())
  const [inboxOpen, setInboxOpen] = useState(false)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const { shiny, gold, offset } = useEventRates()
  const [nowMs, setNowMs] = useState(0)
  const prevReopenRef = useRef(reopenSignal)

  useEffect(() => {
    if (!reopenSignal || reopenSignal === prevReopenRef.current) return
    prevReopenRef.current = reopenSignal
    const hadDismissed = dismissed.length > 0
    if (hadDismissed) {
      setDismissed([])
      setActiveIdx(0)
      setExpanded(true)
      try {
        sessionStorage.removeItem(DISMISS_KEY)
      } catch {
        // ignore
      }
    } else {
      setExpanded((prev) => !prev)
    }
  }, [reopenSignal, dismissed.length])

  useEffect(() => {
    let boundary = 0
    const tick = () => {
      const current = performance.now() + offset
      setNowMs(current)
      const nextBoundary = announcements
        .flatMap((a) => [Date.parse(a.startsAt), Date.parse(a.endsAt ?? '')])
        .filter((ms) => Number.isFinite(ms) && ms > current)
      window.clearTimeout(boundary)
      if (nextBoundary.length > 0) {
        boundary = window.setTimeout(tick, Math.min(60_000, Math.min(...nextBoundary) - current + 50))
      }
    }
    tick()
    const id = window.setInterval(tick, 15_000)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(boundary)
    }
  }, [offset, shiny, gold, announcements])

  const visibleAnnouncements = useMemo(() => {
    if (hideAnnouncements) return []
    return announcements.filter((a) => {
      if (dismissed.includes(a.id + (a.updatedAt ?? ''))) return false
      if (!a.showInGame) return false
      const phase = getAnnouncementPhase(a, nowMs)
      if (phase === 'expired') return false
      if (phase === 'upcoming' && !a.previewBeforeStart) return false
      return true
    })
  }, [announcements, dismissed, hideAnnouncements, nowMs])

  const pendingGifts = hideAnnouncements ? [] : gifts.filter((g) => !g.claimedAt)
  const safeIdx = visibleAnnouncements.length > 0 ? activeIdx % visibleAnnouncements.length : 0
  const topAnn = visibleAnnouncements[safeIdx] ?? null

  if (!topAnn && pendingGifts.length === 0 && !inboxOpen) return null

  const dismissAnn = (id: string) => {
    const next = [...dismissed, id].slice(-50)
    setExpanded(false)
    setDismissed(next)
    setActiveIdx(0)
    try {
      sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const timing = topAnn ? formatAnnouncementTimingLabel(topAnn, nowMs, language) : null
  const en = language === 'en'
  const topTitle = topAnn ? localizedNotice(topAnn, language).title : ''
  const topEventBadge = topAnn ? eventLabel(topAnn.eventKind, topAnn.multiplier, language, topAnn.targets) : ''
  const topScope = topAnn ? announcementScopeLabel(topAnn, language) : ''
  const topIsBoost = Boolean(
    topAnn
    && topAnn.eventKind && topAnn.eventKind !== 'none'
    && (topAnn.multiplier ?? 1) > 1
    && timing?.phase === 'active',
  )
  const topKind = topIsBoost ? topAnn?.eventKind : 'none'

  return (
    <div className="pb-live" data-theme={themeMode}>
      <div className="pb-notices">
        {topAnn && timing && (
          <section
            className="pb-notice"
            data-liveops-announcement={topAnn.id}
            data-event-kind={topKind}
            data-severity={topAnn.severity}
          >
            <div className="pb-notice-head">
              <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                {topIsBoost ? (
                  <EventIcon kind={topKind} className="pb-notice-art" />
                ) : (
                  <Megaphone size={17} />
                )}
                {topEventBadge && (
                  <em className={`pb-notice-badge pb-notice-badge--${topKind}`}>
                    {topIsBoost && <BoostArrowIcon size={11} />}
                    {topEventBadge}
                  </em>
                )}
                <span>
                  {timing.phase === 'upcoming' && <span className="pb-upcoming">{en ? 'Soon · ' : 'Yakında · '}</span>}
                  {topTitle || topEventBadge}
                </span>
                <small className="pb-notice-time">
                  <Clock size={12} aria-hidden="true" /> {timing.label}
                </small>
                <span className="pb-notice-toggle">{expanded ? (en ? 'Hide' : 'Gizle') : (en ? 'Details' : 'Detay')}</span>
                <ChevronDown size={16} />
              </button>
              {visibleAnnouncements.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((safeIdx + visibleAnnouncements.length - 1) % visibleAnnouncements.length)}
                    aria-label={en ? 'Previous announcement' : 'Önceki duyuru'}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <small className="pb-notice-count">{safeIdx + 1}/{visibleAnnouncements.length}</small>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((safeIdx + 1) % visibleAnnouncements.length)}
                    aria-label={en ? 'Next announcement' : 'Sonraki duyuru'}
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => dismissAnn(topAnn.id + (topAnn.updatedAt ?? ''))}
                aria-label={en ? 'Dismiss announcement' : 'Duyuruyu kapat'}
              >
                <X size={16} />
              </button>
            </div>

            {expanded && (
              <div className="pb-notice-body" data-liveops-panel>
                {visibleAnnouncements.length > 1 && (
                  <div className="pb-notice-tabs" role="group" aria-label={en ? 'Active events' : 'Aktif etkinlikler'}>
                    {visibleAnnouncements.map((ann, idx) => {
                      const annTiming = formatAnnouncementTimingLabel(ann, nowMs, language)
                      const annIsBoost = ann.eventKind && ann.eventKind !== 'none'
                        && (ann.multiplier ?? 1) > 1
                        && annTiming.phase === 'active'
                      const annLabel = eventLabel(ann.eventKind, ann.multiplier, language, ann.targets)
                        || localizedNotice(ann, language).title
                        || announcementCategoryLabel(ann.category, language)
                      return (
                        <button
                          key={ann.id}
                          type="button"
                          aria-pressed={idx === safeIdx}
                          data-liveops-tab={ann.id}
                          className={`pb-notice-tab ${idx === safeIdx ? 'is-active' : ''}`}
                          onClick={() => setActiveIdx(idx)}
                        >
                          {annIsBoost && <EventIcon kind={ann.eventKind} className="pb-notice-tab-art" />}
                          <span>{annLabel}</span>
                          <small>{annTiming.label}</small>
                        </button>
                      )
                    })}
                  </div>
                )}

                <div className={`pb-notice-hero pb-notice-hero--${topKind}`}>
                  <div className="pb-notice-hero-icon" aria-hidden="true">
                    {topIsBoost ? (
                      <EventIcon kind={topKind} className="pb-notice-hero-art" />
                    ) : (
                      <Megaphone size={22} />
                    )}
                  </div>
                  <div className="pb-notice-hero-copy">
                    <div className="pb-notice-hero-meta">
                      <span className={`pb-notice-badge pb-notice-badge--${topKind}`}>
                        {topIsBoost && <BoostArrowIcon size={11} />}
                        {topEventBadge || announcementCategoryLabel(topAnn.category, language)}
                      </span>
                      <span className="pb-notice-hero-timer" data-liveops-timer>
                        <Clock size={12} aria-hidden="true" /> {timing.label}
                      </span>
                    </div>
                    <strong>{topTitle || topEventBadge}</strong>
                    {timing.progress !== null && (
                      <div className="pb-notice-progress" aria-hidden="true">
                        <div style={{ width: `${Math.round(timing.progress * 100)}%` }} />
                      </div>
                    )}
                  </div>
                </div>

                <span className="pb-notice-scope" data-liveops-scope>{topScope}</span>
                <div className="pb-notice-copy">
                  <AnnouncementText text={localizedNotice(topAnn, language).body} />
                </div>

                <div className="pb-notice-foot">
                  <small>
                    {en
                      ? 'Reopen anytime from the top bar boost icon or Menu.'
                      : 'Kapatırsan üst menüdeki etkinlik simgesinden yeniden açabilirsin.'}
                  </small>
                  <button
                    type="button"
                    className="pb-notice-close-btn"
                    onClick={() => setExpanded(false)}
                  >
                    {en ? 'Collapse' : 'Daralt'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
        {pendingGifts.length > 0 && (
          <div className="pointer-events-auto flex justify-end">
            <button
              type="button"
              onClick={() => {
                setFeedback(null)
                setInboxOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-105"
            >
              <Gift className="h-3.5 w-3.5" />
              <span>
                {language === 'en'
                  ? `${pendingGifts.length} Pending Gift${pendingGifts.length > 1 ? 's' : ''}`
                  : `${pendingGifts.length} Yeni Hediye`}
              </span>
            </button>
          </div>
        )}
      </div>

      {inboxOpen && (
        <div
          className="fixed inset-0 z-[210] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[var(--paper,#fffaf0)] p-4 text-[var(--ink,#1e293b)] shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-black">
                  {language === 'en' ? 'Trainer Gift Inbox' : 'Eğitmen Hediye Kutusu'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInboxOpen(false)}
                className="rounded-lg p-1 opacity-70 hover:bg-black/10 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2 min-h-8 flex items-center" aria-live="polite">
              {feedback && (
                <div className="w-full rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {feedback}
                </div>
              )}
            </div>

            <div className="mt-3 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
              {pendingGifts.length === 0 ? (
                <p className="py-6 text-center text-xs opacity-70">
                  {language === 'en' ? 'No pending gifts right now.' : 'Bekleyen hediye kalmadı.'}
                </p>
              ) : (
                pendingGifts.map((gift) => {
                  const entries = Object.entries(gift.rewards).filter(([, v]) => typeof v === 'number' && v > 0)
                  const slotMismatch = gift.slot !== null && gift.slot !== activeSlot
                  return (
                    <div key={gift.id} className="rounded-xl border border-amber-500/30 bg-black/5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-xs font-extrabold">{gift.title}</strong>
                        {gift.slot !== null && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold">
                            Slot {gift.slot}
                          </span>
                        )}
                      </div>
                      {gift.message && <p className="mt-1 text-[11px] opacity-80">{gift.message}</p>}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {entries.map(([k, v]) => (
                          <span
                            key={k}
                            className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold"
                          >
                            {formatRewardLabel(k, Number(v), language)}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          disabled={!canClaimSlot || slotMismatch || claimingId === gift.id}
                          onClick={async () => {
                            setClaimingId(gift.id)
                            setFeedback(null)
                            const err = await onClaimGift(gift.id)
                            setClaimingId(null)
                            setFeedback(
                              err
                                ? (language === 'en' ? `Could not claim: ${err}` : `Alınamadı: ${err}`)
                                : (language === 'en' ? 'Gift added to your bag!' : 'Hediye çantana eklendi!'),
                            )
                          }}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {claimingId === gift.id
                            ? '...'
                            : !canClaimSlot
                              ? (language === 'en' ? 'Enter a slot to claim' : 'Almak için bir slota gir')
                              : slotMismatch
                                ? (language === 'en' ? `Only for Slot ${gift.slot}` : `Yalnızca Slot ${gift.slot} için`)
                                : (language === 'en' ? `Claim to Slot ${activeSlot}` : `Slot ${activeSlot} Çantasına Al`)}
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
