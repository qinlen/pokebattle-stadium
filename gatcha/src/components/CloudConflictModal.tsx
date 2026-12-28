import { Cloud, HardDrive, TriangleAlert } from 'lucide-react'
import type { CloudSaveSlot, CloudSaveSummary } from '../services/cloudSave'
import { WORLD_REGIONS } from '../data/worldMaps'
import { useI18n } from '../i18n'

interface CloudConflictModalProps {
  open: boolean
  localSummary: CloudSaveSummary
  remoteSlot: CloudSaveSlot | null
  busy?: boolean
  localBlock?: string
  error?: string | null
  onClose: () => void
  onKeepLocal: () => void
  onUseCloud: () => void
}

function regionLabel(regionId: string): string {
  return WORLD_REGIONS.find((r) => r.id === regionId)?.name ?? regionId
}

export function CloudConflictModal({
  open,
  localSummary,
  remoteSlot,
  busy = false,
  localBlock,
  error,
  onClose,
  onKeepLocal,
  onUseCloud,
}: CloudConflictModalProps) {
  const { t, formatPlaytime } = useI18n()
  if (!open) return null
  const remote = remoteSlot?.summary
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm"
    >
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-amber-500/50 bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[var(--shadow-2)]">
        <h2 id="conflict-title" className="mb-2 flex items-center gap-2 text-base font-extrabold">
          <TriangleAlert size={18} className="text-amber-500" /> {t('conflict.title')}
        </h2>
        <p className="mb-3 text-xs font-medium text-[var(--muted)]">
          {localBlock ? `${localBlock} ${t('conflict.blocked')}` : t('conflict.body')}
        </p>
        {error && <p role="alert" className="mb-3 text-xs font-bold">{error}</p>}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] p-3 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold">
              <HardDrive size={14} className="text-[var(--accent)]" /> {t('conflict.thisDevice')}
            </div>
            <p className="font-bold">{localSummary.trainerName} · {t('common.level', { level: localSummary.trainerLevel })}</p>
            <p className="text-[var(--muted)]">{localSummary.badgesCount}/6 {t('common.badges')} · {regionLabel(localSummary.regionId)}</p>
            <p className="text-[var(--muted)]">{formatPlaytime(localSummary.playtimeMs)}</p>
            <button
              type="button"
              disabled={busy || !!localBlock}
              onClick={onKeepLocal}
              className="mt-2.5 w-full rounded-lg bg-[var(--accent)] px-2.5 py-2 text-xs font-extrabold text-[var(--paper)] disabled:opacity-50"
            >
              {t('conflict.keepLocal')}
            </button>
          </div>

          <div className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] p-3 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-extrabold">
              <Cloud size={14} className="text-sky-500" /> {t('conflict.cloudSave')}
            </div>
            {remote ? (
              <>
                <p className="font-bold">{remote.trainerName} · {t('common.level', { level: remote.trainerLevel })}</p>
                <p className="text-[var(--muted)]">{remote.badgesCount}/6 {t('common.badges')} · {regionLabel(remote.regionId)}</p>
                <p className="text-[var(--muted)]">{formatPlaytime(remote.playtimeMs)}</p>
              </>
            ) : (
              <p className="text-[var(--muted)]">{t('conflict.noSummary')}</p>
            )}
            <button
              type="button"
              disabled={busy || !remoteSlot}
              onClick={onUseCloud}
              className="mt-2.5 w-full rounded-lg border border-[var(--rule)] bg-[var(--paper)] px-2.5 py-2 text-xs font-extrabold text-[var(--ink)] disabled:opacity-50"
            >
              {t('conflict.useCloud')}
            </button>
          </div>
        </div>
        <button type="button" disabled={busy} onClick={onClose}
          className="mt-2 block w-full rounded-lg p-2 text-xs font-bold text-[var(--muted)] disabled:opacity-50">
          {t('conflict.back')}
        </button>
      </div>
    </div>
  )
}
