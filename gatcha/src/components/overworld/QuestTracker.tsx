import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, ChevronUp, CircleCheck, Gift, Pin, PinOff, Repeat2, ScrollText } from 'lucide-react'
import { questStatus, type Journal, type JournalCommand, type Quest } from '../../utils/adventure'
import type { questDestination, questTracker } from '../../utils/questTracker'
import type { GridPoint } from './pathfinding'
import { useI18n } from '../../i18n'
import { STORY_TITLES_EN } from '../../i18n/enContent'
import './QuestTracker.css'

type Props = {
  journal: Journal
  player: GridPoint
  destination: ReturnType<typeof questDestination>
  tracker: ReturnType<typeof questTracker>
  onJournal: (command: JournalCommand) => boolean
  onGo: (point: GridPoint) => void
  onOpen: (id?: string) => void
}

export function QuestTracker({ journal, player, destination, tracker, onJournal, onGo, onOpen }: Props) {
  const { t, lang } = useI18n()
  const [folded, setFolded] = useState(false)
  const [notice, setNotice] = useState<{ title: string; text: string; id?: string }>()
  const previous = useRef(journal)
  const current = tracker.target ?? tracker.preview
  const titleOf = useCallback((q: Quest) =>
    lang === 'en' && 'paths' in q ? STORY_TITLES_EN[q.owner] ?? q.title : q.title, [lang])
  useEffect(() => {
    const before = previous.current
    previous.current = journal
    if (before.entries === journal.entries) return
    const updates = tracker.choices.filter(q => {
      const state = questStatus(journal, q)
      return (state === 'ready' || state === 'reward') && questStatus(before, q) !== state
    })
    const first = updates[0]
    if (first) setNotice({
      title: titleOf(first) + (updates.length > 1 ? ' +' + (updates.length - 1) : ''),
      text: t(journal.entries[first.id].finished ? 'map.questDone' : 'map.questReady'),
      id: first.id,
    })
  }, [journal, tracker.choices, titleOf, t])
  useEffect(() => {
    if (!notice) return
    const handle = window.setTimeout(() => setNotice(undefined), 3200)
    return () => window.clearTimeout(handle)
  }, [notice])

  if (!current && !notice) return null
  const track = (id?: string) => {
    if (!onJournal({ type: 'track', id })) setNotice({ title: t('map.tracker'), text: t('map.cannotSave') })
    else setNotice(undefined)
  }
  const pinned = !!journal.tracked
  const next = tracker.choices.length > 1
    ? tracker.choices[(tracker.choices.findIndex(q => q.id === current?.q.id) + 1) % tracker.choices.length] : undefined
  const go = destination && destination.name + ' · ' + t('map.goObjective')
  const foldLabel = t(folded ? 'map.unfoldQuest' : 'map.foldQuest')
  const pinLabel = t(pinned ? 'map.unpinQuest' : 'map.pinQuest')
  const Icon = current?.state === 'reward' ? Gift : current?.state === 'ready' ? CircleCheck : ScrollText
  const roleKind = tracker.target ? 'active' : 'preview'
  const roleLabel = t(tracker.target ? 'map.questRoleActive' : 'map.questRoleStory')

  return <section className="quest-tracker" aria-label={t('map.tracker')} data-folded={folded} data-quest-kind={roleKind}>
    <div className="tracker-strip">
      <div className="tracker-tools">
        <button type="button" aria-label={foldLabel} title={foldLabel} aria-expanded={!folded} onClick={() => setFolded(!folded)}>
          {folded ? <ChevronDown/> : <ChevronUp/>}
        </button>
        {!folded && destination && <button type="button" className="tracker-go" aria-label={go} title={go}
          onClick={() => onGo(destination)}>
          <ArrowUp strokeWidth={3} style={{ transform: 'rotate(' + Math.atan2(destination.x - player.x, player.y - destination.y) + 'rad)' }} />
        </button>}
      </div>
      {current && <button type="button" className="tracker-focus" data-tracked={current.q.id} data-state={current.state}
        title={roleLabel + ' · ' + titleOf(current.q) + ' · ' + current.action + ' · ' + t('map.openJournal')} onClick={() => onOpen(current.q.id)}>
        <span>
          <Icon/>
          <em className="tracker-role" data-quest-role={roleKind}>{roleLabel}</em>
          <strong>{titleOf(current.q)}</strong>
          {current.progress && <b>{current.progress}</b>}
        </span>
        {!folded && <span>{current.action}</span>}
      </button>}
      {!folded && tracker.target && <div className="tracker-tools">
        <button type="button" aria-pressed={pinned} aria-label={pinLabel} title={pinLabel}
          onClick={() => track(pinned ? undefined : current?.q.id)}>{pinned ? <PinOff/> : <Pin/>}</button>
        {next && <button type="button" aria-label={t('map.nextQuest') + ' · ' + titleOf(next)}
          title={t('map.pinQuest') + ' · ' + titleOf(next)} onClick={() => track(next.id)}><Repeat2/></button>}
      </div>}
    </div>
    {notice && <div role="status" className="tracker-notice">
      <button type="button" onClick={() => { setNotice(undefined); onOpen(notice.id) }}>
        <CircleCheck/><span><b>{notice.text}</b>{notice.title}</span>
      </button>
    </div>}
  </section>
}
