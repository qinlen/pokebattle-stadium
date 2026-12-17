import React, { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { AvatarGrid } from './AvatarGrid'
import { PokemonSprite } from './PokemonSprite'
import { nextAvatarThreshold } from '../utils/avatarUnlock'

interface AvatarPickerModalProps {
  open: boolean
  caughtCount: number
  currentId: string
  onSelect: (speciesId: string) => void
  onClose: () => void
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  open,
  caughtCount,
  currentId,
  onSelect,
  onClose,
}) => {
  const [pickedId, setPickedId] = useState(currentId)

  useEffect(() => {
    if (open) setPickedId(currentId)
  }, [open, currentId])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const next = nextAvatarThreshold(caughtCount)

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Avatar seçici"
      data-avatar-picker="open"
    >
      <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)]">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--rule)]">
          <div>
            <h2 className="text-base font-black text-[var(--ink)]">Eğitmen Avatarı</h2>
            <span className="text-[11px] font-bold text-[var(--muted)]" data-avatar-caught={caughtCount}
              data-avatar-next={next ?? ''}>
              Yakalanan tür: {caughtCount} · {next === null ? 'Tüm avatarlar açık' : `Sıradaki avatar eşiği: ${next} tür`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-xl border border-[var(--rule)] bg-[var(--soft)] hover:bg-[var(--elev-2)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <AvatarGrid caughtCount={caughtCount} selectedId={pickedId} onPick={setPickedId} />
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <span className="w-11 h-11 rounded-full overflow-hidden border-2 border-[var(--accent-line)] bg-[var(--soft)] grid place-items-center">
                <PokemonSprite speciesId={pickedId} name={pickedId} side="icon" fillTarget={0.82} className="w-full h-full" />
              </span>
              <span className="text-xs font-extrabold text-[var(--muted)]" data-avatar-picked={pickedId}>
                Seçili avatar: {pickedId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelect(pickedId)
                onClose()
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[var(--accent)] text-[var(--paper)] font-extrabold text-sm shadow-[var(--shadow-1)] hover:scale-[1.02] transition-transform"
            >
              <Check className="w-4 h-4" /> Avatarı Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
