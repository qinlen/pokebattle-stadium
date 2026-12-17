import React, { useEffect, useRef, useState } from 'react'
import { Activity, ScrollText, Skull, Sparkles, Swords, Trophy, UserPlus, XCircle, Zap, type LucideIcon } from 'lucide-react'
import { LogEntry, PokemonInstance, PokemonType, ThemeMode } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'
import { PokeballIcon, TypeIcon } from './TypeIcons'
import { logKindMeta, type LogKind } from '../utils/logKinds'
import { TYPE_STYLES, typeNames } from '../data/typeChart'

const KIND_ICON: Record<LogKind, LucideIcon> = {
  move: Swords,
  ability: Zap,
  status: Activity,
  damage: Skull,
  sendout: UserPlus,
  win: Trophy,
  loss: XCircle,
  narrative: Sparkles,
}

interface BattleLogPanelProps {
  foeTeam: PokemonInstance[]
  foeActiveIndex: number
  logs: LogEntry[]
  logOpen: boolean
  themeMode?: ThemeMode
}

const logFilters = [
  { id: 'all', label: 'Tümü' },
  { id: 'you', label: 'Sen' },
  { id: 'foe', label: 'Rakip' },
] as const

function eventText(entry: LogEntry) {
  return entry.text.split(/([+−-]?\d+ HP\b)/g).map((part, index) =>
    index % 2 ? <strong key={index} className="whitespace-nowrap font-extrabold tabular-nums">{part}</strong> : part,
  )
}

function KindIcon({ kind }: { kind: LogKind }) {
  const Icon = KIND_ICON[kind] ?? Sparkles
  const meta = logKindMeta(kind)
  return (
    <span
      className="log-kind-icon mt-0.5 inline-grid shrink-0 place-items-center"
      data-log-tone={meta.tone}
      title={meta.label}
      aria-label={meta.label}
      role="img"
    >
      <Icon size={12} aria-hidden />
    </span>
  )
}

function TypeTag({ type, effectiveness }: { type: PokemonType; effectiveness: number }) {
  return (
    <span
      className={`log-type-chip ${TYPE_STYLES[type].pillBg} ${TYPE_STYLES[type].pillText}`}
      data-log-type={type}
      data-log-eff={effectiveness}
      title={`${typeNames[type]} · Süper etkili (×${effectiveness})`}
    >
      <TypeIcon type={type} className="w-3 h-3" colored />
      {typeNames[type]}
      <b>×{effectiveness}</b>
    </span>
  )
}

export const BattleLogPanel: React.FC<BattleLogPanelProps> = ({
  foeTeam,
  foeActiveIndex,
  logs,
  logOpen,
  themeMode = 'pastel',
}) => {
  const isCyber = themeMode === 'cyber'
  const [expanded, setExpanded] = useState(false)
  const fullLog = expanded || logOpen
  const [filter, setFilter] = useState<'all' | 'you' | 'foe'>('all')
  const scrollRef = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)

  const remainingFoes = foeTeam.filter((m) => !m.fainted).length
  const firstLog = logs[0]

  const filteredLogs = logs.filter((entry) => {
    if (!fullLog) return entry.turn === logs[logs.length - 1].turn
    if (filter === 'all') return true
    return entry.side === filter
  })

  useEffect(() => { followLatest.current = true }, [filter, fullLog, firstLog])
  useEffect(() => {
    const el = scrollRef.current
    if (el && followLatest.current) el.scrollTop = el.scrollHeight
  }, [filteredLogs.length, filter, fullLog, firstLog])

  return (
    <aside className="log-panel game-panel">
      <div className="foe-roster">
        <span>Rakip</span>
        <div className="flex min-w-0 items-center gap-1">
          {foeTeam.map((mon, idx) => {
            const isActive = idx === foeActiveIndex && !mon.fainted
            if (!mon.revealed) {
              return (
                <div
                  key={mon.uid}
                  className="grid w-7 min-w-0 aspect-square place-items-center rounded-full bg-[var(--paper)] border border-[var(--rule)] text-xs font-bold text-[var(--muted)]"
                  title="Henüz sahaya çıkmadı"
                  aria-label="Henüz sahaya çıkmadı"
                >
                  ?
                </div>
              )
            }
            return (
              <div
                key={mon.uid}
                className={`w-7 min-w-0 aspect-square rounded-full flex items-center justify-center border transition-all ${
                  isActive
                    ? 'bg-slate-100 border-teal-400 ring-2 ring-teal-200'
                    : mon.fainted
                    ? 'bg-slate-100 border-slate-200 opacity-45 grayscale'
                    : 'bg-slate-50 border-slate-200'
                }`}
                title={`${mon.name} · ${mon.currentHp}/${mon.maxHp} HP${isActive ? ' · Sahada' : mon.fainted ? ' · Bayıldı' : ''}`}
              >
                {mon.speciesId ? (
                  <PokemonSprite
                    speciesId={mon.speciesId}
                    shiny={mon.shiny}
                    name={mon.name}
                    side="icon"
                    fainted={mon.fainted}
                    className="w-full h-full"
                  />
                ) : (
                  <PokeballIcon state={mon.fainted ? 'fainted' : 'healthy'} className="w-5 h-5" />
                )}
              </div>
            )
          })}
        </div>
        <span className="whitespace-nowrap text-xs font-semibold text-[var(--muted)]">{remainingFoes} kaldı</span>
      </div>

      <div className="log-head">
        <button className="flex items-center gap-1.5 text-sm font-extrabold" aria-expanded={fullLog} onClick={() => setExpanded(!expanded)} disabled={logOpen}>
          <ScrollText size={17} className="hidden min-[360px]:block text-[var(--accent)]" /> {fullLog ? 'Savaş Günlüğü' : 'Son tur'}
        </button>
        {!fullLog ? <button className="text-xs font-bold text-[var(--accent)]" onClick={() => setExpanded(true)}>Tüm günlük</button> : (
        <div className="flex gap-0.5" role="group" aria-label="Günlüğü filtrele">
          {logFilters.map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={active}
                className={`px-1.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'text-white'
                    : 'bg-[var(--soft)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>)}
      </div>

      <div
        ref={scrollRef}
        role="log"
        aria-label="Savaş olayları"
        tabIndex={0}
        onScroll={({ currentTarget: el }) => {
          followLatest.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="flex-1 overflow-y-auto overscroll-contain px-3 pb-3 text-ui-sm battle-scroll"
      >
        {filteredLogs.map((entry, i) => {
          const prev = filteredLogs[i - 1]
          const newTurn = prev?.turn !== entry.turn
          const continuation = !newTurn && prev.side === entry.side &&
            (entry.kind === 'damage' || entry.kind === 'status' || entry.kind === 'ability')
          const sideColor = entry.side === 'you' ? 'text-[var(--accent)]' : isCyber ? 'text-rose-300' : 'text-rose-700'

          return (
            <React.Fragment key={entry.id}>
              {newTurn && (
                <h3 className="sticky top-0 z-10 flex items-center gap-2 bg-[var(--paper)] py-1.5 text-xs font-extrabold text-[var(--muted)]">
                  {entry.turn}. Tur
                  <span className="h-px flex-1 bg-[var(--rule)]" />
                </h3>
              )}
              {entry.kind === 'win' || entry.kind === 'loss' ? (
                <p className={`mt-2 flex items-center justify-center gap-1.5 rounded-lg p-2 text-center font-extrabold ${
                  entry.kind === 'win' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                }`} data-log-kind={entry.kind}>
                  <KindIcon kind={entry.kind} />
                  {entry.text}
                </p>
              ) : entry.side === 'system' ? (
                <p className="mb-1 flex items-start gap-1.5 text-[var(--muted)]" data-log-kind={entry.kind}>
                  <KindIcon kind={entry.kind} />
                  <span className="min-w-0 flex-1">{entry.text}</span>
                </p>
              ) : (
                <div className={`flex gap-2 break-words ${continuation ? 'pt-0.5' : 'pt-2'}`} data-log-kind={entry.kind}>
                  <div className={`w-9 shrink-0 text-center text-[11px] leading-[18px] font-extrabold ${sideColor}`}>
                    {!continuation && (
                      <>
                        {entry.side === 'you' ? 'Sen' : 'Rakip'}
                        {entry.kind === 'sendout' && entry.actorSpeciesId && (
                          <PokemonSprite
                            speciesId={entry.actorSpeciesId}
                            shiny={entry.actorShiny}
                            name={entry.actorName || ''}
                            side="icon"
                            className="mx-auto block w-6 h-6"
                          />
                        )}
                      </>
                    )}
                  </div>
                  <p className={`flex min-w-0 flex-1 items-start gap-1.5 border-l-2 pl-2 ${entry.side === 'you' ? 'border-teal-400' : 'border-rose-400'} ${
                    entry.kind === 'move' ? 'font-extrabold' : entry.kind === 'ability' ? 'font-bold text-[var(--muted)]' : 'font-medium'
                  }`}>
                    <KindIcon kind={entry.kind} />
                    <span className="min-w-0 flex-1">{eventText(entry)}</span>
                    {entry.moveType && entry.effectiveness !== undefined && entry.effectiveness >= 2 && (
                      <TypeTag type={entry.moveType} effectiveness={entry.effectiveness} />
                    )}
                  </p>
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>
    </aside>
  )
}
