import React, { useState } from 'react'
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Compass,
  Info,
  LogIn,
  LogOut,
  Moon,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { ThemeMode } from '../types/battle'
import type { AppLanguage, UserProfile } from '../services/authService'
import { SAVE_SLOTS, type CloudSaveSlot, type CloudSaveSummary, type SaveSlotNumber } from '../services/cloudSave'
import { getRememberMe, isCloudConfigured } from '../services/supabaseClient'
import { WORLD_REGIONS } from '../data/worldMaps'
import { PokemonSprite } from './PokemonSprite'
import { useI18n } from '../i18n'
import { APP_VERSION } from '../utils/appVersion'
import { AssetUpdaterCard } from './AssetUpdaterCard'
import titleBackdrop from '../assets/maps/meadow.webp'
import './TitleScreen.css'

interface TitleScreenProps {
  themeMode: ThemeMode
  soundEnabled: boolean
  language: AppLanguage
  userEmail: string | null
  profile: UserProfile | null
  cloudSlots: CloudSaveSlot[]
  slotsLoading: boolean
  activeSlot: SaveSlotNumber
  guestSummary: CloudSaveSummary | null
  onToggleTheme: () => void
  onToggleSound: () => void
  onChangeLanguage: (lang: AppLanguage) => void
  onOpenAbout: () => void
  onSignIn: (email: string, password: string, remember: boolean) => Promise<string | null>
  onSignUp: (email: string, password: string, username: string, remember: boolean) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>
  onResetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>
  onSignOut: () => Promise<void>
  onPlayGuest: () => void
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
  { speciesId: 'pikachu', name: 'Pikachu' },
  { speciesId: 'charmander', name: 'Charmander' },
  { speciesId: 'squirtle', name: 'Squirtle' },
  { speciesId: 'bulbasaur', name: 'Bulbasaur' },
]

export const TitleScreen: React.FC<TitleScreenProps> = ({
  themeMode,
  soundEnabled,
  language,
  userEmail,
  profile,
  cloudSlots,
  slotsLoading,
  activeSlot,
  guestSummary,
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
  const [username, setUsername] = useState('')
  const [remember, setRemember] = useState(() => getRememberMe())
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotNumber | null>(null)
  const [busySlot, setBusySlot] = useState<SaveSlotNumber | null>(null)
  const [slotError, setSlotError] = useState<string | null>(null)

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

  return (
    <div className="title-screen" data-title-screen>
      <div className="title-bg-art" style={{ backgroundImage: `url(${titleBackdrop})` }} aria-hidden="true" />

      <header className="title-topbar">
        <div className="title-brand-mini">
          <Sparkles size={14} className="text-[var(--accent)]" />
          <span>PokéBattle Stadium</span>
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent)]">
            {APP_VERSION}
          </span>
        </div>

        <div className="title-top-actions">
          <div className="inline-flex rounded-xl border-2 border-[var(--rule)] bg-[var(--paper)] p-0.5 shadow-[var(--shadow-1)]" role="group" aria-label={t('common.language')}>
            {(['tr', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                data-lang-btn={code}
                aria-pressed={language === code}
                onClick={() => onChangeLanguage(code)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  language === code ? 'bg-[var(--accent)] text-[var(--paper)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <button type="button" className="title-chip-btn" onClick={onToggleTheme} aria-label={t('title.toggleTheme')}>
            {themeMode === 'pastel' ? <><Moon size={14} /> Cyber</> : <><Sun size={14} /> Pastel</>}
          </button>

          <button type="button" className="title-chip-btn" onClick={onToggleSound} aria-label={t('title.toggleSound')}>
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>

          <button type="button" className="title-chip-btn" onClick={onOpenAbout} data-open-about>
            <Info size={14} /> {t('title.about')}
          </button>

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              className="title-chip-btn"
              data-open-admin
              onClick={onOpenAdmin}
              title="Komuta Merkezi"
            >
              <ShieldCheck size={14} className="text-[var(--accent)]" />
              <span>Admin</span>
            </button>
          )}

          {userEmail && (
            <button
              type="button"
              className="title-chip-btn"
              data-title-signout
              onClick={() => { void onSignOut() }}
            >
              <LogOut size={14} /> {t('title.signOut')}
            </button>
          )}
        </div>
      </header>

      <main className="title-body">
        <section className="title-hero">
          <div className="title-emblem">
            <Compass size={14} className="text-[var(--accent)]" />
            {t('title.emblem')}
          </div>
          <h1 className="title-heading">PokéBattle Stadium</h1>
          <p className="title-subtitle">{t('title.subtitle')}</p>
          <div className="title-showcase" aria-hidden="true">
            {MASCOTS.map((m) => (
              <div key={m.speciesId} className="title-mascot-card">
                <PokemonSprite speciesId={m.speciesId} name={m.name} side="front" still className="w-14 h-14" />
              </div>
            ))}
          </div>
        </section>

        <section className="title-panel" aria-label={userEmail ? 'Bulut Kayıt Slotları' : 'Hesap Girişi'}>
          <AssetUpdaterCard />
          {userEmail ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2.5">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Cloud size={16} className="text-[var(--accent)]" />
                    @{profile?.username ?? userEmail.split('@')[0]}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--muted)]">{userEmail}</div>
                </div>
                <button
                  type="button"
                  onClick={() => { void onSignOut() }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--rule)] bg-[var(--soft)] px-2.5 py-1.5 text-[11px] font-extrabold text-[var(--ink)] hover:border-[var(--danger)]"
                >
                  <LogOut size={13} /> {t('title.signOut')}
                </button>
              </div>

              <div
                data-ranked-shield
                className="mt-2.5 flex items-start gap-2 rounded-xl border border-[var(--accent-line)] bg-[var(--accent-soft)] px-3 py-2 text-[11px] font-bold leading-snug text-[var(--ink)]"
              >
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
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-extrabold">{entry.summary.trainerName} · {t('common.level', { level: entry.summary.trainerLevel })}</div>
                                <div className="text-[11px] font-semibold text-[var(--muted)]">
                                  {t('title.badgeSummary', {
                                    badges: entry.summary.badgesCount,
                                    region: regionName(entry.summary.regionId),
                                    time: formatPlaytime(entry.summary.playtimeMs),
                                  })}
                                </div>
                              </div>
                              <div className="title-slot-party">
                                {entry.summary.partySpecies.map((sp, i) => (
                                  <PokemonSprite key={`${sp}-${i}`} speciesId={sp} name={sp} side="icon" still className="w-8 h-8" />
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
                              <Plus size={15} /> {busySlot === slotNum ? t('title.slotLoading') : t('title.newAdventure')}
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
                  <LogIn size={14} className="mr-1 inline" /> {t('auth.loginTab')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'register'}
                  className="title-tab"
                  data-auth-tab="register"
                  onClick={() => { setAuthTab('register'); setFeedback(null) }}
                >
                  <UserPlus size={14} className="mr-1 inline" /> {t('auth.registerTab')}
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                {authTab === 'register' && (
                  <label className="title-field">
                    <span>{t('auth.username')}</span>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={24}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t('auth.usernamePlaceholder')}
                      className="title-input"
                      autoComplete="username"
                    />
                  </label>
                )}

                <label className="title-field">
                  <span>{t('auth.email')}</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    className="title-input"
                    autoComplete="email"
                  />
                </label>

                <label className="title-field">
                  <span>{t('auth.password')}</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    className="title-input"
                    autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                  />
                </label>

                <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold">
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

              <div className="mt-3 space-y-2 border-t border-[var(--rule)] pt-3">
                <button
                  type="button"
                  data-play-guest
                  onClick={onPlayGuest}
                  className="title-secondary-btn"
                >
                  <Play size={15} />
                  {guestSummary
                    ? t('title.continueGuest', { name: guestSummary.trainerName, badges: guestSummary.badgesCount })
                    : t('title.playGuest')}
                </button>

                <label className="title-secondary-btn cursor-pointer">
                  <Upload size={14} /> {t('title.importBackup')}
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

                <p className="text-center text-[10.5px] font-semibold leading-snug text-[var(--muted)]">
                  {t('title.guestUnrankedHint')}
                </p>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="title-footer">
        <span>{t('title.footerLeft')}</span>
        <span>{t('title.footerRight')}</span>
      </footer>
    </div>
  )
}
