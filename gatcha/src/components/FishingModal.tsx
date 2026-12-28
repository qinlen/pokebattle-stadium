import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Sparkles, Trophy, Waves, X } from 'lucide-react'
import type { FishingSpot } from '../data/fieldExtras'
import {
  evaluateReelPosition,
  fishingTierForChain,
  generateReelZone,
  rollWaitSchedule,
  type ReelGrade,
  type ReelZone,
  type WaitSchedule,
} from '../utils/fishingChain'
import {
  calculateFishingShinyOddsBreakdown,
  formatShinyCompactRatio,
  formatShinyModifierTags,
  formatShinyOddsSummary,
  formatShinyRatio,
} from '../utils/eventBonuses'
import { soundEngine } from '../utils/soundEngine'
import bobberImg from '../assets/ui/fishing-bobber.png'
import reelImg from '../assets/ui/fishing-reel.png'
import './FishingModal.css'

type Phase = 'ready' | 'casting' | 'waiting' | 'biting' | 'early' | 'missed' | 'hooked'

interface FishingModalProps {
  spot: FishingSpot
  regionId: string
  chain: number
  bestChain: number
  shinyEventMultiplier?: number
  campShinyMultiplier?: number
  hasShinyCharm?: boolean
  onHooked: (spot: FishingSpot, grade: ReelGrade, nextChain: number) => void
  onChainBroken: () => void
  onClose: () => void
}

const REGION_WATER_CLASS: Record<string, string> = {
  'verdant-meadow': 'pond-meadow',
  'azure-coast': 'pond-coast',
  'obsidian-mines': 'pond-mines',
  'crimson-caldera': 'pond-caldera',
  'aether-ruins': 'pond-aether',
  'apex-sanctum': 'pond-apex',
}

export const FishingModal: React.FC<FishingModalProps> = ({
  spot,
  regionId,
  chain,
  bestChain,
  shinyEventMultiplier = 1,
  campShinyMultiplier = 1,
  hasShinyCharm = false,
  onHooked,
  onChainBroken,
  onClose,
}) => {
  const [phase, setPhase] = useState<Phase>('ready')
  const [rippleKey, setRippleKey] = useState(0)
  const [biteProgress, setBiteProgress] = useState(0)
  const [resultNote, setResultNote] = useState<string>('')
  const [hookGrade, setHookGrade] = useState<ReelGrade | null>(null)
  const [bobOffset, setBobOffset] = useState(0)
  const [zone, setZone] = useState<ReelZone>(() => generateReelZone(chain))

  const biteStartRef = useRef<number>(0)
  const nibbleDipUntilRef = useRef<number>(0)
  const scheduleRef = useRef<WaitSchedule>(rollWaitSchedule())
  const zoneRef = useRef<ReelZone>(zone)
  const timersRef = useRef<number[]>([])
  const rafRef = useRef<number>(0)

  const tier = fishingTierForChain(chain)
  const pondClass = REGION_WATER_CLASS[regionId] ?? 'pond-meadow'

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  // Her atışta değişen doğal su dalgası + sahte dokunuş + ısırma batış fiziği
  useEffect(() => {
    if (phase !== 'waiting' && phase !== 'biting') {
      setBobOffset(0)
      return
    }
    const start = performance.now()
    const sched = scheduleRef.current
    const tick = (now: number) => {
      const elapsed = now - start
      if (phase === 'waiting') {
        const wave =
          Math.sin(elapsed / sched.wavePeriodMs) * sched.waveAmplitude +
          Math.cos(elapsed / sched.secondaryPeriodMs) * (sched.waveAmplitude * 0.42)
        const nibbleDip = now < nibbleDipUntilRef.current ? 7.5 : 0
        setBobOffset(wave + nibbleDip)
      } else {
        const pct = Math.min(1, (now - biteStartRef.current) / tier.biteWindowMs)
        setBiteProgress(pct)
        setBobOffset(17 + Math.sin(elapsed / 38) * 3.2)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [phase, tier.biteWindowMs])

  const castLine = useCallback(() => {
    clearTimers()
    const nextZone = generateReelZone(chain)
    const nextSchedule = rollWaitSchedule()
    zoneRef.current = nextZone
    scheduleRef.current = nextSchedule
    setZone(nextZone)
    setHookGrade(null)
    setResultNote('')
    setBiteProgress(0)
    setPhase('casting')
    soundEngine.playBallThrow()

    const castTimer = window.setTimeout(() => {
      setPhase('waiting')
      setRippleKey(k => k + 1)

      // Düzensiz sahte dokunuşlar (şişe hafif batar, '!' çıkmaz — oyuncunun sabrını ölçer)
      for (const nibbleAt of nextSchedule.nibblesMs) {
        const nibbleTimer = window.setTimeout(() => {
          nibbleDipUntilRef.current = performance.now() + 210
          setRippleKey(k => k + 1)
        }, nibbleAt)
        timersRef.current.push(nibbleTimer)
      }

      const biteTimer = window.setTimeout(() => {
        biteStartRef.current = performance.now()
        setBiteProgress(0)
        setPhase('biting')
        setRippleKey(k => k + 1)
        soundEngine.playEncounter()

        const missTimer = window.setTimeout(() => {
          setPhase('missed')
          setResultNote(chain > 0 ? 'Geç kaldın! Balık kaçtı ve av zinciri sıfırlandı.' : 'Balık yemi bırakıp kaçtı. Tekrar olta at!')
          if (chain > 0) onChainBroken()
        }, tier.biteWindowMs)
        timersRef.current.push(missTimer)
      }, nextSchedule.waitMs)
      timersRef.current.push(biteTimer)
    }, 420)
    timersRef.current.push(castTimer)
  }, [chain, clearTimers, onChainBroken, tier.biteWindowMs])

  const handleAction = useCallback(() => {
    if (phase === 'ready' || phase === 'early' || phase === 'missed') {
      castLine()
      return
    }
    if (phase === 'waiting') {
      clearTimers()
      setPhase('early')
      setResultNote(chain > 0 ? 'Çok erken çektin! Balık ürktü ve zincir kırıldı.' : 'Çok erken çektin! Şamandıranın suya batmasını bekle.')
      soundEngine.playClick()
      if (chain > 0) onChainBroken()
      return
    }
    if (phase === 'biting') {
      clearTimers()
      const progress = (performance.now() - biteStartRef.current) / tier.biteWindowMs
      const grade = evaluateReelPosition(progress, zoneRef.current)
      if (grade === 'miss') {
        setPhase('missed')
        setResultNote(
          progress < zoneRef.current.goodStart
            ? (chain > 0 ? 'İbre hedef bölgeye girmeden çektin! Zincir kırıldı.' : 'İbre hedef bölgeye girmeden çektin! İşaretli alana gelince bas.')
            : (chain > 0 ? 'İbre hedef bölgeyi geçti! Balık kaçtı ve zincir kırıldı.' : 'İbre hedef bölgeyi geçti! Tekrar dene.'),
        )
        soundEngine.playClick()
        if (chain > 0) onChainBroken()
        return
      }
      const nextChain = chain + 1
      setHookGrade(grade)
      setPhase('hooked')
      setResultNote(grade === 'perfect' ? 'MÜKEMMEL ÇEKİŞ! Nadirlik ve IV bonusu tetiklendi!' : 'Yakalandı! Olta çekiliyor...')
      if (grade === 'perfect') soundEngine.playLevelUp()
      else soundEngine.playCatch()

      const launchTimer = window.setTimeout(() => {
        onHooked(spot, grade, nextChain)
      }, 540)
      timersRef.current.push(launchTimer)
    }
  }, [castLine, chain, clearTimers, onChainBroken, onHooked, phase, spot, tier.biteWindowMs])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        handleAction()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleAction, onClose])

  const nextChain = chain + 1
  const nextTier = fishingTierForChain(nextChain)
  const shinyBreakdown = calculateFishingShinyOddsBreakdown({
    nextChain,
    grade: 'good',
    eventMultiplier: shinyEventMultiplier,
    campShinyMultiplier,
    hasShinyCharm,
  })!
  const perfectBreakdown = calculateFishingShinyOddsBreakdown({
    nextChain,
    grade: 'perfect',
    eventMultiplier: shinyEventMultiplier,
    campShinyMultiplier,
    hasShinyCharm,
  })!
  const hasEventFactor = (shinyBreakdown.eventMultiplier ?? 1) > 1
  const contextModifiers = shinyBreakdown.activeModifiers.filter(m => m.id !== 'event')
  const contextModSummary = contextModifiers.length > 0
    ? formatShinyModifierTags({ ...shinyBreakdown, activeModifiers: contextModifiers }, 'tr')
    : ''
  const shinyRatioLabel = shinyBreakdown.isBoosted
    ? `${formatShinyRatio(shinyBreakdown.baseDenominator, 'tr')} → ${formatShinyRatio(shinyBreakdown.effectiveDenominator, 'tr')}`
    : formatShinyRatio(shinyBreakdown.effectiveDenominator, 'tr')
  const shinyTooltip = `Sonraki başarılı çekiş (Zincir ×${nextChain}): ${formatShinyOddsSummary(shinyBreakdown, 'tr')}. Mükemmel çekiş: ${formatShinyCompactRatio(perfectBreakdown, 'tr')}.`

  return (
    <div className="fishing-backdrop" role="dialog" aria-modal="true" aria-labelledby="fishing-title" data-fishing-modal>
      <div className="fishing-card">
        <div className="fishing-head">
          <div className="fishing-head-left">
            <img src={reelImg} alt="" className="fishing-reel-art" />
            <div>
              <span className="fishing-kicker"><Waves size={13} /> RİTMİK BALIKÇILIK</span>
              <h2 id="fishing-title">{spot.label}</h2>
            </div>
          </div>
          <button type="button" className="fishing-close" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>

        <div className="fishing-stats-row">
          <div className={`fishing-pill tone-${tier.badgeTone}`} data-fishing-chain>
            <span>Av Zinciri</span>
            <strong>×{chain} · {tier.label}</strong>
          </div>
          <div className="fishing-pill" data-fishing-shiny-pill title={shinyTooltip}>
            <span><Sparkles size={12} /> Shiny Şansı</span>
            <strong>
              {shinyRatioLabel}
              {hasEventFactor && (
                <small className="fishing-event-tag">Etkinlik ×{shinyBreakdown.eventMultiplier}</small>
              )}
            </strong>
          </div>
          <div className="fishing-pill">
            <span><Trophy size={12} /> En İyi</span>
            <strong>×{Math.max(bestChain, chain)}</strong>
          </div>
        </div>

        <div className="fishing-shiny-panel" data-fishing-shiny-panel>
          <div className="fishing-shiny-head">
            <span className="fishing-shiny-scope">
              Sonraki çekiş (Zincir ×{nextChain} · {nextTier.label})
            </span>
            {hasEventFactor && (
              <span className="fishing-shiny-event-badge">
                Etkinlik ×{shinyBreakdown.eventMultiplier}
              </span>
            )}
          </div>
          <div className="fishing-shiny-rates">
            <div className="fishing-shiny-rate" data-fishing-rate="good">
              <span>Normal çekiş</span>
              <strong>{formatShinyCompactRatio(shinyBreakdown, 'tr')}</strong>
            </div>
            <div className="fishing-shiny-rate" data-fishing-rate="perfect">
              <span>Mükemmel çekiş</span>
              <strong>{formatShinyCompactRatio(perfectBreakdown, 'tr')}</strong>
            </div>
          </div>
          <div className="fishing-shiny-meta">
            <span>Çift zar (vahşi + olta){contextModSummary ? ` · ${contextModSummary}` : ''}</span>
            {(shinyBreakdown.capped || perfectBreakdown.capped) && (
              <span>Olta zarı üst sınırı 1/64</span>
            )}
            <span>Şansa bağlı · garanti değil</span>
          </div>
        </div>

        <div
          className={`fishing-pond ${pondClass} phase-${phase}`}
          onClick={handleAction}
          role="button"
          tabIndex={0}
          aria-label="Olta at veya çek"
        >
          <div className="pond-shimmer" aria-hidden="true" />
          <div key={rippleKey} className={`pond-ripple ${phase === 'biting' ? 'is-bite' : phase === 'waiting' ? 'is-soft' : ''}`} />
          {phase === 'biting' && <div className="pond-ripple-outer" />}

          <div
            className="fishing-bobber-wrap"
            style={{ transform: `translate(-50%, calc(-50% + ${bobOffset.toFixed(1)}px))` }}
          >
            <img src={bobberImg} alt="Poké Şamandıra" className="fishing-bobber-art" />
            {phase === 'biting' && <span className="fishing-bite-alert" data-bite-alert>!</span>}
            {phase === 'hooked' && (
              <span className={`fishing-grade-tag ${hookGrade === 'perfect' ? 'is-perfect' : ''}`}>
                {hookGrade === 'perfect' ? 'MÜKEMMEL!' : 'ÇEKİLDİ!'}
              </span>
            )}
          </div>

          <div className="pond-caption">
            {phase === 'ready' && 'Oltayı suya atmak için tıkla veya Boşluk tuşuna bas'}
            {phase === 'casting' && 'Olta suya bırakılıyor...'}
            {phase === 'waiting' && 'Şamandırayı izle... Sahte kıpırtılara kanma, "!" çıkınca ibreyi yakala!'}
            {phase === 'biting' && 'İBRE RENKLİ ALANDAYKEN ÇEK! (Altın = Mükemmel)'}
            {(phase === 'early' || phase === 'missed' || phase === 'hooked') && resultNote}
          </div>
        </div>

        <div className="fishing-timing-wrap" aria-hidden="true">
          <div className="fishing-timing-track">
            <div
              className="fishing-timing-good"
              style={{ left: `${zone.goodStart * 100}%`, width: `${zone.goodWidth * 100}%` }}
            />
            <div
              className="fishing-timing-perfect"
              style={{ left: `${zone.perfectStart * 100}%`, width: `${zone.perfectWidth * 100}%` }}
            />
            <div
              className={`fishing-timing-cursor ${phase === 'biting' ? 'is-active' : ''}`}
              style={{ left: `${Math.min(100, biteProgress * 100)}%` }}
            />
          </div>
          <div className="fishing-timing-labels">
            <span>Altın: Mükemmel (%{Math.round(zone.perfectWidth * 100)})</span>
            <span>Mavi: İyi Alan (%{Math.round(zone.goodWidth * 100)})</span>
          </div>
        </div>

        <div className="fishing-footer">
          <button
            type="button"
            className={`fishing-primary ${phase === 'biting' ? 'is-urgent' : ''}`}
            onClick={handleAction}
            disabled={phase === 'casting' || phase === 'hooked'}
            data-fishing-action
          >
            {phase === 'ready' ? 'Oltayı At'
              : phase === 'casting' ? 'Atılıyor...'
              : phase === 'waiting' ? 'Bekle...'
              : phase === 'biting' ? '⚡ HEDEFTE ÇEK!'
              : phase === 'hooked' ? 'Karşılaşma Başlıyor...'
              : 'Tekrar Olta At'}
          </button>
          <button type="button" className="fishing-secondary" onClick={onClose}>
            İskeleden Ayrıl
          </button>
        </div>
      </div>
    </div>
  )
}
