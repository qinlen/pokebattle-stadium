import React from 'react'
import { Award, X } from 'lucide-react'
import { ActiveHudRow, MatchupHeaderBar, TopUtilityBar } from './TopBattleHeader'
import { StanceAndSynergyBar } from './StanceAndSynergyBar'
import { StadiumViewport } from './StadiumViewport'
import { ChronoTimelineBar } from './ChronoTimelineBar'
import { MoveDeck, type MegaStatPreview } from './MoveDeck'
import type { BattleOutcomeReport } from '../utils/battleOutcome'
import type { CampRecipe } from '../utils/campCooking'
import { TeamRosterPanel } from './TeamRosterPanel'
import { BattleLogPanel, BattleTicker } from './BattleLogPanel'
import type { Daylight } from './Daylight'
import type { AnimState } from '../hooks/useBattle'
import type { MoveCast } from './MoveEffect'
import type { OverheatCast } from './Overheat'
import type { FocusBlastCast } from './FocusBlast'
import type { DragonPulseCast } from './DragonPulse'
import type { DragonDanceCast } from './DragonDance'
import type {
  BallType,
  BattlePhase,
  BotDifficulty,
  FloatingText,
  GameMode,
  LogEntry,
  MoveInstance,
  MovePreview,
  OpponentPreset,
  PokemonInstance,
  RelicDefinition,
  ResonanceState,
  StanceType,
  ThemeMode,
  TimelineSlot,
  WeatherBiome,
} from '../types/battle'
import type { PokedexDiscoveryStatus, RpgEncounterContext, WorldRegion } from '../types/rpg'
import type { ArenaTerrainState } from '../utils/arenaTerrain'
import type { FieldState } from '../utils/battleField'
import type { MirrorState } from '../utils/mirrorMove'
import { GIANT_PARTS, preparationResolves, type GiantState } from '../utils/giantTargets'
import type { VfxEvent } from '../types/vfx'
import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { soundEngine } from '../utils/soundEngine'
import { useMenuLayer } from '../hooks/useMenuLayer'
import './BattleScreen.css'

export interface BattleScreenProps {
  themeMode: ThemeMode
  trainerName: string
  avatarSpeciesId: string
  playerTeam: PokemonInstance[]
  foeTeam: PokemonInstance[]
  opponent: OpponentPreset
  difficulty: BotDifficulty
  rating: number
  gameMode: GameMode
  nextMode: GameMode
  gauntletRound: number | null
  gauntletRelics: RelicDefinition[]
  isRpgBattle: boolean
  currentRegion: WorldRegion
  rpgParty: PokemonInstance[]
  rpgEncounter: RpgEncounterContext | null
  pokedexDiscovery: Record<string, PokedexDiscoveryStatus>
  arenaEnabled: boolean
  soundEnabled: boolean
  daylight: Daylight
  phase: BattlePhase
  turn: number
  playerActive: PokemonInstance
  foeActive: PokemonInstance
  playerActiveIndex: number
  foeActiveIndex: number
  secondsLeft: number
  timerPaused: boolean
  tacticalMode: boolean
  breakPeak: number
  transferUid?: string
  playerAnim: AnimState
  foeAnim: AnimState
  arenaShake: boolean
  activeVfx: MoveCast | null
  overheat: OverheatCast | null
  focusBlast: FocusBlastCast | null
  dragonPulse: DragonPulseCast | null
  dragonDance: DragonDanceCast | null
  showDragonDanceAura: boolean
  floatingTexts: FloatingText[]
  playerHasRocks: boolean
  foeHasRocks: boolean
  overdriveActive: boolean
  overdriveCharge: number
  shieldBreakBanner: string
  vfxEvents: VfxEvent[]
  orderLabel: string
  comboPulse: boolean
  resolvedIndex: number
  resonance: ResonanceState
  hoveredPreview: MovePreview | null
  hoveredMoveIdx: number | null
  stance: StanceType
  weather: WeatherBiome
  fieldState: FieldState
  mirrorState: MirrorState
  giantState: GiantState | null
  capturedBall: BallType | null
  capturedMon?: PokemonInstance
  capturedPcIndex: number
  catchSummary: string
  battleOutcome?: BattleOutcomeReport | null
  battleMoves: MoveInstance[]
  mirrorEligibleIds: Set<string>
  mirrorOn: boolean
  movePreviews: MovePreview[]
  promptText: string
  switchMode: boolean
  timelineSlots: TimelineSlot[]
  megaPreview: MegaStatPreview | null
  bondComboReady?: boolean
  bondComboArmed?: boolean
  bondPartnerName?: string
  campMeal?: CampRecipe
  quickBall?: { ball: 'pokeball' | 'greatball' | 'ultraball'; count: number; chance: number } | null
  onQuickThrowBall?: () => void
  onToggleBondCombo?: () => void
  arenaTerrain?: ArenaTerrainState | null
  megaPreviewOpen: boolean
  choosingTeam: boolean
  logOpen: boolean
  logs: LogEntry[]
  onOpenAvatarPicker: () => void
  onOpenLog: () => void
  onOpenArena: () => void
  onReturnToMap: () => void
  onToggleSound: () => void
  onToggleGameMode: () => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSettings: () => void
  onToggleTimer: () => void
  onInspectPlayer: () => void
  onInspectFoe: () => void
  onChangeStance: (next: StanceType) => void
  onSelectGiantPart: (part: GiantState['target']) => void
  onPreviewStart: () => void
  onPreviewEnd: () => void
  onHoverMove: (index: number | null) => void
  onUseMove: (index: number) => void
  onInspectMove: (move: MoveInstance) => void
  onToggleSwitch: () => void
  onOpenBattleBag: () => void
  onInspectCatch: () => void
  onCompareCatch: () => void
  onReplay: () => void
  onEndAction: () => void
  onTriggerOverdrive: () => void
  onDismissSide: () => void
  onSwitchPokemon: (index: number) => void
}

export const BattleScreen: React.FC<BattleScreenProps> = ({
  themeMode,
  trainerName,
  avatarSpeciesId,
  playerTeam,
  foeTeam,
  opponent,
  difficulty,
  rating,
  gameMode,
  nextMode,
  gauntletRound,
  gauntletRelics,
  isRpgBattle,
  currentRegion,
  rpgParty,
  rpgEncounter,
  pokedexDiscovery,
  arenaEnabled,
  soundEnabled,
  daylight,
  phase,
  turn,
  playerActive,
  foeActive,
  playerActiveIndex,
  foeActiveIndex,
  secondsLeft,
  timerPaused,
  tacticalMode,
  breakPeak,
  transferUid,
  playerAnim,
  foeAnim,
  arenaShake,
  activeVfx,
  overheat,
  focusBlast,
  dragonPulse,
  dragonDance,
  showDragonDanceAura,
  floatingTexts,
  playerHasRocks,
  foeHasRocks,
  overdriveActive,
  overdriveCharge,
  shieldBreakBanner,
  vfxEvents,
  orderLabel,
  comboPulse,
  resolvedIndex,
  resonance,
  hoveredPreview,
  hoveredMoveIdx,
  stance,
  weather,
  fieldState,
  mirrorState,
  giantState,
  capturedBall,
  capturedMon,
  capturedPcIndex,
  catchSummary,
  battleOutcome = null,
  battleMoves,
  mirrorEligibleIds,
  mirrorOn,
  movePreviews,
  promptText,
  switchMode,
  timelineSlots,
  megaPreview,
  megaPreviewOpen,
  bondComboReady,
  bondComboArmed,
  bondPartnerName,
  campMeal,
  quickBall = null,
  onQuickThrowBall,
  onToggleBondCombo,
  arenaTerrain = null,
  choosingTeam,
  logOpen,
  logs,
  onOpenAvatarPicker,
  onOpenLog,
  onOpenArena,
  onReturnToMap,
  onToggleSound,
  onToggleGameMode,
  onOpenPokedex,
  onOpenGuide,
  onOpenSettings,
  onToggleTimer,
  onInspectPlayer,
  onInspectFoe,
  onChangeStance,
  onSelectGiantPart,
  onPreviewStart,
  onPreviewEnd,
  onHoverMove,
  onUseMove,
  onInspectMove,
  onToggleSwitch,
  onOpenBattleBag,
  onInspectCatch,
  onCompareCatch,
  onReplay,
  onEndAction,
  onTriggerOverdrive,
  onDismissSide,
  onSwitchPokemon,
}) => {
  const canSwitch = playerTeam.some((mon, index) => index !== playerActiveIndex && !mon.fainted && mon.currentHp > 0)
  const wildEncounter = isRpgBattle && rpgEncounter?.kind === 'wild'
  const battleKindLabel = !isRpgBattle
    ? undefined
    : rpgEncounter?.watch
    ? 'Fener Nöbeti'
    : opponent.id.startsWith('tower-')
    ? 'Apex Kulesi'
    : opponent.id.startsWith('ghost-')
    ? 'Hayalet Düello'
    : rpgEncounter?.kind === 'boss'
    ? 'Salon Lideri'
    : rpgEncounter?.kind === 'wild'
    ? (rpgEncounter.fromShrine ? 'Sunak Vahşi' : 'Vahşi')
    : 'Eğitmen'
  const latest = logs[logs.length - 1]
  const casting = phase === 'ANIMATING' && latest?.kind === 'move' && latest.side === 'you'
    ? battleMoves.find(move => move.name === latest.moveName)?.id : undefined
  useMenuLayer(choosingTeam, onDismissSide, '.battle-side.show-team')
  return (
    <div className="game-layout battle-layout" data-theme={themeMode}>
      <header className="game-bar">
        <MatchupHeaderBar
          trainerName={trainerName}
          playerAvatarSpeciesId={avatarSpeciesId}
          playerTeam={playerTeam}
          foeTeam={foeTeam}
          opponent={opponent}
          difficulty={difficulty}
          rating={rating}
          isRpgBattle={isRpgBattle}
          battleKindLabel={battleKindLabel}
          campMeal={campMeal}
          leaderRegionId={isRpgBattle && rpgEncounter?.kind === 'boss' ? rpgEncounter.regionId : undefined}
          onOpenAvatarPicker={onOpenAvatarPicker}
        />
        <TopUtilityBar
          soundEnabled={soundEnabled}
          onOpenArena={() => { if (arenaEnabled) onOpenArena() }}
          arenaDisabled={!arenaEnabled}
          pokedexCount={
            isRpgBattle
              ? Object.values(pokedexDiscovery).filter((s) => s === 'caught').length
              : FULL_POKEDEX.length
          }
          gameMode={gameMode}
          nextMode={nextMode}
          gauntletRound={gauntletRound}
          isRpgBattle={isRpgBattle}
          regionName={currentRegion.name}
          onReturnToMap={onReturnToMap}
          returnLabel={isRpgBattle ? 'Harita' : rpgParty.length ? 'Maceraya dön' : 'Partner seçimine dön'}
          exitLocked={phase === 'ANIMATING'}
          onToggleSound={onToggleSound}
          onToggleGameMode={() => {
            soundEngine.playClick()
            onToggleGameMode()
          }}
          onOpenPokedex={() => {
            soundEngine.playClick()
            onOpenPokedex()
          }}
          onOpenGuide={() => {
            soundEngine.playClick()
            onOpenGuide()
          }}
          onOpenSettings={() => {
            soundEngine.playClick()
            onOpenSettings()
          }}
        />
      </header>
      {gauntletRelics.length > 0 && !isRpgBattle && (
        <div className="battle-relics flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-600 uppercase">
            <Award className="w-3.5 h-3.5" /> Kalıntılar:
          </span>
          {gauntletRelics.map((r) => (
            <span
              key={r.id}
              title={r.description}
              className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold"
            >
              {r.name} ({r.badge})
            </span>
          ))}
        </div>
      )}

      <div className="game-workspace">
        <main className="battle-main" data-foe-uid={foeActive?.uid ?? ''} data-player-uid={playerActive?.uid ?? ''}>
          <div className="battle-field game-panel">
            <ActiveHudRow
              isRpgBattle={isRpgBattle}
              turn={turn}
              playerMon={playerActive}
              foeMon={foeActive}
              secondsLeft={secondsLeft}
              timerPaused={timerPaused}
              tacticalMode={tacticalMode}
              breakPeak={breakPeak}
              foeTypesHidden={foeAnim === 'enter'}
              themeMode={themeMode}
              resonanceCount={resonance.comboCount}
              hoveredPreview={hoveredPreview}
              onToggleTimer={() => {
                soundEngine.playClick()
                onToggleTimer()
              }}
              onInspectPlayer={() => {
                soundEngine.playClick()
                onInspectPlayer()
              }}
              onInspectFoe={() => {
                soundEngine.playClick()
                onInspectFoe()
              }}
            >
              {phase !== 'VICTORY' && phase !== 'DEFEAT' && <StanceAndSynergyBar
                disabled={phase !== 'IDLE'}
                transferred={!!transferUid}
                period={daylight.period}
                tacticalMode={tacticalMode}
                themeMode={themeMode}
                stance={stance}
                weather={weather}
                resonance={resonance}
                onChangeStance={(next) => {
                  soundEngine.playClick()
                  onChangeStance(next)
                }}
              />}
            </ActiveHudRow>

            <StadiumViewport
              daylight={daylight}
              fieldType={fieldState.type}
              fieldTurn={fieldState.appliedAtTurn}
              mirrorPhase={mirrorState.phase}
              mirrorMoveName={mirrorState.moveId}
              giantPart={giantState?.target ?? null}
              giantParts={giantState?.parts ?? []}
              giantShieldBonus={giantState?.shieldBonus ?? 0}
              giantArmorHits={giantState?.armorHits ?? 0}
              giantArmorOpen={giantState?.armorOpen ?? false}
              giantPreparation={giantState?.preparation ?? 'none'}
              giantMoveName={foeActive.moves.find(m => m.id === giantState?.announcedMoveId)?.name}
              giantPreparationTurn={giantState?.preparationTurn ?? 0}
              result={phase === 'VICTORY' ? capturedBall ?? 'victory' : phase === 'DEFEAT' ? 'defeat' : null}
              battleOutcome={battleOutcome}
              catchMon={capturedBall && capturedMon && isRpgBattle && phase === 'VICTORY' ? capturedMon : undefined}
              arenaTerrain={arenaTerrain}
              playerMon={playerActive}
              foeMon={foeActive}
              playerAnim={playerAnim}
              foeAnim={foeAnim}
              wildEncounter={wildEncounter}
              arenaShake={arenaShake}
              activeVfx={activeVfx}
              overheat={overheat}
              focusBlast={focusBlast}
              dragonPulse={dragonPulse}
              dragonDance={dragonDance}
              dragonDanceAura={showDragonDanceAura}
              floatingTexts={floatingTexts}
              playerHasRocks={playerHasRocks}
              foeHasRocks={foeHasRocks}
              overdriveActive={overdriveActive}
              weather={weather}
              shieldBreakBanner={shieldBreakBanner}
              vfxEvents={vfxEvents}
              tacticalMode={tacticalMode}
              orderLabel={orderLabel}
              regionId={currentRegion.id}
              isRpgBattle={isRpgBattle}
              comboPulse={comboPulse}
            />
            {giantState && giantState.parts.length > 1 && (
              <div
                className="giant-part-bar"
                role="group"
                aria-label="Dev hedefi seç"
                data-giant-target={giantState.target}
              >
                {giantState.parts.map((part) => (
                  <button
                    key={part}
                    type="button"
                    className="giant-part-btn"
                    data-giant-part-btn={part}
                    aria-pressed={giantState.target === part}
                    disabled={phase !== 'IDLE' || (part === 'wing' && (giantState.preparation !== 'announced' || preparationResolves(giantState, turn)))}
                    title={GIANT_PARTS[part].result}
                    onClick={() => {
                      soundEngine.playClick()
                      onSelectGiantPart(part)
                    }}
                  >
                    <span className="giant-part-label">{GIANT_PARTS[part].label}</span>
                    <span className="giant-part-hint">
                      {part === 'wing' ? (giantState.preparation === 'announced' && !preparationResolves(giantState, turn) ? 'Hazırlığı kes' : 'Kesinti kapalı')
                        : part !== 'armor' ? GIANT_PARTS[part].hint : giantState.shieldBonus ? 'Bonus kullanıldı'
                        : giantState.armorOpen ? 'Gövdeye vur · +1 kırma' : `Zırhı aç · ${giantState.armorHits}/2`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <BattleTicker logs={logs} onOpen={onOpenLog} />
          <MoveDeck
            casting={casting}
            canSwitch={canSwitch}
            moves={battleMoves}
            hasActed={playerActive.hasActed}
            skillRanks={playerActive.skillRanks}
            mirrorEligibleIds={mirrorEligibleIds}
            mirrorActive={mirrorOn && mirrorState.phase === 'window'}
            movePreviews={movePreviews}
            foeHp={foeActive.currentHp}
            foeTypes={foeActive.types}
            disabled={phase !== 'IDLE'}
            phase={phase}
            firstTurn={turn === 1 && !giantState && !foeActive.brokenTurns}
            promptText={promptText}
            switchMode={switchMode}
            tacticalMode={tacticalMode}
            themeMode={themeMode}
            timeline={tacticalMode && phase !== 'VICTORY' && phase !== 'DEFEAT' && (
              <ChronoTimelineBar
                slots={timelineSlots}
                tacticalMode={tacticalMode}
                themeMode={themeMode}
                resolvedIndex={phase === 'ANIMATING' ? resolvedIndex : 0}
              />
            )}
            overdriveCharge={overdriveCharge}
            overdriveActive={overdriveActive}
            alreadyAwakened={playerActive.awakened}
            megaPreview={megaPreview}
            megaPreviewOpen={megaPreviewOpen}
            onPreviewStart={onPreviewStart}
            onPreviewEnd={onPreviewEnd}
            canCatchWild={wildEncounter}
            quickBall={quickBall}
            onQuickThrowBall={onQuickThrowBall}
            isRpgBattle={isRpgBattle}
            onHoverMove={(index) => {
              if (index !== null && index >= 0 && index !== hoveredMoveIdx) soundEngine.playHover()
              onHoverMove(index)
            }}
            onUseMove={onUseMove}
            onInspectMove={(move) => {
              soundEngine.playClick()
              onInspectMove(move)
            }}
            onToggleSwitch={() => {
              soundEngine.playClick()
              onToggleSwitch()
            }}
            bondComboReady={bondComboReady}
            bondComboArmed={bondComboArmed}
            bondPartnerName={bondPartnerName}
            onToggleBondCombo={onToggleBondCombo}
            onOpenBattleBag={onOpenBattleBag}
            catchResult={capturedBall && capturedMon && isRpgBattle && phase === 'VICTORY' ? {
              mon: capturedMon, pcIndex: capturedPcIndex, summary: catchSummary,
            } : undefined}
            battleOutcome={battleOutcome}
            onInspectCatch={onInspectCatch}
            onCompareCatch={capturedBall && capturedMon && isRpgBattle && phase === 'VICTORY' ? onCompareCatch : undefined}
            onRun={onReturnToMap}
            onReplay={onReplay}
            onEndAction={onEndAction}
            onTriggerOverdrive={onTriggerOverdrive}
          />
        </main>

        {(choosingTeam || logOpen) && <div className={`battle-side ${choosingTeam ? 'show-team' : 'show-log'}`}
          role="dialog" aria-modal="true" aria-label={choosingTeam ? 'Takımından bir Pokémon seç' : 'Savaş geçmişi'}
          onKeyDown={e => {
            if (!choosingTeam || e.repeat) return
            if (/^[1-4]$/.test(e.key)) onSwitchPokemon(Number(e.key) - 1)
            if (e.key.toLowerCase() === 's') onDismissSide()
          }}>
          <div className="side-backdrop" aria-hidden="true" onClick={onDismissSide} />
          <div className="battle-panels">
            {phase !== 'FORCE_SWITCH' && (
              <button data-back className="side-close" onClick={onDismissSide} aria-label="Paneli kapat"><X size={18} /></button>
            )}
            {choosingTeam ? <TeamRosterPanel
              transferUid={transferUid}
              team={playerTeam}
              activeIndex={playerActiveIndex}
              switchMode={choosingTeam}
              disabled={phase === 'ANIMATING' || phase === 'VICTORY' || phase === 'DEFEAT'}
              themeMode={themeMode}
              foeTypes={foeActive.types}
              entry={{ rocks: playerHasRocks, tactical: tacticalMode, forced: phase === 'FORCE_SWITCH', charge: overdriveCharge, burst: overdriveActive }}
              onSelectSwitch={onSwitchPokemon}
            /> : <BattleLogPanel
              foeTeam={foeTeam}
              foeActiveIndex={foeActiveIndex}
              logOpen={logOpen && !choosingTeam}
              logs={logs}
              themeMode={themeMode}
            />}
          </div>
        </div>}
      </div>
    </div>
  )
}
