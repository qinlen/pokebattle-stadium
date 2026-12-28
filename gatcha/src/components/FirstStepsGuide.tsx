import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronRight, Circle, Sparkles, X } from 'lucide-react'
import { useI18n } from '../i18n'

export type FirstStepAction = 'wild' | 'camp_or_leo' | 'trainer'

interface FirstStepsGuideProps {
  wildCaught: boolean
  talkedOrHealed: boolean
  defeatedTrainer: boolean
  onDismiss: () => void
  onStepAction?: (step: FirstStepAction) => void
}

export function FirstStepsGuide({
  wildCaught,
  talkedOrHealed,
  defeatedTrainer,
  onDismiss,
  onStepAction,
}: FirstStepsGuideProps) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(() =>
    !window.matchMedia('(max-width: 1080px), (max-height: 600px), (any-pointer: coarse)').matches)
  const steps: { id: FirstStepAction; done: boolean; label: string }[] = [
    { id: 'wild', done: wildCaught, label: t('ftue.step1') },
    { id: 'camp_or_leo', done: talkedOrHealed, label: t('ftue.step2') },
    { id: 'trainer', done: defeatedTrainer, label: t('ftue.step3') },
  ]
  const completedCount = steps.filter((s) => s.done).length
  if (completedCount === steps.length) return null
  const nextIndex = steps.findIndex((s) => !s.done)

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
          className="first-steps-skip items-center gap-0.5 rounded-lg px-2 py-2 [&:not([hidden])]:inline-flex font-bold text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
        >
          {t('common.skip')} <X size={12} />
        </button>
      </div>
      {expanded && (
        <p className="first-steps-role" data-first-steps-role>
          {t('ftue.roleNote')}
        </p>
      )}
      <ul id="first-steps-list" hidden={!expanded} className="space-y-1">
        {steps.map((step, index) => {
          const isNext = index === nextIndex
          const interactive = !step.done && Boolean(onStepAction)
          const content = (
            <>
              {step.done
                ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                : <Circle size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" />}
              <span className="min-w-0 flex-1">
                {step.label}
                {isNext && <em className="first-steps-next" data-first-steps-next>{t('ftue.nextBadge')}</em>}
              </span>
              {interactive && <ChevronRight size={14} className="mt-0.5 shrink-0 opacity-65" aria-hidden="true" />}
            </>
          )
          return (
            <li
              key={step.id}
              data-first-step={step.id}
              data-next={isNext ? 'true' : undefined}
              className={`first-steps-item ${step.done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}
            >
              {interactive ? (
                <button
                  type="button"
                  className="first-steps-btn"
                  title={`${step.label} · ${t('ftue.goStep')}`}
                  onClick={() => onStepAction?.(step.id)}
                >
                  {content}
                </button>
              ) : (
                <div className="first-steps-row">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
