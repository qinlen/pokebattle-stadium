import { useEffect, useState } from 'react'
import { Check, Cloud, LogOut, Maximize, Minimize, Moon, Settings, ShieldCheck, Sun, Volume2, VolumeX, X } from 'lucide-react'
import type { ThemeMode } from '../types/battle'
import type { CloudSyncStatus, SaveSlotNumber } from '../services/cloudSave'
import { useI18n } from '../i18n'
import { CLOUD_STATUS_KEY } from '../i18n/enContent'
import { soundEngine, type AudioBus, type AudioVolumes } from '../utils/soundEngine'
import { VFX_QUALITY_LABEL, VFX_QUALITY_ORDER, type VfxQuality } from '../utils/vfxQuality'
import { getFpsCounterEnabled, setFpsCounterEnabled, subscribeFpsCounter } from '../utils/fpsMeter'
import { battlePaces, getBattlePace, setBattlePace, type BattlePace } from '../utils/battlePace'
import {
  getAccessibilitySettings, setMotionPreference, setTextSizePreference,
  type MotionPreference, type TextSizePreference,
} from '../utils/accessibility'
import type { SaveSnapshot } from '../utils/saveHistory'

interface GameSettingsProps {
  open: boolean
  onClose: () => void
  themeMode: ThemeMode
  onToggleThemeMode: () => void
  volumes: AudioVolumes
  onChangeVolume: (bus: AudioBus | 'master', value: number) => void
  soundEnabled: boolean
  onToggleSound: () => void
  vfxQuality: VfxQuality
  onCycleVfxQuality: (quality: VfxQuality) => void
  snapshots: SaveSnapshot[]
  onRestoreSnapshot: (id: string) => void
  onExportSave: () => string | null
  onImportSave: (code: string) => string | null
  onExportSaveJson?: () => string | null
  onImportSaveJson?: (text: string) => string | null
  accountEmail?: string | null
  accountUsername?: string | null
  activeSlot?: SaveSlotNumber
  cloudSyncStatus?: CloudSyncStatus
  onForceCloudSync?: () => void
  onOpenTitleScreen?: () => void
  onSignOut?: () => void
  onOpenAbout?: () => void
}

const volumeRows = [
  { bus: 'master', labelKey: 'settings.volMaster' },
  { bus: 'sfx', labelKey: 'settings.volSfx' },
  { bus: 'music', labelKey: 'settings.volMusic' },
  { bus: 'ambience', labelKey: 'settings.volAmbience' },
] as const

const paceOrder: BattlePace[] = ['normal', 'fast', 'rapid']

const optionClass = 'flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--soft)] text-[var(--ink)] hover:underline aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--paper)]'

function FullscreenButton() {
  const { t } = useI18n()
  const [active, setActive] = useState(() => !!document.fullscreenElement)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const sync = () => {
      setActive(!!document.fullscreenElement)
      setFailed(false)
    }
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  if (!document.fullscreenEnabled) return null
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      setFailed(true)
    }
  }
  return <div>
    <button type="button" data-fullscreen onClick={toggle} className={optionClass + ' w-full gap-2'}>
      {active ? <Minimize size={18} /> : <Maximize size={18} />}
      {t(active ? 'settings.exitFullscreen' : 'settings.fullscreen')}
    </button>
    {failed && <p role="alert" className="mt-1 text-xs">{t('settings.fullscreenError')}</p>}
  </div>
}

export function GameSettings({
  open, onClose, themeMode, onToggleThemeMode, volumes, onChangeVolume,
  soundEnabled, onToggleSound, vfxQuality, onCycleVfxQuality,
  snapshots, onRestoreSnapshot, onExportSave, onImportSave,
  onExportSaveJson, onImportSaveJson,
  accountEmail, accountUsername, activeSlot = 1, cloudSyncStatus = 'idle',
  onForceCloudSync, onOpenTitleScreen, onSignOut, onOpenAbout,
}: GameSettingsProps) {
  const { lang, setLang, t } = useI18n()
  const [reducedSound, setReducedSound] = useState(() => soundEngine.reducedSound)
  const [startMuted, setStartMuted] = useState(() => soundEngine.startMuted)
  const [pace, setPace] = useState<BattlePace>(() => getBattlePace())
  const [a11y, setA11y] = useState(() => getAccessibilitySettings())
  const [showFps, setShowFps] = useState(getFpsCounterEnabled)
  useEffect(() => subscribeFpsCounter(setShowFps), [])
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="settings-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm"
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="w-full max-w-md max-h-full overflow-y-auto [scrollbar-gutter:stable] rounded-2xl border border-[var(--rule)] bg-[var(--paper)] text-sm font-bold text-[var(--ink)] shadow-[var(--shadow-2)]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--rule)] bg-[var(--paper)] px-4 py-2">
          <h2 id="settings-title" className="flex items-center gap-2 text-lg font-extrabold">
            <Settings size={20} className="text-[var(--accent)]" /> {t('settings.title')}
          </h2>
          <button type="button" data-back aria-label={t('common.close')} onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-xl hover:bg-[var(--soft)]"><X size={19} /></button>
        </header>
        <div className="space-y-4 p-4">
          <FullscreenButton />
          <fieldset>
            <legend className="mb-2">{t('common.language')}</legend>
            <div className="flex gap-2">
              {(['tr', 'en'] as const).map(code => (
                <button key={code} type="button" className={optionClass} data-settings-lang={code}
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}>
                  {lang === code && <Check size={14} />} {code === 'tr' ? 'Türkçe' : 'English'}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2">{t('settings.theme')}</legend>
            <div className="flex gap-2">
              {(['pastel', 'cyber'] as const).map(theme => (
                <button key={theme} type="button" className={optionClass} aria-pressed={themeMode === theme}
                  onClick={() => { if (themeMode !== theme) onToggleThemeMode() }}>
                  {theme === 'pastel' ? <><Sun size={16} /> Pastel</> : <><Moon size={16} /> Cyber</>}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2">{t('settings.vfxQuality')}</legend>
            <div className="flex gap-2">
              {VFX_QUALITY_ORDER.map(quality => (
                <button key={quality} type="button" className={optionClass} data-vfx-quality={quality}
                  aria-pressed={quality === vfxQuality} onClick={() => onCycleVfxQuality(quality)}>
                  {quality === vfxQuality && <Check size={14} />} {VFX_QUALITY_LABEL[quality]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] px-3 py-2">
            <label className="flex min-h-9 cursor-pointer items-center justify-between gap-3">
              <span>
                {t('settings.fpsCounter')}
                <small className="block text-xs font-medium text-[var(--muted)]">{t('settings.fpsCounterHint')}</small>
              </span>
              <input
                type="checkbox"
                checked={showFps}
                aria-label={t('settings.fpsCounter')}
                data-fps-toggle={showFps ? 'on' : 'off'}
                className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                onChange={event => {
                  setFpsCounterEnabled(event.target.checked)
                  setShowFps(event.target.checked)
                }}
              />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2">{t('settings.battlePace')}</legend>
            <div className="flex gap-2">
              {paceOrder.map(option => (
                <button key={option} type="button" className={optionClass} data-battle-pace={option}
                  aria-pressed={pace === option}
                  onClick={() => { setBattlePace(option); setPace(option) }}>
                  {pace === option && <Check size={14} />} {battlePaces[option].label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2">{t('settings.motion')}</legend>
            <div className="flex gap-2">
              {(['system', 'reduce'] as MotionPreference[]).map(option => (
                <button key={option} type="button" className={optionClass} data-motion-pref={option}
                  aria-pressed={a11y.motion === option}
                  onClick={() => { setMotionPreference(option); setA11y(getAccessibilitySettings()) }}>
                  {a11y.motion === option && <Check size={14} />} {option === 'system' ? t('settings.motionSystem') : t('settings.motionReduce')}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2">{t('settings.textSize')}</legend>
            <div className="flex gap-2">
              {(['normal', 'large'] as TextSizePreference[]).map(option => (
                <button key={option} type="button" className={optionClass} data-text-size={option}
                  aria-pressed={a11y.textSize === option}
                  onClick={() => { setTextSizePreference(option); setA11y(getAccessibilitySettings()) }}>
                  {a11y.textSize === option && <Check size={14} />} {option === 'normal' ? t('settings.textNormal') : t('settings.textLarge')}
                </button>
              ))}
            </div>
          </fieldset>
          <section className="border-t border-[var(--rule)] pt-2" aria-label={t('settings.sound')}>
            <div className="flex items-center justify-between">
              <h3>{t('settings.sound')}</h3>
              <button type="button" onClick={onToggleSound} aria-pressed={!soundEnabled}
                className="flex min-h-10 items-center gap-1 text-[var(--accent)] hover:underline">
                {soundEnabled ? <><Volume2 size={17} /> {t('settings.mute')}</> : <><VolumeX size={17} /> {t('settings.unmute')}</>}
              </button>
            </div>
            {volumeRows.map(({ bus, labelKey }) => (
              <label key={bus} className="grid min-h-9 grid-cols-[4.5rem_1fr_3rem] items-center gap-2 text-[var(--muted)]">
                {t(labelKey)}
                <input type="range" min={0} max={100} step={1} value={Math.round(volumes[bus] * 100)}
                  className="h-8 min-w-0 w-full cursor-pointer accent-[var(--accent)]"
                  aria-label={t(labelKey)} onChange={event => onChangeVolume(bus, Number(event.target.value) / 100)} />
                <span className="text-right tabular-nums text-[var(--ink)]">{Math.round(volumes[bus] * 100)}%</span>
              </label>
            ))}
          </section>
          <div className="border-t border-[var(--rule)] pt-2">
            <label className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={reducedSound} aria-label={t('settings.reducedSound')}
                className="h-5 w-5 shrink-0 accent-[var(--accent)]" data-a11y-reduced-sound={reducedSound ? 'on' : 'off'}
                onChange={event => {
                  soundEngine.reducedSound = event.target.checked
                  setReducedSound(event.target.checked)
                }} />
              <span>{t('settings.reducedSound')}
                <small className="block text-xs font-medium text-[var(--muted)]">{t('settings.reducedSoundHint')}</small>
              </span>
            </label>
            <label className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={startMuted} aria-label={t('settings.startMuted')}
                className="h-5 w-5 accent-[var(--accent)]" data-a11y-start-muted={startMuted ? 'on' : 'off'}
                onChange={event => {
                  soundEngine.startMuted = event.target.checked
                  setStartMuted(event.target.checked)
                }} />
              {t('settings.startMuted')}
            </label>
          </div>
          <section className="border-t border-[var(--rule)] pt-2" aria-label={t('settings.backups')}>
            <h3>{t('settings.backups')}</h3>
            {accountEmail ? (
              <div className="mt-1.5 space-y-2">
                <div
                  data-ranked-protection
                  className="flex items-start gap-2 rounded-xl border border-[var(--accent-line)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold leading-snug text-[var(--ink)]"
                >
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{t('settings.rankedImportLocked')}</span>
                </div>
                {onExportSaveJson && (
                  <button type="button" data-download-save
                    onClick={() => {
                      const json = onExportSaveJson()
                      if (!json) {
                        setCodeError(t('settings.noSaveToExport'))
                        return
                      }
                      setCodeError(null)
                      const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
                      const url = URL.createObjectURL(blob)
                      const link = document.createElement('a')
                      const stamp = new Date().toISOString().slice(0, 10)
                      link.href = url
                      link.download = `pokebattle-save-${stamp}.json`
                      link.click()
                      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
                    }}
                    className="min-h-9 rounded-lg bg-[var(--soft)] px-3 text-xs font-extrabold text-[var(--ink)] hover:underline">
                    {t('settings.rankedExportOnly')}
                  </button>
                )}
                {codeError && <p role="alert" className="mt-1 text-xs font-bold text-[var(--danger)]">{codeError}</p>}
              </div>
            ) : (
              <>
                {snapshots.length === 0 ? (
                  <p className="text-xs font-medium text-[var(--muted)]">
                    {t('settings.noSnapshots')}
                  </p>
                ) : (
                  <ul className="mt-1 space-y-1" data-snapshot-count={snapshots.length}>
                    {snapshots.map(snapshot => (
                      <li key={snapshot.id} className="flex items-center justify-between gap-2">
                        <span className="tabular-nums text-[var(--muted)]">{snapshot.label}</span>
                        <button type="button" data-restore-snapshot={snapshot.id}
                          onClick={() => onRestoreSnapshot(snapshot.id)}
                          className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                          {t('settings.restore')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" data-export-save
                    onClick={() => {
                      const next = onExportSave()
                      setCode(next ?? '')
                      setCodeError(next ? null : t('settings.noSaveToExport'))
                    }}
                    className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                    {t('settings.exportCode')}
                  </button>
                  <button type="button" data-import-save
                    onClick={() => setCodeError(onImportSave(code))}
                    className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                    {t('settings.importCode')}
                  </button>
                  {onExportSaveJson && (
                    <button type="button" data-download-save
                      onClick={() => {
                        const json = onExportSaveJson()
                        if (!json) {
                          setCodeError(t('settings.noSaveToExport'))
                          return
                        }
                        setCodeError(null)
                        const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
                        const url = URL.createObjectURL(blob)
                        const link = document.createElement('a')
                        const stamp = new Date().toISOString().slice(0, 10)
                        link.href = url
                        link.download = `pokebattle-save-${stamp}.json`
                        link.click()
                        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
                      }}
                      className="min-h-9 rounded-lg bg-[var(--accent-soft)] px-2.5 text-xs font-extrabold text-[var(--accent)] hover:underline">
                      {t('settings.exportJson')}
                    </button>
                  )}
                  {onImportSaveJson && (
                    <label className="min-h-9 inline-flex items-center rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline cursor-pointer">
                      {t('settings.importJson')}
                      <input
                        type="file"
                        accept=".json,application/json"
                        data-upload-save
                        className="sr-only"
                        onChange={async (event) => {
                          const file = event.target.files?.[0]
                          event.target.value = ''
                          if (!file) return
                          if (file.size > 2 * 1024 * 1024) {
                            setCodeError(t('title.fileTooBig'))
                            return
                          }
                          const text = await file.text()
                          setCodeError(onImportSaveJson(text))
                        }}
                      />
                    </label>
                  )}
                </div>
                <label className="mt-2 block">
                  <span className="text-xs font-medium text-[var(--muted)]">{t('settings.backupCode')}</span>
                  <textarea value={code} rows={2} data-save-code
                    onChange={event => { setCode(event.target.value); setCodeError(null) }}
                    className="mt-1 w-full rounded-lg border border-[var(--rule)] bg-[var(--soft)] p-2 font-mono text-[11px] text-[var(--ink)]" />
                </label>
                {codeError && <p role="alert" className="mt-1 text-xs font-bold text-[var(--danger)]">{codeError}</p>}
              </>
            )}
          </section>
          {(onOpenTitleScreen || onSignOut || onForceCloudSync || onOpenAbout) && (
            <section className="border-t border-[var(--rule)] pt-2" aria-label={t('settings.accountTitle')}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5">
                  <Cloud size={15} className="text-[var(--accent)]" /> {t('settings.accountTitle')}
                </h3>
                {accountEmail && (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent)]">
                    {t('settings.slotStatus', { slot: activeSlot, status: t(CLOUD_STATUS_KEY[cloudSyncStatus]) })}
                  </span>
                )}
              </div>
              <p className="mb-2 text-xs font-medium text-[var(--muted)]">
                {accountEmail
                  ? <><strong className="text-[var(--ink)]">@{accountUsername ?? accountEmail.split('@')[0]}</strong> ({accountEmail})</>
                  : t('settings.guestNote')}
              </p>
              <div className="flex flex-wrap gap-2">
                {accountEmail && onForceCloudSync && (
                  <button type="button" onClick={onForceCloudSync}
                    className="min-h-9 rounded-lg bg-[var(--accent-soft)] px-2.5 text-xs font-extrabold text-[var(--accent)] hover:underline">
                    {t('settings.syncNow')}
                  </button>
                )}
                {onOpenTitleScreen && (
                  <button type="button" data-open-title-screen onClick={() => { onClose(); onOpenTitleScreen() }}
                    className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                    {t('settings.titleAndSlots')}
                  </button>
                )}
                {onOpenAbout && (
                  <button type="button" onClick={() => { onClose(); onOpenAbout() }}
                    className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                    {t('settings.aboutAndLegal')}
                  </button>
                )}
                {accountEmail && onSignOut && (
                  <button type="button" data-settings-signout onClick={() => { onClose(); onSignOut() }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--danger-soft)] px-2.5 text-xs font-extrabold text-[var(--danger)] hover:underline">
                    <LogOut size={13} /> {t('settings.signOut')}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
