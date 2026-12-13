import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, MessageSquare, Swords, X } from 'lucide-react'
import type { MapNpc } from '../../types/rpg'
import { PokemonPortrait } from '../PokemonPortrait'

interface DialogueBoxProps {
  npc: MapNpc | null
  open: boolean
  onClose: () => void
  onChallenge?: (npc: MapNpc) => void
  defeated?: boolean
  portraitSpeciesId?: string
}

const CHAR_MS = 24

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  npc,
  open,
  onClose,
  onChallenge,
  defeated = false,
  portraitSpeciesId,
}) => {
  const quote = npc?.quote ?? ''
  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const [revealed, setRevealed] = useState(reduced ? quote.length : 0)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!open || !npc) return
    setRevealed(reduced ? quote.length : 0)
    if (reduced) return
    let index = 0
    timer.current = window.setInterval(() => {
      index += 1
      setRevealed(index)
      if (index >= quote.length && timer.current !== null) {
        window.clearInterval(timer.current)
        timer.current = null
      }
    }, CHAR_MS)
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current)
      timer.current = null
    }
  }, [open, npc, quote, reduced])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key.toLowerCase() === 'e' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (revealed < quote.length) setRevealed(quote.length)
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, revealed, quote.length, onClose])

  if (!open || !npc) return null

  const done = revealed >= quote.length

  return (
    <div
      className="dialogue-box"
      role="dialog"
      aria-modal="false"
      aria-label={`${npc.name} diyaloğu`}
      data-dialogue-open="true"
      data-dialogue-npc={npc.id}
      data-dialogue-typing={done ? 'false' : 'true'}
      data-dialogue-progress={quote.length ? Math.round((revealed / quote.length) * 100) : 100}
      onClick={() => (done ? onClose() : setRevealed(quote.length))}
    >
      <div className="dialogue-portrait">
        {portraitSpeciesId ? (
          <PokemonPortrait speciesId={portraitSpeciesId} name={npc.name} size={96} />
        ) : (
          <span className="dialogue-avatar" aria-hidden="true">
            <MessageSquare size={26} />
          </span>
        )}
      </div>
      <div className="dialogue-body">
        <div className="dialogue-head">
          <strong>{npc.name}</strong>
          <span>{npc.title}</span>
          {defeated && <em className="dialogue-defeated">Yenildi</em>}
          <button type="button" className="dialogue-close" onClick={onClose} aria-label="Diyaloğu kapat">
            <X size={14} />
          </button>
        </div>
        <p className="dialogue-quote">
          {quote.slice(0, revealed)}
          {!done && <span className="dialogue-caret" aria-hidden="true">▌</span>}
        </p>
        <div className="dialogue-actions">
          <span className="dialogue-hint">
            <kbd>E</kbd> {done ? 'Kapat' : 'Tamamla'}
          </span>
          {onChallenge && (
            <button
              type="button"
              className="dialogue-challenge"
              data-dialogue-challenge={npc.id}
              onClick={(event) => {
                event.stopPropagation()
                onChallenge(npc)
              }}
            >
              <Swords size={14} /> {defeated ? 'Rövanş' : 'Savaş'} <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
