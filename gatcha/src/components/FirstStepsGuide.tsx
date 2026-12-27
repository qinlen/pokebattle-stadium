import { useState } from 'react'
import { CheckCircle2, ChevronDown, Circle, Sparkles, X } from 'lucide-react'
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
  const [expanded, setExpanded] = useState(() =>
    !window.matchMedia('(max-width: 1080px), (max-height: 600px), (any-pointer: coarse)').matches)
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
      className="first-steps"
      data-expanded={expanded}
    >
      <div className="flex items-center justify-between gap-1">
        <button type="button" className="first-steps-toggle" aria-expanded={expanded}
          aria-controls="first-steps-list" onClick={() => setExpanded(value => !value)}>
          <Sparkles size={15} /> {t('ftue.title', { done: completedCount })} <ChevronDown size={14} />
        </button>
        <button
          type="button"
          hidden={!expanded}
          onClick={onDismiss}
          aria-label={t('ftue.hide')}
          className="items-center gap-0.5 rounded-lg px-2 py-2 text-[11px] [&:not([hidden])]:inline-flex font-bold text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
        >
          {t('common.skip')} <X size={12} />
        </button>
      </div>
      <ul id="first-steps-list" hidden={!expanded} className="space-y-1.5">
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
