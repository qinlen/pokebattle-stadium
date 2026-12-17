import { useMenuLayer } from '../hooks/useMenuLayer'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Award,
  ChevronDown,
  Compass,
  Gamepad2,
  LocateFixed,
  Lock,
  Map as MapIcon,
  BookOpen,
  Coins,
  HelpCircle,
  Leaf,
  MapPin,
  Package,
  Menu,
  Settings,
  RotateCcw,
  X,
  Search,
  Sparkles,
  Swords,
  Users,
  Warehouse,
} from 'lucide-react'
import { regionGate, WORLD_REGIONS } from '../data/worldMaps'
import { ivQuality } from '../utils/pokemonStats'
import { DaylightClock, type Daylight } from './Daylight'
import { mapTint } from '../utils/dayNight'
import { soundEngine, type AmbienceKind } from '../utils/soundEngine'
import { PokemonInstance } from '../types/battle'
import { InventoryState, MapNpc, PokedexDiscoveryStatus, WorldRegion } from '../types/rpg'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import { HudControls, InteractHint } from './overworld/HudControls'
import { DialogueBox } from './overworld/DialogueBox'
import { MapStage } from './overworld/MapStage'
import type { TrailRoute } from '../utils/trail'
import type { WorldMark } from '../utils/worldMarks'
import { EVENT_PHASE_LABEL, eventPhaseAt, eventProfile, eventRemainingMs, type NaturalEvent } from '../utils/naturalEvents'
import {
  PartyPanelContent,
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
  mapBanner: string
  inputLocked?: boolean
  onMoveStep: (dx: number, dy: number) => void
  onTeleportRegion: (regionId: string) => void
  onTriggerSearchWild: () => void
  onChallengeNpc: (npc: MapNpc) => void
  onOpenBag: (mode: 'bag' | 'shop') => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSummon: () => void
  onOpenAvatarPicker?: () => void
  onOpenSettings: () => void
  onInspectPokemon: (mon: PokemonInstance) => void
  onSwapPartyWithPc: (partyIdx: number, pcIdx: number) => void
  onSetLeadPokemon: (partyIdx: number) => void
  onRegionExplored?: (regionId: string) => void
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
  inputLocked = false,
  onMoveStep,
  onTeleportRegion,
  onTriggerSearchWild,
  onChallengeNpc,
  onOpenBag,
  onOpenPokedex,
  onOpenGuide,
  onOpenSummon,
  onOpenAvatarPicker,
  onOpenSettings,
  onInspectPokemon,
  onSwapPartyWithPc,
  onSetLeadPokemon,
  onRegionExplored,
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
  const [pcOpen, setPcOpen] = useState(false)
  const [selectedPartyIdx, setSelectedPartyIdx] = useState(0)
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false)
  const [trainersDrawerOpen, setTrainersDrawerOpen] = useState(false)

  const [regionMenu, setRegionMenu] = useState(false)
  const [overview, setOverview] = useState(false)
  const [showControls, setShowControls] = useState(() => window.matchMedia('(any-pointer: coarse)').matches)
  const [dialogueNpcId, setDialogueNpcId] = useState<string | null>(null)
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
  useMenuLayer(dialogueNpcId !== null, () => setDialogueNpcId(null))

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

  const movementLocked = inputLocked || menuOpen || regionMenu || pcOpen || partyDrawerOpen || trainersDrawerOpen || dialogueNpcId !== null

  const openNpcDialogue = useCallback((npc: MapNpc) => {
    setTrainersDrawerOpen(false)
    setDialogueNpcId(npc.id)
  }, [])

  const {
    facing,
    isMoving,
    isRunning,
    stepMs,
    runToggle,
    setRunToggle,
    pathPreview,
    exploredPercent,
    pressDir,
    releaseDir,
    walkTo,
  } = useOverworldMovement({
    playerPos,
    region,
    npcs: region.npcs,
    defeatedNpcIds,
    locked: movementLocked,
    onMoveStep,
    onChallengeNpc: openNpcDialogue,
    onRegionExplored,
    onSaveExploration,
  })

  // Keep B / P shortcuts active when no modal is open
  useEffect(() => {
    if (movementLocked) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      const key = e.key.toLowerCase()
      if (key === 'b') {
        onOpenBag('bag')
      } else if (key === 'p') {
        onOpenPokedex()
      } else if (key === 'e') {
        const near = region.npcs.find((n) => Math.abs(n.x - playerPos.x) + Math.abs(n.y - playerPos.y) <= 2)
        if (near) setDialogueNpcId(near.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [movementLocked, onOpenBag, onOpenPokedex, region.npcs, playerPos])

  const caughtCount = Object.values(pokedex).filter((s) => s === 'caught').length
  const seenCount = Object.values(pokedex).filter((s) => s === 'seen' || s === 'caught').length
  const leadMon = party[0]
  const dialogueNpc = dialogueNpcId ? region.npcs.find((n) => n.id === dialogueNpcId) ?? null : null
  const nearbyNpc = region.npcs.find((n) => Math.abs(n.x - playerPos.x) + Math.abs(n.y - playerPos.y) <= 2) ?? null

  const ballCount = inventory.pokeball + inventory.greatball + inventory.ultraball + inventory.masterball
  const team = (
    <PartyPanelContent
      party={party}
      onInspectPokemon={onInspectPokemon}
      onSetLeadPokemon={onSetLeadPokemon}
    />
  )
  const trainers = (
    <TrainersPanelContent
      region={region}
      period={daylight.period}
      defeatedNpcIds={defeatedNpcIds}
      exploredPercent={exploredPercent}
      onChallengeNpc={openNpcDialogue}
    />
  )

  return (
    <div className="game-layout world-layout">
      <header className="game-bar">
        <div className="trainer-profile">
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
              <Coins size={14} /> {inventory.gold} G
            </span>
          </div>
        </div>
        <nav className="game-nav" aria-label="Macera">
          <button data-label="Pokédex" aria-label="Pokédex" onClick={onOpenPokedex} title={`Pokédex [P] · ${caughtCount} yakalandı · ${seenCount} görüldü`}>
            <BookOpen /><span>Pokédex</span><b>{caughtCount} / {seenCount}</b>
          </button>
          <button data-label="Çanta" aria-label="Çanta" onClick={() => onOpenBag('bag')} title={`Çanta [B] · ${ballCount} Top`}>
            <Package /><span>Çanta</span><b>{ballCount}</b>
          </button>
          <button data-label="PC" aria-label="PC Kutusu" onClick={() => setPcOpen(true)} title={`PC Kutusu (${pcBox.length})`}>
            <Warehouse /><span>PC Kutusu</span><b>{pcBox.length}</b>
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
              {freeArenaEnabled && <button onClick={onSwitchToFreeArena}><Swords /> Serbest Arena</button>}
              <button data-summon-trigger onClick={onOpenSummon}><Sparkles /> Çağırma</button>
              <button onClick={onOpenGuide}><HelpCircle /> Rehber <kbd className="ml-auto">H</kbd></button>
              <button onClick={onOpenSettings}><Settings /> Ayarlar</button>
              <hr className="my-2 border-[var(--rule)]" />
              <button className="text-[var(--danger)]" onClick={onResetAdventure}><RotateCcw /> Yeni oyun</button>
            </div>
          </div>
        )}
      </header>

      <div className="game-workspace">
        <main className="world-main game-panel">
          <div className="region-head">
            <button className="region-name" aria-expanded={regionMenu} onClick={() => setRegionMenu(!regionMenu)} title={region.subtitle}>
              <span className="region-compass"><Compass size={23} /></span>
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
                        <MapPin size={16} className="shrink-0" />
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
            <span className="compact-badges" aria-label={badges.length + ' rozet'}>
              <Award size={14} />{badges.length}/{WORLD_REGIONS.length}
            </span>
            <DaylightClock light={daylight} />
            <div className="region-badges" aria-label="Rozetler">
              <span>Rozetler {badges.length}/{WORLD_REGIONS.length}</span>
              <div className="flex gap-1">
                {WORLD_REGIONS.map(reg => (
                  <Award key={reg.id} aria-label={reg.badgeName} size={17}
                    color={badges.includes(reg.badgeId) ? reg.badgeColor : '#b5c2d1'} />
                ))}
              </div>
            </div>
            <button className="map-tool" aria-pressed={overview} onClick={() => setOverview(!overview)} title={overview ? 'Oyuncuyu takip et' : 'Tüm haritayı göster'}>
              {overview ? <LocateFixed size={19} /> : <MapIcon size={19} />}
            </button>
            <button className="wild-search" onClick={onTriggerSearchWild} aria-label="Vahşi Pokémon Ara">
              <Search size={18} /><span>Vahşi Pokémon Ara</span><span className="short-search">Ara</span>
            </button>
          </div>

          <MapStage
            gate={gate}
            region={region}
            period={daylight.period}
            playerPos={playerPos}
            eventSteps={eventSteps}
            memoryCount={memoryCount}
            facing={facing}
            isMoving={isMoving}
            isRunning={isRunning}
            stepMs={stepMs}
            leadMon={leadMon}
            defeatedNpcIds={defeatedNpcIds}
            pathPreview={pathPreview}
            overview={overview}
            tint={tint}
            trail={trail}
            marks={marks}
            iceTiles={iceTiles}
            now={now}
            onWalkTo={walkTo}
          >
            {eventInfo && (
              <div
                className="map-event-banner"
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
            {nearbyNpc && <InteractHint npc={nearbyNpc} defeated={defeatedNpcIds.includes(nearbyNpc.id)} />}
            {showControls && (
              <HudControls
                playerPos={playerPos}
                npcs={region.npcs}
                defeatedNpcIds={defeatedNpcIds}
                runToggle={runToggle}
                onToggleRun={() => setRunToggle((r) => !r)}
                onPressDir={pressDir}
                onReleaseDir={releaseDir}
                onOpenBag={() => onOpenBag('bag')}
                onChallengeNearby={openNpcDialogue}
              />
            )}
          </MapStage>

          <footer className="map-strip">
            <div key={mapBanner} className="map-message animate-banner-fade" role="status" title={mapBanner || gate.goal}>
              <Leaf size={16} className="shrink-0 text-[var(--accent)]" />
              <span>{mapBanner || gate.goal}</span>
            </div>
            <div className="map-keys">
              <kbd>WASD</kbd> Yürü <kbd>Shift</kbd> Koş <kbd>E</kbd> Etkileşim
            </div>
            <button className="map-tool" title="Ekran kontrolleri" aria-pressed={showControls} onClick={() => setShowControls(!showControls)}>
              <Gamepad2 size={19} />
            </button>
          </footer>
        </main>

        <aside className="world-side battle-scroll">
          <section className="game-panel">{team}</section>
          <section className="game-panel">{trainers}</section>
        </aside>
        <div className="world-actions">
          <button onClick={() => setPartyDrawerOpen(true)}><Users size={17} /> Takım ({party.length})</button>
          <button onClick={() => setTrainersDrawerOpen(true)}><Compass size={17} /> Bölge</button>
        </div>
      </div>

      <SlideOverDrawer open={partyDrawerOpen} side="left" title="Takımın" onClose={() => setPartyDrawerOpen(false)}>
        {team}
      </SlideOverDrawer>
      <SlideOverDrawer open={trainersDrawerOpen} side="right" title="Bölge" onClose={() => setTrainersDrawerOpen(false)}>
        {trainers}
      </SlideOverDrawer>

      <DialogueBox
        npc={dialogueNpc}
        open={dialogueNpc !== null}
        defeated={dialogueNpc ? defeatedNpcIds.includes(dialogueNpc.id) : false}
        portraitSpeciesId={leadMon?.speciesId}
        onClose={() => setDialogueNpcId(null)}
        onChallenge={(npc) => {
          setDialogueNpcId(null)
          onChallengeNpc(npc)
        }}
      />

      {/* PC Storage Box Modal */}
      {pcOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PC Depo Kutusu"
          className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPcOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] p-3 sm:p-5 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[var(--ink)]">
                PC Depo Kutusu ({pcBox.length} Kayıtlı)
              </h3>
              <button
                type="button"
                onClick={() => setPcOpen(false)}
                className="px-3 py-1 rounded-xl bg-[var(--soft)] text-xs font-bold text-[var(--ink)] hover:bg-[var(--rule)]"
              >
                Kapat
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-[var(--muted)] mb-1.5">
                1. Takımdan değiştirmek istediğin slotu seç:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {party.map((pm, idx) => (
                  <button
                    key={pm.uid}
                    type="button"
                    aria-pressed={selectedPartyIdx === idx}
                    onClick={() => setSelectedPartyIdx(idx)}
                    className={`p-2 rounded-2xl border flex flex-col items-center ${
                      selectedPartyIdx === idx
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'bg-[var(--elev-1)] border-[var(--rule)]'
                    }`}
                  >
                    <PokemonSprite
                      speciesId={pm.speciesId}
                      shiny={pm.shiny}
                      name={pm.name}
                      dexNumber={pm.dexNumber}
                      side="front"
                      className="w-11 h-11"
                    />
                    <span className="text-xs font-bold line-clamp-2 break-words w-full text-center">
                      {pm.name}
                    </span>
                    <span className="text-xs text-[var(--muted)]">Lv.{pm.level} · IV %{ivQuality(pm.ivs).percent}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-[var(--muted)] mb-1.5">
                2. Takım Slotu {selectedPartyIdx + 1} ile değiştirmek için bir PC Pokémon’una tıkla:
              </div>
              {pcBox.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--muted)] rounded-2xl border border-dashed border-[var(--rule)]">
                  PC Kutun boş. Haritada daha fazla vahşi Pokémon yakala!
                </div>
              ) : (
                <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-5 gap-2">
                  {pcBox.map((bm, idx) => (
                    <div key={bm.uid} className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => onSwapPartyWithPc(selectedPartyIdx, idx)}
                        className="p-2 rounded-2xl border border-[var(--rule)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] flex flex-col items-center"
                      >
                        <PokemonSprite
                          speciesId={bm.speciesId}
                          shiny={bm.shiny}
                          name={bm.name}
                          dexNumber={bm.dexNumber}
                          side="front"
                          className="w-12 h-12"
                        />
                        <span className="text-xs font-extrabold line-clamp-2 break-words w-full text-center">
                          {bm.name}
                        </span>
                        <span className="text-xs text-[var(--muted)]">Lv.{bm.level} · IV %{ivQuality(bm.ivs).percent}</span>
                      </button>
                      <button type="button" className="text-xs font-bold py-1 text-[var(--accent)] hover:underline"
                        onClick={() => onInspectPokemon(bm)}>İncele</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
