import React, { useRef, useState } from 'react'
import { CloudRain, CloudSun, MapPin, Mountain, Sparkles, Sun, Wind, Zap } from 'lucide-react'
import { typeNames } from '../data/typeChart'
import { BattleWeather } from './BattleWeather'
import meadow from '../assets/maps/battle-verdant-meadow.webp'
import coast from '../assets/maps/battle-azure-coast.webp'
import mines from '../assets/maps/battle-obsidian-mines.webp'
import caldera from '../assets/maps/battle-crimson-caldera.webp'
import ruins from '../assets/maps/battle-aether-ruins.webp'
import sanctuary from '../assets/maps/battle-apex-sanctum.webp'
import { ivQuality } from '../utils/pokemonStats'
import { FloatingText, PokemonInstance, ResonanceState, WeatherBiome } from '../types/battle'
import { DragonDance, type DragonDanceCast } from './DragonDance'
import { DragonPulse, type DragonPulseCast } from './DragonPulse'
import { FocusBlast, type FocusBlastCast } from './FocusBlast'
import { MoveEffect, type MoveCast } from './MoveEffect'
import { BattlePresence } from './BattlePresence'
import { BattleResult, type ArenaResult } from './BattleResult'
import { Overheat, OVERHEAT_AFTERGLOW_MS, type OverheatCast } from './Overheat'

interface StadiumViewportProps {
  result: ArenaResult | null
  playerMon: PokemonInstance
  foeMon: PokemonInstance
  playerAnim: 'idle' | 'lunge' | 'hit' | 'enter'
  foeAnim: 'idle' | 'lunge' | 'hit' | 'enter'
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
  shieldBreakBanner: boolean
  tacticalMode?: boolean
  actsFirst?: boolean
  resonance?: ResonanceState
  regionId?: string
  isRpgBattle?: boolean
  onCycleWeather?: () => void
}

const WEATHER_LABELS = {
  clear: { label: 'Açık', icon: CloudSun, effect: 'Hava bonusu yok' },
  sun: { label: 'Güneşli', icon: Sun, effect: 'Ateş +%25 · Su −%25' },
  rain: { label: 'Yağmur', icon: CloudRain, effect: 'Su +%25 · Ateş −%25' },
  sand: { label: 'Kum fırtınası', icon: Wind, effect: 'Kaya ve Yer +%15' },
  aether: { label: 'Eter alanı', icon: Sparkles, effect: 'Psişik, Ejderha ve Peri +%20' },
}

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
  ctx.drawImage(img, 0, 0, 64, 64)
  const pixels = ctx.getImageData(0, 0, 64, 64).data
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
  playerMon,
  foeMon,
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
  tacticalMode,
  actsFirst = true,
  resonance,
  regionId = 'verdant-meadow',
  isRpgBattle = false,
  onCycleWeather,
}) => {
  const [freeArenaStageIdx, setFreeArenaStageIdx] = useState(0)
  const playerArt = useRef<HTMLDivElement>(null)
  const foeArt = useRef<HTMLDivElement>(null)

  const stage = isRpgBattle ? STAGES.find(s => s.id === regionId) ?? STAGES[0] : STAGES[freeArenaStageIdx]
  const blocked = [playerMon, foeMon].some(mon => mon.ability.id.toLowerCase() === 'airlock')
  const weatherEffect = blocked && weather !== 'clear' ? 'Air Lock · Bonus yok' : WEATHER_LABELS[weather].effect

  const lingerUntil = foeMon.fainted && overheat?.targetUid === foeMon.uid && overheat.contactAt !== undefined
    ? overheat.contactAt + OVERHEAT_AFTERGLOW_MS : 0

  const wMeta = WEATHER_LABELS[weather]
  const WeatherIcon = wMeta.icon
  const weatherLabel = (
    <>
      <WeatherIcon size={16} />
      {wMeta.label}
      {weather !== 'clear' && <span className="weather-effect">{weatherEffect}</span>}
    </>
  )

  return (
    <div
      data-weather={weather}
      data-powered={playerMon.awakened || overdriveActive}
      className={`battle-stage relative w-full overflow-hidden bg-slate-900 select-none transition-transform duration-300 ${
        arenaShake ? 'animate-arena-shake' : ''
      } ${shieldBreakBanner ? 'scale-[1.018]' : ''}`}
    >
      <img className="battle-landscape" src={stage.image} alt={stage.label} />
      <BattleWeather weather={weather} />

      <div className="stage-info">
        {!isRpgBattle && (
          <button type="button" className="stage-location"
            onClick={() => setFreeArenaStageIdx(i => (i + 1) % STAGES.length)}
            title={`${stage.label} · Savaş alanını değiştir`}>
            <MapPin size={14} /> {stage.label}
          </button>
        )}
        {tacticalMode && onCycleWeather ? (
          <button type="button" className="stage-weather" data-weather={weather}
            onClick={onCycleWeather} title={`${weatherEffect} · Havayı değiştir [W]`}>
            {weatherLabel}
          </button>
        ) : (
          <span className="stage-weather" data-weather={weather} title={weatherEffect}>{weatherLabel}</span>
        )}
        {!result && tacticalMode && resonance?.lastType && (
          <span className="stage-resonance" title="Son hamlenin türü, uyumlu bir sonraki hamleyle rezonans oluşturur">
            {typeNames[resonance.lastType]} alanı
          </span>
        )}
        {tacticalMode && !result && (
          <span className="stage-order" title="Hız ve hamle önceliğine göre tahmini sıra">
            <Zap size={14} /> {actsFirst ? 'Önce sen' : 'Önce rakip'}
          </span>
        )}
      </div>

      {(playerHasRocks || foeHasRocks) && !result && (
        <div className="stage-hazards" title="Bu tarafa giren Pokémon, kaya tuzağından hasar alır">
          {playerHasRocks && <span><Mountain size={14} /> Sende kaya tuzağı</span>}
          {foeHasRocks && <span className="ml-auto"><Mountain size={14} /> Rakipte kaya tuzağı</span>}
        </div>
      )}

      <div className="absolute left-[9%] bottom-[12%] w-[32%] h-[58%] flex items-end justify-center z-20 pointer-events-none">
        <div ref={playerArt} className="battle-actor" onLoadCapture={placeShadow}>
          {!playerMon.fainted && <div className="contact-shadow" />}
          <BattlePresence key={playerMon.uid} mon={playerMon} side="player" anim={playerAnim} aura={dragonDanceAura} />
        </div>
      </div>

      <div className="absolute right-[11%] bottom-[30%] w-[28%] h-[48%] flex items-end justify-center z-20 pointer-events-none">
        <div ref={foeArt} className="battle-actor" onLoadCapture={placeShadow}>
          {!foeMon.fainted && <div className="contact-shadow" />}
          <BattlePresence key={foeMon.uid} mon={foeMon} side="foe" anim={foeAnim} lingerUntil={lingerUntil} />
        </div>
      </div>

      {foeMon.shiny && !foeMon.fainted && !result && (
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
            KALKAN KIRILDI!
          </div>
        </div>
      )}

      {activeVfx && activeVfx.casterUid === (activeVfx.attackerSide === 'player' ? playerMon : foeMon).uid &&
        activeVfx.targetUid === (activeVfx.attackerSide === 'player' ? foeMon : playerMon).uid && (
          <MoveEffect cast={activeVfx} playerArt={playerArt} foeArt={foeArt} />
        )}

      {result && <BattleResult result={result} foeArt={foeArt} />}

      {!result && floatingTexts.map((ft) => (
        <div
          key={ft.id}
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
              {ft.subtext}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
