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
import type { PokemonInstance } from '../types/battle'
import { WORLD_REGIONS } from '../data/worldMaps'
import { RegionBadge } from './AdventureArt'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import { decodeGhostTeam, encodeGhostTeam, formatPlaytime } from '../utils/trainerCard'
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

const NAME_ERR_TR: Record<TrainerNameError, string> = {
  empty: 'Eğitmen adı boş olamaz.',
  too_short: 'En az 3 karakter olmalı.',
  too_long: 'En fazla 16 karakter olabilir.',
  invalid_chars: 'Özel karakter ve boşluk kullanılamaz.',
  duplicate: 'Bu eğitmen adı zaten kullanılıyor. Farklı bir ad seç.',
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
      setNameError(NAME_ERR_TR[err])
      return
    }
    if (!isSameOwnName && onCheckTrainerName) {
      setSavingName(true)
      try {
        const available = await onCheckTrainerName(cleaned)
        if (!available) {
          setNameError(NAME_ERR_TR.duplicate)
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
      setGhostError('Geçersiz takım kodu! POKE-TEAM-... formatında olmalı.')
      return
    }
    setGhostError('')
    soundEngine.playEncounter()
    onStartGhostDuel(decoded.trainerName, decoded.team)
  }

  const handleExportPng = () => {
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

    ctx.strokeStyle = pal.border
    ctx.lineWidth = 7
    ctx.strokeRect(18, 18, 924, 524)
    ctx.lineWidth = 1.5
    ctx.globalAlpha = 0.45
    ctx.strokeRect(30, 30, 900, 500)
    ctx.globalAlpha = 1

    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(`POKÉBATTLE STADIUM · RESMİ EĞİTMEN KARTI · ${activeThemeDef.label.toUpperCase()}`, 50, 66)

    ctx.fillStyle = pal.title
    ctx.font = 'bold 40px sans-serif'
    ctx.fillText(trainerName, 50, 118)

    // Seviye rozeti
    ctx.fillStyle = pal.border
    ctx.beginPath()
    ctx.roundRect(745, 78, 165, 48, 14)
    ctx.fill()
    ctx.fillStyle = pal.bgBottom
    ctx.font = 'bold 24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`EĞİTMEN Lv.${levelInfo.level}`, 827, 111)
    ctx.textAlign = 'left'

    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 18px sans-serif'
    ctx.fillText(`Unvan: ${activeTitleDef.label}`, 50, 150)

    ctx.fillStyle = pal.text
    ctx.font = '18px sans-serif'
    ctx.fillText(`Rozet: ${badges.length}/${WORLD_REGIONS.length}   ·   Zafer: ${effectiveCareer.totalWins}   ·   En İyi Seri: ${profile?.bestWinStreak ?? 0}   ·   Süre: ${formatPlaytime(playtimeMs)}`, 50, 198)
    ctx.fillText(`Görev: ${effectiveCareer.completedQuests}   ·   Pokédex: ${effectiveCareer.pokedexCaughtCount}   ·   Shiny: ${shinyCount}   ·   Kule: ${towerBestFloor}. Kat`, 50, 232)
    ctx.fillText(`Balık Rekoru: ×${fishingBestChain}   ·   Yumurta: ${eggsHatched}   ·   Altın Dex: ${masteredSpecies}`, 50, 266)

    // Rozet daireleri
    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText('SALON ROZETLERİ', 50, 314)
    WORLD_REGIONS.forEach((reg, idx) => {
      const earned = badges.includes(reg.badgeId)
      const cx = 74 + idx * 72
      const cy = 352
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

    // Aktif takım (4 üye)
    ctx.fillStyle = pal.kicker
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(`AKTİF TAKIM (${Math.min(4, party.length)}/4)`, 50, 412)
    party.slice(0, 4).forEach((mon, idx) => {
      const x = 50 + idx * 218
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      ctx.beginPath()
      ctx.roundRect(x, 426, 204, 62, 12)
      ctx.fill()
      ctx.strokeStyle = pal.border
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = pal.title
      ctx.font = 'bold 17px sans-serif'
      ctx.fillText(`${mon.shiny ? '✦ ' : ''}${mon.name}`, x + 14, 454)
      ctx.fillStyle = pal.muted
      ctx.font = '14px sans-serif'
      ctx.fillText(`Lv.${mon.level}`, x + 14, 476)
    })

    ctx.fillStyle = pal.muted
    ctx.font = '13px monospace'
    ctx.fillText(`Kod: ${teamCode.slice(0, 62)}${teamCode.length > 62 ? '...' : ''}`, 50, 518)

    const link = document.createElement('a')
    link.download = `egitmen-karti-${trainerName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'trainer'}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    soundEngine.playCatch()
  }

  return (
    <div className="tcard-backdrop" role="dialog" aria-modal="true" aria-labelledby="tcard-title" data-trainer-card-modal>
      <div className={`tcard-shell tcard-theme-${activeThemeDef.id}`} data-card-theme={activeThemeDef.id}>
        <div className="tcard-head">
          <div className="tcard-id">
            <button
              type="button"
              className="tcard-avatar-btn"
              onClick={onOpenAvatarPicker}
              disabled={!onOpenAvatarPicker}
              title={onOpenAvatarPicker ? 'Avatarı değiştir' : trainerName}
              aria-label="Avatarı değiştir"
            >
              <TrainerAvatar role="player" regionId={regionId} speciesId={avatarSpeciesId} className="w-12 h-12 shrink-0" />
            </button>
            <div className="tcard-id-meta">
              <div className="tcard-kicker-row">
                <span className="tcard-kicker">RESMİ EĞİTMEN KARTI</span>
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
                      aria-label="Yeni eğitmen adı"
                      data-tcard-name-input
                      autoFocus
                    />
                    <button type="submit" disabled={savingName} data-tcard-save-name aria-label="Adı kaydet"><Check size={14} /></button>
                    <button type="button" disabled={savingName} onClick={() => { setEditingName(false); setDraftName(trainerName); setNameError('') }} aria-label="Vazgeç"><X size={14} /></button>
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
                      title="Adı düzenle"
                      aria-label="Adı düzenle"
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>
              )}
              <span className="tcard-title-badge" data-trainer-title-badge>{activeTitleDef.label}</span>
            </div>
          </div>
          <div className="tcard-head-actions">
            <button type="button" className="tcard-export" onClick={handleExportPng} data-tcard-export>
              <Download size={14} /> PNG
            </button>
            <button type="button" className="tcard-close" onClick={onClose} aria-label="Kapat">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="tcard-xp-strip">
          <div className="tcard-xp-row">
            <span>Eğitmen Seviyesi · <b>{levelInfo.level}/{MAX_TRAINER_LEVEL}</b></span>
            <span>{levelInfo.isMax ? 'MAKSİMUM' : `${levelInfo.currentXp} / ${levelInfo.nextLevelXp} XP`}</span>
          </div>
          <div className="tcard-xp-bar">
            <i style={{ width: `${levelInfo.progressPct}%` }} />
          </div>
        </div>

        <div className="tcard-tabs" role="tablist" aria-label="Eğitmen kartı sekmeleri">
          <button type="button" role="tab" data-tcard-tab="overview" aria-selected={tab === 'overview'} onClick={() => setTab('overview')}>
            <User size={14} /> Genel Bakış
          </button>
          <button type="button" role="tab" data-tcard-tab="career" aria-selected={tab === 'career'} onClick={() => setTab('career')}>
            <Trophy size={14} /> Kariyer &amp; Pasifler
          </button>
          <button type="button" role="tab" data-tcard-tab="duel" aria-selected={tab === 'duel'} onClick={() => setTab('duel')}>
            <Swords size={14} /> Düello &amp; Paylaşım
          </button>
        </div>

        {tab === 'overview' && (
          <div className="tcard-tab-body" role="tabpanel" aria-label="Genel Bakış">
            <div className="tcard-metrics">
              <div><span>Rozetler</span><strong>{badges.length}/{WORLD_REGIONS.length}</strong></div>
              <div><span>Zafer</span><strong>{effectiveCareer.totalWins}</strong></div>
              <div><span>En İyi Seri</span><strong>{profile?.bestWinStreak ?? 0}</strong></div>
              <div><span>Pokédex</span><strong>{effectiveCareer.pokedexCaughtCount}</strong></div>
              <div><span>✦ Shiny</span><strong>{shinyCount}</strong></div>
              <div><span>Oyun Süresi</span><strong>{formatPlaytime(playtimeMs)}</strong></div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong><Award size={14} /> Salon Rozetleri</strong>
                <small>{allEarnedPolished ? '✨ Tüm rozetler pırıl pırıl!' : 'Kazandığın rozetlere tıklayarak parlat (kalıcı)'}</small>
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
                      title={earned ? `${reg.badgeName} · Parlatmak için tıkla (${shine}/3)` : `${reg.badgeName} (Henüz kazanılmadı)`}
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
                <strong>Aktif Takım ({Math.min(4, party.length)}/4)</strong>
                <small>Yumurta Çatlatma: {eggsHatched}</small>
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
                <PokemonSprite speciesId={partner.form} name={partner.name} side="front" className="w-12 h-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="tcard-kicker">CAN DOSTU · BAĞ {partner.rank}/3</span>
                  <strong>{partner.name} · {partner.title}</strong>
                  <small>{partner.wins} ortak zafer · {partner.completed.length}/6 yoldaş görevi</small>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'career' && (
          <div className="tcard-tab-body" role="tabpanel" aria-label="Kariyer ve Pasifler">
            <div className="tcard-metrics tcard-metrics-4">
              <div><span>Görev</span><strong>{effectiveCareer.completedQuests}/110</strong></div>
              <div><span>Apex Kulesi</span><strong>{towerBestFloor}. Kat</strong></div>
              <div><span>Balık Rekoru</span><strong>×{fishingBestChain}</strong></div>
              <div><span>Altın Dex</span><strong>{masteredSpecies}</strong></div>
              <div><span>Ustalık</span><strong>{effectiveCareer.masteryCount}/18</strong></div>
              <div><span>%100 Bölge</span><strong>{effectiveCareer.completedRegions}/6</strong></div>
              <div><span>Yumurta</span><strong>{eggsHatched}</strong></div>
              <div><span>Toplam XP</span><strong>{levelInfo.totalXp.toLocaleString('tr-TR')}</strong></div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong><Shield size={14} /> Eğitmen Lisansı Pasifleri</strong>
                <small>Savaş hasarını değiştirmez; ekonomi ve keşfi güçlendirir</small>
              </div>
              <div className="tcard-perks-grid">
                {TRAINER_PERKS.map(perk => {
                  const unlocked = levelInfo.level >= perk.level
                  return (
                    <div key={perk.id} data-trainer-perk={perk.id} data-perk-unlocked={unlocked} className={`tcard-perk-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
                      <span className="tcard-perk-lv">{unlocked ? <Check size={12} /> : <Lock size={11} />} Lv.{perk.level}</span>
                      <div>
                        <strong>{perk.label}</strong>
                        <small>{perk.description}</small>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong>Unvan Seçimi</strong>
                <small>Aktif: {activeTitleDef.label}</small>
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
                      title={title.requirement}
                    >
                      {!unlocked && <Lock size={11} />}
                      <span>{title.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="tcard-section">
              <div className="tcard-section-head">
                <strong>Kart Teması</strong>
                <small>PNG çıktısına da yansır</small>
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
                      title={theme.requirement}
                    >
                      <i className="tcard-theme-dot" style={{ background: theme.accent }} />
                      <span>{theme.label}</span>
                      {!unlocked && <Lock size={11} />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'duel' && (
          <div className="tcard-tab-body" role="tabpanel" aria-label="Düello ve Paylaşım">
            <div className="tcard-ghost-box">
              <div className="tcard-section-head">
                <strong><Swords size={14} /> Hayalet Takım Düellosu (Arkadaş Kodu)</strong>
                <button type="button" className="tcard-copy-btn" onClick={handleCopyCode} data-copy-ghost>
                  {copied ? <><Check size={13} /> Kopyalandı</> : <><Copy size={13} /> Takım Kodumu Kopyala</>}
                </button>
              </div>
              <div className="tcard-ghost-row">
                <input
                  type="text"
                  value={ghostInput}
                  onChange={e => setGhostInput(e.target.value)}
                  placeholder="Arkadaşının POKE-TEAM-... kodunu yapıştır"
                  data-ghost-input
                />
                <button type="button" className="tcard-duel-btn" onClick={handleChallengeGhost} disabled={!ghostInput.trim()} data-ghost-duel>
                  Düello Yap!
                </button>
              </div>
              {ghostError && <p className="tcard-ghost-err">{ghostError}</p>}
            </div>

            <div className="tcard-ghost-box">
              <div className="tcard-section-head">
                <strong><Download size={14} /> Kartı PNG Olarak Paylaş</strong>
                <small>Tema: {activeThemeDef.label} · Lv.{levelInfo.level}</small>
              </div>
              <p className="tcard-share-desc">
                Seçili kart teman, Eğitmen Seviyen, unvanın, salon rozetlerin, kariyer istatistiklerin ve aktif takımın (4/4) tek bir yüksek çözünürlüklü PNG kartta indirilir.
              </p>
              <button type="button" className="tcard-export tcard-export-wide" onClick={handleExportPng}>
                <Download size={15} /> Eğitmen Kartını PNG İndir
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
