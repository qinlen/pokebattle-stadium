import { MoveIcon, MoveText } from './MoveIcon'
import React, { useRef, useState } from 'react'
import { MapPin, Mountain, Sparkles, Zap } from 'lucide-react'
import { WEATHER_DEFS } from '../data/weather'
import { type Daylight } from './Daylight'
import { mapTint } from '../utils/dayNight'
import { fieldLabel } from '../utils/battleField'
import { ARENA_TERRAIN_META, isTerrainActive, type ArenaTerrainState } from '../utils/arenaTerrain'
import { MIRROR_PHASE_LABEL, type MirrorPhase } from '../utils/mirrorMove'
import { GIANT_PARTS, type GiantPart } from '../utils/giantTargets'
import type { PokemonType } from '../types/battle'
import { BattleWeather } from './BattleWeather'
import meadow from '../assets/maps/battle-verdant-meadow.webp'
import coast from '../assets/maps/battle-azure-coast.webp'
import mines from '../assets/maps/battle-obsidian-mines.webp'
import caldera from '../assets/maps/battle-crimson-caldera.webp'
import ruins from '../assets/maps/battle-aether-ruins.webp'
import sanctuary from '../assets/maps/battle-apex-sanctum.webp'
import { ivQuality } from '../utils/pokemonStats'
import { FloatingText, PokemonInstance, WeatherBiome } from '../types/battle'
import { DragonDance, type DragonDanceCast } from './DragonDance'
import { DragonPulse, type DragonPulseCast } from './DragonPulse'
import { FocusBlast, type FocusBlastCast } from './FocusBlast'
import { MoveEffect, type MoveCast } from './MoveEffect'
import { BattlePresence } from './BattlePresence'
import { silhouettes } from './vfx/faint'
import { BattleResult, type ArenaResult } from './BattleResult'
import type { BattleOutcomeReport } from '../utils/battleOutcome'
import { Overheat, OVERHEAT_AFTERGLOW_MS, type OverheatCast } from './Overheat'
import { VfxLayer } from './vfx/VfxLayer'
import type { VfxEvent } from '../types/vfx'

interface StadiumViewportProps {
  daylight: Daylight
  fieldType?: PokemonType | null
  fieldTurn?: number
  mirrorPhase?: MirrorPhase
  mirrorMoveName?: string | null
  giantPart?: GiantPart | null
  giantParts?: GiantPart[]
  giantShieldBonus?: number
  giantArmorHits?: number
  giantArmorOpen?: boolean
  giantPreparation?: 'none' | 'announced' | 'resolved' | 'interrupted'
  giantPreparationTurn?: number
  result: ArenaResult | null
  battleOutcome?: BattleOutcomeReport | null
  catchMon?: PokemonInstance
  arenaTerrain?: ArenaTerrainState | null
  playerMon: PokemonInstance
  foeMon: PokemonInstance
  wildEncounter: boolean
  playerAnim: import('../hooks/useBattle').AnimState
  foeAnim: import('../hooks/useBattle').AnimState
  arenaShake: boolean
  activeVfx: MoveCast | null
  overheat: OverheatCast | null
  focusBlast: FocusBlastCast | null
  dragonPulse: DragonPulseCast | null
  dragonDance: DragonDanceCast | null
  dragonDanceAura: boolean
  floatingTexts: FloatingText[]
  playerHasRocks: boolean
  foeHasRocks: boolean
  overdriveActive: boolean
  weather: WeatherBiome
  shieldBreakBanner: string
  vfxEvents?: VfxEvent[]
  tacticalMode?: boolean
  orderLabel?: string
  giantMoveName?: string
  regionId?: string
  isRpgBattle?: boolean
  comboPulse?: boolean
}

const WEATHER_LABELS = WEATHER_DEFS

const nightScenes = import.meta.glob<string>('../assets/maps/night-battle-*.webp', { eager: true, import: 'default' })
const STAGES = [
  { id: 'verdant-meadow', label: 'Verdant Meadow', image: meadow },
  { id: 'azure-coast', label: 'Azure Coast', image: coast },
  { id: 'obsidian-mines', label: 'Obsidian Mines', image: mines },
  { id: 'crimson-caldera', label: 'Crimson Caldera', image: caldera },
  { id: 'aether-ruins', label: 'Aether Ruins', image: ruins },
  { id: 'apex-sanctum', label: 'Apex Sanctum', image: sanctuary },
]

// Battle artwork has varying transparent margins. Measure once per image, in relative units.
function placeShadow(event: React.SyntheticEvent<HTMLDivElement>) {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || !img.crossOrigin) return
  const sample = document.createElement('canvas')
  sample.width = sample.height = 64
  const ctx = sample.getContext('2d')
  if (!ctx) return
  const ratio = 64 / Math.max(img.naturalWidth, img.naturalHeight)
  const width = img.naturalWidth * ratio, height = img.naturalHeight * ratio
  ctx.drawImage(img, (64 - width) / 2, 64 - height, width, height)
  const pixels = ctx.getImageData(0, 0, 64, 64).data
  silhouettes.set(img, pixels)
  for (let row = 63; row >= 0; row--) {
    for (let x = 0; x < 64; x++) {
      if (pixels[(row * 64 + x) * 4 + 3] > 80) {
        event.currentTarget.style.setProperty('--foot', `${(63 - row) * 100 / 64}%`)
        return
      }
    }
  }
}

export const StadiumViewport: React.FC<StadiumViewportProps> = ({
  result,
  battleOutcome = null,
  catchMon,
  arenaTerrain = null,
  daylight,
  fieldType = null,
  fieldTurn = 0,
  mirrorPhase = 'idle',
  mirrorMoveName = null,
  giantPart = null,
  giantParts = [],
  giantShieldBonus = 0,
  giantArmorHits = 0,
  giantArmorOpen = false,
  giantPreparation = 'none',
  giantPreparationTurn = 0,
  playerMon,
  foeMon,
  wildEncounter,
  playerAnim,
  foeAnim,
  arenaShake,
  activeVfx,
  overheat,
  focusBlast,
  dragonPulse,
  dragonDance,
  dragonDanceAura,
  floatingTexts,
  playerHasRocks,
  foeHasRocks,
  overdriveActive,
  weather,
  shieldBreakBanner,
  vfxEvents,
  tacticalMode,
  orderLabel, giantMoveName,
  regionId = 'verdant-meadow',
  isRpgBattle = false,
  comboPulse = false,
}) => {
  const cueFor = (uid: string) => floatingTexts.find(ft => ft.condition?.uid === uid)
  const [freeArenaStageIdx, setFreeArenaStageIdx] = useState(0)
  const playerArt = useRef<HTMLDivElement>(null)
  const foeArt = useRef<HTMLDivElement>(null)
  const mountedAt = useRef(performance.now())
  const enterDelay = performance.now() - mountedAt.current < 700 ? 300 : 0

  const stage = isRpgBattle ? STAGES.find(s => s.id === regionId) ?? STAGES[0] : STAGES[freeArenaStageIdx]
  const tint = mapTint(stage.id, daylight.hour)
  const nightScene = nightScenes[`../assets/maps/night-battle-${stage.id}.webp`]
  const blocked = [playerMon, foeMon].some(mon => mon.ability.id.toLowerCase() === 'airlock')
  const weatherEffect = blocked && weather !== 'clear' ? 'Air Lock · Bonus yok' : WEATHER_LABELS[weather].effect

  const lingerUntil = foeMon.fainted && overheat?.targetUid === foeMon.uid && overheat.contactAt !== undefined
    ? overheat.contactAt + OVERHEAT_AFTERGLOW_MS : 0

  const wMeta = WEATHER_LABELS[weather]
  const WeatherIcon = wMeta.icon
  const weatherName = weather === 'sun' && daylight.period === 'night' ? 'Güneş etkisi' : wMeta.label
  return (
    <div
      data-stage={stage.id}
      data-map-phase={tint.phase}
      style={{ '--night': tint.nightAmount, '--twilight': tint.twilight, '--map-tint': tint.color } as React.CSSProperties}
      data-weather={weather}
      data-powered={playerMon.awakened || overdriveActive}
      className={`battle-stage relative w-full overflow-hidden bg-slate-900 select-none transition-transform duration-300 ${
        arenaShake ? 'animate-arena-shake' : ''
      } ${shieldBreakBanner ? 'scale-[1.018]' : ''} ${comboPulse ? 'is-combo' : ''}`}
    >
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <filter id="stage-detail" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feConvolveMatrix order="3" kernelMatrix="0 -.45 0 -.45 2.8 -.45 0 -.45 0" divisor="1" preserveAlpha="true" />
        </filter>
      </svg>
      <div className="stage-scenery absolute inset-0 pointer-events-none">
        <img className="battle-landscape" src={stage.image} alt={stage.label} />
        <img className="battle-landscape night-landscape" src={nightScene} alt="" />
      </div>
      <div className="twilight-light" aria-hidden="true" />
      <BattleWeather weather={weather} biomeId={stage.id} night={tint.nightAmount} />
      {fieldType && (
        <div className="battle-field-surface" data-field-type={fieldType} data-field-turn={fieldTurn} aria-hidden="true" />
      )}
      {vfxEvents && vfxEvents.length > 0 && <VfxLayer events={vfxEvents} foeArt={foeArt} />}

      <div className="stage-info" data-combined={!!giantPart && mirrorPhase !== 'idle' || undefined}>
        {!isRpgBattle && (
          <button type="button" className="stage-location"
            onClick={() => setFreeArenaStageIdx(i => (i + 1) % STAGES.length)}
            title={`${stage.label} · Savaş alanını değiştir`}>
            <MapPin size={14} /> {stage.label}
          </button>
        )}
        {fieldType && (
          <span className="stage-field-chip" data-field-chip={fieldType} title={`Zemin izi: ${fieldLabel(fieldType)}`}>
            <Sparkles size={12} /> {fieldLabel(fieldType)}
          </span>
        )}
        {isTerrainActive(arenaTerrain) && !result && (
          <span
            className="stage-terrain-chip"
            data-arena-terrain={arenaTerrain.kind}
            style={{
              background: `color-mix(in srgb, ${ARENA_TERRAIN_META[arenaTerrain.kind].accent} 34%, #0f172a)`,
              borderColor: ARENA_TERRAIN_META[arenaTerrain.kind].accent,
            }}
            title={ARENA_TERRAIN_META[arenaTerrain.kind].description}
          >
            🌍 {ARENA_TERRAIN_META[arenaTerrain.kind].name} · {arenaTerrain.turnsLeft}t
          </span>
        )}
        {mirrorPhase !== 'idle' && (
          <span
            className="stage-mirror-chip"
            data-mirror-phase={mirrorPhase}
            data-mirror-move={mirrorMoveName ?? ''}
            title={MIRROR_PHASE_LABEL[mirrorPhase]}
          >
            <Sparkles size={12} /> Ayna · {giantPart ? ({
              announced: 'Sonraki tur', window: 'Fırsat açık', copied: 'Kopyaladı', spent: 'Yansıttı',
            })[mirrorPhase] : MIRROR_PHASE_LABEL[mirrorPhase]}
          </span>
        )}
        {giantPart && (
          <span
            className="stage-giant-chip"
            data-giant-part={giantPart}
            data-giant-prep={giantPreparation}
            data-giant-prep-turn={giantPreparationTurn}
            data-giant-bonus={giantShieldBonus}
            data-giant-armor-hits={giantArmorHits}
            data-giant-armor-open={giantArmorOpen}
            title={`Dev hedefi: ${GIANT_PARTS[giantPart].label} · ${GIANT_PARTS[giantPart].result}`}
          >
            <Mountain size={12} /> Dev · {GIANT_PARTS[giantPart].label}
            {giantParts.includes('armor') && !giantShieldBonus && (giantArmorOpen ? ' · zırh açık' : ` · ${giantArmorHits}/2`)}
            {giantShieldBonus > 0 ? ' · zırh kırıldı' : ''}
            {giantPreparation === 'announced' && giantMoveName && <> · T3 <MoveIcon move={giantMoveName} size={18} />{giantMoveName}</>}
            {giantPreparation === 'resolved' ? ' · çözüldü' : ''}
            {giantPreparation === 'interrupted' ? ' · kesildi' : ''}
          </span>
        )}
        {!tacticalMode && weather !== 'clear' && (
          <span className="stage-condition" data-weather={weather} title={`${weatherName} · ${weatherEffect}`}>
            <WeatherIcon size={16} />
            {weatherName}
            <span className="weather-effect">{weatherEffect}</span>
          </span>
        )}
        {!tacticalMode && !result && orderLabel && (
          <span className="stage-order" title="Hız ve hamle önceliğine göre tahmini sıra">
            <Zap size={14} /> {orderLabel}
          </span>
        )}
      </div>

      {(playerHasRocks || foeHasRocks) && !result && (
        <div className="stage-hazards" title="Bu tarafa giren Pokémon, kaya tuzağından hasar alır">
          {playerHasRocks && <span><Mountain size={14} /> Sende kaya tuzağı</span>}
          {foeHasRocks && <span className="ml-auto"><Mountain size={14} /> Rakipte kaya tuzağı</span>}
        </div>
      )}

      <div className="battle-position home-side absolute left-[9%] bottom-[12%] w-[32%] h-[58%] flex items-end justify-center z-20 pointer-events-none">
        <div ref={playerArt} className="battle-actor" onLoadCapture={placeShadow}>
          {!playerMon.fainted && <div className="contact-shadow" />}
          <BattlePresence key={playerMon.uid} cue={cueFor(playerMon.uid)} mon={playerMon} side="player" anim={playerAnim} aura={dragonDanceAura} enterDelay={enterDelay} />
        </div>
      </div>

      <div className="battle-position away-side absolute right-[11%] bottom-[30%] w-[28%] h-[48%] flex items-end justify-center z-20 pointer-events-none">
        <div ref={foeArt} className="battle-actor" onLoadCapture={placeShadow}
          style={{ visibility: result && result !== 'defeat' ? 'hidden' : undefined }}>
          {!foeMon.fainted && <div className="contact-shadow" />}
          <BattlePresence key={foeMon.uid} cue={cueFor(foeMon.uid)} mon={foeMon} side="foe" wild={wildEncounter} anim={foeAnim} lingerUntil={lingerUntil} enterDelay={enterDelay} />
        </div>
      </div>

      {foeMon.shiny && !foeMon.fainted && !result && !vfxEvents?.some(ev => ev.kind === 'catch') && (
        <div className="shiny-encounter" role="status">
          <Sparkles size={15} /> Shiny <span>IV %{ivQuality(foeMon.ivs).percent}</span>
        </div>
      )}

      {overheat?.targetUid === foeMon.uid && <Overheat cast={overheat} sourceArt={playerArt} targetArt={foeArt} />}
      {focusBlast?.targetUid === foeMon.uid && <FocusBlast cast={focusBlast} sourceArt={playerArt} targetArt={foeArt} />}
      {dragonPulse?.targetUid === foeMon.uid && <DragonPulse cast={dragonPulse} sourceArt={playerArt} targetArt={foeArt} />}
      {dragonDance?.casterUid === playerMon.uid && <DragonDance cast={dragonDance} playerArt={playerArt} />}

      {shieldBreakBanner && (
        <div className="absolute inset-x-0 bottom-1 lg:bottom-auto lg:top-3 z-40 pointer-events-none flex justify-center">
          <div className="px-3 py-1 rounded-2xl bg-gradient-to-r from-rose-700 via-orange-600 to-rose-700 text-white font-black text-xs tracking-widest shadow-lg border border-amber-100">
            {shieldBreakBanner}
          </div>
        </div>
      )}

      {activeVfx && activeVfx.casterUid === (activeVfx.attackerSide === 'player' ? playerMon : foeMon).uid &&
        activeVfx.targetUid === (activeVfx.attackerSide === 'player' ? foeMon : playerMon).uid && (
          <MoveEffect cast={activeVfx} playerArt={playerArt} foeArt={foeArt} rank={activeVfx?.rank ?? 1} />
        )}

      {result && <BattleResult result={result} outcome={battleOutcome} catchMon={catchMon} />}

      {!result && floatingTexts.map((ft) => (
        <div
          key={ft.id}
          data-condition-result={ft.condition?.kind}
          className={`absolute z-40 pointer-events-none animate-float-damage flex flex-col items-center ${
            ft.side === 'foe' ? 'right-[14%] top-[24%]' : 'left-[16%] bottom-[44%]'
          }`}
        >
          <span
            className={`px-2.5 py-0.5 rounded-full text-sm font-extrabold tabular-nums shadow-md border ${
              ft.tone === 'super'
                ? 'bg-amber-400 text-amber-950 border-amber-200'
                : ft.tone === 'crit'
                ? 'bg-rose-500 text-white border-rose-200'
                : ft.tone === 'resisted'
                ? 'bg-slate-600 text-white border-slate-400'
                : ft.tone === 'heal'
                ? 'bg-emerald-500 text-white border-emerald-200'
                : ft.tone === 'boost'
                ? 'bg-violet-600 text-white border-violet-300'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            {ft.text}
          </span>
          {ft.subtext && (
            <span className="mt-0.5 text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              <MoveText text={ft.subtext} />
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
