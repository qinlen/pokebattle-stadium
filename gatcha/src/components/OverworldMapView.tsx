import React, { useEffect, useMemo, useState } from 'react'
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
  RefreshCw,
  Search,
  Swords,
  Users,
  Warehouse,
} from 'lucide-react'
import { WORLD_REGIONS } from '../data/worldMaps'
import { ivQuality } from '../utils/pokemonStats'
import { MAP_TINT_INTERVAL_MS, mapTint } from '../utils/dayNight'
import { soundEngine, type AmbienceKind } from '../utils/soundEngine'
import { PokemonInstance } from '../types/battle'
import { InventoryState, MapNpc, PokedexDiscoveryStatus, WorldRegion } from '../types/rpg'
import { PokemonSprite } from './PokemonSprite'
import { TrainerAvatar } from './TrainerAvatar'
import { HudControls, InteractHint } from './overworld/HudControls'
import { DialogueBox } from './overworld/DialogueBox'
import { MapStage } from './overworld/MapStage'
import {
  PartyPanelContent,
  SlideOverDrawer,
  TrainersPanelContent,
} from './overworld/SideDrawers'
import { useOverworldMovement } from './overworld/useOverworldMovement'

const AMBIENCE_BY_REGION: Record<string, AmbienceKind> = {
  'verdant-meadow': 'wind',
  'azure-coast': 'wave',
  'crimson-caldera': 'cave',
  'obsidian-mines': 'cave',
  'aether-ruins': 'wind',
  'apex-sanctum': 'cave',
}

interface OverworldMapViewProps {
  trainerName: string
  region: WorldRegion
  playerPos: { x: number; y: number }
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
  onHealParty: () => void
  onOpenBag: (mode: 'bag' | 'shop') => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onInspectPokemon: (mon: PokemonInstance) => void
  onSwapPartyWithPc: (partyIdx: number, pcIdx: number) => void
  onSetLeadPokemon: (partyIdx: number) => void
  onRegionExplored?: (regionId: string) => void
  onSwitchToFreeArena: () => void
  onResetAdventure: () => void
}

export const OverworldMapView: React.FC<OverworldMapViewProps> = ({
  trainerName,
  region,
  playerPos,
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
  onHealParty,
  onOpenBag,
  onOpenPokedex,
  onOpenGuide,
  onInspectPokemon,
  onSwapPartyWithPc,
  onSetLeadPokemon,
  onRegionExplored,
  onSwitchToFreeArena,
  onResetAdventure,
}) => {
  const [pcOpen, setPcOpen] = useState(false)
  const [selectedPartyIdx, setSelectedPartyIdx] = useState(0)
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false)
  const [trainersDrawerOpen, setTrainersDrawerOpen] = useState(false)

  const [regionMenu, setRegionMenu] = useState(false)
  const [overview, setOverview] = useState(false)
  const [showControls, setShowControls] = useState(() => window.matchMedia('(any-pointer: coarse)').matches)
  const [dialogueNpcId, setDialogueNpcId] = useState<string | null>(null)
  const [tint, setTint] = useState(() => mapTint(region.id, new Date().getHours()))

  useEffect(() => {
    setTint(mapTint(region.id, new Date().getHours()))
    const timer = window.setInterval(() => setTint(mapTint(region.id, new Date().getHours())), MAP_TINT_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [region.id])

  useEffect(() => {
    soundEngine.setAmbienceDuck(false)
    soundEngine.startAmbience(AMBIENCE_BY_REGION[region.id] ?? 'wind')
  }, [region.id])

  useEffect(() => {
    if (!regionMenu) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRegionMenu(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [regionMenu])

  const isDebugUnlocked = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).has('mapdebug')
  }, [])

  const movementLocked = inputLocked || regionMenu || pcOpen || partyDrawerOpen || trainersDrawerOpen || dialogueNpcId !== null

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
    onChallengeNpc,
    onRegionExplored,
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
      onHealParty={onHealParty}
      onInspectPokemon={onInspectPokemon}
      onSetLeadPokemon={onSetLeadPokemon}
    />
  )
  const trainers = (
    <TrainersPanelContent
      region={region}
      defeatedNpcIds={defeatedNpcIds}
      exploredPercent={exploredPercent}
      onChallengeNpc={onChallengeNpc}
    />
  )

  return (
    <div className="game-layout world-layout">
      <header className="game-bar">
        <div className="trainer-profile">
          <TrainerAvatar role="player" regionId={region.id} className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <strong className="block truncate">{trainerName}</strong>
            <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-extrabold">
              <Coins size={14} /> {inventory.gold} G
            </span>
          </div>
        </div>
        <nav className="game-nav" aria-label="Macera">
          <button onClick={onOpenPokedex} title={`Pokédex [P] · ${caughtCount} yakalandı · ${seenCount} görüldü`}>
            <BookOpen /><span>Pokédex</span><b>{caughtCount} / {seenCount}</b>
          </button>
          <button onClick={() => onOpenBag('bag')} title={`Çanta [B] · ${ballCount} Top`}>
            <Package /><span>Çanta</span><b>{ballCount}</b>
          </button>
          <button onClick={() => setPcOpen(true)} title={`PC Kutusu (${pcBox.length})`}>
            <Warehouse /><span>PC Kutusu</span><b>{pcBox.length}</b>
          </button>
          <button onClick={onOpenGuide} title="Oyun Rehberi [H]">
            <HelpCircle /><span>Rehber</span>
          </button>
          <button className="nav-feature" onClick={onSwitchToFreeArena} title="Serbest Savaş Arenası">
            <Swords /><span>Serbest Arena</span>
          </button>
          <button className="nav-reset" aria-label="Yeni Oyun" onClick={onResetAdventure} title="Yeni Oyun · Kaydı sıfırla">
            <RefreshCw />
          </button>
        </nav>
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
                  <ChevronDown className="shrink-0 text-teal-600" size={18} />
                </span>
              </span>
            </button>
            {regionMenu && (
              <>
                <button className="fixed inset-0 z-30 cursor-default" aria-label="Bölgeleri kapat" onClick={() => setRegionMenu(false)} />
                <div className="region-menu game-panel battle-scroll">
                  <div className="px-3 py-2 text-xs font-bold text-slate-500">Bölgeler · {badges.length}/{WORLD_REGIONS.length} rozet</div>
                  {WORLD_REGIONS.map((reg, idx) => {
                    const unlocked = isDebugUnlocked || idx === 0 || badges.includes(WORLD_REGIONS[idx - 1].badgeId)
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
                        <MapPin size={16} /> {reg.order}. {reg.name}
                        {badges.includes(reg.badgeId) && <Award className="ml-auto" size={16} color={reg.badgeColor} />}
                        {!unlocked && <Lock size={14} className="ml-auto" />}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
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
            region={region}
            playerPos={playerPos}
            facing={facing}
            isMoving={isMoving}
            isRunning={isRunning}
            stepMs={stepMs}
            leadMon={leadMon}
            defeatedNpcIds={defeatedNpcIds}
            pathPreview={pathPreview}
            overview={overview}
            tint={tint}
            onWalkTo={walkTo}
          >
            <InteractHint npc={nearbyNpc} defeated={nearbyNpc ? defeatedNpcIds.includes(nearbyNpc.id) : false} />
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
                onChallengeNearby={onChallengeNpc}
              />
            )}
          </MapStage>

          <footer className="map-strip">
            <div key={mapBanner} className="map-message animate-banner-fade" title={mapBanner}>
              <Leaf size={16} className="shrink-0 text-teal-600" />
              <span>{mapBanner || region.subtitle}</span>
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
          <button onClick={() => setTrainersDrawerOpen(true)}><Swords size={17} /> Eğitmenler</button>
        </div>
      </div>

      <SlideOverDrawer open={partyDrawerOpen} side="left" title="Takımın" onClose={() => setPartyDrawerOpen(false)}>
        {team}
      </SlideOverDrawer>
      <SlideOverDrawer open={trainersDrawerOpen} side="right" title="Bölge Eğitmenleri" onClose={() => setTrainersDrawerOpen(false)}>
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
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPcOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white/90 backdrop-blur-xl border border-white/80 shadow-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">
                PC Depo Kutusu ({pcBox.length} Kayıtlı)
              </h3>
              <button
                type="button"
                onClick={() => setPcOpen(false)}
                className="px-3 py-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Kapat
              </button>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 mb-1.5">
                1. Takımdan değiştirmek istediğin slotu seç:
              </div>
              <div className="grid grid-cols-4 gap-2">
                {party.map((pm, idx) => (
                  <button
                    key={pm.uid}
                    type="button"
                    onClick={() => setSelectedPartyIdx(idx)}
                    className={`p-2 rounded-2xl border flex flex-col items-center ${
                      selectedPartyIdx === idx
                        ? 'bg-teal-50 border-teal-400 ring-2 ring-teal-200'
                        : 'bg-slate-50 border-slate-200'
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
                    <span className="text-[11px] font-bold truncate w-full text-center">
                      {pm.name}
                    </span>
                    <span className="text-[10px] text-slate-500">Lv.{pm.level} · IV %{ivQuality(pm.ivs).percent}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-500 mb-1.5">
                2. Takım Slotu {selectedPartyIdx + 1} ile değiştirmek için bir PC Pokémon’una tıkla:
              </div>
              {pcBox.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200">
                  PC Kutun boş. Haritada daha fazla vahşi Pokémon yakala!
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {pcBox.map((bm, idx) => (
                    <button
                      key={bm.uid}
                      type="button"
                      onClick={() => onSwapPartyWithPc(selectedPartyIdx, idx)}
                      className="p-2 rounded-2xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 flex flex-col items-center"
                    >
                      <PokemonSprite
                        speciesId={bm.speciesId}
                        shiny={bm.shiny}
                        name={bm.name}
                        dexNumber={bm.dexNumber}
                        side="front"
                        className="w-12 h-12"
                      />
                      <span className="text-[11px] font-extrabold truncate w-full text-center">
                        {bm.name}
                      </span>
                      <span className="text-[10px] text-slate-500">Lv.{bm.level} · IV %{ivQuality(bm.ivs).percent}</span>
                    </button>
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
