import React, { useMemo, useState } from 'react'
import {
  Award,
  Check,
  Copy,
  Download,
  Lock,
  Pencil,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react'
import { useI18n } from '../i18n'
import { TRAINER_DETAILS_EN } from '../i18n/enContent'
import ridge from '../assets/maps/trainer-ridge.webp'
import type { PokemonInstance } from '../types/battle'
import { WORLD_REGIONS } from '../data/worldMaps'
import { RegionBadge } from './AdventureArt'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import { decodeGhostTeam, encodeGhostTeam } from '../utils/trainerCard'
import {
  MAX_TRAINER_LEVEL,
  TRAINER_CARD_THEMES,
  TRAINER_PERKS,
  TRAINER_TITLES,
  trainerLevelProgress,
  type TrainerCardThemeId,
  type TrainerCareerInput,
  type TrainerProfilePrefs,
} from '../utils/trainerProfile'
import { soundEngine } from '../utils/soundEngine'
import {
  normalizeTrainerName,
  TRAINER_NAME_MAX,
  trainerNameKey,
  validateTrainerName,
  type TrainerNameError,
} from '../utils/trainerName'
import './TrainerCardModal.css'

const nameMessages = {
  empty: 'starter.trainerNameErrEmpty', too_short: 'starter.trainerNameErrShort',
  too_long: 'starter.trainerNameErrLong', invalid_chars: 'starter.trainerNameErrChars',
  duplicate: 'starter.trainerNameErrDuplicate',
} as const satisfies Record<TrainerNameError, string>

// Keep PNG export available when a sprite is unavailable or hosted without CORS.
async function cardArt(element: HTMLImageElement | SVGSVGElement | null) {
  if (!element) return
  if (element instanceof HTMLImageElement && element.complete && element.naturalWidth &&
      new URL(element.src, location.href).origin === location.origin) return element
  const img = new Image()
  img.crossOrigin = 'anonymous'
  if (element instanceof SVGSVGElement) {
    const vector = element.cloneNode(true) as SVGSVGElement
    vector.setAttribute('width', '96')
    vector.setAttribute('height', '96')
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(vector))
  } else img.src = element.src
  return img.decode().then(() => img, () => undefined)
}

interface PartnerShowcase {
  form: string
  name: string
  title: string
  rank: number
  wins: number
  completed: readonly unknown[]
}

interface TrainerCardModalProps {
  trainerName: string
  avatarSpeciesId?: string
  regionId: string
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  playtimeMs: number
  towerBestFloor: number
  fishingBestChain: number
  masteredSpecies: number
  eggsHatched: number
  career?: TrainerCareerInput
  profile?: TrainerProfilePrefs
  partner?: PartnerShowcase
  takenTrainerNames?: readonly string[]
  onCheckTrainerName?: (name: string) => Promise<boolean>
  onUpdateTrainerName?: (nextName: string) => void
  onUpdateProfile?: (patch: Partial<TrainerProfilePrefs>) => void
  onOpenAvatarPicker?: () => void
  onStartGhostDuel: (trainerName: string, team: PokemonInstance[]) => void
  onClose: () => void
}

type CardTab = 'overview' | 'career' | 'duel'

export const TrainerCardModal: React.FC<TrainerCardModalProps> = ({
  trainerName,
  avatarSpeciesId,
  regionId,
  party,
  pcBox,
  badges,
  playtimeMs,
  towerBestFloor,
  fishingBestChain,
  masteredSpecies,
  eggsHatched,
  career,
  profile,
  partner,
  takenTrainerNames = [],
  onCheckTrainerName,
  onUpdateTrainerName,
  onUpdateProfile,
  onOpenAvatarPicker,
  onStartGhostDuel,
  onClose,
}) => {
  const { t, lang, formatPlaytime, formatNumber } = useI18n()
  const english = lang === 'en'
  const label = (entry: { id: string; label: string }) => english ? TRAINER_DETAILS_EN[entry.id]?.[0] ?? entry.label : entry.label
  const requirement = (entry: { id: string; requirement: string }) => english ? TRAINER_DETAILS_EN[entry.id]?.[1] ?? entry.requirement : entry.requirement
  const backdrop = React.useRef<HTMLImageElement>(null)
  const overview = React.useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<CardTab>('overview')
  const [localPolish, setLocalPolish] = useState<Record<string, number>>({})
  const [sparklingBadge, setSparklingBadge] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [ghostInput, setGhostInput] = useState('')
  const [ghostError, setGhostError] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState(trainerName)
  const [nameError, setNameError] = useState<string>('')
  const [savingName, setSavingName] = useState(false)

  const shinyCount = [...party, ...pcBox].filter(m => m.shiny).length
  const effectiveCareer: TrainerCareerInput = useMemo(() => career ?? {
    badges,
    defeatedNpcIds: [],
    completedQuests: 0,
    pokedexCaughtCount: new Set([...party, ...pcBox].map(m => m.speciesId)).size,
    masteredSpecies,
    completedRegions: 0,
    masteryCount: 0,
    towerBestFloor,
    eggsHatched,
    fishingBestChain,
    totalWins: 0,
    shinyCount,
  }, [badges, career, eggsHatched, fishingBestChain, masteredSpecies, party, pcBox, shinyCount, towerBestFloor])

  const levelInfo = useMemo(() => trainerLevelProgress(effectiveCareer), [effectiveCareer])
  const activeTitleId = profile?.selectedTitleId ?? 'acemi-yolcu'
  const activeTitleDef = TRAINER_TITLES.find(t => t.id === activeTitleId && t.unlocked(effectiveCareer, levelInfo.level)) ?? TRAINER_TITLES[0]
  const activeThemeId: TrainerCardThemeId = profile?.cardThemeId ?? 'parchment'
  const activeThemeDef = TRAINER_CARD_THEMES.find(t => t.id === activeThemeId && t.unlocked(effectiveCareer, levelInfo.level)) ?? TRAINER_CARD_THEMES[0]

  const polishMap = profile?.badgePolish ?? localPolish
  const allEarnedPolished = WORLD_REGIONS.every(reg => (polishMap[reg.badgeId] ?? 0) >= 3)
  const teamCode = encodeGhostTeam(trainerName, party)

  const handlePolishBadge = (badgeId: string, earned: boolean) => {
    if (!earned) return
    const nextPolish = { ...polishMap, [badgeId]: Math.min(3, (polishMap[badgeId] ?? 0) + 1) }
    if (onUpdateProfile) onUpdateProfile({ badgePolish: nextPolish })
    else setLocalPolish(nextPolish)
    setSparklingBadge(badgeId)
    soundEngine.playShiny()
    window.setTimeout(() => setSparklingBadge(cur => (cur === badgeId ? null : cur)), 650)
  }

  const handleSaveName = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (savingName) return
    const cleaned = normalizeTrainerName(draftName)
    const isSameOwnName = trainerNameKey(cleaned) === trainerNameKey(trainerName)
    const err = isSameOwnName ? validateTrainerName(cleaned) : validateTrainerName(cleaned, takenTrainerNames)
    if (err) {
      setNameError(t(nameMessages[err]))
      return
    }
    if (!isSameOwnName && onCheckTrainerName) {
      setSavingName(true)
      try {
        const available = await onCheckTrainerName(cleaned)
        if (!available) {
          setNameError(t(nameMessages.duplicate))
          return
        }
      } finally {
        setSavingName(false)
      }
    }
    if (onUpdateTrainerName) onUpdateTrainerName(cleaned)
    setNameError('')
    setEditingName(false)
    soundEngine.playClick()
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(teamCode)
      setCopied(true)
      soundEngine.playCatch()
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleChallengeGhost = () => {
    const decoded = decodeGhostTeam(ghostInput)
    if (!decoded) {
      setGhostError(english ? 'Enter a valid team code starting with POKE-TEAM-.' : 'POKE-TEAM- ile başlayan geçerli bir takım kodu gir.')
      return
    }
    setGhostError('')
    soundEngine.playEncounter()
    onStartGhostDuel(decoded.trainerName, decoded.team)
  }

  const handleExportPng = async () => {
    const banner = backdrop.current
    const sheet = overview.current
    const face = banner?.parentElement?.querySelector<HTMLImageElement>('.tcard-avatar-btn img') ?? null
    const [portrait, badgesArt, teamArt] = await Promise.all([
      cardArt(face),
      Promise.all(Array.from(sheet?.querySelectorAll<SVGSVGElement>('.tcard-badge-slot > svg:first-child') ?? [], cardArt)),
      Promise.all(Array.from(sheet?.querySelectorAll('.tcard-mon-chip') ?? [], el => cardArt(el.querySelector('img')))),
      banner?.decode().catch(() => undefined),
    ])
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 560
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const pal = activeThemeDef.png
    const grad = ctx.createLinearGradient(0, 0, 960, 560)
    grad.addColorStop(0, pal.bgTop)
    grad.addColorStop(1, pal.bgBottom)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 960, 560)

    if (banner?.naturalWidth) {
      ctx.drawImage(banner, 0, 44, banner.naturalWidth, 200, 30, 30, 900, 138)
    }
    const shade = ctx.createLinearGradient(30, 0, 930, 0)
    shade.addColorStop(0, '#061d34')
    shade.addColorStop(.48, '#071935db')
    shade.addColorStop(1, '#07193545')
    ctx.fillStyle = shade
    ctx.fillRect(30, 30, 900, 138)
    ctx.strokeStyle = pal.border
    ctx.lineWidth = 7
    ctx.strokeRect(18, 18, 924, 524)
    ctx.lineWidth = 1.5
    ctx.globalAlpha = 0.45
    ctx.strokeRect(30, 30, 900, 500)
    ctx.globalAlpha = 1

    const textX = portrait ? 169 : 50
    if (portrait) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(99, 99, 50, 0, Math.PI * 2)
      const tint = ctx.createLinearGradient(48, 48, 148, 148)
      tint.addColorStop(0, '#45cff0')
      tint.addColorStop(1, '#086158')
      ctx.fillStyle = tint
      ctx.fill()
      ctx.lineWidth = 7
      ctx.strokeStyle = pal.border
      ctx.stroke()
      ctx.clip()
      ctx.imageSmoothingEnabled = false
      const scale = Number(face?.style.transform.match(/scale\(([\d.]+)\)/)?.[1] ?? 1)
      const size = 96 * scale
      ctx.drawImage(portrait, 99 - size / 2, 99 - size / 2, size, size)
      ctx.restore()
    }
    ctx.fillStyle = '#ffdc8d'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(`POKÉBATTLE STADIUM · ${t('tcard.card')} · ${label(activeThemeDef)}`, textX, 66, 555)

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 40px sans-serif'
    ctx.fillText(trainerName, textX, 118, 555)

    // Seviye rozeti
    ctx.fillStyle = pal.border
    ctx.beginPath()
    ctx.roundRect(745, 78, 165, 48, 14)
    ctx.fill()
    ctx.fillStyle = '#10223a'
    ctx.font = 'bold 22px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${english ? 'Trainer' : 'Eğitmen'} Lv.${levelInfo.level}`, 827, 110, 148)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#ffdfab'
    ctx.font = 'bold 18px sans-serif'
    ctx.fillText(label(activeTitleDef), textX, 150, 550)

    ctx.fillStyle = pal.text
    ctx.font = '18px sans-serif'
    ctx.fillText(`${t('tcard.badges')} ${badges.length}/${WORLD_REGIONS.length}   ·   ${t('tcard.wins')} ${effectiveCareer.totalWins}   ·   ${t('tcard.best')} ${profile?.bestWinStreak ?? 0}   ·   ${t('tcard.time')} ${formatPlaytime(playtimeMs)}`, 50, 201, 860)
    ctx.fillText(`${t('tcard.quests')} ${effectiveCareer.completedQuests}   ·   Pokédex ${effectiveCareer.pokedexCaughtCount}   ·   Shiny ${shinyCount}   ·   ${t('tcard.tower')} ${towerBestFloor}`, 50, 234, 860)
    ctx.fillText(`${t('tcard.record')} ×${fishingBestChain}   ·   ${t('tcard.eggs')} ${eggsHatched}   ·   ${t('tcard.dex')} ${masteredSpecies}`, 50, 267, 860)

    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(t('tcard.gyms'), 50, 314)
    WORLD_REGIONS.forEach((reg, idx) => {
      const earned = badges.includes(reg.badgeId)
      const cx = 74 + idx * 72
      const cy = 352
      const emblem = badgesArt[idx]
      if (emblem) {
        ctx.drawImage(emblem, cx - 27, cy - 27, 54, 54)
        return
      }
      ctx.beginPath()
      ctx.arc(cx, cy, 22, 0, Math.PI * 2)
      ctx.fillStyle = earned ? reg.badgeColor : 'rgba(148,163,184,0.22)'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = earned ? pal.border : 'rgba(148,163,184,0.4)'
      ctx.stroke()
      ctx.fillStyle = earned ? '#ffffff' : pal.muted
      ctx.font = 'bold 12px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(earned ? `${reg.order}` : '—', cx, cy + 5)
    })
    ctx.textAlign = 'left'

    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(t('tcard.level'), 520, 314, 178)
    ctx.textAlign = 'right'
    ctx.fillText(levelInfo.isMax ? t('tcard.max') : `${levelInfo.currentXp} / ${levelInfo.nextLevelXp} XP`, 908, 314, 196)
    ctx.textAlign = 'left'
    ctx.save()
    ctx.fillStyle = 'rgba(125,145,173,.3)'
    ctx.beginPath()
    ctx.roundRect(520, 342, 388, 16, 8)
    ctx.fill()
    ctx.clip()
    ctx.fillStyle = pal.border
    ctx.fillRect(520, 342, 388 * levelInfo.progressPct / 100, 16)
    ctx.restore()

    // Aktif takım (4 üye)
    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(`${t('tcard.team')} (${Math.min(4, party.length)}/4)`, 50, 426)
    party.slice(0, 4).forEach((mon, idx) => {
      const x = 50 + idx * 218
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      ctx.beginPath()
      ctx.roundRect(x, 440, 204, 66, 12)
      ctx.fill()
      ctx.strokeStyle = pal.border
      ctx.lineWidth = 1.5
      ctx.stroke()
      const sprite = teamArt[idx]
      if (sprite) ctx.drawImage(sprite, x + 1, 443, 60, 60)
      const inset = sprite ? 63 : 14
      ctx.fillStyle = pal.title
      ctx.font = 'bold 17px sans-serif'
      ctx.fillText(`${mon.shiny ? '✦ ' : ''}${mon.name}`, x + inset, 470, 190 - inset)
      ctx.fillStyle = pal.muted
      ctx.font = '14px sans-serif'
      ctx.fillText(`Lv.${mon.level}`, x + inset, 492)
    })

    const link = document.createElement('a')
    link.download = `egitmen-karti-${trainerName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'trainer'}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    soundEngine.playCatch()
  }

  return (
    <div className="tcard-backdrop" role="dialog" aria-modal="true" aria-label={t('tcard.card')} data-trainer-card-modal>
      <div className={`tcard-shell tcard-theme-${activeThemeDef.id}`} data-card-theme={activeThemeDef.id}>
        <div className="tcard-head">
          <img ref={backdrop} className="tcard-landscape" src={ridge} alt="" draggable={false} />
          <div className="tcard-id">
            <button
              type="button"
              className="tcard-avatar-btn"
              onClick={onOpenAvatarPicker}
              disabled={!onOpenAvatarPicker}
              title={onOpenAvatarPicker ? t('tcard.avatar') : trainerName}
              aria-label={t('tcard.avatar')}
            >
              <TrainerAvatar role="player" regionId={regionId} speciesId={avatarSpeciesId} className="w-12 h-12 shrink-0" />
            </button>
            <div className="tcard-id-meta">
              <div className="tcard-kicker-row">
                <span className="tcard-kicker">{t('tcard.card')}</span>
                <span className="tcard-level-pill" data-trainer-level={levelInfo.level}>Lv.{levelInfo.level}</span>
              </div>
              {editingName ? (
                <div>
                  <form className="tcard-name-form" onSubmit={handleSaveName}>
                    <input
                      type="text"
                      maxLength={TRAINER_NAME_MAX}
                      value={draftName}
                      onChange={e => { setDraftName(e.target.value); setNameError('') }}
                      aria-label={t('tcard.newName')}
                      data-tcard-name-input
                      autoFocus
                    />
                    <button type="submit" disabled={savingName} data-tcard-save-name aria-label={t('tcard.nameSave')}><Check size={14} /></button>
                    <button type="button" disabled={savingName} onClick={() => { setEditingName(false); setDraftName(trainerName); setNameError('') }} aria-label={t('common.cancel')}><X size={14} /></button>
                  </form>
                  {nameError && <p role="alert" className="mt-1 text-[11px] font-bold text-rose-400">{nameError}</p>}
                </div>
              ) : (
                <div className="tcard-name-row">
                  <h2 id="tcard-title">{trainerName}</h2>
                  {onUpdateTrainerName && (
                    <button
                      type="button"
                      className="tcard-edit-btn"
                      data-tcard-edit-name
                      onClick={() => { setDraftName(trainerName); setEditingName(true) }}
                      title={t('tcard.edit')}
                      aria-label={t('tcard.edit')}
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>
              )}
              <span className="tcard-title-badge" data-trainer-title-badge>{label(activeTitleDef)}</span>
            </div>
          </div>
          <div className="tcard-head-actions">
            <button type="button" className="tcard-export" onClick={handleExportPng} data-tcard-export>
              <Download size={14} /> PNG
            </button>
            <button type="button" className="tcard-close" onClick={onClose} aria-label={t('common.close')}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="tcard-xp-strip">
          <div className="tcard-xp-row">
            <span>{t('tcard.level')} <b>{levelInfo.level}/{MAX_TRAINER_LEVEL}</b></span>
            <span>{levelInfo.isMax ? t('tcard.max') : `${levelInfo.currentXp} / ${levelInfo.nextLevelXp} XP`}</span>
          </div>
          <div className="tcard-xp-bar">
            <i style={{ width: `${levelInfo.progressPct}%` }} />
          </div>
        </div>

        <div className="tcard-tabs" role="tablist" aria-label={t('tcard.tabs')}>
          <button type="button" role="tab" data-tcard-tab="overview" aria-selected={tab === 'overview'} onClick={() => setTab('overview')}>
            <User size={14} /> {t('tcard.overview')}
          </button>
          <button type="button" role="tab" data-tcard-tab="career" aria-selected={tab === 'career'} onClick={() => setTab('career')}>
            <Trophy size={14} /> {t('tcard.career')}
          </button>
          <button type="button" role="tab" data-tcard-tab="duel" aria-selected={tab === 'duel'} onClick={() => setTab('duel')}>
            <Swords size={14} /> {t('tcard.duel')}
          </button>
        </div>

        <div ref={overview} className="tcard-tab-body" hidden={tab !== 'overview'} role="tabpanel" aria-label={t('tcard.overview')}>
            <div className="tcard-metrics">
              <div><span>{t('tcard.badges')}</span><strong>{badges.length}/{WORLD_REGIONS.length}</strong></div>
              <div><span>{t('tcard.wins')}</span><strong>{effectiveCareer.totalWins}</strong></div>
              <div><span>{t('tcard.best')}</span><strong>{profile?.bestWinStreak ?? 0}</strong></div>
              <div><span>Pokédex</span><strong>{effectiveCareer.pokedexCaughtCount}</strong></div>
              <div><span>✦ Shiny</span><strong>{shinyCount}</strong></div>
              <div><span>{t('tcard.time')}</span><strong>{formatPlaytime(playtimeMs)}</strong></div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong><Award size={14} /> {t('tcard.gyms')}</strong>
                {badges.length > 0 && <small>{t(allEarnedPolished ? 'tcard.polished' : 'tcard.gloss')}</small>}
              </div>
              <div className="tcard-badge-case">
                {WORLD_REGIONS.map(reg => {
                  const earned = badges.includes(reg.badgeId)
                  const shine = polishMap[reg.badgeId] ?? 0
                  const sparking = sparklingBadge === reg.badgeId
                  return (
                    <button
                      key={reg.badgeId}
                      type="button"
                      disabled={!earned}
                      onClick={() => handlePolishBadge(reg.badgeId, earned)}
                      className={`tcard-badge-slot ${earned ? 'is-earned' : 'is-locked'} ${sparking ? 'is-sparkling' : ''} shine-${shine}`}
                      title={earned ? `${reg.name} · ${t('tcard.polish')} (${shine}/3)` : `${reg.name} · ${t('tcard.unearned')}`}
                      data-badge-polish={reg.badgeId}
                      data-polish-level={shine}
                    >
                      <RegionBadge id={reg.badgeId} name={reg.badgeName} earned={earned} size={34} />
                      <span>{reg.badgeName.replace(' Rozeti', '').replace(' Badge', '')}</span>
                      {sparking && <Sparkles size={14} className="tcard-sparkle" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong>{t('tcard.team')} ({Math.min(4, party.length)}/4)</strong>
                {eggsHatched > 0 && <small>{t('tcard.eggs')} · {eggsHatched}</small>}
              </div>
              <div className="tcard-party-strip">
                {party.slice(0, 4).map(mon => (
                  <div key={mon.uid} className="tcard-mon-chip">
                    <PokemonSprite speciesId={mon.speciesId} name={mon.name} shiny={mon.shiny} side="front" className="w-11 h-11" />
                    <span>{mon.shiny ? '✦ ' : ''}{mon.name}</span>
                    <small>Lv.{mon.level}</small>
                  </div>
                ))}
              </div>
            </div>

            {partner && (
              <div className="tcard-partner-card" data-tcard-partner>
                {party.length === 1 && party[0].speciesId === partner.form
                  ? <Sparkles size={20} className="shrink-0" aria-hidden="true" />
                  : <PokemonSprite speciesId={partner.form} name={partner.name} side="front" className="w-12 h-12 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <span className="tcard-kicker">{t('tcard.bond')} {partner.rank}/3</span>
                  <strong>{partner.name} · {english ? ['First steps', 'Trust', 'Harmony', 'Best friends'][partner.rank] : partner.title}</strong>
                  <small>{t('tcard.together', { wins: partner.wins, count: partner.completed.length })}</small>
                </div>
              </div>
            )}
        </div>

        {tab === 'career' && (
          <div className="tcard-tab-body" role="tabpanel" aria-label={t('tcard.career')}>
            <div className="tcard-metrics tcard-metrics-4">
              <div><span>{t('tcard.quests')}</span><strong>{effectiveCareer.completedQuests}/110</strong></div>
              <div><span>{t('tcard.tower')}</span><strong>{t('tcard.floor', { floor: towerBestFloor })}</strong></div>
              <div><span>{t('tcard.record')}</span><strong>×{fishingBestChain}</strong></div>
              <div><span>{t('tcard.dex')}</span><strong>{masteredSpecies}</strong></div>
              <div><span>{t('tcard.mastery')}</span><strong>{effectiveCareer.masteryCount}/18</strong></div>
              <div><span>{t('tcard.region')}</span><strong>{effectiveCareer.completedRegions}/6</strong></div>
              <div><span>{t('tcard.eggs')}</span><strong>{eggsHatched}</strong></div>
              <div><span>{t('tcard.total')}</span><strong>{formatNumber(levelInfo.totalXp)}</strong></div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong><Shield size={14} /> {t('tcard.perks')}</strong>
                <small>{t('tcard.perksInfo')}</small>
              </div>
              <div className="tcard-perks-grid">
                {TRAINER_PERKS.map(perk => {
                  const unlocked = levelInfo.level >= perk.level
                  return (
                    <div key={perk.id} data-trainer-perk={perk.id} data-perk-unlocked={unlocked} className={`tcard-perk-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
                      <span className="tcard-perk-lv">{unlocked ? <Check size={12} /> : <Lock size={11} />} Lv.{perk.level}</span>
                      <div>
                        <strong>{label(perk)}</strong>
                        <small>{english ? TRAINER_DETAILS_EN[perk.id]?.[1] ?? perk.description : perk.description}</small>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong>{t('tcard.titles')}</strong>
                <small>{t('tcard.current')} · {label(activeTitleDef)}</small>
              </div>
              <div className="tcard-chip-grid">
                {TRAINER_TITLES.map(title => {
                  const unlocked = title.unlocked(effectiveCareer, levelInfo.level)
                  const selected = activeTitleDef.id === title.id
                  return (
                    <button
                      key={title.id}
                      type="button"
                      disabled={!unlocked}
                      data-title-option={title.id}
                      aria-pressed={selected}
                      onClick={() => onUpdateProfile?.({ selectedTitleId: title.id })}
                      className={`tcard-select-chip ${selected ? 'is-selected' : ''} ${unlocked ? '' : 'is-locked'}`}
                      title={requirement(title)}
                    >
                      {!unlocked && <Lock size={11} />}
                      <span>{label(title)}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong>{t('tcard.themes')}</strong>
                <small>{t('tcard.themeNote')}</small>
              </div>
              <div className="tcard-chip-grid">
                {TRAINER_CARD_THEMES.map(theme => {
                  const unlocked = theme.unlocked(effectiveCareer, levelInfo.level)
                  const selected = activeThemeDef.id === theme.id
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      disabled={!unlocked}
                      data-theme-option={theme.id}
                      aria-pressed={selected}
                      onClick={() => onUpdateProfile?.({ cardThemeId: theme.id })}
                      className={`tcard-select-chip ${selected ? 'is-selected' : ''} ${unlocked ? '' : 'is-locked'}`}
                      title={requirement(theme)}
                    >
                      <i className="tcard-theme-dot" style={{ background: theme.accent }} />
                      <span>{label(theme)}</span>
                      {!unlocked && <Lock size={11} />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'duel' && (
          <div className="tcard-tab-body" role="tabpanel" aria-label={t('tcard.duel')}>
            <div className="tcard-ghost-box">
              <div className="tcard-section-head">
                <strong><Swords size={14} /> {t('tcard.ghost')}</strong>
                <button type="button" className="tcard-copy-btn" onClick={handleCopyCode} data-copy-ghost>
                  {copied ? <><Check size={13} /> {t('tcard.copied')}</> : <><Copy size={13} /> {t('tcard.copy')}</>}
                </button>
              </div>
              <div className="tcard-ghost-row">
                <input
                  type="text"
                  value={ghostInput}
                  onChange={e => setGhostInput(e.target.value)}
                  placeholder={t('tcard.paste')}
                  data-ghost-input
                />
                <button type="button" className="tcard-duel-btn" onClick={handleChallengeGhost} disabled={!ghostInput.trim()} data-ghost-duel>
                  {t('tcard.challenge')}
                </button>
              </div>
              {ghostError && <p className="tcard-ghost-err">{ghostError}</p>}
            </div>

            <div className="tcard-ghost-box">
              <div className="tcard-section-head">
                <strong><Download size={14} /> {t('tcard.share')}</strong>
                <small>{label(activeThemeDef)} · Lv.{levelInfo.level}</small>
              </div>
              <p className="tcard-share-desc">
                {t('tcard.shareInfo')}
              </p>
              <button type="button" className="tcard-export tcard-export-wide" onClick={handleExportPng}>
                <Download size={15} /> {t('tcard.download')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
