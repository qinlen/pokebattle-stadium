import { CheckCircle2, Circle, Sparkles, X } from 'lucide-react'
import { useI18n } from '../i18n'

interface FirstStepsGuideProps {
  wildCaught: boolean
  talkedOrHealed: boolean
  defeatedTrainer: boolean
  onDismiss: () => void
}

export function FirstStepsGuide({
  wildCaught,
  talkedOrHealed,
  defeatedTrainer,
  onDismiss,
}: FirstStepsGuideProps) {
  const { t } = useI18n()
  const steps = [
    { done: wildCaught, label: t('ftue.step1') },
    { done: talkedOrHealed, label: t('ftue.step2') },
    { done: defeatedTrainer, label: t('ftue.step3') },
  ]
  const completedCount = steps.filter((s) => s.done).length
  if (completedCount === steps.length) return null

  return (
    <aside
      data-first-steps
      aria-label={t('ftue.aria')}
      className="pointer-events-auto fixed bottom-[118px] left-3 z-30 w-[min(270px,calc(100vw-24px))] rounded-2xl border-2 border-[var(--frame-gold)] bg-[var(--paper)] p-3 text-xs text-[var(--ink)] shadow-[var(--shadow-1)] sm:bottom-[82px] sm:left-4 sm:w-[300px]"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-extrabold text-[var(--accent)]">
          <Sparkles size={14} /> {t('ftue.title', { done: completedCount })}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('ftue.hide')}
          className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
        >
          {t('common.skip')} <X size={12} />
        </button>
      </div>
      <ul className="space-y-1">
        {steps.map((step) => (
          <li
            key={step.label}
            className={`flex items-start gap-1.5 font-semibold leading-snug ${
              step.done ? 'text-[var(--muted)] line-through' : 'text-[var(--ink)]'
            }`}
          >
            {step.done
              ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
              : <Circle size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />}
            <span>{step.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
