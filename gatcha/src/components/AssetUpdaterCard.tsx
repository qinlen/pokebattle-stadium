import React, { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, Loader2, RefreshCw, Sparkles, X } from 'lucide-react'
import { useI18n } from '../i18n'
import {
  applyPendingUpdate,
  checkForAssetsUpdate,
  downloadMissingAssets,
  formatBytes,
  type AssetDownloadProgress,
  type AssetsUpdateCheckResult,
} from '../utils/assetPreloader'

export const AssetUpdaterCard: React.FC = () => {
  const { t } = useI18n()
  const [check, setCheck] = useState<AssetsUpdateCheckResult | null>(null)
  const [phase, setPhase] = useState<'idle' | 'downloading' | 'reloading' | 'ready' | 'error'>('idle')
  const [progress, setProgress] = useState<AssetDownloadProgress | null>(null)
  const [failedCount, setFailedCount] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true
    void checkForAssetsUpdate().then((res) => {
      if (!active) return
      setCheck(res)
    })
    return () => {
      active = false
      abortRef.current?.abort()
    }
  }, [])

  if (!check || check.status === 'unavailable') return null
  if (check.mandatory) return null
  if (check.status === 'up-to-date' && phase === 'idle') return null
  if (dismissed && check.status === 'initial-download' && phase === 'idle') return null

  const { manifest, missingAssets, missingBytes, needsReload, status } = check
  const isUpdate = status === 'update-available'

  const handleStart = async () => {
    if (!manifest || phase === 'downloading' || phase === 'reloading') return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('downloading')
    setFailedCount(0)
    setProgress({
      loadedBytes: 0,
      totalBytes: missingBytes,
      completedFiles: 0,
      totalFiles: missingAssets.length,
      currentKind: missingAssets[0]?.kind ?? null,
      percent: missingAssets.length === 0 ? 100 : 0,
    })

    const result = await downloadMissingAssets(
      manifest,
      missingAssets,
      (p) => setProgress(p),
      controller.signal,
    )

    if (controller.signal.aborted) return
    if (!result.ok) {
      setFailedCount(result.failedCount)
      setPhase('error')
      return
    }

    if (needsReload) {
      setPhase('reloading')
      await applyPendingUpdate()
      return
    }

    setPhase('ready')
  }

  if (phase === 'ready') {
    return (
      <div
        data-asset-updater
        data-updater-status="ready"
        data-updater-ready
        className="mb-3 flex items-center gap-2 rounded-2xl border border-[var(--success-line)] bg-[var(--soft)] px-3 py-2 text-xs font-extrabold text-[var(--ink)]"
      >
        <CheckCircle2 size={16} className="shrink-0 text-[var(--success)]" />
        <span>{t('updater.ready', { version: manifest?.version ?? '' })}</span>
      </div>
    )
  }

  const sizeLabel = formatBytes(missingBytes > 0 ? missingBytes : manifest?.totalBytes ?? 0)
  const pct = progress?.percent ?? 0

  return (
    <section
      data-asset-updater
      data-updater-status={phase === 'error' ? 'error' : phase === 'downloading' || phase === 'reloading' ? 'downloading' : status}
      className={`mb-3 rounded-2xl border-2 p-3 transition-colors ${
        phase === 'error'
          ? 'border-[var(--danger)] bg-[var(--danger-soft)]'
          : isUpdate
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-[var(--accent-line)] bg-[var(--soft)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          {isUpdate ? (
            <Sparkles size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          ) : (
            <Download size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-black text-[var(--ink)]">
              {isUpdate
                ? t('updater.updateTitle', { version: manifest?.version ?? '' })
                : t('updater.preloadTitle')}
            </div>
            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-[var(--muted)]">
              {phase === 'reloading'
                ? t('updater.reloading')
                : phase === 'error'
                  ? t('updater.error', { count: failedCount })
                  : phase === 'downloading' && progress
                    ? t('updater.downloading', {
                        percent: pct,
                        loaded: formatBytes(progress.loadedBytes),
                        total: formatBytes(progress.totalBytes),
                      })
                    : isUpdate
                      ? t('updater.updateBody', { size: sizeLabel })
                      : t('updater.preloadBody', { size: sizeLabel })}
            </p>
          </div>
        </div>

        {!isUpdate && phase === 'idle' && (
          <button
            type="button"
            data-updater-dismiss
            onClick={() => setDismissed(true)}
            aria-label={t('updater.dismiss')}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {(phase === 'downloading' || phase === 'reloading') && (
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--paper)] border border-[var(--rule)]" aria-label="İndirme ilerlemesi">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
            style={{ width: `${phase === 'reloading' ? 100 : pct}%` }}
          />
        </div>
      )}

      {(phase === 'idle' || phase === 'error') && (
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            data-updater-start
            onClick={() => { void handleStart() }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-extrabold text-[var(--paper)] shadow-[var(--shadow-1)] hover:opacity-95"
          >
            {phase === 'error' ? <RefreshCw size={13} /> : <Download size={13} />}
            <span>
              {phase === 'error'
                ? t('updater.retry')
                : isUpdate
                  ? t('updater.downloadNow')
                  : t('updater.preloadNow')}
            </span>
            {phase === 'idle' && missingBytes > 0 && (
              <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-[10px] font-black">
                {sizeLabel}
              </span>
            )}
          </button>
        </div>
      )}

      {(phase === 'downloading' || phase === 'reloading') && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)]">
          <Loader2 size={13} className="animate-spin text-[var(--accent)]" />
          <span>{progress ? `${progress.completedFiles}/${progress.totalFiles}` : '…'}</span>
        </div>
      )}
    </section>
  )
}
