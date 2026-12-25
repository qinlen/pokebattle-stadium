import { useLayoutEffect, useRef } from 'react'
import { BookOpen, Compass, Heart, Sparkles, Star, Trophy } from 'lucide-react'
import { useMenuLayer } from '../hooks/useMenuLayer'
import type { EndingSummary } from '../utils/ending'

export function EndingCeremony({ summary, onClose }: { summary: EndingSummary; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useMenuLayer(true, onClose, '[data-ending-ceremony]')
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  const rows = [
    ['badges', 'Rozet', String(summary.badges), Trophy],
    ['caught', 'Yakalanan tür', String(summary.caught), BookOpen],
    ['shiny', 'Shiny', String(summary.shiny), Sparkles],
    ['bond', 'Yoldaş bağı', summary.bondName ? `${summary.bondTitle} · ${summary.bondName}` : summary.bondTitle, Heart],
    ['exploration', 'Keşif', `%${summary.exploration}`, Compass],
    ['playtime', 'Süre', summary.playtime, Star],
  ] as const

  return (
    <dialog ref={dialog} data-ending-ceremony aria-labelledby="ending-title"
      onCancel={event => { event.preventDefault(); onClose() }}
      className="m-auto w-[min(34rem,94vw)] max-h-[92dvh] overflow-auto rounded-3xl border border-[var(--rule)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-slate-950/70">
      <header className="flex items-center gap-3">
        <Trophy className="shrink-0 text-amber-500" size={34} aria-hidden />
        <div>
          <p className="text-xs font-bold text-[var(--muted)]">Yedinci Fener · Son mektup</p>
          <h2 id="ending-title" className="text-2xl font-extrabold">Yolculuk tamamlandı</h2>
        </div>
      </header>

      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{summary.epilogue}</p>
      {summary.partnerEnding && (
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">{summary.partnerEnding}</p>
      )}

      <dl className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {rows.map(([key, label, value, Icon]) => (
          <div key={key} data-ending-stat={key}
            className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)]/70 p-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)]">
              <Icon size={14} aria-hidden />{label}
            </dt>
            <dd className="mt-1 text-sm font-extrabold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mb-3 text-xs font-semibold text-[var(--muted)]">
        Son mektubu Günlük&apos;teki &quot;Son mektup&quot; bölümünden her zaman okuyabilirsin. Haritada serbestçe gezmeye devam edebilirsin.
      </p>
      <button type="button" data-back onClick={onClose}
        className="w-full rounded-xl bg-[var(--ink)] py-3 font-extrabold text-[var(--paper)]">
        Serbest gezinmeye devam et
      </button>
    </dialog>
  )
}
