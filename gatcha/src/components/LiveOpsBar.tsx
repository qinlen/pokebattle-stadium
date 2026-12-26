import { useState } from 'react'
import { Gift, Megaphone, Sparkles, X } from 'lucide-react'
import type { AppLanguage } from '../services/authService'
import type { GameAnnouncement, PlayerGift } from '../services/liveOps'

interface LiveOpsBarProps {
  announcements: GameAnnouncement[]
  gifts: PlayerGift[]
  language: AppLanguage
  canClaimSlot: boolean
  activeSlot: number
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
  announcements,
  gifts,
  language,
  canClaimSlot,
  activeSlot,
  onClaimGift,
}: LiveOpsBarProps) {
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed())
  const [inboxOpen, setInboxOpen] = useState(false)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const visibleAnnouncements = announcements.filter((a) => !dismissed.includes(a.id))
  const pendingGifts = gifts.filter((g) => !g.claimedAt)
  const topAnn = visibleAnnouncements[0] ?? null

  if (!topAnn && pendingGifts.length === 0 && !inboxOpen) return null

  const dismissAnn = (id: string) => {
    const next = [...dismissed, id]
    setDismissed(next)
    try {
      sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const sevStyle: Record<GameAnnouncement['severity'], { bg: string; border: string; text: string }> = {
    info: { bg: '#0c4a6e', border: '#38bdf8', text: '#f0f9ff' },
    event: { bg: '#451a03', border: '#f59e0b', text: '#fffbeb' },
    warning: { bg: '#7c2d12', border: '#fb923c', text: '#fff7ed' },
    maintenance: { bg: '#4c0519', border: '#fb7185', text: '#fff1f2' },
  }

  return (
    <>
      <div className="pointer-events-none fixed left-1/2 top-[62px] z-[140] flex w-[min(94vw,660px)] -translate-x-1/2 flex-col gap-1.5">
        {topAnn && (
          <div
            role="status"
            style={{
              backgroundColor: sevStyle[topAnn.severity].bg,
              borderColor: sevStyle[topAnn.severity].border,
              color: sevStyle[topAnn.severity].text,
            }}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border-2 px-3.5 py-2 text-xs shadow-xl"
          >
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 opacity-90" />
            <div className="min-w-0 flex-1">
              <strong className="block font-extrabold">
                {language === 'en' && topAnn.titleEn ? topAnn.titleEn : topAnn.titleTr}
              </strong>
              <span className="block text-[11px] opacity-90">
                {language === 'en' && topAnn.bodyEn ? topAnn.bodyEn : topAnn.bodyTr}
              </span>
            </div>
            <button
              type="button"
              onClick={() => dismissAnn(topAnn.id)}
              aria-label={language === 'en' ? 'Dismiss announcement' : 'Duyuruyu kapat'}
              className="rounded-md p-1 opacity-75 hover:bg-white/15 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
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

            {feedback && (
              <div className="mt-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {feedback}
              </div>
            )}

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
    </>
  )
}
