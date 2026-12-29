import { useEventRates } from '../services/useLiveBulletin'
import { MoveIcon, MoveText } from './MoveIcon'
import { QuestTracker } from './overworld/QuestTracker'
import './overworld/Exploration.css'
import { ItemIcon } from './ItemIcon'
import { EventIcon } from './EventIcon'
import type { EventKind } from '../services/liveOps'
import { BoostArrowIcon } from './BoostBadge'
import { RegionBadge, Altar } from './AdventureArt'
import { CampArt, EggArt } from './CampArt'
import bobberImg from '../assets/ui/fishing-bobber.png'
import { useMenuLayer } from '../hooks/useMenuLayer'
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { lazyWithRetry } from '../utils/lazyWithRetry'
import {
  ArrowLeftCircle, ArrowLeftRight, Monitor, Award, Heart, ShoppingBag, DoorOpen, Star,
  Cherry,
  Clock3,
  Flame,
  BookMarked,
  CircleCheck,
  Gift,
  ChevronDown,
  Compass,
  Gamepad2,
  LocateFixed,
  Lock,
  Map as MapIcon,
  Megaphone,
  BookOpen,
  HelpCircle,
  Leaf,
  Menu,
  Settings,
  RotateCcw,
  Waves,
  X,
  Search,
  Swords,
  Users,
  Warehouse,
} from 'lucide-react'
import { bossChallengeGate, regionGate, WORLD_REGIONS } from '../data/worldMaps'
import { SHINY_ODDS } from '../data/encounters'
import { calculateShinyOddsBreakdown, formatShinyOddsSummary, formatShinyRatio } from '../utils/eventBonuses'
import { TOWER_MIN_BADGES } from '../utils/apexTower'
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
import type { FieldItems } from '../utils/fieldDrops'
import { backPortalFor, fishingSpotFor, type FishingSpot } from '../data/fieldExtras'
const FishingModal = lazyWithRetry(() => import('./FishingModal').then(m => ({ default: m.FishingModal })))
import type { ReelGrade } from '../utils/fishingChain'
import { recipeById, type ActiveCampBuff, type BerryPouch, type CampBuffId } from '../utils/campCooking'
import type { MysteryEgg } from '../utils/eggIncubator'
import { rarityStyle } from '../utils/gacha'
import {
  DEFAULT_PC_FILTER,
  filterAndSortPcBox,
  PC_SORT_OPTIONS,
  RARITY_ORDER,
  sortMetricLabel,
  type PcFilterOptions,
  type PcSortKey,
} from '../utils/pcBoxFilter'
import type { EncounterTier, PokemonType } from '../types/battle'
import {
  OUTBREAK_MAX_ENCOUNTERS,
  formatOutbreakRemaining,
  outbreakChainBonuses,
  type MassOutbreak,
  type OutbreakProgress,
  type RoamingLegendState,
} from '../utils/worldEvents'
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
import type { MasteryRecord } from '../utils/mastery'
import type { TeamPreset } from '../utils/teamPresets'
import { useI18n } from '../i18n'
import { PARTY_LIMIT, PC_LIMIT } from '../utils/roster'
import { FirstStepsGuide, type FirstStepAction } from './FirstStepsGuide'
import type { CloudSyncStatus } from '../services/cloudSave'
import { Cloud, CloudOff, RotateCw } from 'lucide-react'
import { WATCH_ROUNDS } from '../utils/watch'

const AMBIENCE_BY_REGION: Record<string, AmbienceKind> = {
  'verdant-meadow': 'wind',
  'azure-coast': 'wave',
  'crimson-caldera': 'cave',
  'obsidian-mines': 'cave',
  'aether-ruins': 'wind',
  'apex-sanctum': 'cave',
}

export interface ActiveEventSummaryItem {
  id: string
  kind: Exclude<EventKind, 'none'>
  multiplier: number
  label: string
  remainingLabel: string
}

interface OverworldMapViewProps {
  bulletin?: React.ReactNode
  activeAnnouncementsCount?: number
  activeEventItems?: ActiveEventSummaryItem[]
  onReopenAnnouncements?: () => void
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
  fieldItems: FieldItems
  onGather: (id: string, x: number, y: number) => void
  onFishEncounter?: (spot: FishingSpot, grade?: ReelGrade, nextChain?: number) => void
  onFishChainBroken?: () => void
  fishingChain?: number
  fishingBestChain?: number
  berries?: BerryPouch
  campBuff?: ActiveCampBuff | null
  onCookCampRecipe?: (recipeId: CampBuffId) => boolean
  eggs?: MysteryEgg[]
  eggsHatched?: number
  onAdoptEgg?: () => boolean
  onHatchEgg?: (eggId: string) => void
  outbreak?: MassOutbreak | null
  outbreakProgress?: OutbreakProgress | null
  roamingLegend?: RoamingLegendState | null
  onHuntOutbreak?: () => void
  onHuntRoaming?: () => void
  onOpenTower?: () => void
  towerUnlocked?: boolean
  towerBestFloor?: number
  towerPoints?: number
  shinyCharm?: boolean
  onOpenTrainerCard?: () => void
  trainerLevel?: number
  cloudUserEmail?: string | null
  cloudSyncStatus?: CloudSyncStatus
  onOpenTitleScreen?: () => void
  repairDiscount?: number
  presetLimit?: number
  claimedSecretShrines?: string[]
  onClaimSecretShrine?: (regionId: string) => void
  claimedMilestones?: string[]
  onClaimRoadmapMilestone?: (id: string) => boolean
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
  onTeleportRegion: (regionId: string, via?: 'portal' | 'back_portal') => void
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
  onMovePcToParty?: (pcIdx: number) => void
  onMovePartyToPc?: (partyIdx: number) => void
  teamPresets?: TeamPreset[]
  onSaveTeamPreset?: (name: string) => void
  onApplyTeamPreset?: (presetId: string) => void
  onDeleteTeamPreset?: (presetId: string) => void
  onReleasePokemon: (uid: string) => void
  onSetLeadPokemon: (partyIdx: number, destination?: number) => void
  onRegionExplored?: (regionId: string) => void
  readExploration: () => ExplorationMap | null
  onSaveExploration: (map: ExplorationMap) => boolean
  freeArenaEnabled?: boolean
  onSwitchToFreeArena: () => void
  onResetAdventure: () => void
  mastery?: MasteryRecord
  watchBest?: number
  watchRound?: number
  onOpenWatch?: () => void
  trail?: TrailRoute | null
  marks?: WorldMark[]
  iceTiles?: Set<string>
  now?: number
  event?: NaturalEvent | null
  eventNow?: number
}

function StoragePortrait({ mon, slot, sortBy = 'order' }: { mon: PokemonInstance; slot: number; sortBy?: PcSortKey }) {
  const quality = ivQuality(mon.ivs)
  const hp = mon.currentHp / mon.maxHp
  const metric = sortMetricLabel(mon, sortBy)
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
      <span className="pc-rarity-line"><RarityBadge mon={mon} />{metric && <em className="pc-metric-pill">{metric}</em>}</span>
      <span><b>Lv. {mon.level}</b><b title={quality.label}>IV %{quality.percent}</b></span>
      <span className="pc-hp"><span style={{ width: hp * 100 + '%', backgroundColor: hp > .5 ? '#17b985' : hp > .2 ? '#f8af39' : '#ed5660' }} /></span>
      <span><b>{mon.currentHp ? 'HP' : 'Baygın'}</b>{mon.currentHp}/{mon.maxHp}</span>
    </span>
  </>
}

type PcStorageProps = Pick<OverworldMapViewProps, 'party' | 'pcBox' | 'onInspectPokemon' | 'onSwapPartyWithPc' | 'onMovePcToParty' | 'onMovePartyToPc' | 'onReleasePokemon'> & {
  boxFull: boolean
  onClose: () => void
}

function PcStorage({ party, pcBox, boxFull, onInspectPokemon, onSwapPartyWithPc, onMovePcToParty, onMovePartyToPc, onReleasePokemon, onClose }: PcStorageProps) {
  const { t } = useI18n()
  const [partyIdx, setPartyIdx] = useState(0)
  const [boxUid, setBoxUid] = useState<string | null>(null)
  const [pendingSwap, setPendingSwap] = useState<{ from: string, to: string } | null>(null)
  const [releaseUid, setReleaseUid] = useState<string | null>(null)
  const [filter, setFilter] = useState<PcFilterOptions>(DEFAULT_PC_FILTER)

  const availableTypes = useMemo(() => {
    const set = new Set<PokemonType>()
    for (const mon of pcBox) mon.types.forEach(t => set.add(t))
    return [...set].sort((a, b) => typeNames[a].localeCompare(typeNames[b], 'tr-TR'))
  }, [pcBox])

  const filteredBox = useMemo(() => filterAndSortPcBox(pcBox, filter), [pcBox, filter])
  const hasActiveFilter = filter.query.trim() !== '' || filter.rarity !== 'all' || filter.type !== 'all' || filter.shinyOnly || filter.sortBy !== 'order'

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
          <div className="min-w-0">
            <h3 className="font-display leading-tight">{t('map.pcBox')}</h3>
            <p className="text-xs font-semibold text-[var(--muted)]">{t('map.pcBoxSub')}</p>
          </div>
          <button type="button" aria-label="PC kutusunu kapat" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="pc-body battle-scroll">
          <h4>Takım <span>{party.length}/4</span></h4>
          <div className="pc-grid">
            {party.map((mon, idx) => (
              <button key={mon.uid} type="button" data-party-uid={mon.uid}
                aria-label={`Takım ${idx + 1} · ${mon.shiny ? 'Shiny ' : ''}${mon.name} · Lv. ${mon.level}`}
                aria-pressed={partyIdx === idx} onClick={() => setPartyIdx(idx)}>
                <StoragePortrait mon={mon} slot={idx + 1} sortBy={filter.sortBy} />
              </button>
            ))}
          </div>
          <h4>
            Kutudakiler
            <span>{filteredBox.length === pcBox.length ? pcBox.length : `${filteredBox.length} / ${pcBox.length}`}</span>
          </h4>
          {pcBox.length > 0 && (
            <div className="pc-controls" data-pc-controls>
              <div className="pc-controls-row">
                <input
                  type="search"
                  className="pc-search"
                  value={filter.query}
                  onChange={e => setFilter(f => ({ ...f, query: e.target.value }))}
                  placeholder="Pokémon ara..."
                  aria-label="PC kutusunda ara"
                  data-pc-search
                />
                <select
                  className="pc-select"
                  value={filter.sortBy}
                  onChange={e => setFilter(f => ({ ...f, sortBy: e.target.value as PcSortKey }))}
                  aria-label="Sıralama ölçütü"
                  data-pc-sort
                >
                  {PC_SORT_OPTIONS.map(opt => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="pc-dir-btn"
                  onClick={() => setFilter(f => ({ ...f, sortDir: f.sortDir === 'desc' ? 'asc' : 'desc' }))}
                  title={filter.sortDir === 'desc' ? 'Yüksekten düşüğe' : 'Düşükten yükseğe'}
                  aria-label={filter.sortDir === 'desc' ? 'Yüksekten düşüğe sıralı' : 'Düşükten yükseğe sıralı'}
                  data-pc-sort-dir={filter.sortDir}
                >
                  {filter.sortDir === 'desc' ? '↓ Azalan' : '↑ Artan'}
                </button>
                <select
                  className="pc-select"
                  value={filter.type}
                  onChange={e => setFilter(f => ({ ...f, type: e.target.value as PokemonType | 'all' }))}
                  aria-label="Tür filtresi"
                  data-pc-type-filter
                >
                  <option value="all">Tüm Türler</option>
                  {availableTypes.map(t => (
                    <option key={t} value={t}>{typeNames[t]}</option>
                  ))}
                </select>
              </div>
              <div className="pc-rarity-chips" role="group" aria-label="Nadirlik filtresi">
                <button
                  type="button"
                  className={`pc-chip ${filter.rarity === 'all' ? 'is-active' : ''}`}
                  onClick={() => setFilter(f => ({ ...f, rarity: 'all' }))}
                  data-pc-rarity="all"
                >
                  Tümü
                </button>
                {RARITY_ORDER.map((tier: EncounterTier) => {
                  const st = rarityStyle(tier)
                  const active = filter.rarity === tier
                  return (
                    <button
                      key={tier}
                      type="button"
                      className={`pc-chip ${active ? 'is-active' : ''}`}
                      style={active ? { background: st.color, color: '#fff', borderColor: st.color } : { color: st.color }}
                      onClick={() => setFilter(f => ({ ...f, rarity: f.rarity === tier ? 'all' : tier }))}
                      data-pc-rarity={tier}
                    >
                      {st.label}
                    </button>
                  )
                })}
                <button
                  type="button"
                  className={`pc-chip pc-chip-shiny ${filter.shinyOnly ? 'is-active' : ''}`}
                  onClick={() => setFilter(f => ({ ...f, shinyOnly: !f.shinyOnly }))}
                  data-pc-shiny-filter
                >
                  ★ Shiny
                </button>
                {hasActiveFilter && (
                  <button
                    type="button"
                    className="pc-chip pc-chip-reset"
                    onClick={() => setFilter(DEFAULT_PC_FILTER)}
                    data-pc-reset
                  >
                    Sıfırla
                  </button>
                )}
              </div>
            </div>
          )}
          {pcBox.length === 0 ? (
            <div className="pc-empty">
              <ItemIcon item="pokeball" />
              <div><strong>PC kutun boş</strong><p>Takımın dolduğunda yakaladığın Pokémon’lar burada kalır.</p></div>
            </div>
          ) : filteredBox.length === 0 ? (
            <div className="pc-empty" data-pc-no-match>
              <ItemIcon item="pokeball" />
              <div><strong>Filtreye uyan Pokémon yok</strong><p>Arama veya filtre ölçütlerini sıfırlayarak tüm kutuyu görebilirsin.</p></div>
            </div>
          ) : (
            <div className="pc-grid">
              {filteredBox.map(({ mon, originalIndex }) => (
                <button key={mon.uid} type="button" data-pc-uid={mon.uid}
                  aria-label={`PC ${originalIndex + 1} · ${mon.shiny ? 'Shiny ' : ''}${mon.name} · Lv. ${mon.level}`}
                  aria-pressed={boxUid === mon.uid} onClick={() => setBoxUid(boxUid === mon.uid ? null : mon.uid)}>
                  <StoragePortrait mon={mon} slot={originalIndex + 1} sortBy={filter.sortBy} />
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
            {stored && party.length < PARTY_LIMIT && onMovePcToParty && (
              <button type="button" data-pc-to-party={stored.uid} className="pc-swap" onClick={() => {
                onMovePcToParty(boxIdx)
                setBoxUid(null)
              }}>Takıma Ekle</button>
            )}
            {!stored && party.length > 1 && onMovePartyToPc && (() => {
              const remainingAlive = party.filter((m, i) => i !== partyIdx && m.currentHp > 0 && !m.fainted).length
              return (
                <button
                  type="button"
                  data-party-to-pc={member.uid}
                  disabled={boxFull || remainingAlive === 0}
                  title={boxFull ? t('cloud.noSpace') : remainingAlive === 0 ? 'Takımda en az 1 canlı Pokémon kalmalı' : 'PC kutusuna bırak'}
                  onClick={() => {
                    onMovePartyToPc(partyIdx)
                    setPartyIdx(Math.max(0, partyIdx - 1))
                  }}
                >
                  {boxFull ? t('cloud.pcFull') : 'PC’ye Bırak'}
                </button>
              )
            })()}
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
          <p>{releasing.moves.map(m => (
            <span key={m.id} className="inline-block mr-2"><MoveIcon move={m} size={20} />{m.id === releasing.mirrorMoveId && 'Ayna · '}{m.name}</span>
          ))}</p>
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
  bulletin,
  activeAnnouncementsCount = 0,
  activeEventItems = [],
  onReopenAnnouncements,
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
  fieldItems,
  onGather,
  onFishEncounter,
  onFishChainBroken,
  fishingChain = 0,
  fishingBestChain = 0,
  berries,
  campBuff,
  onCookCampRecipe,
  eggs = [],
  eggsHatched = 0,
  onAdoptEgg,
  onHatchEgg,
  outbreak = null,
  outbreakProgress = null,
  roamingLegend = null,
  onHuntOutbreak,
  onHuntRoaming,
  onOpenTower,
  towerUnlocked = true,
  towerBestFloor = 0,
  towerPoints = 0,
  shinyCharm = false,
  onOpenTrainerCard,
  trainerLevel,
  cloudUserEmail,
  cloudSyncStatus = 'idle',
  onOpenTitleScreen,
  repairDiscount = 0,
  presetLimit,
  claimedSecretShrines = [],
  onClaimSecretShrine,
  claimedMilestones = [],
  onClaimRoadmapMilestone,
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
  onMovePcToParty,
  onMovePartyToPc,
  teamPresets = [],
  onSaveTeamPreset,
  onApplyTeamPreset,
  onDeleteTeamPreset,
  onReleasePokemon,
  onSetLeadPokemon,
  onRegionExplored,
  readExploration,
  onSaveExploration,
  freeArenaEnabled = false,
  onSwitchToFreeArena,
  onResetAdventure,
  mastery,
  watchBest = 0,
  watchRound = 0,
  onOpenWatch,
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

  const { shiny, gold } = useEventRates()
  const { lang, t, formatNumber } = useI18n()
  const [regionMenu, setRegionMenu] = useState(false)
  const outbreakVisible = !!outbreak && (outbreak.regionId === region.id || regionMenu)
  const [outbreakNow, setOutbreakNow] = useState(() => Date.now())
  useEffect(() => {
    if (!outbreakVisible) return
    setOutbreakNow(Date.now())
    const id = window.setInterval(() => setOutbreakNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [outbreakVisible])
  const outbreakCountdown = outbreak ? formatOutbreakRemaining(outbreak.endsAt, outbreakNow) : ''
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
  const tracker = useMemo(() => questTracker(journal, region.id, lang === 'en'), [journal, region.id, lang])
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
  const [fishingSpotOpen, setFishingSpotOpen] = useState<FishingSpot | null>(null)
  const targets = useMemo(() => {
    const points = mapInteractions(region, stories, fieldItems)
    if (partnerPoint) points.push(partnerPoint)
    if (lang === 'en') for (const point of points) {
      if (point.kind === 'berry') point.action = 'Harvest'
      if (point.kind === 'loot') point.action = 'Collect'
    }
    return points
  }, [region, stories, fieldItems, partnerPoint, lang])
  const portal = targets.find(point => point.kind === 'portal')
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
  const backPortal = useMemo(() => backPortalFor(region.id), [region.id])
  const fishingSpot = useMemo(() => fishingSpotFor(region.id), [region.id])
  const tint = useMemo(() => mapTint(region.id, daylight.hour), [region.id, daylight.hour])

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

  const movementLocked = inputLocked || partnerOpen || !!journalOpen || menuOpen || regionMenu || pcOpen || partyDrawerOpen || trainersDrawerOpen || conversation !== null || reading || detail !== null || fishingSpotOpen !== null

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
    targets,
    locked: movementLocked,
    onMoveStep,
    onInteract: target => {
      if (target.kind === 'loot' || target.kind === 'berry') {
        onGather(target.kind === 'loot' ? target.loot.id : target.berry.id, target.x, target.y)
        return
      }
      if (target.kind === 'backPortal') {
        soundEngine.playClick()
        onTeleportRegion(target.targetRegionId, 'back_portal')
        return
      }
      if (target.kind === 'fishing') {
        soundEngine.playClick()
        setFishingSpotOpen(target.spot)
        return
      }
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
        if (gate.unlocked && gate.next) onTeleportRegion(gate.next.id, 'portal')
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

  const handleStageWalkTo = useCallback((x: number, y: number, aim?: GridPoint) => {
    if (overview) setOverview(false)
    walkTo(x, y, aim)
  }, [overview, walkTo])

  const handleReadMark = useCallback((mark: WorldMark) => {
    if (movementLocked) return
    stop()
    onJournal({ type: 'visit', event: { mark: true } })
    setDetail({ kind: 'mark', mark })
  }, [movementLocked, stop, onJournal])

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
    trainerRewards(n, false).rewardGold * gold >= price - inventory.gold)
  const reportTo = region.npcs.find(n => stories[n.id] === 'found')
  const [goal, target] = !ready.length ? [t('map.healHere'), '.map-heal']
    : trail && trail.stepIndex < trail.steps.length && trail.expiresAt > now
    ? [`${t(trail.trace ? 'map.followNumbers' : 'map.followTrail')} · ${trail.stepIndex + 1}/${trail.steps.length} · ${Math.ceil((trail.expiresAt - now) / 1000)} ${lang === 'en' ? 's' : 'sn'}`, '[data-trail-state="next"]']
    : eventInfo ? [`${eventInfo.seconds} ${lang === 'en' ? 's' : 'sn'} · ${eventInfo.text}`, '[data-event-phase]']
    : party.some(mon => mon.currentHp <= mon.maxHp / 2) ? [t('map.healHere'), '.map-heal']
    : !ballCount && inventory.gold >= price ? [t('map.getBalls'), 'shop']
    : reachable ? [`${reachable.name} · +${trainerRewards(reachable, false).rewardGold * gold} G`, `[data-map-npc="${reachable.id}"]`]
    : !ballCount ? [t('map.needGold', { price: price - inventory.gold }), '.wild-search']
    : reportTo ? [reportTo.name + ' · ' + t('map.reportFind'), 'report']
    : clues.length ? [clues[0].name + ' · ' + t('map.findClue'), 'clue']
    : wildProgress === 'start' ? [t('map.walkSearch'), '.wild-search']
    : wildProgress === 'seen' ? [t('map.catchFirst'), '.wild-search']
    : trainer ? [t('map.fightTrainer', { name: trainer.name }), `[data-map-npc="${trainer.id}"]`]
    : boss && !badges.includes(region.badgeId) ? [t('map.earnBadge', { name: boss.name }), `[data-map-npc="${boss.id}"]`]
    : [gate.goal, '.map-gate']
  const highlightSelector = (selector: string) => {
    const el = document.querySelector(selector)
    const r = el?.getBoundingClientRect()
    const bounds = document.querySelector('.map-window')?.getBoundingClientRect()
    if (r && bounds && el?.closest('.map-window') &&
      (r.bottom < bounds.top || r.top > bounds.bottom || r.right < bounds.left || r.left > bounds.right)) setOverview(true)
    requestAnimationFrame(() => document.querySelector(selector)?.animate([{ filter: 'none' }, { filter: 'drop-shadow(0 0 6px #ffc000) brightness(1.5)', outline: '3px solid #ffc000' }, { filter: 'none' }],
      { duration: 650, iterations: 3 }))
  }
  const highlight = () => {
    if (target === 'report' && reportTo) return travel(reportTo)
    if (target === 'clue' && clues.length) return travel(clues[0])
    if (target === 'shop') return onOpenBag('shop')
    highlightSelector(target)
  }
  const handleFirstStepAction = (step: FirstStepAction) => {
    if (step === 'wild') {
      highlightSelector('.wild-search')
      return
    }
    if (step === 'camp_or_leo') {
      const wounded = party.some(mon => mon.currentHp < mon.maxHp)
      const healPoint = targets.find(point => point.kind === 'heal')
      if (wounded && healPoint) {
        travel(healPoint)
        return
      }
      if (waypoint) {
        travel(waypoint)
        return
      }
      const leo = region.npcs.find(n => n.id.includes('leo') || n.name.toLowerCase().includes('leo')) ?? region.npcs[0]
      if (leo) {
        travel(leo)
        return
      }
      if (healPoint) travel(healPoint)
      return
    }
    if (step === 'trainer') {
      if (trainer) {
        travel(trainer)
        return
      }
      if (boss) travel(boss)
    }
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
      repairDiscount={repairDiscount}
      teamPresets={teamPresets}
      presetLimit={presetLimit}
      onSavePreset={onSaveTeamPreset}
      onApplyPreset={onApplyTeamPreset}
      onDeletePreset={onDeleteTeamPreset}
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
      badges={badges}
      exploredPercent={exploredPercent}
      mastery={mastery}
      onChallengeNpc={npc => {
        setTrainersDrawerOpen(false)
        travel(npc)
      }}
    />
  )

  return (
    <div className="game-layout world-layout">
      <header className="game-bar" data-has-event={activeAnnouncementsCount > 0 && !!onReopenAnnouncements || undefined}>
        <div className="trainer-profile" title={trainerName + " · " + inventory.gold + " altın"}>
          <button
            type="button"
            onClick={onOpenAvatarPicker}
            disabled={!onOpenAvatarPicker}
            aria-label={t('map.pickAvatar')}
            title={t('map.pickAvatar')}
            data-avatar-trigger="map"
            className="rounded-full transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-line)] disabled:cursor-default disabled:hover:scale-100"
          >
            <TrainerAvatar role="player" regionId={region.id} speciesId={avatarSpeciesId} className="w-10 h-10 shrink-0" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <strong className="block truncate">{trainerName}</strong>
              {typeof trainerLevel === 'number' && (
                <button
                  type="button"
                  data-hud-trainer-level={trainerLevel}
                  onClick={onOpenTrainerCard}
                  disabled={!onOpenTrainerCard}
                  title={t('map.openTrainerCard')}
                  className="shrink-0 rounded-full bg-amber-400/90 px-1.5 py-0.5 text-[10px] font-black leading-none text-slate-950 hover:brightness-110 disabled:cursor-default"
                >
                  Lv.{trainerLevel}
                </button>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-extrabold">
              <ItemIcon item="gold" /> {formatNumber(inventory.gold)} G
            </span>
            {onOpenTitleScreen && (
              <button
                type="button"
                data-cloud-badge={cloudUserEmail ? cloudSyncStatus : 'guest'}
                onClick={onOpenTitleScreen}
                  title={cloudUserEmail ? t('map.cloudTitle', { email: cloudUserEmail }) : t('map.guestTitle')}
                  className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-slate-900/45 px-1.5 py-0.5 text-[10px] font-bold text-slate-100 hover:bg-slate-900/70"
                >
                  {cloudUserEmail ? (
                    cloudSyncStatus === 'syncing'
                      ? <><RotateCw size={10} className="animate-spin" /> {t('common.cloud')}</>
                      : cloudSyncStatus === 'offline' || cloudSyncStatus === 'error'
                        ? <><CloudOff size={10} className="text-amber-300" /> {t('common.local')}</>
                        : <><Cloud size={10} className="text-emerald-300" /> {t('common.cloud')}</>
                  ) : (
                    <><CloudOff size={10} className="text-slate-300" /> {t('common.guest')}</>
                  )}
              </button>
            )}
          </div>
        </div>
        <div className="field-region">
            <button className="region-name" aria-expanded={regionMenu} onClick={() => setRegionMenu(!regionMenu)} title={region.subtitle + " · " + badges.length + " rozet"}>
              <span className="field-badge"><RegionBadge id={region.badgeId} name={region.badgeName} earned={badges.includes(region.badgeId)} size={30} /></span>
              <span className="min-w-0 text-left">
                <span className="region-level">{t('map.regionLevel', { order: String(region.order).padStart(2, '0'), range: region.levelRange.join('–') })}</span>
                <span className="flex items-center gap-2">
                  <span className="font-display font-semibold leading-tight truncate">{region.name}</span>
                  <ChevronDown className="shrink-0 text-[var(--accent)]" size={18} />
                </span>
              </span>
            </button>
            {regionMenu && (
              <>
                <button className="fixed inset-0 z-30 cursor-default" aria-label={t('map.closeRegions')} onClick={() => setRegionMenu(false)} />
                <div className="region-menu game-panel battle-scroll" data-region-menu-readonly>
                  <div className="px-3 py-2 text-xs font-bold text-[var(--muted)]">{t('map.regionsTitle', { count: badges.length, total: WORLD_REGIONS.length })}</div>
                  <div className="region-warp-notice" data-warp-only-notice>
                    <DoorOpen size={14} className="shrink-0" />
                    <span>{t('map.warpOnlyNotice')}</span>
                  </div>
                  {WORLD_REGIONS.map((reg, idx) => {
                    const previous = idx ? regionGate(WORLD_REGIONS[idx - 1], badges) : null
                    const unlocked = !previous || previous.unlocked
                    const isHere = reg.id === region.id
                    return (
                      <div
                        key={reg.id}
                        className="region-menu-row"
                        data-region-row={reg.id}
                        data-unlocked={unlocked}
                        aria-current={isHere ? 'location' : undefined}
                      >
                        <RegionBadge id={reg.badgeId} name={reg.badgeName} earned={badges.includes(reg.badgeId)} />
                        <span className="min-w-0 flex-1 text-left">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate">{reg.order}. {reg.name}</span>
                            {isHere && <em className="region-here-tag">{t('map.hereTag')}</em>}
                          </span>
                          {outbreak?.regionId === reg.id && (() => {
                            const rem = outbreakProgress?.slot === outbreak.slot ? outbreakProgress.remaining : OUTBREAK_MAX_ENCOUNTERS
                            return rem > 0 ? (
                              <small className="block text-[11px] font-bold text-amber-500">
                                🔥 {lang === 'en' ? 'Outbreak' : 'Sürü'}: {outbreak.speciesName} ({rem}/{OUTBREAK_MAX_ENCOUNTERS} · {outbreakCountdown})
                              </small>
                            ) : (
                              <small className="block text-[11px] font-semibold opacity-70">
                                🔥 {lang === 'en' ? 'Outbreak dispersed' : 'Sürü dağıldı'} (0/{OUTBREAK_MAX_ENCOUNTERS} · {outbreakCountdown})
                              </small>
                            )
                          })()}
                          {roamingLegend && !roamingLegend.caught && roamingLegend.regionId === reg.id && (
                            <small className="block text-[11px] font-bold text-violet-400">✦ Gezgin Efsanevi Gölgesi</small>
                          )}
                          {!unlocked && <small className="block text-xs font-semibold mt-0.5">{previous.requirement}</small>}
                          {unlocked && !isHere && <small className="block text-[10.5px] font-semibold text-[var(--muted)]">{t('map.reachByWarp')}</small>}
                        </span>
                        {badges.includes(reg.badgeId) && <Award className="ml-auto shrink-0" size={16} color={reg.badgeColor} />}
                        {!unlocked && <Lock size={14} className="ml-auto shrink-0" />}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
        </div>
        <DaylightClock light={daylight} />
        <QuestTracker journal={journal} player={playerPos} tracker={tracker} destination={waypoint}
          onJournal={onJournal} onOpen={id => setJournalOpen(id ?? true)} onGo={travel} />
        <nav className="game-nav" aria-label={lang === 'en' ? 'Adventure' : 'Macera'}>
          {activeAnnouncementsCount > 0 && onReopenAnnouncements && (() => {
            const goldEvt = activeEventItems.find((e) => e.kind === 'gold')
            const shinyEvt = activeEventItems.find((e) => e.kind === 'shiny')
            const hasBoost = activeEventItems.length > 0
            const boostMode = goldEvt && shinyEvt ? 'both' : goldEvt ? 'gold' : shinyEvt ? 'shiny' : activeEventItems[0]?.kind ?? 'notice'
            const boostTooltip = hasBoost
              ? activeEventItems.map((e) => `${e.label} (${e.remainingLabel})`).join(' · ')
                + (lang === 'en' ? ' — Open event details' : ' — Etkinlik bilgilerini aç')
              : (lang === 'en'
                ? `${activeAnnouncementsCount} active announcement${activeAnnouncementsCount > 1 ? 's' : ''}`
                : `${activeAnnouncementsCount} aktif duyuru`)
            const singleMult = activeEventItems.every(e => e.multiplier === activeEventItems[0].multiplier) && hasBoost
              ? '×' + activeEventItems[0].multiplier : ''
            return (
              <button
                type="button"
                className="nav-event-boost"
                data-nav-event-entry
                data-boost-mode={boostMode}
                title={boostTooltip}
                aria-label={boostTooltip}
                onClick={onReopenAnnouncements}
              >
                {hasBoost ? (
                  <>
                    <span className="nav-boost-icons" aria-hidden="true">
                      {Array.from(new Set(activeEventItems.map(e => e.kind))).slice(0, 2).map(kind =>
                        <EventIcon key={kind} kind={kind} className="nav-boost-art" />)}
                    </span>
                    <BoostArrowIcon size={12} className="nav-boost-arrow" />
                    {singleMult && <em className="nav-boost-mult">{singleMult}</em>}
                  </>
                ) : (
                  <>
                    <Megaphone size={17} aria-hidden="true" />
                    <em className="nav-boost-mult">{activeAnnouncementsCount}</em>
                  </>
                )}
              </button>
            )
          })()}
          <button data-label="Günlük" className="journal-open" title={t('map.journal') + ' [J]'} aria-label={lang === 'en' ? 'Adventure journal' : 'Macera günlüğü'}
              aria-description={lang === 'en' ? `${deliveries} ready, ${rewards} unclaimed` : `${deliveries} teslim, ${rewards} bekleyen ödül`} onClick={() => setJournalOpen(true)}>
              <JournalIcon size={18} data-pending={!!(deliveries || rewards)}/><span>{t('map.journal')}</span>
            </button>
          <button data-label="Pokédex" aria-label="Pokédex" onClick={onOpenPokedex} title={lang === 'en' ? `Pokédex [P] · ${caughtCount} caught · ${seenCount} seen` : `Pokédex [P] · ${caughtCount} yakalandı · ${seenCount} görüldü`}>
            <BookOpen /><span>{t('map.pokedex')}</span><b>{caughtCount} / {seenCount}</b>
          </button>
          <button data-label="Çanta" aria-label={t('map.bag')} onClick={() => onOpenBag('bag')} title={`${t('map.bag')} [B] · ${ballCount} ${lang === 'en' ? 'Balls' : 'Top'}`}>
            <ItemIcon item="bag" /><span>{t('map.bag')}</span><b>{ballCount}</b>
          </button>
          <button data-label="Menü" aria-label={t('map.menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu /><span>{t('map.menu')}</span>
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
              <div className="menu-group-title">{t('map.groupCollection')}</div>
              <button data-label="PC" aria-label={t('map.pcBox')} onClick={() => { setMenuOpen(false); setPcOpen(true) }}>
                <Warehouse />
                <span className="menu-item-copy">
                  <strong>{t('map.pcBox')}</strong>
                  <small>{t('map.pcBoxSub')}</small>
                </span>
                <span className="menu-item-meta ml-auto">{pcBox.length}</span>
              </button>
              <button data-summon-trigger onClick={() => { setMenuOpen(false); onOpenSummon() }}>
                <Altar size={26} />
                <span className="menu-item-copy">
                  <strong>{t('map.summon')}</strong>
                  <small>{t('map.summonSub')}</small>
                </span>
                {freeSummonReady && <span className="ml-auto rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-bold text-[var(--accent)]">{t('map.oneFree')}</span>}
              </button>
              {onOpenTrainerCard && (
                <button data-trainer-card-trigger onClick={() => { setMenuOpen(false); onOpenTrainerCard() }}>
                  <BookOpen />
                  <span className="menu-item-copy">
                    <strong>{t('map.trainerCard')}</strong>
                    <small>{t('map.trainerCardSub')}</small>
                  </span>
                </button>
              )}
              {(freeArenaEnabled || onOpenTower || onOpenWatch) && (
                <div className="menu-group-title">{t('map.groupChallenges')}</div>
              )}
              {onOpenTower && (
                <button
                  data-tower-trigger
                  data-tower-locked={!towerUnlocked ? 'true' : undefined}
                  disabled={!towerUnlocked}
                  title={towerUnlocked ? `${t('map.apexTower')} · ${towerBestFloor}. Kat · ${towerPoints} Kule Puanı (BP)` : t('map.towerLocked', { badges: TOWER_MIN_BADGES })}
                  onClick={() => { if (!towerUnlocked) return; setMenuOpen(false); onOpenTower() }}
                >
                  <Award />
                  <span className="menu-item-copy">
                    <strong>{t('map.apexTower')}</strong>
                    <small>{t('map.apexTowerSub')}</small>
                  </span>
                  <span className="menu-item-meta ml-auto">
                    {towerUnlocked ? `${towerBestFloor}. Kat · ${towerPoints} BP` : `🔒 ${t('map.towerLocked', { badges: TOWER_MIN_BADGES })}`}
                  </span>
                </button>
              )}
              {onOpenWatch && (
                <button data-watch-trigger onClick={() => { setMenuOpen(false); onOpenWatch() }}>
                  <Flame />
                  <span className="menu-item-copy">
                    <strong>{t('map.watch')}</strong>
                    <small>{t('map.watchSub')}</small>
                  </span>
                  <span className="menu-item-meta ml-auto">{watchRound ? `${watchRound}/${WATCH_ROUNDS}` : `En iyi ${watchBest}/${WATCH_ROUNDS}`}</span>
                </button>
              )}
              {freeArenaEnabled && <button onClick={onSwitchToFreeArena}><Swords /> {t('map.freeArena')}</button>}
              <div className="menu-group-title">{t('map.groupHelp')}</div>
              {activeAnnouncementsCount > 0 && onReopenAnnouncements && (
                <button
                  data-menu-announcements
                  onClick={() => { setMenuOpen(false); onReopenAnnouncements() }}
                >
                  <Megaphone size={18} />
                  <span className="menu-item-copy">
                    <strong>{t('map.activeAnnouncements')}</strong>
                    <small>{t('map.activeAnnouncementsSub')}</small>
                  </span>
                  <span className="ml-auto rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-extrabold text-[var(--accent)]">
                    {activeAnnouncementsCount}
                  </span>
                </button>
              )}
              <button onClick={() => { setMenuOpen(false); onOpenGuide() }}><HelpCircle /> {t('map.guide')} <kbd className="ml-auto">H</kbd></button>
              <button onClick={() => { setMenuOpen(false); onOpenSettings() }}><Settings /> {t('map.settings')}</button>
              {onOpenTitleScreen && (
                <button data-menu-title-screen onClick={() => { setMenuOpen(false); onOpenTitleScreen() }}>
                  <Cloud size={18} /> {t('settings.titleAndSlots')}
                </button>
              )}
              <button aria-pressed={showControls && !overview} onClick={() => {
                setShowControls(overview || !showControls)
                setOverview(false)
                setMenuOpen(false)
              }}><Gamepad2 /> {t('map.onScreenControls')} <span className="menu-item-meta ml-auto">{showControls && !overview ? t('common.on') : t('common.off')}</span></button>
              <button aria-pressed={tips} onClick={onToggleTips}>
                <Leaf />
                <span className="menu-item-copy">
                  <strong>{t('map.tips')}</strong>
                  <small>{t('map.tipsSub')}</small>
                </span>
                <span className="menu-item-meta ml-auto">{tips ? t('common.on') : t('common.off')}</span>
              </button>
              <hr className="my-2 border-[var(--rule)]" />
              <button className="text-[var(--danger)]" onClick={onResetAdventure}><RotateCcw /> {t('map.newGame')}</button>
            </div>
          </div>
        )}
      </header>
      {bulletin}
      <main className="world-main" data-overview={overview} data-covered={movementLocked}>
          <MapStage
            covered={movementLocked}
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
            onWalkTo={handleStageWalkTo}
            clues={clues}
            lootItems={fieldItems.loot}
            backPortal={backPortal}
            fishingSpot={fishingSpot}
            berryBushes={fieldItems.bushes}
            partnerSite={site}
            siteOpen={siteOpen}
            onReadMark={handleReadMark}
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

          {badges.length === 0 && tips && !movementLocked && !overview && (
            <FirstStepsGuide
              wildCaught={wildProgress === 'caught'}
              talkedOrHealed={Object.keys(stories).length > 0 || Object.keys(journal.entries).length > 0}
              defeatedTrainer={defeatedNpcIds.length >= 1}
              onDismiss={onToggleTips}
              onStepAction={handleFirstStepAction}
            />
          )}

          {!overview && (
            <aside className="field-chart" data-folded={!showMini} aria-label={t('map.mini')}>
              <button type="button" aria-expanded={showMini} onClick={toggleMini}
                title={t(showMini ? 'map.foldMini' : 'map.showMini')}
                aria-label={t(showMini ? 'map.foldMini' : 'map.showMini')}>
                <MapIcon size={16} />{showMini && <><span>{lang === 'en' ? `${exploredPercent}%` : `%${exploredPercent}`}</span><ChevronDown size={14} /></>}
              </button>
              {showMini && <div className="route-map" style={{ '--cols': region.width, '--rows': region.height } as React.CSSProperties}>
              <TileGround region={region} chart />
              {targets.map(point => {
                const Icon = point.kind === 'npc' ? (defeatedNpcIds.includes(point.npc.id) ? CircleCheck : Swords)
                  : point.kind === 'heal' ? Heart : point.kind === 'shop' ? ShoppingBag
                  : point.kind === 'loot' ? Gift
                  : point.kind === 'fishing' ? Waves
                  : point.kind === 'berry' ? Cherry
                  : point.kind === 'backPortal' ? ArrowLeftCircle
                  : point.kind === 'clue' ? Search : point.kind === 'portal' ? DoorOpen : point.kind === 'shrine' ? Star : null
                return Icon && <button key={point.kind + point.x + '-' + point.y} style={pinPosition(point)}
                  data-waypoint={waypoint?.x === point.x && waypoint.y === point.y || undefined}
                  data-pin={point.kind}
                  data-gate-neighbor={point.kind === 'npc' && portal && Math.abs(point.x - portal.x) <= 1 && Math.abs(point.y - portal.y) <= 1
                    ? (point.y === portal.y ? 'side' : 'below') : undefined}
                  title={point.name + ' · ' + point.action} aria-label={point.name + ' · ' + point.action}
                  disabled={movementLocked} onClick={() => travel(point)}><Icon size={14} /></button>
              })}
              {waypoint && !targets.some(t => t.x === waypoint.x && t.y === waypoint.y) &&
                <button type="button" data-waypoint aria-label={waypoint.name + ' · ' + t('map.goObjective')} title={waypoint.name}
                  style={pinPosition(waypoint)} disabled={movementLocked} onClick={() => travel(waypoint)}><Star /></button>}
              {pathPreview.map(pt => <i key={pt.x + '-' + pt.y} style={pinPosition(pt)} />)}
              <b ref={pin => { stride.current.pin = pin }}
                style={{ transform: `translate3d(${stride.current.position.x * 100}%, ${stride.current.position.y * 100}%, 0)` }}
                title={lang === 'en' ? 'You are here' : 'Buradasın'} />
              </div>}
            </aside>
          )}
          <div className="field-status">
            {mapBanner && <span className="field-toast" role="status" key={mapBanner}><MoveText text={mapBanner} /></span>}
            <div className="field-chips">
              {campBuff && (() => {
                const meal = recipeById(campBuff.recipeId)
                return meal ? (
                  <span className="field-chip inline-flex items-center gap-1" data-camp-buff-banner>
                    <CampArt id={meal.id} className="size-5 shrink-0" /> {meal.name} ({campBuff.remainingBattles})
                  </span>
                ) : null
              })()}
              {fishingChain > 0 && (
                <span className="field-chip inline-flex items-center gap-1" data-fishing-chain-banner>
                  <img src={bobberImg} className="size-5 shrink-0" alt="" draggable={false} /> Zincir ×{fishingChain}
                </span>
              )}
              {eggs.length > 0 && (() => {
                const readyEgg = eggs.find(e => e.stepsDone >= e.stepsRequired)
                if (readyEgg && onHatchEgg) {
                  return (
                    <button type="button" className="field-repair inline-flex items-center gap-1" onClick={() => onHatchEgg(readyEgg.id)} data-hatch-banner>
                      <EggArt variant={readyEgg.variant} className="size-5 shrink-0" /> Yumurta hazır · Çatlat!
                    </button>
                  )
                }
                const closest = [...eggs].sort((a, b) => (b.stepsDone / b.stepsRequired) - (a.stepsDone / a.stepsRequired))[0]
                return (
                  <span className="field-chip inline-flex items-center gap-1" data-egg-progress-banner>
                    <EggArt variant={closest.variant} className="size-5 shrink-0" /> {closest.stepsDone}/{closest.stepsRequired} adım
                  </span>
                )
              })()}
              {outbreak?.regionId === region.id && onHuntOutbreak && (() => {
                const rem = outbreakProgress?.slot === outbreak.slot ? outbreakProgress.remaining : OUTBREAK_MAX_ENCOUNTERS
                const chain = outbreakProgress?.slot === outbreak.slot ? outbreakProgress.chain : 0
                const bonus = outbreakChainBonuses(outbreak, chain)
                if (rem <= 0) {
                  return (
                    <span className="field-chip opacity-75" data-outbreak-banner data-outbreak-dispersed>
                      🔥 {lang === 'en' ? 'Outbreak dispersed' : 'Sürü dağıldı'} · 0/{OUTBREAK_MAX_ENCOUNTERS} · {lang === 'en' ? 'Next' : 'Yeni sürü'}: {outbreakCountdown}
                    </span>
                  )
                }
                const outbreakShiny = calculateShinyOddsBreakdown({
                  baseDenominator: SHINY_ODDS,
                  modifiers: [
                    { id: 'outbreak', label: lang === 'en' ? (chain > 0 ? `Outbreak Chain (×${chain})` : 'Outbreak') : (chain > 0 ? `Sürü Zinciri (×${chain})` : 'Sürü Akını'), multiplier: bonus.shinyMultiplier },
                    { id: 'event', label: lang === 'en' ? 'Event' : 'Etkinlik', multiplier: shiny },
                    { id: 'charm', label: lang === 'en' ? 'Shiny Charm' : 'Shiny Tılsımı', multiplier: shinyCharm ? 2 : 1 },
                  ],
                })
                const oddsDetail = formatShinyOddsSummary(outbreakShiny, lang)
                const title = lang === 'en'
                  ? `Quota: ${rem}/${OUTBREAK_MAX_ENCOUNTERS}. ${oddsDetail}. Defeating or catching raises your chain (up to ×6 outbreak multiplier & higher Alpha chance). Fleeing consumes 1 charge and resets the chain. Next outbreak in ${outbreakCountdown}.`
                  : `Kota: ${rem}/${OUTBREAK_MAX_ENCOUNTERS}. ${oddsDetail}. Yenmek veya yakalamak zinciri büyütür (en fazla ×6 sürü çarpanı ve daha yüksek Alfa şansı). Kaçmak 1 hak eksiltir ve zinciri sıfırlar. Yeni sürüye kalan süre: ${outbreakCountdown}.`
                return (
                  <button type="button" className="field-repair" onClick={onHuntOutbreak} data-outbreak-banner title={title}>
                    <Flame size={15} aria-hidden="true" />
                    <span className="outbreak-name"><span>{lang === 'en' ? 'Outbreak' : 'Sürü'} · </span>{outbreak.speciesName}</span>
                    <b>{rem}/{OUTBREAK_MAX_ENCOUNTERS}</b>
                    <span className="outbreak-shiny">×{outbreakShiny.effectiveMultiplier} Shiny ({formatShinyRatio(outbreakShiny.effectiveDenominator, lang)})</span>
                    {chain > 0 && <span>{lang === 'en' ? 'Chain' : 'Zincir'} ×{chain}</span>}
                    <time><Clock3 size={12} />{outbreakCountdown}</time>
                  </button>
                )
              })()}
              {roamingLegend && !roamingLegend.caught && roamingLegend.regionId === region.id && onHuntRoaming && (
                <button type="button" className="field-repair" onClick={onHuntRoaming} data-roaming-banner>
                  ✦ Gezgin Gölge ({Math.round((roamingLegend.currentHp / roamingLegend.maxHp) * 100)}%)
                </button>
              )}
              {exploredPercent >= 100 && !claimedSecretShrines.includes(region.id) && onClaimSecretShrine && (
                <button type="button" className="field-repair" onClick={() => onClaimSecretShrine(region.id)} data-secret-shrine-claim>
                  ✨ %100 Antik Sunak Hazinesi
                </button>
              )}
              {repairing && (
                <button type="button" disabled={inventory.gold < repairCost || movementLocked}
                  onClick={() => onRepair()} style={{ width: 'auto' }}
                  className="field-repair shrink-0 px-2 font-bold disabled:opacity-70">
                  Kalkan yenile · {repairCost} G
                  {inventory.gold < repairCost && <span className="ml-1 text-[10px]">(Yetersiz)</span>}
                </button>
              )}
            </div>
          </div>
      </main>

      <footer className="field-dock">
        <button type="button" className="field-tool" onClick={() => setPartyDrawerOpen(true)}
          title={t('map.teamManage') + ' [T]'} aria-label={t('map.teamManage')}>
          <Users size={18} /><span>{t('map.team')}</span>
        </button>
        <div className="field-party" aria-label="Takım durumu">
          {party.map(mon => <PartySlot key={mon.uid} mon={mon} active={mon === leadMon} onInspect={onInspectPokemon} />)}
        </div>
        {(() => {
          const urgentTip = !ready.length
            || party.some(mon => mon.currentHp <= mon.maxHp / 2)
            || !ballCount
            || Boolean(trail && trail.stepIndex < trail.steps.length && trail.expiresAt > now)
            || Boolean(eventInfo)
          const showTip = (tips && (!objective || urgentTip)) || !ready.length
          return showTip && !overview ? (
            <button className="field-tip" data-map-goal={target} onClick={highlight} title={goal}>
              <Leaf size={15} /><span>{goal}</span>
            </button>
          ) : null
        })()}
        <div className="field-tools">
          <button type="button" className="field-tool" title={t('map.regionInfo')} aria-label={t('map.regionInfo')} onClick={() => setTrainersDrawerOpen(true)}>
            <Compass size={18} /><span>{t('map.regionBtn')}</span>
          </button>
            <button className="map-tool" aria-pressed={overview} onClick={() => setOverview(!overview)} aria-label={t(overview ? 'map.follow' : 'map.overview')} title={t(overview ? 'map.follow' : 'map.overview') + ' [M]'}>
              {overview ? <LocateFixed size={19} /> : <MapIcon size={19} />}
            </button>
            <button className="wild-search disabled:opacity-50" title={t('map.searchWild')} disabled={movementLocked} onClick={onTriggerSearchWild} aria-label={t('map.searchWild')}>
              <Search size={18} /><span>{t('map.searchWild')}</span><span className="short-search">{t('map.searchShort')}</span>
            </button>
        </div>
      </footer>

      <SlideOverDrawer open={partyDrawerOpen} side="left" title={t('map.yourTeam')} onClose={() => setPartyDrawerOpen(false)}>
        {team}
      </SlideOverDrawer>
      <SlideOverDrawer open={trainersDrawerOpen} side="right" title={t('map.regionBtn')} onClose={() => setTrainersDrawerOpen(false)}>
        {trainers}
      </SlideOverDrawer>

      {partnerOpen && site && <PartnerSite mission={site} journal={journal} party={party} onJournal={onJournal}
        onClose={() => setPartnerOpen(false)} onReport={() => travel(region.npcs.find(n => n.id === site.owner)!)} />}
      {journalOpen && <JournalPanel
        focusId={typeof journalOpen === 'string' ? journalOpen : undefined}
        party={party}
        journal={journal}
        region={region}
        name={trainerName}
        roadmap={{
          badges,
          defeatedNpcIds,
          journal,
          exploration: readExploration(),
          mastery,
          pokedexCaughtCount: Object.values(pokedex).filter(s => s === 'caught').length,
          towerBestFloor,
          claimedSecretShrines,
        }}
        claimedMilestones={claimedMilestones}
        onClaimMilestone={onClaimRoadmapMilestone}
        onClose={() => setJournalOpen(false)}
        onJournal={onJournal}
        onGo={travel}
      />}
      {detail && <FieldPanel journal={journal} detail={detail} region={region} player={playerPos}
        period={daylight.period} now={now} activeIce={!!iceTiles?.size} usable={!!ready.length} balls={ballCount}
        lockedGate={gate.goal} onCall={onCallShrine} onClose={() => setDetail(null)} onGo={travel} targets={targets}
        berries={berries} campBuff={campBuff} shinyCharm={shinyCharm} onCookCampRecipe={onCookCampRecipe}
        gold={inventory.gold} eggs={eggs} eggsHatched={eggsHatched} onAdoptEgg={onAdoptEgg}
        onHatchEgg={onHatchEgg ? (id) => { setDetail(null); onHatchEgg(id) } : undefined} />}
      {fishingSpotOpen && (
        <Suspense fallback={null}>
        <FishingModal
          spot={fishingSpotOpen}
          regionId={region.id}
          chain={fishingChain}
          bestChain={fishingBestChain}
          shinyEventMultiplier={shiny}
          campShinyMultiplier={campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1}
          hasShinyCharm={shinyCharm}
          onHooked={(spot, grade, nextChain) => {
            setFishingSpotOpen(null)
            onFishEncounter?.(spot, grade, nextChain)
          }}
          onChainBroken={() => onFishChainBroken?.()}
          onClose={() => setFishingSpotOpen(null)}
        />
        </Suspense>
      )}
      {reading && <SignpostPanel region={region} player={playerPos} night={daylight.period === 'night'} ice={iceTiles}
        onClose={() => setReading(false)} onGo={travel} />}
      {conversation && <DialogueBox
        npc={conversation.npc}
        open
        defeated={conversation.defeated}
        bossGateNotice={(() => {
          if (conversation.npc.role !== 'boss' || conversation.defeated) return undefined
          const bossGate = bossChallengeGate(region, defeatedNpcIds, badges)
          return bossGate.unlocked ? undefined : bossGate.reason
        })()}
        bossAdvice={(() => {
          if (conversation.npc.role !== 'boss' || conversation.defeated) return undefined
          const minBossLv = Math.min(...conversation.npc.teamSpec.map(m => m.level))
          const maxReadyLv = ready.length ? Math.max(...ready.map(m => m.level)) : 0
          if (maxReadyLv < minBossLv - 1 || ready.length < 2) {
            return `Önerilen: Lv.${minBossLv}+ ve en az 2 Pokémon — önce çimlerde antrenman yap ve yeni Pokémon yakala.`
          }
          return undefined
        })()}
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

      {pcOpen && <PcStorage party={party} pcBox={pcBox} boxFull={!!cloudUserEmail && pcBox.length >= PC_LIMIT} onClose={() => setPcOpen(false)}
        onInspectPokemon={onInspectPokemon} onSwapPartyWithPc={onSwapPartyWithPc}
        onMovePcToParty={onMovePcToParty} onMovePartyToPc={onMovePartyToPc}
        onReleasePokemon={onReleasePokemon} />}

    </div>
  )
}
