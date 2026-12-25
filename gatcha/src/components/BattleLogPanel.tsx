import { MoveIcon, MoveText } from './MoveIcon'
import React, { useEffect, useRef, useState } from 'react'
import { Activity, Gauge, HeartPulse, ScrollText, Skull, Sparkles, Swords, Trophy, UserPlus, XCircle, Zap, type LucideIcon } from 'lucide-react'
import { LogEntry, PokemonInstance, ThemeMode } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'
import { PokeballIcon, TypeIcon } from './TypeIcons'
import { logKindMeta, type LogKind } from '../utils/logKinds'
import { typeNames } from '../data/typeChart'
import { battlePace, cycleBattlePace, subscribeBattlePace } from '../utils/battlePace'
import './BattleLogPanel.css'

const KIND_ICON: Record<LogKind, LucideIcon> = {
  move: Swords,
  ability: Zap,
  status: Activity,
  damage: Zap,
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

function eventText(entry: LogEntry, compact: boolean) {
  if (entry.kind === 'move' && entry.moveName && !entry.text.includes('yansıttı')) return <>
    {entry.actorName} · <b>{entry.moveName}</b>
    {entry.targetName && <> → {entry.targetName}</>}
  </>
  if (entry.kind === 'damage' && entry.moveName) return <>
    {compact && <span className="attack-repeat">{entry.actorName} · <MoveIcon move={entry.moveName} size={16} />{entry.moveName} → </span>}
    {entry.targetName}
  </>
  return entry.text.split(/([+−-]?\d+ HP\b)/g).map((part, index, parts) => {
    if (index % 2 === 0) return <MoveText key={index} text={part} />
    const heal = (parts[index + 1] ?? '').startsWith(' yeniledi') || part.startsWith('+')
    return <b key={index} className={heal ? 'positive' : 'negative'}>{part}</b>
  })
}

function BattleEvent({ entry, compact = false }: { entry: LogEntry; compact?: boolean }) {
  const Icon = entry.outcome === 'faint' ? Skull : entry.outcome ? XCircle :
    (entry.hpChange ?? 0) > 0 ? HeartPulse : KIND_ICON[entry.kind]
  const side = entry.side === 'you' ? 'Sen' : entry.side === 'foe' ? 'Rakip' : ''
  const targeted = entry.kind === 'status' && entry.targetName && entry.actorName !== entry.targetName
  const type = entry.moveType
  const effect = entry.effectiveness
  return (
    <span className="battle-event" data-log-kind={entry.kind} data-outcome={entry.outcome} data-side={entry.side}>
      <span className="event-source">
        {entry.kind === 'move' && type && entry.moveName && !entry.text.includes('yansıttı')
          ? <span role="img" aria-label={typeNames[type]}><MoveIcon move={entry.moveName} size={18} /></span>
          : <Icon size={14} role="img" aria-label={logKindMeta(entry.kind).label} />}
        {side && <b>{side}{targeted && " →"}</b>}
      </span>
      <span className="event-message">{eventText(entry, compact)}</span>
      {entry.kind === 'damage' && entry.hpChange !== undefined && (
        <span className="event-stats">
          <b className="negative">{entry.hpChange} HP</b>
          {entry.critical && <b className="important">Kritik!</b>}
          {type && effect !== undefined && effect !== 1 && (
            <b className="log-type-chip" data-log-type={type} data-log-eff={effect}
              title={`${typeNames[type]} · ${effect > 1 ? 'Süper etkili' : 'Az etkili'}`}>
              <TypeIcon type={type} className="size-3" colored />×{effect}
            </b>
          )}
        </span>
      )}
    </span>
  )
}

export function BattleTicker({ logs, onOpen }: { logs: LogEntry[]; onOpen: () => void }) {
  const [pace, setPace] = useState(battlePace)
  useEffect(() => subscribeBattlePace(() => setPace(battlePace())), [])
  const last = logs[logs.length - 1]
  return (
    <div className="battle-ticker">
      <button type="button" className="open-history" aria-label="Savaş günlüğünü aç" aria-haspopup="dialog" onClick={onOpen}>
        <ScrollText size={17} aria-hidden />
        <span className="open-title">Günlük</span>
        <span className="battle-feed" role="status" aria-atomic="true" title={last?.text}>
          {last && <BattleEvent entry={last} compact />}
        </span>
      </button>
      <button type="button" className="pace-switch" aria-label={`Savaş hızı · ${pace.label}`}
        title="Savaş hızını değiştir" onClick={() => setPace(cycleBattlePace())}>
        <Gauge size={16} aria-hidden />{pace.label}
      </button>
    </div>
  )
}

export const BattleLogPanel: React.FC<BattleLogPanelProps> = ({
  foeTeam,
  foeActiveIndex,
  logs,
}) => {
  const [filter, setFilter] = useState<'all' | 'you' | 'foe'>('all')
  const scrollRef = useRef<HTMLDivElement>(null)
  const followLatest = useRef(true)
  const remainingFoes = foeTeam.filter(m => !m.fainted).length
  const filteredLogs = filter === 'all' ? logs : logs.filter(entry => entry.side === filter)
  useEffect(() => { followLatest.current = true }, [filter])
  useEffect(() => {
    const el = scrollRef.current
    if (el && followLatest.current) el.scrollTop = el.scrollHeight
  }, [filteredLogs.length, filter])

  return (
    <aside className="log-panel game-panel battle-logbook">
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
                  <PokeballIcon ball={mon.caughtBall} state={mon.fainted ? 'fainted' : 'healthy'} className="w-5 h-5" />
                )}
              </div>
            )
          })}
        </div>
        <span className="whitespace-nowrap text-xs font-semibold text-[var(--muted)]">{remainingFoes} kaldı</span>
      </div>

      <div className="log-head">
        <strong>Savaş Günlüğü</strong>
        <div role="group" aria-label="Günlüğü filtrele">
          {logFilters.map(tab => (
            <button key={tab.id} type="button" onClick={() => setFilter(tab.id)} aria-pressed={filter === tab.id}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div ref={scrollRef} role="log" aria-label="Savaş olayları" tabIndex={0}
        onScroll={({ currentTarget: el }) => {
          followLatest.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }} className="log-list battle-scroll">
        {filteredLogs.map((entry, i) => (
          <React.Fragment key={entry.id}>
            {filteredLogs[i - 1]?.turn !== entry.turn && <h3>{entry.turn}. Tur</h3>}
            <BattleEvent entry={entry} />
          </React.Fragment>
        ))}
      </div>
    </aside>
  )
}
