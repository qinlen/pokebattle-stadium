import { ShieldAlert, Sparkles, X } from 'lucide-react'
import { useI18n } from '../i18n'

interface AboutDisclaimerModalProps {
  open: boolean
  onClose: () => void
}

export function AboutDisclaimerModal({ open, onClose }: AboutDisclaimerModalProps) {
  const { t } = useI18n()
  if (!open) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] shadow-[var(--shadow-2)]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--rule)] bg-[var(--paper)] px-4 py-3">
          <h2 id="about-modal-title" className="flex items-center gap-2 text-lg font-extrabold">
            <Sparkles size={19} className="text-[var(--accent)]" /> {t('about.title')}
          </h2>
          <button
            type="button"
            data-back
            aria-label={t('common.close')}
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-xl hover:bg-[var(--soft)]"
          >
            <X size={19} />
          </button>
        </header>
        <div className="space-y-4 p-4 text-sm leading-relaxed">
          <section className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
            <h3 className="mb-1 flex items-center gap-2 font-extrabold text-[var(--ink)]">
              <ShieldAlert size={16} className="text-amber-500" /> {t('about.fanTitle')}
            </h3>
            <p className="text-xs font-medium text-[var(--ink)]/90">{t('about.fanBody')}</p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold">{t('about.versionTitle')}</h3>
            <p className="text-xs font-medium text-[var(--muted)]">
              <strong className="text-[var(--ink)]">v0.43</strong> · Save Schema <strong className="text-[var(--ink)]">v3</strong>
              <br />
              React · TypeScript · Vite · Tailwind CSS · Supabase (Auth &amp; PostgreSQL) · Web Audio API
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold">{t('about.creditsTitle')}</h3>
            <ul className="list-disc space-y-1 pl-5 text-xs font-medium text-[var(--muted)]">
              <li>{t('about.credit1')}</li>
              <li>{t('about.credit2')}</li>
              <li>{t('about.credit3')}</li>
              <li>{t('about.credit4')}</li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-extrabold">{t('about.privacyTitle')}</h3>
            <p className="text-xs font-medium text-[var(--muted)]">{t('about.privacyBody')}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
