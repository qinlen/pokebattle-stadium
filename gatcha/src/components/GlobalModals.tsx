import React, { Suspense } from 'react'
import { lazyWithRetry } from '../utils/lazyWithRetry'
import { BattleReplay } from './BattleReplay'
import { GameSettings } from './GameSettings'
import { MoveInfoModal, PokemonInfoModal, SettingsGachaModal } from './InfoModal'
import { LevelUpSummary, type LevelUpEntry } from './LevelUpSummary'
import type {
  BallType,
  BotDifficulty,
  GameMode,
  LogEntry,
  MoveInstance,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
  RelicDefinition,
  ThemeMode,
} from '../types/battle'
import type { InventoryState, PokedexDiscoveryStatus, RpgEncounterContext } from '../types/rpg'
import type { AudioBus, AudioVolumes } from '../utils/soundEngine'
import type { VfxQuality } from '../utils/vfxQuality'
import type { SaveSnapshot } from '../utils/saveHistory'
import type { SummonPull, SummonResult } from '../utils/gachaPool'
import type { DailySummonStatus } from '../hooks/useDailySummon'
import type { GachaState } from '../utils/gacha'
import type { GachaHistoryEntry } from '../utils/gachaHistory'
import type { previewMoveOutcome } from '../utils/battleEngine'
import type { TraceHuntProps } from './TraceHunt'
import type { ShopKey } from '../data/shop'
import type { XpCandyKey } from '../utils/xpCandy'
import type { ResearchRecord } from '../utils/pokedexResearch'
import type { CloudSyncStatus, SaveSlotNumber } from '../services/cloudSave'

const PokedexModal = lazyWithRetry(() => import('./PokedexModal').then(m => ({ default: m.PokedexModal })))
const GameGuideModal = lazyWithRetry(() => import('./GameGuideModal').then(m => ({ default: m.GameGuideModal })))
const BagAndShopModal = lazyWithRetry(() => import('./BagAndShopModal').then(m => ({ default: m.BagAndShopModal })))
const PokemonInspectorModal = lazyWithRetry(() => import('./PokemonInspectorModal').then(m => ({ default: m.PokemonInspectorModal })))
const SummonModal = lazyWithRetry(() => import('./SummonModal').then(m => ({ default: m.SummonModal })))
const AvatarPickerModal = lazyWithRetry(() => import('./AvatarPickerModal').then(m => ({ default: m.AvatarPickerModal })))
const GauntletDraftModal = lazyWithRetry(() => import('./GauntletDraftModal').then(m => ({ default: m.GauntletDraftModal })))
const EvolutionModal = lazyWithRetry(() => import('./EvolutionModal').then(m => ({ default: m.EvolutionModal })))
const EvolutionCostModal = lazyWithRetry(() => import('./EvolutionModal').then(m => ({ default: m.EvolutionCostModal })))
const EvolutionChoiceModal = lazyWithRetry(() => import('./EvolutionModal').then(m => ({ default: m.EvolutionChoiceModal })))

type Screen = 'title' | 'starter' | 'map' | 'rpg-battle' | 'free-arena'
type BagMode = 'bag' | 'shop' | 'battle-catch' | null

export interface GlobalModalsProps {
  traceHunt: TraceHuntProps
  screen: Screen
  themeMode: ThemeMode
  difficulty: BotDifficulty
  gameMode: GameMode
  opponent: OpponentPreset
  inventory: InventoryState
  playerTeam: PokemonInstance[]
  rpgParty: PokemonInstance[]
  pcBox: PokemonInstance[]
  playerTemplates: PokemonTemplate[]
  pokedexDiscovery: Record<string, PokedexDiscoveryStatus>
  research?: ResearchRecord
  badges: string[]
  avatarSpeciesId: string
  isRpgBattle: boolean
  rpgEncounter: RpgEncounterContext | null
  foeActive: PokemonInstance
  playerActive: PokemonInstance | undefined
  battleMoves: MoveInstance[]
  movePreviews: ReturnType<typeof previewMoveOutcome>[]
  logs: LogEntry[]
  replayOpen: boolean
  inspectedMove: MoveInstance | null
  inspectedSpeed?: number
  inspectedMon: { mon: PokemonInstance; isFoe: boolean } | null
  settingsOpen: boolean
  soundEnabled: boolean
  volumes: AudioVolumes
  vfxQuality: VfxQuality
  snapshots: SaveSnapshot[]
  arenaOpen: boolean
  summonOpen: boolean
  dailySummon: DailySummonStatus
  gacha: GachaState
  gachaHistory?: GachaHistoryEntry[]
  gachaResult: SummonResult | null
  poolSize: number
  trainerLevel?: number
  shopDiscount?: number
  arenaEnabled: boolean
  abilityChangeCost: number
  itemChangeCost: number
  avatarPickerOpen: boolean
  pokedexOpen: boolean
  compareCatch: boolean
  inspectedRpgUid: string | null
  inspectedRpgMon: PokemonInstance | null
  catchPartner: PokemonInstance | undefined
  gauntletDraftOpen: boolean
  gauntletRound: number | null
  gauntletRelics: RelicDefinition[]
  bagModalMode: BagMode
  evoCeremony: { from: PokemonInstance; to: PokemonInstance } | null
  evoCost: { mon: PokemonInstance; options: PokemonTemplate[] } | null
  evoChoice: { mon: PokemonInstance; options: PokemonTemplate[] } | null
  levelUpSummary: LevelUpEntry[] | null
  guideOpen: boolean
  onCloseReplay: () => void
  onCloseInspectedMove: () => void
  onCloseInspectedMon: () => void
  onCloseSettings: () => void
  onToggleThemeMode: () => void
  onChangeVolume: (bus: AudioBus | 'master', value: number) => void
  onToggleSound: () => void
  onCycleVfxQuality: (quality: VfxQuality) => void
  onRestoreSnapshot: (id: string) => void
  onExportSave: () => string | null
  onImportSave: (code: string) => string | null
  onExportSaveJson?: () => string | null
  onImportSaveJson?: (text: string) => string | null
  accountEmail?: string | null
  accountUsername?: string | null
  activeSlot?: SaveSlotNumber
  cloudSyncStatus?: CloudSyncStatus
  onForceCloudSync?: () => void
  onOpenTitleScreen?: () => void
  onSignOut?: () => void
  onOpenAbout?: () => void
  onArenaClose: () => void
  onArenaResetMatch: () => void
  onChangeGameMode: (mode: GameMode) => void
  onStartGauntlet: () => void
  onSpendGacha: (cost: { kind: 'crystal' | 'gold' | 'orb'; amount: number }) => void
  onStartCustomBattle: (team: PokemonTemplate[], opp: OpponentPreset, diff: BotDifficulty) => void
  onGachaPull: SummonPull
  onCraftSummonOrb: (amount?: number) => void
  onGachaPin: (type: PokemonType | null) => void
  onCloseSummon: () => void
  onSelectAvatar: (speciesId: string) => void
  onCloseAvatarPicker: () => void
  onClosePokedex: () => void
  onApplyTeams: (nextPlayer: PokemonTemplate[], nextFoe: PokemonTemplate[]) => void
  onSelectGauntletRelic: (relic: RelicDefinition) => void
  onCloseGauntletDraft: () => void
  onCloseBag: () => void
  onUseHealingItem: (itemKey: 'potion' | 'superPotion' | 'hyperPotion' | 'revive', partyIdx: number) => void
  onUseXpCandy: (itemKey: XpCandyKey, partyIdx: number, count?: number) => void
  onThrowBall: (ball: BallType) => void
  onBuyItem: (itemKey: ShopKey, cost: number, count?: number) => void
  onSellItem: (itemKey: ShopKey, price: number, count?: number) => void
  onOpenInspector: (uid: string) => void
  onCloseInspector: () => void
  onCompare: () => void
  onUpgradeSkill: (monUid: string, moveId: string) => void
  onSwapMoveFromPool: (monUid: string, slotIdx: number, newMoveId: string) => void
  onChangeAbility: (monUid: string, abilityName: string) => void
  onChangeItem: (monUid: string, itemId: string) => void
  onTriggerEvolution: (monUid: string) => void
  onCloseEvoCeremony: () => void
  onConfirmEvolutionCost: () => void
  onCloseEvoCost: () => void
  onConfirmEvolution: (speciesId: string) => void
  onCloseEvoChoice: () => void
  onCloseLevelUpSummary: () => void
  onCloseGuide: () => void
}

export const GlobalModals: React.FC<GlobalModalsProps> = (p) => {
  const caughtCount = Object.values(p.pokedexDiscovery).filter((status) => status === 'caught').length
  return (
    <>
      {p.replayOpen && <BattleReplay logs={p.logs} onClose={p.onCloseReplay} />}
      <MoveInfoModal
        move={p.inspectedMove}
        moves={p.battleMoves}
        rank={p.inspectedMove ? p.playerActive?.skillRanks?.[p.inspectedMove.id] : undefined}
        foeHp={p.foeActive.currentHp}
        preview={p.movePreviews[p.battleMoves.findIndex(m => m.id === p.inspectedMove?.id)]}
        onClose={p.onCloseInspectedMove}
      />
      <PokemonInfoModal
        speed={p.inspectedSpeed}
        mon={p.inspectedMon?.mon || null}
        isFoe={Boolean(p.inspectedMon?.isFoe)}
        onClose={p.onCloseInspectedMon}
      />
      <GameSettings
        open={p.settingsOpen}
        onClose={p.onCloseSettings}
        themeMode={p.themeMode}
        onToggleThemeMode={p.onToggleThemeMode}
        volumes={p.volumes}
        onChangeVolume={p.onChangeVolume}
        soundEnabled={p.soundEnabled}
        onToggleSound={p.onToggleSound}
        vfxQuality={p.vfxQuality}
        onCycleVfxQuality={p.onCycleVfxQuality}
        snapshots={p.snapshots}
        onRestoreSnapshot={p.onRestoreSnapshot}
        onExportSave={p.onExportSave}
        onImportSave={p.onImportSave}
        onExportSaveJson={p.onExportSaveJson}
        onImportSaveJson={p.onImportSaveJson}
        accountEmail={p.accountEmail}
        accountUsername={p.accountUsername}
        activeSlot={p.activeSlot}
        cloudSyncStatus={p.cloudSyncStatus}
        onForceCloudSync={p.onForceCloudSync}
        onOpenTitleScreen={p.onOpenTitleScreen}
        onSignOut={p.onSignOut}
        onOpenAbout={p.onOpenAbout}
      />
      {p.arenaEnabled && p.arenaOpen && <SettingsGachaModal
        open={p.arenaOpen}
        gameMode={p.gameMode}
        onChangeGameMode={p.onChangeGameMode}
        onStartGauntlet={p.onStartGauntlet}
        onResetMatch={p.onArenaResetMatch}
        difficulty={p.difficulty}
        selectedOpponentId={p.opponent.id}
        crystals={p.inventory.evoCrystal}
        gold={p.inventory.gold}
        onSpendGacha={p.onSpendGacha}
        onClose={p.onArenaClose}
        onStartCustomBattle={p.onStartCustomBattle}
      />}
      {p.summonOpen && (
      <Suspense fallback={null}>
        <SummonModal
          open={p.summonOpen}
          dailySummon={p.dailySummon}
          crystals={p.inventory.evoCrystal}
          gold={p.inventory.gold}
          summonShards={p.inventory.summonShard}
          summonOrbs={p.inventory.summonOrb}
          gacha={p.gacha}
          gachaHistory={p.gachaHistory}
          cloudSignedIn={Boolean(p.accountEmail)}
          activeSlot={p.activeSlot ?? 1}
          poolSize={p.poolSize}
          lastResult={p.gachaResult}
          party={p.rpgParty}
          pcBox={p.pcBox}
          onInspect={uid => { p.onCloseSummon(); p.onOpenInspector(uid) }}
          onPull={p.onGachaPull}
          onCraftOrb={p.onCraftSummonOrb}
          onPinType={p.onGachaPin}
          onClose={p.onCloseSummon}
        />
      </Suspense>
      )}
      {p.avatarPickerOpen && (
      <Suspense fallback={null}>
        <AvatarPickerModal
          open={p.avatarPickerOpen}
          caughtCount={caughtCount}
          currentId={p.avatarSpeciesId}
          onSelect={p.onSelectAvatar}
          onClose={p.onCloseAvatarPicker}
        />
      </Suspense>
      )}
      {p.pokedexOpen && (
      <Suspense fallback={null}>
        <PokedexModal
          open={p.pokedexOpen}
          party={p.rpgParty}
          pcBox={p.pcBox}
          compareUid={p.compareCatch ? p.foeActive.uid : p.inspectedRpgUid}
          comparePartnerUid={p.compareCatch ? p.catchPartner?.uid : [...p.rpgParty, ...p.pcBox].find(m => m.speciesId === p.inspectedRpgMon?.speciesId && m.uid !== p.inspectedRpgUid)?.uid}
          currentPlayerTeam={p.playerTemplates}
          currentOpponentTeam={p.opponent.team}
          discoveryMap={p.pokedexDiscovery}
          research={p.research}
          isRpgMode={p.screen === 'map' || p.screen === 'rpg-battle'}
          arenaEnabled={p.arenaEnabled}
          badges={p.badges}
          onClose={p.onClosePokedex}
          onApplyTeams={p.onApplyTeams}
        />
      </Suspense>
      )}
      {p.gauntletDraftOpen && (
      <Suspense fallback={null}>
        <GauntletDraftModal
          open={p.gauntletDraftOpen}
          round={p.gauntletRound || 1}
          activeRelics={p.gauntletRelics}
          onSelectRelic={p.onSelectGauntletRelic}
          onClose={p.onCloseGauntletDraft}
        />
      </Suspense>
      )}
      {p.bagModalMode !== null && (
      <Suspense fallback={null}>
        <BagAndShopModal
          open={p.bagModalMode !== null}
          mode={p.bagModalMode || 'bag'}
          traceHunt={p.traceHunt}
          inventory={p.inventory}
          party={p.screen === 'rpg-battle' ? p.playerTeam : p.rpgParty}
          wildTarget={p.isRpgBattle && p.rpgEncounter?.kind === 'wild' ? p.foeActive : null}
          badgeCount={p.badges.length}
          trainerLevel={p.trainerLevel}
          shopDiscount={p.shopDiscount}
          onInspect={uid => { p.onCloseBag(); p.onOpenInspector(uid) }}
          onClose={p.onCloseBag}
          onUseHealingItem={p.onUseHealingItem}
          onUseXpCandy={p.onUseXpCandy}
          onThrowBall={p.onThrowBall}
          onBuyItem={p.onBuyItem}
          onSellItem={p.onSellItem}
          onCraftSummonOrb={p.onCraftSummonOrb}
        />
      </Suspense>
      )}
      {p.inspectedRpgMon && (
      <Suspense fallback={null}>
        <PokemonInspectorModal
          key={p.inspectedRpgUid}
          mon={p.inspectedRpgMon}
          onCompare={p.onCompare}
          skillShards={p.inventory.skillShard}
          evoCrystals={p.inventory.evoCrystal}
          gold={p.inventory.gold}
          abilityChangeCost={p.abilityChangeCost}
          itemChangeCost={p.itemChangeCost}
          onClose={p.onCloseInspector}
          onUpgradeSkill={p.onUpgradeSkill}
          onSwapMoveFromPool={p.onSwapMoveFromPool}
          onChangeAbility={p.onChangeAbility}
          onChangeItem={p.onChangeItem}
          onTriggerEvolution={p.onTriggerEvolution}
        />
      </Suspense>
      )}
      {(p.evoCeremony || p.evoCost || p.evoChoice) && (
      <Suspense fallback={null}>
        <EvolutionModal
          key={p.evoCeremony?.to.speciesId}
          fromMon={p.evoCeremony?.from || null}
          toMon={p.evoCeremony?.to || null}
          onClose={p.onCloseEvoCeremony}
        />
        <EvolutionCostModal
          mon={p.evoCost?.mon ?? null}
          crystals={p.inventory.evoCrystal}
          targets={p.evoCost?.options ?? []}
          onConfirm={p.onConfirmEvolutionCost}
          onClose={p.onCloseEvoCost}
        />
        <EvolutionChoiceModal
          mon={p.evoChoice?.mon ?? null}
          options={p.evoChoice?.options ?? []}
          onConfirm={p.onConfirmEvolution}
          onClose={p.onCloseEvoChoice}
        />
      </Suspense>
      )}
      <LevelUpSummary entries={p.levelUpSummary ?? []} onClose={p.onCloseLevelUpSummary} />
      {p.guideOpen && (
      <Suspense fallback={null}>
        <GameGuideModal wild={p.isRpgBattle && p.rpgEncounter?.kind === 'wild' ? p.foeActive : undefined} open={p.guideOpen} onClose={p.onCloseGuide} />
      </Suspense>
      )}
    </>
  )
}
