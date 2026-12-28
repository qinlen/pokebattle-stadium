import { useEventRates } from '../../services/useLiveBulletin'
import { Altar } from '../AdventureArt'
import { ItemIcon } from '../ItemIcon'
import { useLayoutEffect, useRef, useState } from 'react'
import { Archive, BookMarked, Check, Compass, Gift, Map as MapIcon, MapPin, PawPrint, Pin, PinOff, ScrollText, Trophy, X } from 'lucide-react'
import { campaign, campaignTitle, chapters, epilogue, goalParts } from '../../data/campaign'
import { QUEST_ARCHETYPE_LABEL, questArchetype } from '../../data/errands'
import { testimony } from '../../data/testimony'
import { WORLD_REGIONS } from '../../data/worldMaps'
import { QuestStatus } from './QuestStatus'
import { activeSides, charged, chargeOf, goalProgress, goalsOf, nextScene, quests, questStatus, reward, SHRINE_TILES, SHRINE_WINS,
  SIDE_LIMIT, type Journal, type JournalCommand, type Quest } from '../../utils/adventure'
import {
  ROADMAP_MILESTONES, milestoneReward,
  regionRoadmapSteps,
  trainerRankFor,
  type RoadmapSnapshot,
} from '../../utils/roadmap'
import type { PokemonInstance } from '../../types/battle'
import { bond, evolutionMemory, missionOf, partnerEnding, siteSolved } from '../../utils/partner'
import { PartnerIcon } from './PartnerSite'
import type { GridPoint } from './pathfinding'
import type { WorldRegion } from '../../types/rpg'
import { Panel } from './DialogueBox'
import './JournalPanel.css'

export function ShrineProgress({ journal, region }: { journal: Journal; region: WorldRegion }) {
  const charge = chargeOf(journal, region.id)
  return <div className="shrine-progress" data-charged={charged(charge)}>
    <strong><Altar size={48} /> {charged(charge) ? 'Bir çağrı hakkın hazır' : 'Bu bölgede bir çağrı hakkı kazan'}</strong>
    <label>Farklı kareler <progress value={charge.squares.length} max={SHRINE_TILES}/><b>{charge.squares.length}/{SHRINE_TILES}</b></label>
    <label>Vahşi Pokémon yen veya yakala <progress value={charge.wins} max={SHRINE_WINS}/><b>{charge.wins}/{SHRINE_WINS}</b></label>
    <small>Her çağrı iki sayacı da sıfırlar. Sunak savaşları sayılmaz. En fazla bir hak birikir.</small>
  </div>
}

export function JournalPanel({
  focusId,
  journal,
  region,
  name,
  party,
  roadmap,
  claimedMilestones = [],
  onClaimMilestone,
  onJournal,
  onGo,
  onClose,
}: {
  focusId?: string
  journal: Journal
  region: WorldRegion
  name: string
  onJournal: (cmd: JournalCommand) => boolean
  party: PokemonInstance[]
  roadmap?: RoadmapSnapshot
  claimedMilestones?: string[]
  onClaimMilestone?: (id: string) => boolean
  onGo: (npc: GridPoint) => void
  onClose: () => void
}) {
  const pages = useRef<HTMLDivElement>(null)
  const { gold } = useEventRates()
  const [tab, setTab] = useState(() => {
    if (!focusId) return 0
    if (journal.entries[focusId]?.finished) return 1
    return missionOf(journal, region.id)?.id === focusId ? 3 : 0
  })
  useLayoutEffect(() => {
    if (!focusId) return
    const item = pages.current?.querySelector<HTMLElement>('[data-quest-id="' + CSS.escape(focusId) + '"]')
    item?.focus({ preventScroll: true })
    item?.scrollIntoView({ block: 'start' })
  }, [focusId])
  const [cancelId, setCancelId] = useState('')
  const [notice, setNotice] = useState('')
  const companion = bond(journal)
  const mission = missionOf(journal, region.id)
  const partner = party.find(m => m.uid === companion?.uid)
  const scene = nextScene(journal)
  const number = scene ? campaign.indexOf(scene) : campaign.length
  const sides = activeSides(journal)
  const readyQuests = quests.filter(q => questStatus(journal, q) === 'ready')
  const progressing = sides.filter(q => !readyQuests.includes(q))
  const finished = quests.filter(q => journal.entries[q.id]?.finished)
  const unclaimed = finished.filter(q => !journal.entries[q.id].claimed)
  const readyMilestones = roadmap
    ? ROADMAP_MILESTONES.filter(m => !claimedMilestones.includes(m.id) && m.progress(roadmap) >= m.target).length
    : 0
  const tabs = [
    { key: 'quests', label: 'Görevler', icon: ScrollText },
    { key: 'rewards', label: 'Ödüller (' + unclaimed.length + ')', icon: Gift },
    { key: 'archive', label: 'Arşiv', icon: Archive },
    ...(roadmap ? [{ key: 'roadmap', label: readyMilestones ? 'Yol (' + readyMilestones + ')' : 'Yol Haritası', icon: MapIcon }] : []),
    ...(companion ? [{ key: 'partner', label: 'Yoldaş', icon: PawPrint }] : []),
  ] as const
  const activeKey = tabs[tab]?.key ?? 'quests'
  const act = (q: Quest, type: 'claim' | 'decline') => {
    setNotice(onJournal({ type, id: q.id }) ? type === 'claim' ? 'Ödül alındı · ' + q.title + ' · ' + reward(q, gold).label : 'Yan görev bırakıldı.' : 'İşlem kaydedilemedi.')
    setCancelId('')
  }
  const track = (id?: string | null) => {
    setNotice(onJournal({ type: 'track', id }) ? '' : 'Takip tercihi kaydedilemedi.')
  }
  const finale = !scene && epilogue(campaign.map(q => journal.entries[q.id].path), name) + partnerEnding(journal)
  const card = (q: Quest) => {
    const r = WORLD_REGIONS.find(world => world.id === q.region)!
    const person = r.npcs.find(n => n.id === q.owner)!
    const entry = journal.entries[q.id]
    const state = questStatus(journal, q)
    const ready = state === 'ready'
    const interviews = entry && goalsOf(q, entry.path).findIndex(g => goalParts(g)[0] === 'interview')
    const interviewOwner = interviews >= 0 && testimony[q.owner][q.owner] && !entry.credit[interviews].includes(q.owner)
    const witnesses = interviews >= 0 && entry && Object.entries(testimony[q.owner]).map(([id, line]) => {
      const npc = r.npcs.find(n => n.id === id)!
      return entry.credit[interviews].includes(id)
        ? <details key={id} className="witness"><summary><Check size={15}/> {npc.name}</summary>
          <strong>{line.question}</strong><p>{line.answer}</p><strong>{line.follow}</strong><p>{line.detail}</p></details>
        : <button key={id} className="witness" disabled={r.id !== region.id} onClick={() => onGo(npc)}>
          <MapPin size={15}/> {npc.name} · Yanına git</button>
    })
    const main = 'paths' in q
    const personal = 'route' in q
    const category = main ? 'Ana görev' : personal ? 'Yoldaş' : 'Yan görev'
    const archetype = !main && !personal ? questArchetype(q.goals) : null
    const pinned = journal.tracked === q.id
    const prize = reward(q, gold)
    const where = <small><MapPin size={13}/> {person.name} · {r.name}</small>
    if (activeKey === 'archive' && entry) return <details className="quest-page" key={q.id}>
      <summary>{q.title} <QuestStatus state={entry.claimed ? 'claimed' : 'reward'}/></summary>
      <small>{category}{archetype && ` · ${QUEST_ARCHETYPE_LABEL[archetype]}`} · {person.name} · {r.name}</small>
      <p>{q.intro}</p>
      {main && <><p>{q.reveal}</p><strong>{q.paths[entry.path].label}</strong><p>{q.paths[entry.path].result}</p></>}
      {witnesses}
      <p>{q.closing}</p>
      {entry.claimed ? <small><ItemIcon item={prize.item}/>{prize.label}</small> :
        <button className="quest-primary" onClick={() => act(q,'claim')}>Ödülü al · <ItemIcon item={prize.item} /> {prize.label}</button>}
    </details>
    return <article className="quest-page" key={q.id} tabIndex={-1} data-quest-id={q.id} data-state={state} data-pinned={pinned}>
      {ready && <QuestStatus state="ready"/>}
      {entry?.finished && <QuestStatus state="completed"/>}
      <div className="quest-heading">
        <div>
          <small>
            {category}{main && ' · ' + chapters[r.order - 1]}
            {archetype && <span className="quest-archetype-chip" data-archetype={archetype}>{QUEST_ARCHETYPE_LABEL[archetype]}</span>}
          </small>
          <h3>{q.title}</h3>
          {where}
        </div>
        {entry && !entry.claimed && <button className="track-toggle" aria-pressed={pinned}
          onClick={() => track(pinned ? undefined : q.id)}>
          {pinned ? <PinOff size={15}/> : <Pin size={15}/>}{pinned ? 'Sabiti kaldır' : 'Sabitle'}
        </button>}
      </div>
      {entry && !entry.finished && !ready && <>
        {goalProgress(q, entry).map(({ task, count, total, label }) =>
          <div className="goal-row" key={task} data-met={count >= total}>
            {count >= total ? <Check size={16}/> : <Compass size={15}/>}
            <span>{label}</span><b>{count}/{total}</b>
          </div>
        )}
        {witnesses}
        <details className="quest-story"><summary>Hikâyeyi oku</summary><p>{main ? q.paths[entry.path].response : q.intro}</p></details>
      </>}
      {!entry && personal && <p>{q.intro} {person.name} ile “Yoldaş” konusunu aç.</p>}
      {!entry && !personal && <p>{person.name} ile konuş ve “Hikâye” seçeneğini aç.</p>}
      <small className="quest-prize"><ItemIcon item={prize.item}/> {prize.label}</small>
      <div className="quest-actions">
      {entry?.finished
        ? <button className="quest-primary" onClick={() => act(q,'claim')}>Ödülü al</button>
        : <>
          {personal && !ready && entry && r.id === region.id && <button className="quest-primary" onClick={() => onGo(q)}>
            {siteSolved(journal, q) ? 'Kestirmeye git' : 'İşaretli yere git'}</button>}
          {r.id === region.id
            ? !interviewOwner && <button className="quest-primary" onClick={() => onGo(person)}>{ready ? 'Teslim için git · ' + person.name : person.name + ' · Yanına git'}</button>
            : <p>Bölge menüsünden {r.name} bölgesine geç.{r.order > region.order && ' Kilitliyse önceki bölgenin rozetini kazan.'}</p>}
          {!main && !personal && !ready && (cancelId === q.id
            ? <div><p>Bu görevdeki ilerlemen silinecek.</p><button onClick={() => act(q, 'decline')}>Evet, görevi bırak</button> <button onClick={() => setCancelId('')}>Vazgeç</button></div>
            : <button className="quest-abandon" onClick={() => setCancelId(q.id)}>Görevi bırak</button>)}
        </>}
      </div>
    </article>
  }
  return <Panel title="Macera günlüğü" onClose={onClose} data-journal="true">
    <div className="journal-body">
      <header><BookMarked size={24}/><div><small>MACERA GÜNLÜĞÜ</small><h2>{campaignTitle}</h2></div>
        <span>{number}/{campaign.length}<progress max={campaign.length} value={number} aria-label="Ana hikâye"/></span>
      </header>
      <nav aria-label="Günlük sayfaları">{tabs.map(({ key, label, icon: Icon }, i) =>
        <button key={key} data-roadmap-tab={key === 'roadmap' ? 'true' : undefined} aria-pressed={tab === i} onClick={() => { setTab(i); setNotice(''); setCancelId('') }}><Icon size={16}/>{label}</button>)}</nav>
      {notice && <div role="status">{notice}<button aria-label="Bildirimi kapat" onClick={() => setNotice('')}><X size={16}/></button></div>}
      <div className="journal-pages battle-scroll" key={activeKey} ref={pages}>
        {activeKey === 'quests' && <>
          {readyQuests.length > 0 && <section className="quest-priority" aria-label="Teslime hazır görevler">
            <h4>Hedefler tamamlandı · {readyQuests.length}</h4>
            {readyQuests.map(card)}
          </section>}
          {unclaimed.length > 0 && <button className="quest-action" onClick={() => setTab(1)}>
            <span><QuestStatus state="reward"/><strong>{unclaimed.length === 1 ? unclaimed[0].title : unclaimed.length + ' görevin ödülü hazır'}</strong></span>
            <span>Ödüllere git ›</span>
          </button>}
          {scene && !readyQuests.includes(scene) && card(scene)}
          {finale && <article className="quest-page"><h3>Son mektup</h3><p>{finale}</p></article>}
          <h4>Yan görevler · {sides.length}/{SIDE_LIMIT}</h4>
          {sides.length ? progressing.length ? progressing.map(card) : <p>Tüm yan görevlerin teslime hazır.</p> : (() => {
            const firstTrainer = region.npcs.find(n => n.role === 'trainer')
            return (
              <div className="quest-page" data-side-quest-hint>
                <p>Yoldaki eğitmenlere sor. Teklifler yürüdükçe ve günün saatiyle değişir.</p>
                {firstTrainer && (
                  <button type="button" className="quest-primary" onClick={() => onGo(firstTrainer)}>
                    <MapPin size={15} /> {firstTrainer.name} · Yanına git
                  </button>
                )}
              </div>
            )
          })()}
          {companion && mission && <button className="partner-link" data-partner-link onClick={() => {
            const partnerIdx = tabs.findIndex(t => t.key === 'partner')
            if (partnerIdx >= 0) setTab(partnerIdx)
          }}>
            <PartnerIcon route={mission.route}/><span>{companion.name} · {mission.title}</span>
            <small>{readyQuests.includes(mission) ? 'Teslime hazır' : journal.entries[mission.id]?.finished ? 'Tamamlandı' : journal.entries[mission.id] ? 'Yoldaşı aç' : 'Yoldaş görevi'} ›</small>
          </button>}
          {quests.filter(q => 'route' in q && q.id !== mission?.id && questStatus(journal, q) === 'active').map(card)}
          <details className="quest-shrine"><summary>Nadir sunak · {region.name}</summary><ShrineProgress region={region} journal={journal}/></details>
          <button className="track-auto" onClick={() => track(journal.tracked === null ? undefined : null)}>
            {journal.tracked === null ? 'Otomatik takibe dön' : 'Haritada takibi kapat'}
          </button>
        </>}
        {activeKey === 'roadmap' && roadmap && (() => {
          const rank = trainerRankFor(roadmap)
          return (
            <div className="roadmap-panel" data-roadmap-panel>
              <article className="quest-page roadmap-rank-card">
                <div className="roadmap-rank-top">
                  <Trophy size={20} style={{ color: rank.current.color }} />
                  <div>
                    <small>EĞİTMEN RÜTBESİ · {rank.rankIndex}/{rank.totalRanks}</small>
                    <h3>{rank.current.title}</h3>
                  </div>
                  <span className="roadmap-cap-pill" data-roadmap-level-cap={rank.levelCap}>
                    Seviye Eşiği Lv.{rank.levelCap}
                  </span>
                </div>
                <progress max={100} value={rank.progressPct} aria-label="Rütbe ilerlemesi" />
                <small>
                  {rank.points} puan{rank.next ? ` · Sonraki: ${rank.next.title} (${rank.next.minPoints})` : ' · Zirveye ulaştın'}
                </small>
              </article>

              <h4>Bölge Yol Haritası</h4>
              <div className="roadmap-regions">
                {WORLD_REGIONS.map(r => {
                  const steps = regionRoadmapSteps(r, roadmap)
                  const doneCount = steps.filter(s => s.done).length
                  return (
                    <article key={r.id} className={`quest-page roadmap-region ${r.id === region.id ? 'is-current' : ''}`}>
                      <div className="roadmap-region-head">
                        <strong>{r.order}. {r.name}</strong>
                        <span>{doneCount}/{steps.length}</span>
                      </div>
                      <div className="roadmap-step-grid">
                        {steps.map(step => (
                          <span key={step.id} className={`roadmap-step ${step.done ? 'is-done' : ''}`}>
                            {step.done ? '✓' : '○'} {step.label}
                            <small>{step.detail}</small>
                          </span>
                        ))}
                      </div>
                    </article>
                  )
                })}
              </div>

              <h4>Kilometre Taşı Ödülleri</h4>
              <div className="roadmap-milestones">
                {ROADMAP_MILESTONES.map(ms => {
                  const currentVal = ms.progress(roadmap)
                  const claimed = claimedMilestones.includes(ms.id)
                  const readyToClaim = !claimed && currentVal >= ms.target
                  return (
                    <article key={ms.id} className={`quest-page roadmap-milestone ${claimed ? 'is-claimed' : readyToClaim ? 'is-ready' : ''}`}>
                      <div className="roadmap-milestone-head">
                        <div>
                          <strong>{ms.title}</strong>
                          <small>{ms.description}</small>
                        </div>
                        <span className="roadmap-milestone-count">{Math.min(currentVal, ms.target)}/{ms.target}</span>
                      </div>
                      <progress max={ms.target} value={Math.min(currentVal, ms.target)} aria-label={ms.title} />
                      <div className="roadmap-milestone-foot">
                        <small>{milestoneReward(ms.reward, gold).label}</small>
                        {claimed ? (
                          <span className="roadmap-done-tag"><Check size={13} /> Alındı</span>
                        ) : readyToClaim && onClaimMilestone ? (
                          <button
                            type="button"
                            className="quest-primary"
                            data-milestone-claim={ms.id}
                            onClick={() => {
                              setNotice(onClaimMilestone(ms.id) ? `Ödül alındı · ${ms.title} · ${milestoneReward(ms.reward, gold).label}` : 'Ödül alınamadı.')
                            }}
                          >
                            Ödülü al
                          </button>
                        ) : null}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )
        })()}
        {activeKey === 'partner' && companion && mission && <>
          <article className="quest-page" data-partner-bond={companion.rank}>
            <small><PartnerIcon route={companion.route}/> {companion.path.name} · {companion.completed.length}/6 görev</small>
            <h3>{companion.first}{companion.form !== companion.origin && ' → ' + companion.name}</h3>
            <p>{companion.path.skill}</p>
            <strong>{companion.title} · {companion.score} bağ puanı</strong>
            <progress max={18} value={Math.min(18, companion.score)} aria-label="Yoldaş bağı"/>
            <small>Birlikte zafer +1 · Yoldaş görevi +3</small>
            {companion.rank < 3 && <small>Sonraki bağ seviyesi · {[3,8,18][companion.rank]} puan</small>}
            {!partner ? <b>PC kutusunda. Görev noktasına giderken takımına al.</b>
              : partner.currentHp <= 0 && <b>Önce şifa kampında dinlenin.</b>}
            <p>{companion.wins} ortak zafer{companion.regions.length > 0 && ' · ' +
              companion.regions.map(id => WORLD_REGIONS.find(r => r.id === id)?.name).join(', ')}</p>
            {companion.form !== companion.origin && <p>{evolutionMemory(companion.origin, companion.form)}</p>}
          </article>
          <h4>{region.name}</h4>
          {journal.entries[mission.id]?.finished
            ? <article className="quest-page"><QuestStatus state={journal.entries[mission.id].claimed ? 'claimed' : 'reward'}/><h3>{mission.title}</h3><p>{mission.closing}</p>
              {!journal.entries[mission.id].claimed && <button className="quest-primary" onClick={() => act(mission,'claim')}>Ödülü al · <ItemIcon item={reward(mission, gold).item} /> {reward(mission, gold).label}</button>}
              <button className="quest-primary" onClick={() => onGo(mission)}>Kestirmeye git</button></article>
            : card(mission)}
          {companion.completed.length > 0 && <h4>Birlikte yaşadıklarımız</h4>}
          {companion.completed.map(m => <details key={m.id} className="quest-page">
            <summary>{WORLD_REGIONS.find(r => r.id === m.region)?.name} · {m.title}</summary>
            <p>{m.right}</p><p>{m.closing}</p></details>)}
        </>}
        {activeKey === 'rewards' && (unclaimed.length ? unclaimed.map(card) : <p>Bekleyen ödülün yok. Görevi bitirip sonucu eğitmene anlattığında ödülün burada görünür.</p>)}
        {activeKey === 'archive' && (finished.length ? finished.map(card) : <p>Tamamladığın hikâyeler ve verdiğin kararlar burada saklanır.</p>)}
      </div>
    </div>
  </Panel>
}
