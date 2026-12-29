import { useEventRates } from '../services/useLiveBulletin'
import React, { useEffect, useMemo, useState } from 'react'
import { reviewReasonKey } from '../i18n/cloudReview'
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Eye,
  EyeOff,
  History,
  Info,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  Moon,
  Pin,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import type { ThemeMode } from '../types/battle'
import type { AppLanguage, UserProfile } from '../services/authService'
import { SAVE_SLOTS, type CloudSaveSlot, type CloudSaveSummary, type SaveSlotNumber } from '../services/cloudSave'
import { getRememberMe, isCloudConfigured } from '../services/supabaseClient'
import {
  announcementCategoryLabel,
  announcementScopeLabel,
  eventLabel, localizedNotice,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type GameAnnouncement,
} from '../services/liveOps'
import {
  CHANGELOG_ENTRIES as originals,
  LATEST_VISIBLE_UPDATES,
  type ChangelogCategory,
  type ChangelogEntry,
} from '../data/changelog'
import { bundledNotes, englishNotes, fetchNotes } from '../services/releaseNotes'
import { WORLD_REGIONS } from '../data/worldMaps'
import { PokemonSprite } from './PokemonSprite'
import { useI18n } from '../i18n'
import { APP_VERSION } from '../utils/appVersion'
import { AssetUpdaterCard } from './AssetUpdaterCard'
import { AnnouncementText } from './AnnouncementText'
import { BadgeIcon } from './BadgeIcon'
import { BoostArrowIcon } from './BoostBadge'
import { EventIcon } from './EventIcon'
import { ItemIcon } from './ItemIcon'
import { prefersReducedMotion } from '../utils/accessibility'
import './TitleScreen.css'

interface TitleScreenProps {
  themeMode: ThemeMode
  soundEnabled: boolean
  language: AppLanguage
  userEmail: string | null
  profile: UserProfile | null
  cloudSlots: CloudSaveSlot[]
  slotsLoading: boolean
  onRetrySlots?: () => void
  recoverySlot?: SaveSlotNumber
  activeSlot: SaveSlotNumber
  guestSummary: CloudSaveSummary | null
  announcements?: GameAnnouncement[]
  onToggleTheme: () => void
  onToggleSound: () => void
  onChangeLanguage: (lang: AppLanguage) => void
  onOpenAbout: () => void
  onSignIn: (email: string, password: string, remember: boolean) => Promise<string | null>
  onSignUp: (email: string, password: string, username: string, remember: boolean) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>
  onResetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>
  onSignOut: () => Promise<void>
  onPlayGuest: () => void | string
  onSelectCloudSlot: (slot: SaveSlotNumber, isEmpty: boolean) => Promise<string | null>
  onDeleteCloudSlot: (slot: SaveSlotNumber) => Promise<void>
  onImportBackupJson: (text: string) => string | null
  isAdmin?: boolean
  onOpenAdmin?: () => void
}

function regionName(regionId: string): string {
  return WORLD_REGIONS.find((r) => r.id === regionId)?.name ?? regionId
}

const MASCOTS = [
  { speciesId: 'pikachu', name: 'Pikachu', accent: '#eab308' },
  { speciesId: 'charmander', name: 'Charmander', accent: '#f97316' },
  { speciesId: 'squirtle', name: 'Squirtle', accent: '#38bdf8' },
  { speciesId: 'bulbasaur', name: 'Bulbasaur', accent: '#22c55e' },
] as const

const CHANGELOG_CAT_LABEL: Record<ChangelogCategory, [string, string]> = {
  feature: ['Yeni Özellik', 'Feature'],
  world: ['Dünya & Harita', 'World'],
  combat: ['Savaş & Çağrı', 'Combat'],
  fix: ['İyileştirme', 'Fix'],
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  themeMode,
  soundEnabled,
  language,
  userEmail,
  profile,
  cloudSlots,
  slotsLoading,
  onRetrySlots,
  recoverySlot,
  activeSlot,
  guestSummary,
  announcements = [],
  onToggleTheme,
  onToggleSound,
  onChangeLanguage,
  onOpenAbout,
  onSignIn,
  onSignUp,
  onResetPassword,
  onSignOut,
  onPlayGuest,
  onSelectCloudSlot,
  onDeleteCloudSlot,
  onImportBackupJson,
  isAdmin = false,
  onOpenAdmin,
}) => {
  const { t, formatPlaytime } = useI18n()
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [remember, setRemember] = useState(() => getRememberMe())
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotNumber | null>(null)
  const [busySlot, setBusySlot] = useState<SaveSlotNumber | null>(null)
  const [slotError, setSlotError] = useState<string | null>(null)
  const [activeMascotIdx, setActiveMascotIdx] = useState(0)
  const [bulletinPulse, setBulletinPulse] = useState(false)
  const [featuredIdx, setFeaturedIdx] = useState(0)
  const [featuredPaused, setFeaturedPaused] = useState(false)

  const { offset, shiny, gold } = useEventRates()
  const [nowMs, setNowMs] = useState(0)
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
    return announcements.filter((a) => {
      if (!a.showOnTitle) return false
      const phase = getAnnouncementPhase(a, nowMs)
      if (phase === 'expired') return false
      if (phase === 'upcoming' && !a.previewBeforeStart) return false
      return true
    })
  }, [announcements, nowMs])

  // Bulletin tabs: announcements vs updates
  const [chosenTab, setBulletinTab] = useState<'announcements' | 'updates'>()
  const bulletinTab = chosenTab ?? (visibleAnnouncements.length ? 'announcements' : 'updates')

  const [notes,setNotes] = useState(bundledNotes)
  useEffect(() => {
    if (language !== 'en') return
    let alive = true
    void fetchNotes().then(rows => { if (alive) setNotes(rows) }).catch(() => {})
    return () => { alive = false }
  }, [language])
  const CHANGELOG_ENTRIES = useMemo(() => language === 'en' ? englishNotes(notes) : originals, [language,notes])
  // Updates: show ONLY latest 5 initially, plus full version selector & archive modal
  const latestFiveUpdates = useMemo(
    () => CHANGELOG_ENTRIES.slice(0, LATEST_VISIBLE_UPDATES),
    [CHANGELOG_ENTRIES],
  )
  const [selectedVersion, setSelectedVersion] = useState<string>('')
  const [expandedVersion, setExpandedVersion] = useState<string>('')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [archiveQuery, setArchiveQuery] = useState('')
  const [archiveCat, setArchiveCat] = useState<ChangelogCategory | 'all'>('all')
  const [archiveSelected, setArchiveSelected] = useState<string>(CHANGELOG_ENTRIES[0]?.version ?? APP_VERSION)

  const pinnedOldEntry: ChangelogEntry | null = useMemo(() => {
    if (!selectedVersion) return null
    return CHANGELOG_ENTRIES.find(e => e.version === selectedVersion) ?? null
  }, [selectedVersion, CHANGELOG_ENTRIES])

  const filteredArchive = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase()
    return CHANGELOG_ENTRIES.filter((entry) => {
      if (archiveCat !== 'all' && entry.category !== archiveCat) return false
      if (!q) return true
      return (
        entry.version.toLowerCase().includes(q)
        || entry.title.toLowerCase().includes(q)
        || entry.summary.toLowerCase().includes(q)
        || entry.highlights.some((h) => h.toLowerCase().includes(q))
      )
    })
  }, [archiveQuery, archiveCat, CHANGELOG_ENTRIES])

  const activeArchiveEntry = useMemo(
    () => CHANGELOG_ENTRIES.find(e => e.version === archiveSelected) ?? filteredArchive[0] ?? CHANGELOG_ENTRIES[0],
    [archiveSelected, filteredArchive, CHANGELOG_ENTRIES],
  )

  useEffect(() => {
    if (!archiveOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setArchiveOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [archiveOpen])

  const handleSlotAction = async (slot: SaveSlotNumber, isEmpty: boolean) => {
    if (busySlot !== null) return
    setSlotError(null)
    setConfirmDelete(null)
    setBusySlot(slot)
    try {
      const err = await onSelectCloudSlot(slot, isEmpty)
      if (err) setSlotError(err)
    } catch {
      setSlotError(t('title.slotLoadError'))
    } finally {
      setBusySlot(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setFeedback(null)
    setBusy(true)
    try {
      if (authTab === 'login') {
        const err = await onSignIn(email, password, remember)
        if (err) setFeedback({ kind: 'error', text: err })
      } else {
        const res = await onSignUp(email, password, username, remember)
        if (res.error) setFeedback({ kind: 'error', text: res.error })
        else if (res.needsEmailConfirmation) {
          setFeedback({
            kind: 'info',
            text: t('auth.confirmEmailSent'),
          })
          setAuthTab('login')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const handleReset = async () => {
    if (!email.trim()) {
      setFeedback({ kind: 'error', text: t('auth.resetNeedEmail') })
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      const res = await onResetPassword(email)
      if (res.ok) setFeedback({ kind: 'info', text: t('auth.resetSent') })
      else setFeedback({ kind: 'error', text: res.error ?? t('auth.resetFailed') })
    } finally {
      setBusy(false)
    }
  }

  const activeMascot = MASCOTS[activeMascotIdx] ?? MASCOTS[0]

  // Aktif Altın / Shiny etkinliklerini gerçek süreleriyle ayır; yoksa normal duyurulara düş.
  const featuredItems = useMemo(() => {
    const activeByKind = new Map<'gold' | 'shiny', GameAnnouncement>()
    for (const ann of visibleAnnouncements) {
      if (ann.eventKind !== 'gold' && ann.eventKind !== 'shiny') continue
      if ((ann.multiplier ?? 1) <= 1) continue
      if (getAnnouncementPhase(ann, nowMs) !== 'active') continue
      const prev = activeByKind.get(ann.eventKind)
      if (!prev || (ann.multiplier ?? 1) > (prev.multiplier ?? 1)) {
        activeByKind.set(ann.eventKind, ann)
      }
    }
    const boosted = (['gold', 'shiny'] as const)
      .map((kind) => activeByKind.get(kind))
      .filter((item): item is GameAnnouncement => Boolean(item))
    boosted.push(...visibleAnnouncements.filter(a => ['species', 'rarity', 'wild_species', 'wild_rarity', 'exp'].includes(a.eventKind ?? '') && getAnnouncementPhase(a, nowMs) === 'active'))
    if (boosted.length > 0) return boosted
    return visibleAnnouncements.slice(0, 3)
  }, [visibleAnnouncements, nowMs])

  useEffect(() => {
    setFeaturedIdx((prev) => (featuredItems.length > 0 ? prev % featuredItems.length : 0))
  }, [featuredItems.length])

  useEffect(() => {
    if (featuredItems.length <= 1 || featuredPaused || prefersReducedMotion()) return
    const timer = window.setInterval(() => {
      setFeaturedIdx((prev) => (prev + 1) % featuredItems.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [featuredItems.length, featuredPaused])

  const safeFeaturedIdx = featuredItems.length > 0 ? featuredIdx % featuredItems.length : 0
  const activeFeatured = featuredItems[safeFeaturedIdx] ?? null
  const activeFeaturedTiming = activeFeatured ? formatAnnouncementTimingLabel(activeFeatured, nowMs, language) : null
  const activeFeaturedTitle = activeFeatured
    ? localizedNotice(activeFeatured, language).title
    : ''
  const activeFeaturedBadge = activeFeatured
    ? eventLabel(activeFeatured.eventKind, activeFeatured.multiplier, language, activeFeatured.targets)
    : ''
  const activeFeaturedIsBoost = Boolean(
    activeFeatured
    && activeFeatured.eventKind && activeFeatured.eventKind !== 'none'
    && (activeFeatured.multiplier ?? 1) > 1
    && activeFeaturedTiming?.phase === 'active',
  )
  const extraAnnouncementsCount = Math.max(0, visibleAnnouncements.length - featuredItems.length)

  const jumpToAnnouncements = () => {
    setBulletinTab('announcements')
    setBulletinPulse(true)
    window.setTimeout(() => setBulletinPulse(false), 1400)
    const tab = document.querySelector<HTMLButtonElement>('[data-title-bulletin-tab="announcements"]')
    tab?.focus({ preventScroll: true })
    tab?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="title-screen" data-title-screen>
      <header className="title-topbar">
        <div className="title-brand-mini">
          <ItemIcon item="pokeball" className="title-ball" />
          <span className="title-brand-name">PokéBattle Stadium</span>
          <span className="title-version-pill">{APP_VERSION}</span>
        </div>

        <div className="title-top-actions">
          <div
            className="title-lang-switch"
            role="group"
            aria-label={t('common.language')}
          >
            {(['tr', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                data-lang-btn={code}
                aria-pressed={language === code}
                onClick={() => onChangeLanguage(code)}
                className={`title-lang-btn ${language === code ? 'is-active' : ''}`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <button type="button" className="title-chip-btn" data-home-theme onClick={onToggleTheme} aria-label={t('title.toggleTheme')}>
            {themeMode === 'pastel' ? <><Moon size={14} /> <span>Cyber</span></> : <><Sun size={14} /> <span>Pastel</span></>}
          </button>

          <button type="button" className="title-chip-btn" onClick={onToggleSound} aria-label={t('title.toggleSound')} aria-pressed={soundEnabled}>
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>

          <button type="button" className="title-chip-btn" onClick={onOpenAbout} aria-label={t('title.about')} data-open-about>
            <Info size={14} /> <span>{t('title.about')}</span>
          </button>

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              className="title-chip-btn title-chip-btn--admin"
              data-open-admin
              onClick={onOpenAdmin}
              title="Yönetim paneli" aria-label={language === 'en' ? 'Admin panel' : 'Yönetim paneli'}
            >
              <ShieldCheck size={14} />
              <span>Admin</span>
            </button>
          )}

          {userEmail && (
            <button
              type="button"
              className="title-chip-btn"
              data-title-signout aria-label={t('title.signOut')}
              onClick={() => { void onSignOut() }}
            >
              <LogOut size={14} /> <span>{t('title.signOut')}</span>
            </button>
          )}
        </div>
      </header>

      <main className="title-body">
        <section className="title-hero-card" aria-label={language === 'en' ? 'Adventure' : 'Macera'}>
          <div className="title-illustration">
            <div className="title-copy">
              <span className="title-emblem"><Compass size={16} /> {t('title.emblem')}</span>
              <h1>{userEmail || guestSummary
                ? language === 'en' ? 'Welcome back!' : 'Tekrar hoş geldin!'
                : language === 'en' ? 'Start your adventure' : 'Maceraya başla'}</h1>
              <p>{language === 'en' ? 'Choose your first partner, explore six regions and collect gym badges.' :
                'İlk partnerini seç, altı bölgeyi keşfet ve salon rozetlerini topla.'}</p>
              {activeFeatured && activeFeaturedTiming && (
                <div
                  className="title-event-dock"
                  data-title-event-dock
                  data-event-kind={activeFeaturedIsBoost ? activeFeatured.eventKind : 'notice'}
                  onMouseEnter={() => setFeaturedPaused(true)}
                  onMouseLeave={() => setFeaturedPaused(false)}
                  onFocusCapture={() => setFeaturedPaused(true)}
                  onBlurCapture={() => setFeaturedPaused(false)}
                >
                  <button
                    type="button"
                    className="title-news-link"
                    data-title-news-cta
                    data-active-event-id={activeFeatured.id}
                    onClick={jumpToAnnouncements}
                  >
                    <span className="title-news-icon" aria-hidden="true">
                      {activeFeaturedIsBoost && activeFeatured.eventKind && activeFeatured.eventKind !== 'none' ? (
                        <EventIcon kind={activeFeatured.eventKind} className="title-news-art" />
                      ) : (
                        <Megaphone size={17} />
                      )}
                    </span>
                    <span className="title-news-link-main" key={activeFeatured.id}>
                      <span className="title-news-headline">
                        <strong>{activeFeaturedBadge || activeFeaturedTitle || t('title.announcementsTab')}</strong>
                        {activeFeaturedIsBoost && (
                          <span className={`title-boost-tag title-boost-tag--${activeFeatured.eventKind}`}>
                            <BoostArrowIcon size={12} />
                            <span>{language === 'en' ? 'Boosted' : 'Bonus'}</span>
                          </span>
                        )}
                      </span>
                      <span className="title-news-link-meta" data-event-countdown={activeFeatured.id}>
                        <Clock size={12} /> {activeFeaturedTiming.label}
                        {!activeFeaturedIsBoost && activeFeaturedTitle && activeFeaturedBadge && activeFeaturedTitle !== activeFeaturedBadge && (
                          <> · {activeFeaturedTitle}</>
                        )}
                        {extraAnnouncementsCount > 0 && (
                          <> · {t('title.moreAnnouncements', { count: extraAnnouncementsCount })}</>
                        )}
                      </span>
                    </span>
                    <span className="title-news-link-cta">
                      {t('title.viewDetails')} <ChevronDown size={15} />
                    </span>
                  </button>

                  {featuredItems.length > 1 && (
                    <div
                      className="title-event-switcher"
                      role="group"
                      aria-label={language === 'en' ? 'Active events' : 'Aktif etkinlikler'}
                    >
                      {featuredItems.map((item, idx) => {
                        const itemTiming = formatAnnouncementTimingLabel(item, nowMs, language)
                        const isSelected = idx === safeFeaturedIdx
                        const isKind = item.eventKind && item.eventKind !== 'none'
                        const shortLabel = isKind
                          ? eventLabel(item.eventKind, item.multiplier, language, item.targets)
                          : ((localizedNotice(item, language).title) || t('title.announcementsTab'))
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={isSelected}
                            data-event-pill={item.eventKind ?? 'notice'}
                            data-event-pill-id={item.id}
                            className={`title-event-pill ${isSelected ? 'is-active' : ''}`}
                            onClick={() => setFeaturedIdx(idx)}
                          >
                            {isKind && <EventIcon kind={item.eventKind} className="title-event-pill-art" />}
                            <span>{shortLabel}</span>
                            <small>{itemTiming.label}</small>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="title-star" key={activeMascot.speciesId} aria-hidden="true">
              <PokemonSprite speciesId={activeMascot.speciesId} name={activeMascot.name} side="front" still className="title-star-art" />
            </div>
          </div>
          <div className="title-showcase-row">
            <div className="title-mascot-caption">
              <span>{language === 'en' ? 'In the spotlight' : 'Sahnede'}</span>
              <strong aria-live="polite">{activeMascot.name}</strong>
            </div>
            <div className="title-showcase" role="group" aria-label={language === 'en' ? 'Preview Pokémon' : 'Pokémon önizlemesi'}>
              {MASCOTS.map((m, idx) =>
                <button key={m.speciesId} type="button" aria-label={m.name} aria-pressed={idx === activeMascotIdx}
                  onClick={() => setActiveMascotIdx(idx)} className="title-mascot-card"
                  style={{ '--mascot-accent': m.accent } as React.CSSProperties}>
                  <PokemonSprite speciesId={m.speciesId} name={m.name} side="front" still className="h-full w-full" />
                </button>)}
            </div>
          </div>
        </section>
        <section className="title-features" aria-label={language === 'en' ? 'Game features' : 'Oyun özellikleri'}>
          <details className="title-feature-card">
            <summary className="title-feature-summary">
              <ItemIcon item="ultraball" className="title-feature-art" />
              <span className="title-feature-copy">
                <h2>{language === 'en' ? 'Complete your Pokédex' : 'Pokédex’i tamamla'}</h2>
                <span className="title-feature-cue">{language === 'en' ? 'Wild & Shiny hunts' : 'Vahşi & Shiny avı'}</span>
              </span>
              <ChevronDown size={15} className="title-feature-chevron" aria-hidden="true" />
            </summary>
            <p className="title-feature-detail">
              {language === 'en'
                ? 'Catch wild Pokémon and look for rare Shiny forms.'
                : 'Vahşi Pokémonları yakala, nadir Shiny türlerinin izini sür.'}
            </p>
          </details>
          <details className="title-feature-card">
            <summary className="title-feature-summary">
              <BadgeIcon badgeId="meadow-badge" className="title-feature-art" />
              <span className="title-feature-copy">
                <h2>{language === 'en' ? 'Earn six badges' : 'Altı rozet kazan'}</h2>
                <span className="title-feature-cue">{language === 'en' ? '6 gym leaders' : '6 salon lideri'}</span>
              </span>
              <ChevronDown size={15} className="title-feature-chevron" aria-hidden="true" />
            </summary>
            <p className="title-feature-detail">
              {language === 'en'
                ? 'Challenge each gym leader with your own team.'
                : 'Takımını kur ve her bölgenin salon liderine meydan oku.'}
            </p>
          </details>
          <details className="title-feature-card">
            <summary className="title-feature-summary">
              <ItemIcon item="summonOrb" className="title-feature-art" />
              <span className="title-feature-copy">
                <h2>{language === 'en' ? 'Summon Pokémon' : 'Pokémon çağır'}</h2>
                <span className="title-feature-cue">{language === 'en' ? 'Summon orbs' : 'Çağırma küreleri'}</span>
              </span>
              <ChevronDown size={15} className="title-feature-chevron" aria-hidden="true" />
            </summary>
            <p className="title-feature-detail">
              {language === 'en'
                ? 'Collect summon orbs and add new partners to your team.'
                : 'Çağırma küreleri topla ve takımına yeni ortaklar kat.'}
            </p>
          </details>
        </section>

        <section className="title-auth-col" aria-label={userEmail ? 'Bulut Kayıt Slotları' : 'Hesap Girişi'}>
          <div className="title-panel">
            <AssetUpdaterCard />

            {userEmail ? (
              <div>
                <div className="title-account-head">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold">
                      <Cloud size={16} className="shrink-0 text-[var(--accent)]" />
                      <span className="truncate">@{profile?.username ?? userEmail.split('@')[0]}</span>
                    </div>
                    <div className="truncate text-xs font-medium text-[var(--muted)]">{userEmail}</div>
                  </div>
                </div>

                <div data-ranked-shield className="title-ranked-banner">
                  <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{t('title.rankedShield')}</span>
                </div>

                <div className="title-slot-list">
                  {slotError && (
                    <p
                      role="alert"
                      data-slot-error
                      className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-extrabold text-[var(--danger)]"
                    >
                      {slotError}
                    </p>
                  )}
                  {slotsLoading ? (
                    <p className="py-6 text-center text-xs font-bold text-[var(--muted)]">{t('title.loadingSlots')}</p>
                  ) : onRetrySlots ? (
                    <div role="alert" className="py-6 text-center text-sm font-bold">
                      <p>{t('title.slotLoadError')}</p>
                      <button type="button" className="mt-2 underline" onClick={onRetrySlots}>{t('updater.retry')}</button>
                    </div>
                  ) : (
                    SAVE_SLOTS.map((slotNum) => {
                      const entry = cloudSlots.find((s) => s.slot === slotNum)
                      return (
                        <div key={slotNum} className="title-slot-card" data-slot-card={slotNum} data-active={activeSlot === slotNum}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--accent)]">
                              {t('title.slotLabel', { slot: slotNum })}
                              {entry?.isFlagged && (
                                <span
                                  data-slot-flagged
                                  className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--danger)]"
                                >
                                  <AlertTriangle size={11} />
                                  {t('title.slotFlagged', { code: entry.flagReason ?? 'flagged' })}
                                </span>
                              )}
                            </span>
                            {entry && (
                              <span className="text-[10px] font-bold text-[var(--muted)]">
                                {new Date(entry.updatedAt).toLocaleString(language === 'en' ? 'en-US' : 'tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
                              </span>
                            )}
                          </div>

                          {entry ? (
                            <>
                              {entry.isFlagged && (
                                <p role="alert" className="mt-1 rounded-lg bg-[var(--danger-soft)] px-2 py-1.5 text-xs font-bold text-[var(--danger)]">
                                  {t(reviewReasonKey(entry.flagReason))} {t('cloud.reviewNote')}
                                </p>
                              )}
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-extrabold">
                                    {entry.summary.trainerName} · {t('common.level', { level: entry.summary.trainerLevel })}
                                  </div>
                                  <div className="text-[11px] font-semibold text-[var(--muted)]">
                                    {t('title.badgeSummary', {
                                      badges: entry.summary.badgesCount,
                                      region: regionName(entry.summary.regionId),
                                      time: formatPlaytime(entry.summary.playtimeMs),
                                    })}
                                  </div>
                                </div>
                                <div className="title-slot-party shrink-0">
                                  {entry.summary.partySpecies.map((sp, i) => (
                                    <PokemonSprite key={`${sp}-${i}`} speciesId={sp} name={sp} side="icon" still className="h-8 w-8" />
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  className="title-primary-btn"
                                  disabled={busySlot !== null}
                                  onClick={() => { void handleSlotAction(slotNum, false) }}
                                >
                                  <Play size={15} /> {busySlot === slotNum ? t('title.slotLoading') : t('title.continue')}
                                </button>
                                {confirmDelete === slotNum ? (
                                  <button
                                    type="button"
                                    disabled={busySlot !== null}
                                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-rose-500 bg-rose-600 px-3 text-xs font-extrabold text-white disabled:opacity-60"
                                    onClick={async () => {
                                      if (busySlot !== null) return
                                      setConfirmDelete(null)
                                      setSlotError(null)
                                      setBusySlot(slotNum)
                                      try {
                                        await onDeleteCloudSlot(slotNum)
                                      } finally {
                                        setBusySlot(null)
                                      }
                                    }}
                                  >
                                    {t('common.confirmDelete')}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busySlot !== null}
                                    aria-label={t('title.slotAriaLabel', { slot: slotNum })}
                                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--rule)] bg-[var(--soft)] text-[var(--muted)] hover:text-rose-500 disabled:opacity-60"
                                    onClick={() => setConfirmDelete(slotNum)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                className="title-secondary-btn flex-1"
                                disabled={busySlot !== null}
                                onClick={() => { void handleSlotAction(slotNum, true) }}
                              >
                                {recoverySlot === slotNum ? <Cloud size={15} /> : <Plus size={15} />}
                                {busySlot === slotNum ? t('title.slotLoading') : t(recoverySlot === slotNum ? 'title.recoverSave' : 'title.newAdventure')}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div className="title-panel-intro">
                  <h2 className="title-panel-heading">
                    {authTab === 'login' ? t('title.welcomeBack') : t('title.createTrainer')}
                  </h2>
                  <p className="title-panel-desc">{t('title.authSubtitle')}</p>
                </div>

                {!isCloudConfigured && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] font-bold">
                    <CloudOff size={15} className="shrink-0 text-amber-500" />
                    <span>{t('title.cloudOffBanner')}</span>
                  </div>
                )}

                <div className="title-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'login'}
                    className="title-tab"
                    data-auth-tab="login"
                    onClick={() => { setAuthTab('login'); setFeedback(null) }}
                  >
                    <LogIn size={14} /> <span>{t('auth.loginTab')}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'register'}
                    className="title-tab"
                    data-auth-tab="register"
                    onClick={() => { setAuthTab('register'); setFeedback(null) }}
                  >
                    <UserPlus size={14} /> <span>{t('auth.registerTab')}</span>
                  </button>
                </div>

                <form onSubmit={handleSubmit}>
                  {authTab === 'register' && (
                    <label className="title-field">
                      <span>{t('auth.username')}</span>
                      <div className="title-input-wrap">
                        <User size={15} className="title-input-icon" />
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={24}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder={t('auth.usernamePlaceholder')}
                          className="title-input title-input--icon"
                          autoComplete="username"
                        />
                      </div>
                    </label>
                  )}

                  <label className="title-field">
                    <span>{t('auth.email')}</span>
                    <div className="title-input-wrap">
                      <Mail size={15} className="title-input-icon" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t('auth.emailPlaceholder')}
                        className="title-input title-input--icon"
                        autoComplete="email"
                      />
                    </div>
                  </label>

                  <label className="title-field">
                    <span>{t('auth.password')}</span>
                    <div className="title-input-wrap">
                      <Lock size={15} className="title-input-icon" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('auth.passwordPlaceholder')}
                        className="title-input title-input--icon title-input--pw"
                        autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                      />
                      <button
                        type="button"
                        className="title-pw-toggle"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? t('title.hidePassword') : t('title.showPassword')}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </label>

                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={remember}
                        data-remember-me
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <span>{t('auth.rememberMe')}</span>
                    </label>
                    {authTab === 'login' && isCloudConfigured && (
                      <button
                        type="button"
                        onClick={() => { void handleReset() }}
                        className="text-[var(--accent)] hover:underline"
                      >
                        {t('auth.forgotPassword')}
                      </button>
                    )}
                  </div>

                  {feedback && (
                    <p
                      role="alert"
                      className={`mb-2.5 rounded-xl px-3 py-2 text-xs font-bold ${
                        feedback.kind === 'error'
                          ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                          : 'bg-[var(--success-soft)] text-[var(--success)]'
                      }`}
                    >
                      {feedback.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="title-primary-btn"
                    disabled={busy || !isCloudConfigured}
                    data-auth-submit
                  >
                    {busy
                      ? t('common.processing')
                      : authTab === 'login'
                        ? <><LogIn size={16} /> {t('auth.loginSubmit')}</>
                        : <><UserPlus size={16} /> {t('auth.registerSubmit')}</>}
                  </button>
                </form>

                <div className="title-divider">
                  <span>{t('title.orContinueOffline')}</span>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    data-play-guest
                    onClick={() => {
                      const error = onPlayGuest()
                      if (error) setFeedback({ kind: 'error', text: error })
                    }}
                    className="title-secondary-btn title-guest-btn"
                  >
                    <span className="title-guest-btn-main">
                      <Play size={15} />
                      <span>
                        {guestSummary
                          ? t('title.continueGuest', { name: guestSummary.trainerName, badges: guestSummary.badgesCount })
                          : t('title.playGuest')}
                      </span>
                    </span>
                    <span className="title-guest-pill" data-guest-badge>{t('title.guestLocalBadge')}</span>
                  </button>

                  <label className="title-secondary-btn cursor-pointer">
                    <Upload size={14} /> <span>{t('title.importBackup')}</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        if (!file) return
                        if (file.size > 2 * 1024 * 1024) {
                          setFeedback({ kind: 'error', text: t('title.fileTooBig') })
                          return
                        }
                        const err = onImportBackupJson(await file.text())
                        if (err) setFeedback({ kind: 'error', text: err })
                      }}
                    />
                  </label>

                  <div className="title-guest-callout" data-guest-notice>
                    <CloudOff size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <strong>{t('title.guestNoticeTitle')}</strong>
                      <p>{t('title.guestUnrankedHint')}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className={`title-bulletin-card ${bulletinPulse ? 'is-highlighted' : ''}`} data-title-bulletin>
          <div className="title-bulletin-head">
            <div className="title-bulletin-tabs" role="group" aria-label={language === 'en' ? 'News' : 'Haberler'}>
              <button
                type="button"
                aria-pressed={bulletinTab === 'announcements'}
                data-title-bulletin-tab="announcements"
                className={`title-bulletin-tab ${bulletinTab === 'announcements' ? 'is-active' : ''}`}
                onClick={() => setBulletinTab('announcements')}
              >
                <Megaphone size={14} />
                <span>{t('title.announcementsTab')}</span>
                {visibleAnnouncements.length > 0 && (
                  <span className="title-tab-badge">{visibleAnnouncements.length}</span>
                )}
              </button>
              <button
                type="button"
                aria-pressed={bulletinTab === 'updates'}
                data-title-bulletin-tab="updates"
                className={`title-bulletin-tab ${bulletinTab === 'updates' ? 'is-active' : ''}`}
                onClick={() => setBulletinTab('updates')}
              >
                <History size={14} />
                <span>{t('title.updatesTab')}</span>
                <span className="title-tab-badge title-tab-badge--muted">{APP_VERSION}</span>
              </button>
            </div>

            {bulletinTab === 'updates' && (
              <button
                type="button"
                data-changelog-archive-btn
                className="title-archive-trigger"
                onClick={() => {
                  setArchiveSelected(selectedVersion || CHANGELOG_ENTRIES[0].version)
                  setArchiveOpen(true)
                }}
              >
                <Archive size={13} />
                <span>{t('title.allVersionsBtn', { count: CHANGELOG_ENTRIES.length })}</span>
              </button>
            )}
          </div>

          {bulletinTab === 'announcements' ? (
            <div className="title-ann-list" data-title-announcements>
              {visibleAnnouncements.length === 0 ? (
                <div className="title-bulletin-empty">
                  <Megaphone size={22} className="opacity-60" />
                  <div>
                    <strong>{t('title.noAnnouncementsTitle')}</strong>
                    <p>{t('title.noAnnouncementsBody')}</p>
                  </div>
                </div>
              ) : (
                visibleAnnouncements.map((ann) => {
                  const timing = formatAnnouncementTimingLabel(ann, nowMs, language)
                  const { title: titleText, body: bodyText } = localizedNotice(ann, language)
                  return (
                    <article
                      key={ann.id}
                      data-title-announcement={ann.id}
                      data-severity={ann.severity}
                      data-phase={timing.phase}
                      data-event={ann.eventKind}
                      className={`title-ann-item title-ann-item--${ann.severity} ${timing.phase === 'upcoming' ? 'is-upcoming' : ''}`}
                    >
                      <div className="title-ann-icon" aria-hidden="true">
                        {ann.eventKind && ann.eventKind !== 'none'
                          ? <EventIcon kind={ann.eventKind} className="title-ann-art" />
                          : ann.severity === 'warning' || ann.severity === 'maintenance'
                          ? <AlertTriangle size={24} /> : <Megaphone size={24} />}
                      </div>
                      <div className="title-ann-meta">
                        <span className={`title-ann-cat title-ann-cat--${ann.severity}`}>
                          {eventLabel(ann.eventKind, ann.multiplier, language, ann.targets) || announcementCategoryLabel(ann.category, language)}
                        </span>
                        {ann.isPinned && (
                          <span className="title-ann-pin">
                            <Pin size={14} /> {t('title.pinnedLabel')}
                          </span>
                        )}
                        <span className={`title-ann-timer ${timing.phase === 'upcoming' ? 'is-upcoming' : ''}`}>
                          <Clock size={14} /> {timing.label}
                        </span>
                      </div>
                      <h3 className="title-ann-title">{titleText}</h3>
                      <p className="title-ann-scope" data-ann-scope>{announcementScopeLabel(ann, language)}</p>
                      <p className="title-ann-body"><AnnouncementText text={bodyText} /></p>
                      {timing.progress !== null && (
                        <div className="title-ann-progress" aria-hidden="true">
                          <div
                            className="title-ann-progress-bar"
                            style={{ width: `${Math.round(timing.progress * 100)}%` }}
                          />
                        </div>
                      )}
                    </article>
                  )
                })
              )}
            </div>
          ) : (
            <div className="title-updates-wrap" data-title-updates>
              {visibleAnnouncements.filter(a => a.category === 'update').map(a => {
                const content = localizedNotice(a,language)
                return <article key={a.id} className="title-ann-item title-ann-item--info" style={{ gridTemplateColumns: 'minmax(0,1fr)', gridTemplateRows:'auto auto' }}>
                  <h3 className="title-ann-title">{content.title}</h3>
                  <p className="title-ann-body"><AnnouncementText text={content.body}/></p>
                </article>
              })}
              {/* Version jump bar */}
              <div className="title-version-bar">
                <label className="title-version-jump">
                  <span>{t('title.jumpVersionLabel')}</span>
                  <select
                    data-changelog-select
                    value={selectedVersion}
                    onChange={(e) => {
                      const v = e.target.value
                      setSelectedVersion(v)
                      if (v) setExpandedVersion(v)
                    }}
                    className="title-version-select"
                  >
                    <option value="">
                      {t('title.latestFiveOption', { count: LATEST_VISIBLE_UPDATES })}
                    </option>
                    {CHANGELOG_ENTRIES.map((entry) => (
                      <option key={entry.version} value={entry.version}>
                        {entry.version} · {entry.date} — {entry.title.slice(0, 44)}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedVersion && (
                  <button
                    type="button"
                    className="title-version-reset"
                    onClick={() => {
                      setSelectedVersion('')
                      setExpandedVersion(CHANGELOG_ENTRIES[0].version)
                    }}
                  >
                    {t('title.backToLatestFive')}
                  </button>
                )}
              </div>

              {/* Single chosen older version card OR strictly first 5 updates */}
              {pinnedOldEntry ? (
                <div className="title-changelog-list">
                  <article
                    className="title-changelog-item is-open is-selected"
                    data-changelog-item={pinnedOldEntry.version}
                  >
                    <div className="title-changelog-top">
                      <span className="title-cl-ver">{pinnedOldEntry.version}</span>
                      <span className={`title-cl-cat title-cl-cat--${pinnedOldEntry.category}`}>
                        {CHANGELOG_CAT_LABEL[pinnedOldEntry.category][language === 'en' ? 1 : 0]}
                      </span>
                      <span className="title-cl-date">{pinnedOldEntry.date}</span>
                    </div>
                    <h4 className="title-cl-title">{pinnedOldEntry.title}</h4>
                    <p className="title-cl-summary">{pinnedOldEntry.summary}</p>
                    {pinnedOldEntry.highlights.length > 0 && (
                      <ul className="title-cl-bullets">
                        {pinnedOldEntry.highlights.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    )}
                  </article>
                </div>
              ) : (
                <div className="title-changelog-list" data-changelog-latest-list>
                  {latestFiveUpdates.map((entry) => {
                    const isOpen = expandedVersion === entry.version
                    return (
                      <article
                        key={entry.version}
                        className={`title-changelog-item ${isOpen ? 'is-open' : ''}`}
                        data-changelog-item={entry.version}
                      >
                        <button
                          type="button"
                          className="title-changelog-toggle"
                          aria-expanded={isOpen}
                          onClick={() => setExpandedVersion(isOpen ? '' : entry.version)}
                        >
                          <div className="title-changelog-row">
                            <span className="title-cl-ver">{entry.version}</span>
                            <span className="title-cl-title-inline">{entry.title}</span>
                          </div>
                          <div className="title-changelog-right">
                            <span className="title-cl-date">{entry.date}</span>
                            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </div>
                        </button>

                        {isOpen && (
                          <div className="title-changelog-detail">
                            <div className="mb-1.5 flex items-center gap-1.5">
                              <span className={`title-cl-cat title-cl-cat--${entry.category}`}>
                                {CHANGELOG_CAT_LABEL[entry.category][language === 'en' ? 1 : 0]}
                              </span>
                            </div>
                            <p className="title-cl-summary">{entry.summary}</p>
                            {entry.highlights.length > 0 && (
                              <ul className="title-cl-bullets">
                                {entry.highlights.map((h, i) => (
                                  <li key={i}>{h}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="title-footer">
        <span>{t('title.footerLeft')}</span>
        <span>{t('title.footerRight')}</span>
      </footer>

      {/* Versioned Changelog Archive Modal (v0.1 → latest) */}
      {archiveOpen && (
        <div
          className="title-archive-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t('title.archiveModalTitle')}
          data-changelog-archive-modal
          onClick={() => setArchiveOpen(false)}
        >
          <div className="title-archive-dialog" onClick={(e) => e.stopPropagation()}>
            <header className="title-archive-header">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Archive size={16} className="text-[var(--accent)]" />
                  <h2 className="truncate text-sm font-black sm:text-base">{t('title.archiveModalTitle')}</h2>
                  <span className="title-version-pill">{CHANGELOG_ENTRIES.length}</span>
                </div>
                <p className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                  {t('title.archiveModalSubtitle')}
                </p>
              </div>
              <button
                type="button"
                className="title-archive-close"
                onClick={() => setArchiveOpen(false)}
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </header>

            <div className="title-archive-controls">
              <div className="title-archive-search">
                <Search size={14} />
                <input
                  type="text"
                  value={archiveQuery}
                  onChange={(e) => setArchiveQuery(e.target.value)}
                  placeholder={t('title.archiveSearchPlaceholder')}
                  data-changelog-archive-search
                />
              </div>
              <div className="title-archive-cats" role="group">
                {(['all', 'feature', 'world', 'combat', 'fix'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`title-archive-cat-btn ${archiveCat === cat ? 'is-active' : ''}`}
                    onClick={() => setArchiveCat(cat)}
                  >
                    {cat === 'all'
                      ? (language === 'en' ? 'All' : 'Tümü')
                      : CHANGELOG_CAT_LABEL[cat][language === 'en' ? 1 : 0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="title-archive-body">
              <div className="title-archive-list">
                {filteredArchive.length === 0 ? (
                  <p className="py-8 text-center text-xs font-bold text-[var(--muted)]">
                    {t('title.archiveNoMatch')}
                  </p>
                ) : (
                  filteredArchive.map((entry) => (
                    <button
                      key={entry.version}
                      type="button"
                      data-archive-version={entry.version}
                      className={`title-archive-row ${activeArchiveEntry?.version === entry.version ? 'is-selected' : ''}`}
                      onClick={() => setArchiveSelected(entry.version)}
                    >
                      <span className="title-cl-ver">{entry.version}</span>
                      <span className="title-archive-row-title">{entry.title}</span>
                      <span className="title-cl-date">{entry.date}</span>
                    </button>
                  ))
                )}
              </div>

              {activeArchiveEntry && (
                <div className="title-archive-detail" data-archive-detail={activeArchiveEntry.version}>
                  <div className="title-changelog-top">
                    <span className="title-cl-ver">{activeArchiveEntry.version}</span>
                    <span className={`title-cl-cat title-cl-cat--${activeArchiveEntry.category}`}>
                      {CHANGELOG_CAT_LABEL[activeArchiveEntry.category][language === 'en' ? 1 : 0]}
                    </span>
                    <span className="title-cl-date">{activeArchiveEntry.date}</span>
                  </div>
                  <h3 className="mt-2 text-base font-black leading-snug">{activeArchiveEntry.title}</h3>
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--ink)]">
                    {activeArchiveEntry.summary}
                  </p>
                  {activeArchiveEntry.highlights.length > 0 && (
                    <ul className="title-cl-bullets mt-3">
                      {activeArchiveEntry.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
