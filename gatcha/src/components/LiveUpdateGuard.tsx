import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react'
import { useI18n } from '../i18n'
import {
  applyPendingUpdate,
  canAutoReloadForBuild,
  checkForAssetsUpdate,
  downloadMissingAssets,
  markAutoReloadAttempt,
  type AssetsUpdateCheckResult,
} from '../utils/assetPreloader'
import { isChunkLoadError, recoverFromChunkError, registerBeforeChunkReload } from '../utils/lazyWithRetry'

const POLL_INTERVAL_MS = 120_000
const FOCUS_THROTTLE_MS = 30_000
const CODE_PRELOAD_TIMEOUT_MS = 5_000
const RELOAD_NOTICE_MS = 750

interface LiveUpdateGuardProps {
  inBattle: boolean
  onBeforeReload: () => void
  disabled?: boolean
}

export const LiveUpdateGuard: React.FC<LiveUpdateGuardProps> = ({
  inBattle,
  onBeforeReload,
  disabled = false,
}) => {
  const { t } = useI18n()
  const [pending, setPending] = useState<AssetsUpdateCheckResult | null>(null)
  const [phase, setPhase] = useState<'idle' | 'applying' | 'manual'>('idle')
  const [progress, setProgress] = useState(0)
  const [forceImmediate, setForceImmediate] = useState(false)

  const lastCheckAtRef = useRef(0)
  const checkingRef = useRef(false)
  const applyingRef = useRef(false)
  const onBeforeReloadRef = useRef(onBeforeReload)
  onBeforeReloadRef.current = onBeforeReload

  const runCheck = useCallback(async (force = false) => {
    if (disabled || import.meta.env.DEV || import.meta.env.MODE === 'test') return
    if (checkingRef.current || applyingRef.current) return
    const now = Date.now()
    if (!force && now - lastCheckAtRef.current < FOCUS_THROTTLE_MS) return
    checkingRef.current = true
    lastCheckAtRef.current = now
    try {
      const res = await checkForAssetsUpdate()
      if (res.mandatory && res.manifest) {
        setPending(res)
      }
    } finally {
      checkingRef.current = false
    }
  }, [disabled])

  const executeMandatoryUpdate = useCallback(async (res: AssetsUpdateCheckResult, manualOverride = false) => {
    const manifest = res.manifest
    if (!manifest || applyingRef.current) return

    if (!manualOverride && !canAutoReloadForBuild(manifest.buildId)) {
      setPhase('manual')
      return
    }

    applyingRef.current = true
    setPhase('applying')
    setProgress(15)

    try {
      onBeforeReloadRef.current()
    } catch {
      // Kayıt hatası güncellemeyi engellemesin.
    }

    // Yalnızca eksik kod parçalarını hızlıca ön-önbelleğe al; büyük görseller zorunlu yenilemeyi geciktirmesin.
    const codeAssets = res.missingAssets.filter((asset) => asset.kind === 'code')
    if (codeAssets.length > 0) {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), CODE_PRELOAD_TIMEOUT_MS)
      try {
        await downloadMissingAssets(
          manifest,
          codeAssets,
          (p) => setProgress(Math.max(20, Math.min(92, Math.round(20 + p.percent * 0.72)))),
          controller.signal,
        )
      } catch {
        // Ön-indirme başarısız olsa da sayfa yenilemesi yeni sürümü alır.
      } finally {
        window.clearTimeout(timer)
      }
    } else {
      setProgress(85)
    }

    setProgress(100)
    markAutoReloadAttempt(manifest.buildId)
    await new Promise((resolve) => window.setTimeout(resolve, RELOAD_NOTICE_MS))
    await applyPendingUpdate({ buildId: manifest.buildId })
  }, [])

  // İlk açılış, sekme dönüşü, çevrimiçi olma, 2 dk periyodik kontrol ve chunk yükleme hatası dinleyicileri.
  useEffect(() => {
    registerBeforeChunkReload(() => { onBeforeReloadRef.current() })
    return () => registerBeforeChunkReload(null)
  }, [])

  useEffect(() => {
    if (disabled || import.meta.env.DEV || import.meta.env.MODE === 'test') return

    void runCheck(true)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck(false)
      }
    }
    const onOnline = () => { void runCheck(true) }
    const onPreloadError = (event: Event) => {
      event.preventDefault()
      setForceImmediate(true)
      void runCheck(true)
    }
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (!isChunkLoadError(event.reason)) return
      event.preventDefault()
      setForceImmediate(true)
      recoverFromChunkError('unhandled-chunk')
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runCheck(true)
      }
    }, POLL_INTERVAL_MS)

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    window.addEventListener('vite:preloadError', onPreloadError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('vite:preloadError', onPreloadError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [disabled, runCheck])

  // Savaş dışındayken (veya savaş bittiği anda) zorunlu güncellemeyi kullanıcıyı beklemeden otomatik başlat.
  useEffect(() => {
    if (!pending?.mandatory || !pending.manifest) return
    if (inBattle && !forceImmediate) return
    if (phase !== 'idle') return
    void executeMandatoryUpdate(pending, false)
  }, [pending, inBattle, forceImmediate, phase, executeMandatoryUpdate])

  if (!pending?.mandatory || !pending.manifest) return null

  const version = pending.manifest.version

  // Aktif savaş ortasında turu kesme; üstte sabit uyarı göster ve savaş bittiği an otomatik uygula.
  if (inBattle && !forceImmediate && phase === 'idle') {
    return (
      <div
        role="status"
        aria-live="assertive"
        data-battle-update-banner
        data-update-version={version}
        className="fixed inset-x-0 top-2 z-[110] flex justify-center px-3 pointer-events-none"
      >
        <div className="pointer-events-auto flex max-w-xl items-center gap-2.5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--paper)] px-3.5 py-2 text-xs font-extrabold text-[var(--ink)] shadow-2xl">
          <Sparkles size={16} className="shrink-0 text-[var(--accent)]" />
          <span className="min-w-0 leading-snug">
            {t('updater.battleDeferred', { version })}
          </span>
          <button
            type="button"
            data-battle-update-now
            onClick={() => {
              setForceImmediate(true)
              void executeMandatoryUpdate(pending, true)
            }}
            className="ml-auto inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-2.5 py-1 text-[11px] font-black text-[var(--paper)] hover:opacity-95"
          >
            <RefreshCw size={12} />
            <span>{t('updater.updateNowShort')}</span>
          </button>
        </div>
      </div>
    )
  }

  // Savaş dışındaki tüm ekranlarda eski oyun matematiğiyle devam edilmesini engelleyen zorunlu güncelleme katmanı.
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mandatory-update-title"
      data-mandatory-update
      data-update-version={version}
      data-update-phase={phase}
      className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/80 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-[var(--accent)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--accent-line)] bg-[var(--accent-soft)] text-[var(--accent)]">
            {phase === 'manual' ? <ShieldAlert size={22} /> : <Loader2 size={22} className="animate-spin" />}
          </div>
          <div className="min-w-0">
            <h2 id="mandatory-update-title" className="text-base font-black leading-tight">
              {phase === 'manual'
                ? t('updater.mandatoryManualTitle', { version })
                : t('updater.mandatoryTitle', { version })}
            </h2>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-[var(--muted)]">
              {phase === 'manual'
                ? t('updater.mandatoryManualBody')
                : t('updater.mandatoryBody')}
            </p>
          </div>
        </div>

        {phase !== 'manual' && (
          <div className="mt-4">
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--rule)] bg-[var(--soft)]" aria-label={t('updater.mandatoryTitle', { version })}>
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                style={{ width: `${Math.max(12, progress)}%` }}
              />
            </div>
            <p className="mt-2 text-right text-[11px] font-bold tabular-nums text-[var(--muted)]">
              {t('updater.reloading')}
            </p>
          </div>
        )}

        {phase === 'manual' && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              data-mandatory-reload
              onClick={() => { void executeMandatoryUpdate(pending, true) }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-[var(--paper)] shadow-[var(--shadow-1)] hover:opacity-95"
            >
              <RefreshCw size={14} />
              <span>{t('updater.mandatoryReloadBtn')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
