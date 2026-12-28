import { useEventRates } from '../../services/useLiveBulletin'
import { MoveText } from '../MoveIcon'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, MessageSquare, Signpost, Swords, X } from 'lucide-react'
import type { MapNpc, WorldRegion } from '../../types/rpg'
import { goalText } from '../../data/campaign'
import { prefersReducedMotion } from '../../utils/accessibility'
import { QuestStatus } from './QuestStatus'
import { ItemIcon } from '../ItemIcon'
import { questById, reward, type JournalCommand } from '../../utils/adventure'
import type { Choice } from '../../data/trainerDialogue'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { useMenuLayer } from '../../hooks/useMenuLayer'
import { PokemonPortrait } from '../PokemonPortrait'
import { signRoutes, type Interaction } from './interactions'
import type { GridPoint } from './pathfinding'

interface DialogueBoxProps {
  npc: MapNpc | null
  open: boolean
  onClose: () => void
  onChallenge?: (npc: MapNpc) => void
  defeated?: boolean
  bossAdvice?: string
  bossGateNotice?: string
  portraitSpeciesId?: string
  greeting?: string
  topics?: Choice[]
  questTopics?: Choice[]
  onJournal?: (command: JournalCommand) => boolean
  onAction?: (action: NonNullable<Choice['action']>) => void
}

export function Panel({ title, onClose, children, ...attrs }: React.PropsWithChildren<{
  title: string; onClose: () => void
}>) {
  const ref = useRef<HTMLDialogElement>(null)
  useMenuLayer(true, onClose, '.dialogue-box')
  useLayoutEffect(() => {
    const panel = ref.current!
    panel.showModal()
    panel.focus({ preventScroll: true })
    return () => panel.close()
  }, [])
  return (
    <dialog ref={ref} className="dialogue-box" role="dialog" aria-label={title} {...attrs}
      onClick={e => { if (e.target === ref.current) onClose() }}
      onCancel={e => { e.preventDefault(); onClose() }}>
      {children}
      <button type="button" className="dialogue-close" onClick={onClose} aria-label="Diyaloğu kapat" title="Kapat (Esc)">
        <X size={17} />
      </button>
    </dialog>
  )
}

export function SignpostPanel({ region, player, night, ice, onClose, onGo }: {
  region: WorldRegion; player: GridPoint; night: boolean; ice?: Set<string>
  onClose: () => void; onGo: (target: Interaction) => void
}) {
  const routes = signRoutes(region, player, ice)
  const note = FIELD_NOTES[region.id]
  return (
    <Panel title="Yol tabelası" onClose={onClose}>
      <div className="dialogue-avatar"><Signpost size={32} /></div>
      <div className="dialogue-body">
        <div className="dialogue-head"><strong>{region.name}</strong><span>Yol tabelası</span></div>
        <p className="dialogue-quote">{night ? note.night : note.day}</p>
        <span className="route-caption">Yürümek için bir hedef seç</span>
        <div className="dialogue-topics">
          {routes.map(({ target, steps, risk }) => (
            <button type="button" key={target.kind} data-route={target.kind} onClick={() => onGo(target)}>
              {target.name} <span>· {steps} adım</span>{risk > 0 && <small>Vahşi karşılaşma olabilir</small>}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  )
}

export const DialogueBox: React.FC<DialogueBoxProps> = props =>
  props.open && props.npc ? <Conversation key={props.npc.id} {...props} npc={props.npc} /> : null

function Conversation({ npc, onClose, onChallenge, defeated, bossAdvice, bossGateNotice, onAction, onJournal, questTopics = [], portraitSpeciesId, greeting, topics = [] }:
  DialogueBoxProps & { npc: MapNpc }) {
  const [history, setHistory] = useState<Choice[]>([])
  const current = history[history.length - 1]
  const quote = current?.answer ?? greeting ?? npc.quote
  const urgent = questTopics.filter(c => c.command?.type === 'finish' || c.pendingReward)
  const options = current ? current.next ?? [] : [...questTopics.filter(c => !urgent.includes(c)), ...topics]
  const visibleCount = current ? options.length : urgent.length ? 0 : Math.min(2, Math.max(1, questTopics.length))
  const lastAction = history.slice().reverse().find(c => c.command?.type === 'finish' || c.command?.type === 'claim' || c.pendingReward)
  const result = lastAction?.command
  const completed = result?.type === 'finish' || result?.type === 'claim' ? questById.get(result.id) : undefined
  const { gold } = useEventRates()
  const [error, setError] = useState('')
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { body.current?.closest('dialog')?.scrollTo(0, 0) }, [current])
  const [reduced] = useState(() => prefersReducedMotion())
  const [revealed, setRevealed] = useState(reduced ? quote.length : 0)
  const done = revealed >= quote.length

  useEffect(() => {
    if (done) return
    const timer = window.setInterval(() => setRevealed(n => Math.min(quote.length, n + 1)), 24)
    return () => window.clearInterval(timer)
  }, [done, quote])

  const choose = (choice: Choice) => {
    if (choice.command && !onJournal?.(choice.command)) {
      setError('İşlem kaydedilemedi. Teklif değişmiş olabilir. Günlüğünü kontrol et.')
      return
    }
    setError('')
    if (choice.action) {
      onAction?.(choice.action)
      if (choice.action !== 'report') return
    }
    setHistory(prev => [...prev, choice])
    setRevealed(reduced ? choice.answer.length : 0)
  }
  const topicButton = (choice: Choice) => (
    <button type="button" key={choice.question} data-choice={choice.action} data-quest={choice.command?.type ?? (questTopics.includes(choice) ? 'topic' : undefined)}
      onClick={() => choose(choice)}>{choice.question}</button>
  )
  const next = current && options.length === 1 && !options[0].action && !options[0].command ? options[0] : null
  const advance = () => {
    if (!done) setRevealed(quote.length)
    else if (next) choose(next)
    else onClose()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.toLowerCase() !== 'e') {
        if (e.key !== 'Enter' && e.key !== ' ') return
        if ((e.target as HTMLElement)?.closest('button, summary')) return
      }
      e.preventDefault()
      if (!e.repeat) advance()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const extraCount = Math.max(0, options.length - visibleCount)

  return (
    <Panel title={`${npc.name} diyaloğu`} onClose={onClose}
      data-dialogue-open="true" data-dialogue-npc={npc.id} data-dialogue-typing={!done}
      data-dialogue-progress={quote.length ? Math.round(100 * revealed / quote.length) : 100}>
      <div className="dialogue-shell">
        <div className="dialogue-header">
          <div className="dialogue-portrait">
            {portraitSpeciesId ? <PokemonPortrait speciesId={portraitSpeciesId} name={`${npc.name} takımının ilk Pokémon’u`} size={64} fit="contain" />
              : <span className="dialogue-avatar"><MessageSquare size={22} /></span>}
          </div>
          <div className="dialogue-head">
            <div className="dialogue-name-row">
              <strong>{npc.name}</strong>
              {defeated && <em className="dialogue-defeated">Yenildi</em>}
            </div>
            <span className="dialogue-role">{npc.title}</span>
          </div>
        </div>

        <div className="dialogue-body" ref={body}>
          {(!current || current.command?.type === 'visit') && urgent.map(choice => {
            const handIn = choice.command?.type === 'finish' ? choice.command : undefined
            const q = questById.get(handIn?.id ?? choice.pendingReward!)!
            return <button key={q.id} type="button" className="quest-action" data-quest={handIn ? 'finish' : 'reward'}
              onClick={() => choose(choice)}>
              <span><QuestStatus state={handIn ? 'ready' : 'reward'}/><strong>{choice.question}</strong>
                <small><ItemIcon item={reward(q, gold).item} /> {reward(q, gold).label}</small></span>
              <ChevronRight size={18} aria-hidden="true"/>
            </button>
          })}
          {completed && <div className="quest-receipt" role="status">
            <QuestStatus state={result?.type === 'claim' ? 'claimed' : 'completed'}/>
            <strong>{completed.title}</strong>
          </div>}
          {current && !completed && <p className="reply-echo">Sen · {current.question}</p>}
          <span className="sr-only" aria-live="polite">{quote}</span>
          <p className="dialogue-quote" onClick={advance}>
            <span aria-hidden="true"><MoveText text={quote.slice(0, revealed)} />{!done && <span className="dialogue-caret">▌</span>}</span>
          </p>
          {current?.goals && <div className="quest-contract">
            <strong>Bu bölgede yapacakların</strong>
            {current.goals.map(g => <span key={goalText(g)}>· {goalText(g)}</span>)}
            <b>Ödül · {current.prize}</b>
          </div>}
          {error && <p className="dialogue-error" role="alert">{error}</p>}
          {options.length > 0 && (
            <div className="dialogue-topics">
              {options.slice(0, visibleCount).map(topicButton)}
              {extraCount > 0 && (
                <details className="more-topics">
                  <summary>
                    <span>Diğer konular ({extraCount})</span>
                    <ChevronDown size={15} className="more-topics-chevron" aria-hidden="true" />
                  </summary>
                  <div className="dialogue-topics">{options.slice(visibleCount).map(choice => (
                    <button type="button" key={choice.question} data-choice={choice.action} data-quest={choice.command?.type ?? (questTopics.includes(choice) ? 'topic' : undefined)}
                      onClick={() => choose(choice)}>{choice.question}</button>
                  ))}</div>
                </details>
              )}
            </div>
          )}
        </div>

        {bossGateNotice && !current && (
          <div className="dialogue-advice" role="note" data-boss-gate-notice>{bossGateNotice}</div>
        )}
        {bossAdvice && !bossGateNotice && !current && onChallenge && (
          <div className="dialogue-advice" role="note" data-boss-advice>{bossAdvice}</div>
        )}
        <div className="dialogue-actions">
          <button type="button" className="dialogue-hint" onClick={advance}>
            <kbd>E</kbd> <span>{!done ? 'Tamamla' : next ? 'Devam' : 'Kapat'}</span>
          </button>
          {current && (
            <button type="button" className="dialogue-back" onClick={() => {
              setError('')
              setHistory([])
              setRevealed((greeting ?? npc.quote).length)
            }}>
              <ArrowLeft size={14} aria-hidden="true" /> <span>Başa dön</span>
            </button>
          )}
          {onChallenge && !current && (
            <button type="button" className="dialogue-challenge" data-dialogue-challenge={npc.id}
              disabled={Boolean(bossGateNotice)}
              onClick={() => !bossGateNotice && onChallenge(npc)}>
              <Swords size={15} aria-hidden="true" /> <span>{bossGateNotice ? 'Kilitli' : defeated ? 'Rövanş' : 'Savaş'}</span> <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </Panel>
  )
}
