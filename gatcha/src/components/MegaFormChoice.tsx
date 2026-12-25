import { X } from 'lucide-react'
import { TYPE_STYLES, typeNames } from '../data/typeChart'
import { MEGA_TURNS, type PokemonInstance } from '../types/battle'
import type { MegaChoice } from '../utils/battleEngine'
import { PokemonSprite } from './PokemonSprite'
import { TypeIcon } from './TypeIcons'

const stats = [
  ['atk', 'Saldırı'], ['def', 'Savunma'], ['spa', 'Özel saldırı'], ['spd', 'Özel savunma'], ['spe', 'Hız'],
] as const

interface Props {
  name: string
  forms: Record<MegaChoice, PokemonInstance>
  onChoose?: (choice: MegaChoice) => void
  onClose: () => void
}

export function MegaFormChoice({ name, forms, onChoose, onClose }: Props) {
  return (
    <div
      className={`fixed inset-0 z-[100] grid place-items-center bg-[var(--scrim)] p-2 ${onChoose ? '' : 'pointer-events-none'}`}
      onClick={e => { if (onChoose && e.target === e.currentTarget) onClose() }}
    >
      <section
        className="game-panel mega-preview w-full max-w-[450px] max-h-[96dvh] overflow-y-auto p-3 sm:p-4 text-[var(--ink)]"
        role={onChoose ? 'dialog' : 'status'}
        aria-modal={onChoose ? true : undefined}
        aria-labelledby="mega-choice-title"
        id="mega-preview-panel"
        data-mega-preview={onChoose ? undefined : 'open'}
        onKeyDown={e => {
          const key = e.key.toLowerCase()
          if (!e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && (key === 'x' || key === 'y')) onChoose?.(key)
        }}
      >
        <header className="mb-3 flex items-center gap-2">
          <h2 id="mega-choice-title" className="flex-1 font-extrabold text-base leading-tight">
            {name} · {onChoose ? 'Mega formunu seç' : 'Mega evrim'}
          </h2>
          <span className="rounded-full bg-[var(--warn-soft)] text-[var(--warn)] px-2 py-1 text-xs font-bold">{MEGA_TURNS} tur</span>
          {onChoose && <button type="button" aria-label="Vazgeç" data-back onClick={onClose}
            className="grid size-8 place-items-center rounded-xl bg-[var(--soft)] hover:bg-[var(--rule)]"><X size={17} /></button>}
        </header>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {(['x', 'y'] as const).map(choice => {
            const mon = forms[choice]
            const other = forms[choice === 'x' ? 'y' : 'x']
            const label = 'Mega ' + choice.toUpperCase()
            return (
              <button key={choice} type="button" data-mega-choice={choice} disabled={!onChoose}
                aria-label={label} aria-keyshortcuts={choice.toUpperCase()} onClick={() => onChoose?.(choice)}
                className={`flex flex-col rounded-2xl border-2 p-2 sm:p-3 transition-colors enabled:hover:border-current focus-visible:outline-2 focus-visible:outline-offset-2 ${choice === 'x'
                  ? 'text-[var(--info)] bg-[var(--info-soft)] border-[var(--info-line)]'
                  : 'text-[var(--special)] bg-[var(--special-soft)] border-[var(--special-line)]'}`}>
                <strong className="self-center font-black text-lg">{label}</strong>
                <PokemonSprite speciesId={mon.speciesId} name={mon.name} shiny={mon.shiny} side="front" still
                  className="size-[clamp(64px,18dvh,124px)] self-center" />
                <span className="flex flex-wrap justify-center items-center gap-1 my-1">
                  {mon.types.map(t => <span key={t} className={`type-chip ${TYPE_STYLES[t].pillBg} ${TYPE_STYLES[t].pillText}`}>
                    <TypeIcon type={t} className="w-3 h-3" colored />{typeNames[t]}
                  </span>)}
                </span>
                <span className="text-center font-bold text-xs mb-2">{mon.ability.name}</span>
                <span className="mt-auto rounded-xl bg-[var(--paper)] px-1 py-1 text-[11px] min-[380px]:px-2 min-[380px]:text-xs tabular-nums divide-y divide-[var(--rule)]">
                  {stats.map(([stat, title]) => (
                    <span key={stat} className="flex items-center justify-between gap-1 py-1">
                      <span className="font-medium text-[var(--muted)]">{title}</span>
                      <span className={mon.stats[stat] > other.stats[stat] ? 'font-black' : 'text-[var(--ink)] font-semibold'}>{mon.stats[stat]}</span>
                    </span>
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-center text-xs font-semibold text-[var(--muted)]">
          {onChoose ? 'Forma dokun veya X ya da Y tuşuna bas.' : 'Seçmek için Uyanış dolduğunda kısa bas.'}
        </p>
      </section>
    </div>
  )
}
