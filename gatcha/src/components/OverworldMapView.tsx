import { QuestTracker } from './overworld/QuestTracker'
import './overworld/Exploration.css'
import { ItemIcon } from './ItemIcon'
import { RegionBadge, Altar } from './AdventureArt'
import { useMenuLayer } from '../hooks/useMenuLayer'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight, Monitor, Award, Heart, ShoppingBag, DoorOpen, Star,
  BookMarked,
  CircleCheck,
  Gift,
  ChevronDown,
  Compass,
  Gamepad2,
  LocateFixed,
  Lock,
  Map as MapIcon,
  BookOpen,
  HelpCircle,
  Leaf,
  Menu,
  Settings,
  RotateCcw,
  X,
  Search,
  Swords,
  Users,
  Warehouse,
} from 'lucide-react'
import { regionGate, WORLD_REGIONS } from '../data/worldMaps'
import { typeNames } from '../data/typeChart'
import { TYPE_PALETTE } from '../data/typePalette'
import { TypeIcon } from './TypeIcons'
import { chanceText, RarityBadge } from './RarityBadge'
import { ivQuality } from '../utils/pokemonStats'
import { DaylightClock, type Daylight } from './Daylight'
import { mapTint } from '../utils/dayNight'
import { soundEngine, type AmbienceKind } from '../utils/soundEngine'
import { ConfirmAction } from './ConfirmAction'
import { shopEntry } from '../data/shop'
import { trainerRewards } from '../utils/progression'
import { releaseReward, releaseRewardLabel } from '../utils/releaseReward'
import { extraIvChance, farewellGift } from '../utils/traceHunt'
import { traceBoost } from '../utils/traceTargets'
import { HIGHLIGHT_LABEL } from '../utils/individuality'
import { PokemonInstance } from '../types/battle'
import { InventoryState, MapNpc, PokedexDiscoveryStatus, WorldRegion } from '../types/rpg'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import { HudControls, InteractHint } from './overworld/HudControls'
import { DialogueBox, SignpostPanel } from './overworld/DialogueBox'
import { mapInteractions, withinReach } from './overworld/interactions'
import type { GridPoint } from './overworld/pathfinding'
import { PartnerSite } from './overworld/PartnerSite'
import { missionOf, siteSolved } from '../utils/partner'
import { JournalPanel } from './overworld/JournalPanel'
import { questChoices } from '../data/questDialogue'
import { questDestination, questTracker } from '../utils/questTracker'
import type { Journal, JournalCommand, ShrineResult } from '../utils/adventure'
import { FieldPanel, type FieldDetail } from './overworld/FieldPanel'
import { localClues, stories as fieldStories, type StoryLog, type StoryStage } from '../data/fieldStories'
import { chanceLabel, encountersFor } from '../data/encounters'
import { trainerConversation } from '../data/trainerDialogue'
import { TileGround } from './overworld/TileGround'
import { MapStage } from './overworld/MapStage'
import type { TrailRoute } from '../utils/trail'
import type { WorldMark } from '../utils/worldMarks'
import { EVENT_PHASE_LABEL, eventPhaseAt, eventProfile, eventRemainingMs, type NaturalEvent } from '../utils/naturalEvents'
import {
  PartyPanelContent, PartySlot,
  SlideOverDrawer,
  TrainersPanelContent,
} from './overworld/SideDrawers'
import { useOverworldMovement } from './overworld/useOverworldMovement'
import type { ExplorationMap } from '../utils/exploration'

const AMBIENCE_BY_REGION: Record<string, AmbienceKind> = {
  'verdant-meadow': 'wind',
  'azure-coast': 'wave',
  'crimson-caldera': 'cave',
  'obsidian-mines': 'cave',
  'aether-ruins': 'wind',
  'apex-sanctum': 'cave',
}

interface OverworldMapViewProps {
  daylight: Daylight
  trainerName: string
  avatarSpeciesId?: string
  region: WorldRegion
  playerPos: { x: number; y: number }
  eventSteps?: number
  memoryCount?: number
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  defeatedNpcIds: string[]
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
  tipsHidden: boolean
  onToggleTips: () => void
  wildProgress: 'start' | 'seen' | 'caught'
  mapBanner: string
  repairCost: number
  rematchHints: Record<string, string>
  onRepair: (uid?: string) => void
  inputLocked?: boolean
  onMoveStep: (dx: number, dy: number) => void
  onTeleportRegion: (regionId: string) => void
  stories: StoryLog
  onStory: (id: string, stage: StoryStage) => void
  onRest: () => void
  journal: Journal
  onJournal: (command: JournalCommand) => boolean
  onCallShrine: () => ShrineResult
  onTriggerSearchWild: () => void
  onChallengeNpc: (npc: MapNpc) => void
  onOpenBag: (mode: 'bag' | 'shop') => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSummon: () => void
  freeSummonReady?: boolean
  onOpenAvatarPicker?: () => void
  onOpenSettings: () => void
  onInspectPokemon: (mon: PokemonInstance) => void
  onSwapPartyWithPc: (partyIdx: number, pcIdx: number) => void
  onReleasePokemon: (uid: string) => void
  onSetLeadPokemon: (partyIdx: number, destination?: number) => void
  onRegionExplored?: (regionId: string) => void
  readExploration: () => ExplorationMap | null
  onSaveExploration: (map: ExplorationMap) => boolean
  freeArenaEnabled?: boolean
  onSwitchToFreeArena: () => void
  onResetAdventure: () => void
  trail?: TrailRoute | null
  marks?: WorldMark[]
  iceTiles?: Set<string>
  now?: number
  event?: NaturalEvent | null
  eventNow?: number
}

function StoragePortrait({ mon, slot }: { mon: PokemonInstance; slot: number }) {
  const quality = ivQuality(mon.ivs)
  const hp = mon.currentHp / mon.maxHp
  return <>
    <span className="pc-art" style={{ '--species-color': TYPE_PALETTE[mon.types[0]].base } as React.CSSProperties}>
      <small>{String(slot).padStart(2, '0')}</small>
      <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} dexNumber={mon.dexNumber}
        side="front" still className="size-full" />
      <span className="pc-types">{mon.types.map(type =>
        <span key={type} title={typeNames[type]}><TypeIcon type={type} colored className="size-4" /></span>)}</span>
    </span>
    <span className="pc-stats">
      <strong title={mon.name}>{mon.shiny && <span className="pc-star" title="Shiny">★ </span>}{mon.name}</strong>
      <span><b>Lv. {mon.level}</b><b title={quality.label}>IV %{quality.percent}</b></span>
      <span className="pc-hp"><span style={{ width: hp * 100 + '%', backgroundColor: hp > .5 ? '#17b985' : hp > .2 ? '#f8af39' : '#ed5660' }} /></span>
      <span><b>{mon.currentHp ? 'HP' : 'Baygın'}</b>{mon.currentHp}/{mon.maxHp}</span>
    </span>
  </>
}

type PcStorageProps = Pick<OverworldMapViewProps, 'party' | 'pcBox' | 'onInspectPokemon' | 'onSwapPartyWithPc' | 'onReleasePokemon'> & {
  onClose: () => void
}

function PcStorage({ party, pcBox, onInspectPokemon, onSwapPartyWithPc, onReleasePokemon, onClose }: PcStorageProps) {
  const [partyIdx, setPartyIdx] = useState(0)
  const [boxUid, setBoxUid] = useState<string | null>(null)
  const [pendingSwap, setPendingSwap] = useState<{ from: string, to: string } | null>(null)
  const [releaseUid, setReleaseUid] = useState<string | null>(null)
  const releasing = releaseUid && pcBox.find(mon => mon.uid === releaseUid)
  const releaseGain = releasing ? releaseReward(releasing) : null
  const gift = releasing ? farewellGift(releasing) : null
  const boxIdx = pcBox.findIndex(mon => mon.uid === boxUid)
  const stored = pcBox[boxIdx]
  const member = party[partyIdx]
  const selected = stored ?? member
  const location = stored ? 'PC ' + (boxIdx + 1) : 'Takım ' + (partyIdx + 1)

  const swap = (from: number, to: number) => {
    if (from < 0 || to < 0) return
    onSwapPartyWithPc(from, to)
    setBoxUid(null)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="PC Depo Kutusu"
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm grid place-items-center p-2 sm:p-4"
      onClick={onClose}>
      <div className="pc-storage" data-pc-box={pcBox.length} onClick={e => e.stopPropagation()}>
        <header>
          <span className="pc-terminal"><Monitor /><ItemIcon item="pokeball" /></span>
          <h3 className="font-display">PC Kutusu</h3>
          <button type="button" aria-label="PC kutusunu kapat" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="pc-body battle-scroll">
          <h4>Takım <span>{party.length}/4</span></h4>
          <div className="pc-grid">
            {party.map((mon, idx) => (
              <button key={mon.uid} type="button" data-party-uid={mon.uid}
                aria-label={`Takım ${idx + 1} · ${mon.shiny ? 'Shiny ' : ''}${mon.name} · Lv. ${mon.level}`}
                aria-pressed={partyIdx === idx} onClick={() => setPartyIdx(idx)}>
                <StoragePortrait mon={mon} slot={idx + 1} />
              </button>
            ))}
          </div>
          <h4>Kutudakiler <span>{pcBox.length}</span></h4>
          {pcBox.length === 0 ? (
            <div className="pc-empty">
              <ItemIcon item="pokeball" />
              <div><strong>PC kutun boş</strong><p>Takımın dolduğunda yakaladığın Pokémon’lar burada kalır.</p></div>
            </div>
          ) : (
            <div className="pc-grid">
              {pcBox.map((mon, idx) => (
                <button key={mon.uid} type="button" data-pc-uid={mon.uid}
                  aria-label={`PC ${idx + 1} · ${mon.shiny ? 'Shiny ' : ''}${mon.name} · Lv. ${mon.level}`}
                  aria-pressed={boxUid === mon.uid} onClick={() => setBoxUid(boxUid === mon.uid ? null : mon.uid)}>
                  <StoragePortrait mon={mon} slot={idx + 1} />
                </button>
              ))}
            </div>
          )}
        </div>
        {selected && <footer>
          <div className="pc-selection" aria-live="polite">
            <strong>{location} · {selected.shiny && '★ Shiny '}{selected.name}</strong>
            {stored && member ? <span>↔ Takım {partyIdx + 1} · {member.name}</span> : <RarityBadge mon={selected} />}
          </div>
          <div className="pc-actions">
            <button type="button" aria-label={`İncele · ${location} · ${selected.shiny ? 'Shiny ' : ''}${selected.name}`}
              onClick={() => onInspectPokemon(selected)}>İncele</button>
            {stored && member && <button type="button" className="pc-swap" onClick={() => {
              if (member.currentHp > 0 && party.filter(m => m.currentHp > 0).length === 1 && stored.currentHp <= 0)
                setPendingSwap({ from: member.uid, to: stored.uid })
              else swap(partyIdx, boxIdx)
            }}><ArrowLeftRight size={16} /> Takas et</button>}
            {stored && <button type="button" data-release-uid={stored.uid} onClick={() => setReleaseUid(stored.uid)}>
              Serbest bırak
            </button>}
          </div>
        </footer>}
        {pendingSwap && (
          <ConfirmAction title="Takımda savaşabilecek kimse kalmayacak" action="Yine de takas et"
            cancel={() => setPendingSwap(null)} confirm={() => {
              setPendingSwap(null)
              swap(party.findIndex(m => m.uid === pendingSwap.from), pcBox.findIndex(m => m.uid === pendingSwap.to))
            }}>
            Savaşa girmek için haritadaki kalpte iyileş veya Revive kullan.
          </ConfirmAction>
        )}
        {releasing && <ConfirmAction title="PC’den kalıcı olarak ayrılsın mı?" action="Serbest bırak"
          cancel={() => setReleaseUid(null)} confirm={() => {
            setReleaseUid(null)
            setBoxUid(null)
            onReleasePokemon(releasing.uid)
          }}>
          <PokemonSprite speciesId={releasing.speciesId} name={releasing.name} dexNumber={releasing.dexNumber}
            shiny={releasing.shiny} side="front" still className="mx-auto w-20 h-20" />
          <strong>PC {pcBox.indexOf(releasing) + 1} · {releasing.shiny ? '★ Shiny ' : ''}{releasing.name} · Lv.{releasing.level} · IV %{ivQuality(releasing.ivs).percent}</strong>
          <p>{releasing.moves.map(m => (m.id === releasing.mirrorMoveId ? 'Ayna · ' : '') + m.name).join(' / ')}</p>
          {releaseGain && <p className="flex items-center justify-center gap-1.5 font-bold" data-release-reward={releaseGain.key}>
            <ItemIcon item={releaseGain.key} /> Ödül: +{releaseRewardLabel(releaseGain)}
          </p>}
          {gift && <div className="rounded-xl p-3 text-xs bg-[var(--accent-soft)]">
            <b className="flex items-center justify-center gap-1 text-[var(--accent)] mb-1">
              <Compass size={16} /> Veda izi · {HIGHLIGHT_LABEL[gift.stat]} IV 31/31
            </b>
            Çanta → İzler’de seçeceğin hedef bu özellikte tam puan alır.
            <p className="mt-1">İkinci IV çekilişi <b>{chanceText(extraIvChance(gift))}</b> · Daha yüksek toplam kalır.</p>
            <p className="mt-1 font-bold">Bir üst nadirliğe çıkma şansı {chanceLabel(traceBoost(gift))}</p>
          </div>}
          <p>Bu işlem geri alınamaz.</p>
        </ConfirmAction>}
      </div>
    </div>
  )
}

export const OverworldMapView: React.FC<OverworldMapViewProps> = ({
  trainerName,
  avatarSpeciesId,
  daylight,
  region,
  playerPos,
  eventSteps,
  memoryCount,
  party,
  pcBox,
  badges,
  defeatedNpcIds,
  inventory,
  pokedex,
  mapBanner,
  tipsHidden,
  onToggleTips,
  wildProgress,
  repairCost,
  rematchHints,
  onRepair,
  inputLocked = false,
  onMoveStep,
  onTeleportRegion,
  stories,
  onStory,
  onRest,
  onCallShrine,
  journal,
  onJournal,
  onTriggerSearchWild,
  onChallengeNpc,
  onOpenBag,
  onOpenPokedex,
  onOpenGuide,
  onOpenSummon,
  freeSummonReady,
  onOpenAvatarPicker,
  onOpenSettings,
  onInspectPokemon,
  onSwapPartyWithPc,
  onReleasePokemon,
  onSetLeadPokemon,
  onRegionExplored,
  readExploration,
  onSaveExploration,
  freeArenaEnabled = false,
  onSwitchToFreeArena,
  onResetAdventure,
  trail = null,
  marks = [],
  iceTiles,
  now = Date.now(),
  event = null,
  eventNow = Date.now(),
}) => {
  const tips = !tipsHidden
  const [pcOpen, setPcOpen] = useState(false)
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false)
  const [trainersDrawerOpen, setTrainersDrawerOpen] = useState(false)

  const [regionMenu, setRegionMenu] = useState(false)
  const [overview, setOverview] = useState(false)
  const [showControls, setShowControls] = useState(() => window.matchMedia('(any-pointer: coarse)').matches)
  const [conversation, setConversation] = useState<{ npc: MapNpc; visit: number; defeated: boolean } | null>(null)
  const visits = useRef(new Map<string, number>())
  const [journalOpen, setJournalOpen] = useState<boolean | string>(false)
  const [partnerOpen, setPartnerOpen] = useState(false)
  const mission = missionOf(journal, region.id)
  const site = mission && journal.entries[mission.id] ? mission : undefined
  const siteOpen = !!site && siteSolved(journal, site)
  const partnerPoint = useMemo(() => site && ({
    kind: 'partner' as const, name: site.title, x: site.x, y: site.y, action: siteOpen ? 'Kestirme' : 'İncele',
  }), [site, siteOpen])
  const tracker = useMemo(() => questTracker(journal, region.id), [journal, region.id])
  const { ready: deliveries, rewards } = tracker
  const [showMini, setShowMini] = useState(() => {
    const auto = !matchMedia('(max-width: 700px), (max-height: 500px)').matches
    try { return (sessionStorage.getItem('pokebattle.minimap') ?? String(auto)) === 'true' }
    catch { return auto }
  })
  const toggleMini = () => {
    setShowMini(!showMini)
    try { sessionStorage.setItem('pokebattle.minimap', String(!showMini)) } catch { /* Tarayıcı depolaması kapalı. */ }
  }
  const JournalIcon = deliveries ? CircleCheck : rewards ? Gift : BookMarked
  const repairing = region.tiles[playerPos.y]?.[playerPos.x] === 'heal' && repairCost > 0
  const [reading, setReading] = useState(false)
  const [destination, setDestination] = useState<GridPoint | null>(null)
  const [detail, setDetail] = useState<FieldDetail | null>(null)
  const targets = useMemo(() => mapInteractions(region, stories), [region, stories])
  const objective = tracker.target ?? tracker.preview
  const waypoint = useMemo(() => objective && questDestination(objective, region, playerPos, targets),
    [objective, region, playerPos, targets])
  const clues = useMemo(() => localClues(region, stories), [region, stories])
  const travel = (point: GridPoint) => {
    setOverview(false)
    setConversation(null)
    setJournalOpen(false)
    setPartnerOpen(false)
    setReading(false)
    setDetail(null)
    setDestination(point)
  }
  const tint = mapTint(region.id, daylight.hour)

  useEffect(() => {
    soundEngine.setAmbienceDuck(false)
    soundEngine.startAmbience(AMBIENCE_BY_REGION[region.id] ?? 'wind')
  }, [region.id])

  const [menuOpen, setMenuOpen] = useState(false)
  useMenuLayer(menuOpen, () => setMenuOpen(false), '.adventure-menu')
  useMenuLayer(regionMenu, () => setRegionMenu(false), '.region-menu')
  useMenuLayer(pcOpen, () => setPcOpen(false))
  useMenuLayer(partyDrawerOpen, () => setPartyDrawerOpen(false))
  useMenuLayer(trainersDrawerOpen, () => setTrainersDrawerOpen(false))

  const gate = useMemo(() => regionGate(region, badges), [region, badges])

  const eventInfo = useMemo(() => {
    if (!event) return null
    const profile = eventProfile(event.regionId)
    const phase = eventPhaseAt(event, eventNow)
    if (phase === 'closed') return null
    const text = phase === 'omen' ? profile?.omen : phase === 'closing' ? profile?.finale : profile?.follow
    return {
      phase,
      kind: event.kind,
      label: EVENT_PHASE_LABEL[phase],
      text: text ?? '',
      seconds: Math.ceil(eventRemainingMs(event, eventNow) / 1000),
      targetUid: event.targetUid,
    }
  }, [event, eventNow])

  const movementLocked = inputLocked || partnerOpen || !!journalOpen || menuOpen || regionMenu || pcOpen || partyDrawerOpen || trainersDrawerOpen || conversation !== null || reading || detail !== null

  const openNpcDialogue = useCallback((npc: MapNpc) => {
    setTrainersDrawerOpen(false)
    const defeated = defeatedNpcIds.includes(npc.id) || (npc.role === 'boss' && badges.includes(region.badgeId))
    const key = `${npc.id}-${defeated}`
    const visit = visits.current.get(key) ?? 0
    visits.current.set(key, visit + 1)
    onJournal({ type: 'visit', event: { talk: npc.id } })
    setConversation({ npc, defeated, visit })
  }, [badges, defeatedNpcIds, region.badgeId, onJournal])

  const {
    facing,
    contact,
    isMoving,
    isRunning,
    stepMs,
    stride,
    runToggle,
    setRunToggle,
    pathPreview,
    exploredPercent,
    steer,
    walkTo,
    interact,
    nearby,
    routeName,
    notice,
    stop,
  } = useOverworldMovement({
    playerPos,
    region,
    iceTiles,
    stories,
    partnerPoint,
    locked: movementLocked,
    onMoveStep,
    onInteract: target => {
      if (target.kind === 'partner') setPartnerOpen(true)
      if (target.kind === 'npc') openNpcDialogue(target.npc)
      if (target.kind === 'sign') {
        onJournal({ type: 'visit', event: { sign: true } })
        setReading(true)
      }
      if (target.kind === 'shop') onOpenBag('shop')
      if (target.kind === 'shrine') {
        onJournal({ type: 'visit', event: { shrine: target.x + ',' + target.y } })
        setDetail({ kind: 'shrine' })
      }
      if (target.kind === 'heal') { onRest(); setDetail({ kind: 'heal' }) }
      if (target.kind === 'portal') {
        if (gate.unlocked && gate.next) onTeleportRegion(gate.next.id)
        else setDetail({ kind: 'portal' })
      }
      if (target.kind === 'clue') {
        onStory(target.npc.id, 'found')
        setDetail({ kind: 'clue', npcId: target.npc.id })
      }
    },
    onRegionExplored,
    readExploration,
    onSaveExploration,
  })

  useEffect(() => {
    if (!destination) return
    setDestination(null)
    if (!movementLocked) walkTo(destination.x, destination.y)
  }, [destination, movementLocked, walkTo])

  // Keep B / P shortcuts active when no modal is open
  useEffect(() => {
    if (movementLocked) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (key === 't') setPartyDrawerOpen(true)
      else if (key === 'm') setOverview(show => !show)
      else if (key === 'j') {
        setJournalOpen(true)
      } else if (key === 'b') {
        onOpenBag('bag')
      } else if (key === 'p') {
        onOpenPokedex()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [movementLocked, onOpenBag, onOpenPokedex])

  const caughtCount = Object.values(pokedex).filter((s) => s === 'caught').length
  const seenCount = Object.values(pokedex).filter((s) => s === 'seen' || s === 'caught').length
  const leadMon = party.find(m => m.currentHp > 0 && !m.fainted)
  const ballCount = inventory.pokeball + inventory.greatball + inventory.ultraball + inventory.masterball
  const trainer = region.npcs.find(n => n.role === 'trainer' && !defeatedNpcIds.includes(n.id))
  const boss = region.npcs.find(n => n.role === 'boss')
  const price = shopEntry('pokeball')!.cost
  const ready = party.filter(m => m.currentHp > 0)
  const reachable = !ballCount && inventory.gold < price && region.npcs.find(n =>
    n.role === 'trainer' && !defeatedNpcIds.includes(n.id) && n.teamSpec.length <= ready.length &&
    n.teamSpec.every(m => m.level <= Math.max(...ready.map(p => p.level))) &&
    trainerRewards(n, false).rewardGold >= price - inventory.gold)
  const reportTo = region.npcs.find(n => stories[n.id] === 'found')
  const [goal, target] = !ready.length ? ['Kalp işaretinde iyileş', '.map-heal']
    : trail && trail.stepIndex < trail.steps.length && trail.expiresAt > now
    ? [`${trail.trace ? 'Numaraları izle' : 'Sarı izi izle'} · ${trail.stepIndex + 1}/${trail.steps.length} · ${Math.ceil((trail.expiresAt - now) / 1000)} sn`, '[data-trail-state="next"]']
    : eventInfo ? [`${eventInfo.seconds} sn · ${eventInfo.text}`, '[data-event-phase]']
    : party.some(mon => mon.currentHp <= mon.maxHp / 2) ? ['Kalp işaretinde iyileş', '.map-heal']
    : !ballCount && inventory.gold >= price ? ['PokéMart’tan top al', 'shop']
    : reachable ? [`${reachable.name} · +${trainerRewards(reachable, false).rewardGold} altın`, `[data-map-npc="${reachable.id}"]`]
    : !ballCount ? [`Top için ${price - inventory.gold} altın eksik · Vahşi yen`, '.wild-search']
    : reportTo ? [reportTo.name + ' · Bulduğunu anlat', 'report']
    : clues.length ? [clues[0].name + ' · İpucuna git', 'clue']
    : wildProgress === 'start' ? ['Çimlere yürü veya Ara’ya dokun', '.wild-search']
    : wildProgress === 'seen' ? ['İlk vahşini yakala · Çantadan top at', '.wild-search']
    : trainer ? [`${trainer.name} ile savaş`, `[data-map-npc="${trainer.id}"]`]
    : boss && !badges.includes(region.badgeId) ? [`Rozet için ${boss.name} ile savaş`, `[data-map-npc="${boss.id}"]`]
    : [gate.goal, '.map-gate']
  const highlight = () => {
    if (target === 'report' && reportTo) return travel(reportTo)
    if (target === 'clue' && clues.length) return travel(clues[0])
    if (target === 'shop') return onOpenBag('shop')
    const el = document.querySelector(target)
    const r = el?.getBoundingClientRect()
    const bounds = document.querySelector('.map-window')?.getBoundingClientRect()
    if (r && bounds && el?.closest('.map-window') &&
      (r.bottom < bounds.top || r.top > bounds.bottom || r.right < bounds.left || r.left > bounds.right)) setOverview(true)
    requestAnimationFrame(() => document.querySelector(target)?.animate([{ filter: 'none' }, { filter: 'drop-shadow(0 0 6px #ffc000) brightness(1.5)', outline: '3px solid #ffc000' }, { filter: 'none' }],
      { duration: 650, iterations: 3 }))
  }
  const pinPosition = ({ x, y }: GridPoint) => ({
    left: ((x + .5) / region.width) * 100 + '%',
    top: ((y + .5) / region.height) * 100 + '%',
  })
  const team = (
    <PartyPanelContent
      party={party}
      active={leadMon?.uid}
      onStorage={() => { setPartyDrawerOpen(false); setPcOpen(true) }}
      gold={inventory.gold}
      onRepair={region.tiles[playerPos.y]?.[playerPos.x] === 'heal' ? onRepair : undefined}
      onInspectPokemon={onInspectPokemon}
      onSetLeadPokemon={onSetLeadPokemon}
    />
  )
  const trainers = (
    <TrainersPanelContent
      stories={stories}
      party={party}
      rematchHints={rematchHints}
      region={region}
      period={daylight.period}
      defeatedNpcIds={defeatedNpcIds}
      exploredPercent={exploredPercent}
      onChallengeNpc={npc => {
        setTrainersDrawerOpen(false)
        travel(npc)
      }}
    />
  )

  return (
    <div className="game-layout world-layout">
      <header className="game-bar">
        <div className="trainer-profile" title={trainerName + " · " + inventory.gold + " altın"}>
          <button
            type="button"
            onClick={onOpenAvatarPicker}
            disabled={!onOpenAvatarPicker}
            aria-label="Avatar seç"
            title="Avatar seç"
            data-avatar-trigger="map"
            className="rounded-full transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-line)] disabled:cursor-default disabled:hover:scale-100"
          >
            <TrainerAvatar role="player" regionId={region.id} speciesId={avatarSpeciesId} className="w-10 h-10 shrink-0" />
          </button>
          <div className="min-w-0">
            <strong className="block truncate">{trainerName}</strong>
            <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-extrabold">
              <ItemIcon item="gold" /> {inventory.gold} G
            </span>
          </div>
        </div>
        <div className="field-region">
            <button className="region-name" aria-expanded={regionMenu} onClick={() => setRegionMenu(!regionMenu)} title={region.subtitle + " · " + badges.length + " rozet"}>
              <span className="field-badge"><RegionBadge id={region.badgeId} name={region.badgeName} earned={badges.includes(region.badgeId)} size={30} /></span>
              <span className="min-w-0 text-left">
                <span className="region-level">Bölge {String(region.order).padStart(2, '0')} · Vahşi Lv. {region.levelRange.join('–')}</span>
                <span className="flex items-center gap-2">
                  <span className="font-display font-semibold leading-tight truncate">{region.name}</span>
                  <ChevronDown className="shrink-0 text-[var(--accent)]" size={18} />
                </span>
              </span>
            </button>
            {regionMenu && (
              <>
                <button className="fixed inset-0 z-30 cursor-default" aria-label="Bölgeleri kapat" onClick={() => setRegionMenu(false)} />
                <div className="region-menu game-panel battle-scroll">
                  <div className="px-3 py-2 text-xs font-bold text-[var(--muted)]">Bölgeler · {badges.length}/{WORLD_REGIONS.length} rozet</div>
                  {WORLD_REGIONS.map((reg, idx) => {
                    const previous = idx ? regionGate(WORLD_REGIONS[idx - 1], badges) : null
                    const unlocked = !previous || previous.unlocked
                    return (
                      <button
                        key={reg.id}
                        disabled={!unlocked}
                        aria-current={reg.id === region.id ? 'location' : undefined}
                        onClick={() => {
                          setRegionMenu(false)
                          onTeleportRegion(reg.id)
                        }}
                      >
                        <RegionBadge id={reg.badgeId} name={reg.badgeName} earned={badges.includes(reg.badgeId)} />
                        <span className="text-left">
                          {reg.order}. {reg.name}
                          {!unlocked && <small className="block text-xs font-semibold mt-1">{previous.requirement}</small>}
                        </span>
                        {badges.includes(reg.badgeId) && <Award className="ml-auto" size={16} color={reg.badgeColor} />}
                        {!unlocked && <Lock size={14} className="ml-auto shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
        </div>
        <DaylightClock light={daylight} />
        <QuestTracker journal={journal} player={playerPos} tracker={tracker} destination={waypoint}
          onJournal={onJournal} onOpen={id => setJournalOpen(id ?? true)} onGo={travel} />
        <nav className="game-nav" aria-label="Macera">
            <button className="journal-open" title="Macera günlüğü [J]" aria-label="Macera günlüğü"
              aria-description={deliveries + ' teslim, ' + rewards + ' bekleyen ödül'} onClick={() => setJournalOpen(true)}>
              <JournalIcon size={18} data-pending={!!(deliveries || rewards)}/><span>Günlük</span>
            </button>
          <button data-label="Pokédex" aria-label="Pokédex" onClick={onOpenPokedex} title={`Pokédex [P] · ${caughtCount} yakalandı · ${seenCount} görüldü`}>
            <BookOpen /><span>Pokédex</span><b>{caughtCount} / {seenCount}</b>
          </button>
          <button data-label="Çanta" aria-label="Çanta" onClick={() => onOpenBag('bag')} title={`Çanta [B] · ${ballCount} Top`}>
            <ItemIcon item="bag" /><span>Çanta</span><b>{ballCount}</b>
          </button>
          <button data-label="Menü" aria-label="Menü" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu /><span>Menü</span>
          </button>
        </nav>
        {menuOpen && (
          <div className="adventure-menu" role="dialog" aria-modal="true" aria-label="Macera menüsü"
            onClick={e => { if (e.target === e.currentTarget) setMenuOpen(false) }}>
            <div className="game-panel">
              <div className="flex justify-between items-center px-3 py-1">
                <strong>Macera</strong>
                <button data-back aria-label="Menüyü kapat" onClick={() => setMenuOpen(false)}><X /></button>
              </div>
              <div className="field-wallet">
                <ItemIcon item="gold" /> {inventory.gold} G <Award size={15} /> {badges.length}/{WORLD_REGIONS.length} rozet
                <DaylightClock light={daylight} />
              </div>
              <button data-label="PC" aria-label="PC Kutusu" onClick={() => { setMenuOpen(false); setPcOpen(true) }}>
                <Warehouse /> PC Kutusu <span className="ml-auto">{pcBox.length}</span>
              </button>
              {freeArenaEnabled && <button onClick={onSwitchToFreeArena}><Swords /> Serbest Arena</button>}
              <button data-summon-trigger onClick={() => { setMenuOpen(false); onOpenSummon() }}><Altar size={26} /> Çağırma
                {freeSummonReady && <span className="ml-auto rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-bold text-[var(--accent)]">1 ücretsiz</span>}
              </button>
              <button onClick={() => { setMenuOpen(false); onOpenGuide() }}><HelpCircle /> Rehber <kbd className="ml-auto">H</kbd></button>
              <button aria-pressed={showControls && !overview} onClick={() => {
                setShowControls(overview || !showControls)
                setOverview(false)
                setMenuOpen(false)
              }}><Gamepad2 /> Ekran kontrolleri <span className="ml-auto">{showControls && !overview ? 'Açık' : 'Kapalı'}</span></button>
              <button aria-pressed={tips} onClick={onToggleTips}><Leaf /> İpuçları <span className="ml-auto">{tips ? 'Açık' : 'Kapalı'}</span></button>
              <button onClick={() => { setMenuOpen(false); onOpenSettings() }}><Settings /> Ayarlar</button>
              <hr className="my-2 border-[var(--rule)]" />
              <button className="text-[var(--danger)]" onClick={onResetAdventure}><RotateCcw /> Yeni oyun</button>
            </div>
          </div>
        )}
      </header>

      <main className="world-main" data-overview={overview}>
          <MapStage
            gate={gate}
            waypoint={waypoint}
            region={region}
            period={daylight.period}
            playerPos={playerPos}
            eventSteps={eventSteps}
            memoryCount={memoryCount}
            facing={facing}
            contact={contact}
            isMoving={isMoving}
            isRunning={isRunning}
            stepMs={stepMs}
            stride={stride}
            leadMon={leadMon}
            defeatedNpcIds={defeatedNpcIds}
            pathPreview={pathPreview}
            overview={overview}
            tint={tint}
            trail={trail}
            marks={marks}
            iceTiles={iceTiles}
            now={now}
            onWalkTo={overview ? (x, y, aim) => { setOverview(false); walkTo(x, y, aim) } : walkTo}
            clues={clues}
            partnerSite={site}
            siteOpen={siteOpen}
            onReadMark={mark => {
              if (movementLocked) return
              stop()
              onJournal({ type: 'visit', event: { mark: true } })
              setDetail({ kind: 'mark', mark })
            }}
          >
            {eventInfo && (
              <div
                className="map-event-banner" title={eventInfo.text}
                data-event-phase={eventInfo.phase}
                data-event-kind={eventInfo.kind}
                data-event-uid={eventInfo.targetUid ?? ''}
                data-event-remaining={eventInfo.seconds}
                role="status"
              >
                <span className="map-event-kind">{eventInfo.kind === 'mirror' ? 'Ayna' : 'Dev'}</span>
                <span className="map-event-phase">{eventInfo.label}</span>
                <span className="map-event-text">{eventInfo.text}</span>
                <span className="map-event-time">{eventInfo.seconds} sn</span>
              </div>
            )}
            {!movementLocked && (notice || pathPreview.length > 0
              ? <button className="interact-hint" onClick={stop}>
                  {notice || <><kbd>Esc</kbd> <span>{routeName && routeName + ' · '}{pathPreview.length} adım</span> <em>Durdur</em></>}
                </button>
              : nearby && !overview && <InteractHint target={nearby} onInteract={interact} />)}
            {showControls && !overview && !movementLocked && (
              <HudControls
                playerPos={playerPos}
                target={nearby}
                runToggle={runToggle}
                onToggleRun={() => setRunToggle((r) => !r)}
                onSteer={steer}
                onInteract={interact}
              />
            )}
          </MapStage>

          {!overview && (
            <aside className="field-chart" data-folded={!showMini} aria-label="Mini harita">
              <button type="button" aria-expanded={showMini} onClick={toggleMini}
                title={showMini ? 'Mini haritayı daralt' : 'Mini haritayı aç'}
                aria-label={showMini ? 'Mini haritayı daralt' : 'Mini haritayı aç'}>
                <MapIcon size={16} />{showMini && <><span>%{exploredPercent}</span><ChevronDown size={14} /></>}
              </button>
              {showMini && <div className="route-map">
              <TileGround region={region} chart />
              {targets.map(point => {
                const Icon = point.kind === 'npc' ? (defeatedNpcIds.includes(point.npc.id) ? CircleCheck : Swords)
                  : point.kind === 'heal' ? Heart : point.kind === 'shop' ? ShoppingBag
                  : point.kind === 'clue' ? Search : point.kind === 'portal' ? DoorOpen : point.kind === 'shrine' ? Star : null
                return Icon && <button key={point.kind + point.x + '-' + point.y} style={pinPosition(point)}
                  data-waypoint={waypoint?.x === point.x && waypoint.y === point.y || undefined}
                  data-pin={point.kind} title={point.name + ' · Yanına git'} aria-label={point.name + ' · Yanına git'}
                  disabled={movementLocked} onClick={() => travel(point)}><Icon size={14} /></button>
              })}
              {waypoint && !targets.some(t => t.x === waypoint.x && t.y === waypoint.y) &&
                <button type="button" data-waypoint aria-label={waypoint.name + ' · Hedefe git'} title={waypoint.name}
                  style={pinPosition(waypoint)} disabled={movementLocked} onClick={() => travel(waypoint)}><Star /></button>}
              {pathPreview.map(pt => <i key={pt.x + '-' + pt.y} style={pinPosition(pt)} />)}
              <b ref={pin => { stride.current.pin = pin }} style={pinPosition(stride.current.position)} title="Buradasın" />
              </div>}
            </aside>
          )}
          <div className="field-status" role="status">
            {mapBanner && <span key={mapBanner}>{mapBanner}</span>}
            {repairing && (
              <button type="button" disabled={inventory.gold < repairCost || movementLocked}
                onClick={() => onRepair()} style={{ width: 'auto' }}
                className="shrink-0 px-2 font-bold bg-[var(--accent-soft)] text-[var(--ink)] disabled:opacity-70">
                Kalkan yenile · {repairCost} altın
                <span className="block text-[10px]">Tüm takım</span>
                {inventory.gold < repairCost && <span className="block text-[10px]">Altın yetersiz</span>}
              </button>
            )}
          </div>
      </main>

      <footer className="field-dock">
        <button type="button" className="field-tool" onClick={() => setPartyDrawerOpen(true)}
          title="Takımı yönet [T]" aria-label="Takımı yönet">
          <Users size={18} /><span>Takım</span>
        </button>
        <div className="field-party" aria-label="Takım durumu">
          {party.map(mon => <PartySlot key={mon.uid} mon={mon} active={mon === leadMon} onInspect={onInspectPokemon} />)}
        </div>
        {(tips || !ready.length) && !overview && <button className="field-tip" data-map-goal={target} onClick={highlight} title={goal}>
          <Leaf size={15} /><span>{goal}</span>
        </button>}
        <div className="field-tools">
          <button type="button" className="field-tool" title="Bölge bilgileri" aria-label="Bölge bilgileri" onClick={() => setTrainersDrawerOpen(true)}>
            <Compass size={18} /><span>Bölge</span>
          </button>
            <button className="map-tool" aria-pressed={overview} onClick={() => setOverview(!overview)} aria-label={overview ? 'Oyuncuyu takip et' : 'Tüm haritayı göster'} title={overview ? 'Oyuncuyu takip et [M]' : 'Tüm haritayı göster [M]'}>
              {overview ? <LocateFixed size={19} /> : <MapIcon size={19} />}
            </button>
            <button className="wild-search disabled:opacity-50" title="Vahşi Pokémon Ara" disabled={movementLocked} onClick={onTriggerSearchWild} aria-label="Vahşi Pokémon Ara">
              <Search size={18} /><span>Vahşi Pokémon Ara</span><span className="short-search">Ara</span>
            </button>
        </div>
      </footer>

      <SlideOverDrawer open={partyDrawerOpen} side="left" title="Takımın" onClose={() => setPartyDrawerOpen(false)}>
        {team}
      </SlideOverDrawer>
      <SlideOverDrawer open={trainersDrawerOpen} side="right" title="Bölge" onClose={() => setTrainersDrawerOpen(false)}>
        {trainers}
      </SlideOverDrawer>

      {partnerOpen && site && <PartnerSite mission={site} journal={journal} party={party} onJournal={onJournal}
        onClose={() => setPartnerOpen(false)} onReport={() => travel(region.npcs.find(n => n.id === site.owner)!)} />}
      {journalOpen && <JournalPanel focusId={typeof journalOpen === 'string' ? journalOpen : undefined} party={party} journal={journal} region={region} name={trainerName}
        onClose={() => setJournalOpen(false)} onJournal={onJournal} onGo={travel}/>}
      {detail && <FieldPanel journal={journal} detail={detail} region={region} player={playerPos}
        period={daylight.period} now={now} activeIce={!!iceTiles?.size} usable={!!ready.length} balls={ballCount}
        lockedGate={gate.goal} onCall={onCallShrine} onClose={() => setDetail(null)} onGo={travel} targets={targets} />}
      {reading && <SignpostPanel region={region} player={playerPos} night={daylight.period === 'night'} ice={iceTiles}
        onClose={() => setReading(false)} onGo={travel} />}
      {conversation && <DialogueBox
        npc={conversation.npc}
        open
        defeated={conversation.defeated}
        onJournal={onJournal}
        questTopics={questChoices(journal, conversation.npc.id, daylight.period, party.length, ballCount, trainerName, withinReach(stride.current.position, conversation.npc, 'npc'))}
        {...trainerConversation(conversation.npc, conversation.visit, conversation.defeated, rematchHints[conversation.npc.id], {
          stage: stories[conversation.npc.id], night: daylight.period === 'night',
          near: withinReach(stride.current.position, conversation.npc, 'npc'), hasBadge: badges.includes(region.badgeId),
          nextRegion: gate.next?.name, lead: leadMon?.name, balls: ballCount,
          wounded: party.find(m => m.currentHp <= m.maxHp / 2)?.name, explored: exploredPercent,
          caughtPartner: pokedex[conversation.npc.teamSpec[0]?.speciesId] === 'caught',
          localSpecies: encountersFor(region, daylight.period).find(e => e.tier === 'Epic' && pokedex[e.mon.speciesId] !== 'caught')?.mon.name,
          activeTrail: !!trail && trail.stepIndex < trail.steps.length, hasMark: !!marks.length,
          completed: region.npcs.filter(n => stories[n.id] === 'done').length,
        })}
        onAction={action => {
          const id = conversation.npc.id
          if (action === 'partner' && site) return travel(site)
          if (action === 'report') return onStory(id, 'done')
          if (action === 'track') {
            onStory(id, 'tracking')
            travel(fieldStories[id])
            return
          }
          const point = action === 'leader' ? boss : targets.find(t => t.kind === (action === 'camp' ? 'heal' : action))
          if (point) travel(point)
        }}
        portraitSpeciesId={conversation.npc.teamSpec[0]?.speciesId}
        onClose={() => setConversation(null)}
        onChallenge={(npc) => {
          setConversation(null)
          onChallengeNpc(npc)
        }}
      />}

      {pcOpen && <PcStorage party={party} pcBox={pcBox} onClose={() => setPcOpen(false)}
        onInspectPokemon={onInspectPokemon} onSwapPartyWithPc={onSwapPartyWithPc}
        onReleasePokemon={onReleasePokemon} />}
    </div>
  )
}
