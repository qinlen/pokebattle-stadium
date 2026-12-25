import { MoveText } from './MoveIcon'
import { useState } from 'react'
import { X } from 'lucide-react'

const HINT_KEY = 'pokebattle.mechanicHintSeen.v1'

export function MechanicHint({ enabled, prompt }: { enabled: boolean; prompt: string }) {
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(HINT_KEY) !== '1' } catch { return false }
  })
  if (!open || !enabled) return <span className="battle-prompt" role="status"><MoveText text={prompt} /></span>
  return (
    <button className="mechanic-hint" aria-label="İpucunu kapat" onClick={() => {
      setOpen(false)
      try { localStorage.setItem(HINT_KEY, '1') } catch { /* Yalnızca bu oturumda kapat. */ }
    }}>
      Hız duruşu sıranı öne alabilir. <X size={14} />
    </button>
  )
}
