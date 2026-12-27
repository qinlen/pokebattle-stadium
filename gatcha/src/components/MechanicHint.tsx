import { useI18n } from '../i18n'
import { MoveText } from './MoveIcon'
import { useState } from 'react'
import { X } from 'lucide-react'

const HINT_KEY = 'pokebattle.mechanicHintSeen.v1'

export function MechanicHint({ enabled, prompt }: { enabled: boolean; prompt: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(HINT_KEY) !== '1' } catch { return false }
  })
  if (!open || !enabled) return <span className="battle-prompt" role="status"><MoveText text={prompt} /></span>
  return (
    <button className="mechanic-hint" aria-label={t('battle.closeHint')} onClick={() => {
      setOpen(false)
      try { localStorage.setItem(HINT_KEY, '1') } catch { /* Yalnızca bu oturumda kapat. */ }
    }}>
      {t('battle.stanceHint')} <X size={14} />
    </button>
  )
}
