import { MoveText } from './MoveIcon'
import { useEffect, useMemo, useState } from 'react'
import { SkipForward, Swords, X } from 'lucide-react'
import type { LogEntry } from '../types/battle'
import { replayHighlights } from '../utils/replay'
import { prefersReducedMotion } from '../utils/accessibility'
import { useMenuLayer } from '../hooks/useMenuLayer'
import { PokemonSprite } from './PokemonSprite'

const BEAT_MS = 1500

export function BattleReplay({ logs, onClose }: { logs: LogEntry[]; onClose: () => void }) {
  const beats = useMemo(() => replayHighlights(logs), [logs])
  const [index, setIndex] = useState(0)
  useMenuLayer(true, onClose)

  useEffect(() => {
    if (index >= beats.length - 1) return
    const reduced = prefersReducedMotion()
    const timer = window.setTimeout(() => setIndex(current => current + 1), reduced ? 600 : BEAT_MS)
    return () => window.clearTimeout(timer)
  }, [index, beats.length])

  if (!beats.length) return null
  const beat = beats[Math.min(index, beats.length - 1)]
  const last = index >= beats.length - 1

  return (
    <div role="dialog" aria-modal="true" aria-label="Savaş özeti"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] shadow-[var(--shadow-2)]"
        data-replay-beat={beat.id} data-replay-index={index}>
        <header className="flex items-center justify-between gap-2 border-b border-[var(--rule)] px-4 py-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Swords size={18} className="text-[var(--accent)]" /> Savaş özeti
          </h2>
          <button type="button" aria-label="Özeti kapat" onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-xl hover:bg-[var(--soft)]"><X size={18} /></button>
        </header>

        <div className="flex items-center gap-3 px-4 py-3">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[var(--rule)] bg-[var(--soft)]">
            {beat.actorSpeciesId ? (
              <PokemonSprite speciesId={beat.actorSpeciesId} shiny={beat.actorShiny} name={beat.actorName ?? ''}
                side="icon" className="h-14 w-14" />
            ) : (
              <Swords size={22} className="text-[var(--muted)]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-[var(--muted)]">
              <span className="rounded-full bg-[var(--soft)] px-1.5 py-0.5">Tur {beat.turn}</span>
              <span>{beat.label}</span>
              {beat.damage > 0 && (
                <span className="rounded-full bg-[var(--danger-soft)] px-1.5 py-0.5 text-[var(--danger)]">−{beat.damage} HP</span>
              )}
            </div>
            <p className="mt-1 text-sm font-bold leading-snug" aria-live="polite"><MoveText text={beat.text} /></p>
          </div>
        </div>

        <div className="flex items-center gap-1 px-4 pb-2" aria-hidden="true">
          {beats.map((item, i) => (
            <span key={item.id}
              className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-[var(--accent)]' : 'bg-[var(--soft)]'}`} />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--rule)] px-4 py-2">
          <span className="text-[11px] font-bold text-[var(--muted)]">{index + 1} / {beats.length}</span>
          <button type="button" onClick={last ? onClose : () => setIndex(beats.length - 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-extrabold text-[var(--paper)]">
            <SkipForward size={14} /> {last ? 'Kapat' : 'Özeti bitir'}
          </button>
        </div>
      </div>
    </div>
  )
}
