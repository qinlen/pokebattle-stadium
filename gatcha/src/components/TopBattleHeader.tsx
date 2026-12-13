import React, { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Bot,
  Compass,
  Flame,
  Gauge,
  Headphones,
  HelpCircle,
  Info,
  Moon,
  ScrollText,
  Settings,
  Shield,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
  VolumeX,
} from 'lucide-react'
import {
  BotDifficulty,
  GameMode,
  MovePreview,
  OpponentPreset,
  PokemonInstance,
  ThemeMode,
} from '../types/battle'
import { ItemBadgeIcon, PokeballIcon, TrainerAvatar } from './TypeIcons'
import { damageRange, statusNames } from '../utils/moveRules'
import { ShinyBadge } from './PokemonSprite'
import { chanceLabel, SHINY_ODDS, tierLabel } from '../data/encounters'
import { xpNeededForLevel } from '../data/fullPokedexDb'
import { megaFormLabel } from '../utils/battleEngine'
import { soundEngine } from '../utils/soundEngine'
import type { AudioBus, AudioVolumes } from '../utils/soundEngine'
import { VFX_QUALITY_LABEL, type VfxQuality } from '../utils/vfxQuality'

interface TopUtilityBarProps {
  difficulty: BotDifficulty
  soundEnabled: boolean
  volumes: AudioVolumes
  pokedexCount: number
  gameMode: GameMode
  themeMode: ThemeMode
  gauntletRound: number | null
  isRpgBattle?: boolean
  regionName?: string
  onReturnToMap?: () => void
  onToggleSound: () => void
  onChangeVolume: (bus: AudioBus | 'master', value: number) => void
  onCycleDifficulty: () => void
  onToggleGameMode: () => void
  onToggleThemeMode: () => void
  vfxQuality: VfxQuality
  onCycleVfxQuality: () => void
  onStartGauntlet: () => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSettings: () => void
  onOpenLog: () => void
}

export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({
  difficulty,
  soundEnabled,
  volumes,
  pokedexCount,
  gameMode,
  themeMode,
  gauntletRound,
  isRpgBattle,
  regionName,
  onReturnToMap,
  onToggleSound,
  onChangeVolume,
  onCycleDifficulty,
  onToggleGameMode,
  onToggleThemeMode,
  vfxQuality,
  onCycleVfxQuality,
  onStartGauntlet,
  onOpenPokedex,
  onOpenGuide,
  onOpenSettings,
  onOpenLog,
}) => {
  const isCyber = themeMode === 'cyber'
  const [volumeOpen, setVolumeOpen] = useState(false)
  const [reducedSound, setReducedSound] = useState(() => soundEngine.reducedSound)
  const [startMuted, setStartMuted] = useState(() => soundEngine.startMuted)
  const volumeRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!volumeOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!volumeRef.current?.contains(event.target as Node)) setVolumeOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVolumeOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [volumeOpen])

  const volumeRows: { bus: AudioBus | 'master'; label: string }[] = [
    { bus: 'master', label: 'Ana ses' },
    { bus: 'sfx', label: 'Efektler' },
    { bus: 'music', label: 'Müzik' },
  ]

  return (
    <nav className="game-nav" aria-label="Savaş araçları">
      {isRpgBattle && onReturnToMap ? (
        <button data-label="Harita" onClick={onReturnToMap} title={`Harita · ${regionName}`}>
          <Compass /><span>Harita · {regionName}</span>
        </button>
      ) : (
        <button data-label="Bot" onClick={onCycleDifficulty} title={`Bot zorluğunu değiştir · ${difficulty}`}>
          <Bot /><span>Bot · {difficulty}</span>
        </button>
      )}
      <button data-label="Mod" onClick={onToggleGameMode} title="Tactical 2.0 / Klasik Mod arasında geçiş yap" aria-pressed={gameMode === 'tactical'}>
        <Sparkles /><span>{gameMode === 'tactical' ? 'Tactical 2.0' : 'Klasik'}</span>
      </button>
      <button data-label="Dex" onClick={onOpenPokedex} title={`Pokédex · ${pokedexCount}`}>
        <BookOpen /><span>Pokédex</span><b>{pokedexCount}</b>
      </button>
      <button data-label="Rehber" onClick={onOpenGuide} title="Oyun Rehberi [H]">
        <HelpCircle /><span>Rehber</span>
      </button>
      {!isRpgBattle && (
        <button data-label="Seri" onClick={onStartGauntlet} className="nav-feature" title="Gauntlet">
          <Flame /><span>{gauntletRound !== null ? `Gauntlet ${gauntletRound}/5` : 'Gauntlet'}</span>
        </button>
      )}
      <button data-label="Tema" onClick={onToggleThemeMode} title={isCyber ? 'Pastel Gündüz Temasına Geç' : 'Cyber Gece Temasına Geç'}>
        {isCyber ? <Sun /> : <Moon />}
      </button>
      <button
        data-label="VFX"
        onClick={onCycleVfxQuality}
        title={`Efekt kalitesi: ${VFX_QUALITY_LABEL[vfxQuality]} · tıklayınca değişir`}
        aria-label={`Efekt kalitesi ${VFX_QUALITY_LABEL[vfxQuality]}`}
        data-vfx-quality={vfxQuality}
      >
        <Gauge />
      </button>
      <div className="nav-volume" ref={volumeRef} onPointerEnter={() => setVolumeOpen(true)} onPointerLeave={() => setVolumeOpen(false)}>
        <button
          data-label="Ses"
          onClick={onToggleSound}
          title={soundEnabled ? `Sesi Kapat · Ana ses %${Math.round(volumes.master * 100)}` : 'Sesi Aç'}
          aria-pressed={!soundEnabled}
          aria-label={`Ses ${soundEnabled ? 'açık' : 'kapalı'}, ana ses yüzde ${Math.round(volumes.master * 100)}`}
          data-volume-level={Math.round(volumes.master * 100)}
          className="nav-sound"
        >
          {soundEnabled ? <Headphones /> : <VolumeX />}
          <span className="nav-sound-meter" aria-hidden="true">
            <i style={{ height: `${Math.max(8, Math.round(volumes.master * 100))}%` }} />
          </span>
        </button>
        <button
          type="button"
          className="nav-volume-toggle"
          data-label="Düzey"
          onClick={() => setVolumeOpen((open) => !open)}
          aria-expanded={volumeOpen}
          aria-label="Ses seviyeleri"
          title="Ses seviyeleri"
        >
          <SlidersHorizontal />
        </button>
        {volumeOpen && (
          <div className="nav-volume-panel" role="group" aria-label="Ses seviyeleri">
            {volumeRows.map(({ bus, label }) => (
              <label key={bus} className="nav-volume-row">
                <span>{label}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(volumes[bus] * 100)}
                  onChange={(event) => onChangeVolume(bus, Number(event.target.value) / 100)}
                  aria-label={`${label} seviyesi`}
                />
                <b>{Math.round(volumes[bus] * 100)}</b>
              </label>
            ))}
            <label className="nav-volume-row nav-volume-toggle-row">
              <span>Azaltılmış ses</span>
              <input
                type="checkbox"
                checked={reducedSound}
                onChange={(event) => {
                  soundEngine.reducedSound = event.target.checked
                  setReducedSound(event.target.checked)
                }}
                aria-label="Azaltılmış ses"
                data-a11y-reduced-sound={reducedSound ? 'on' : 'off'}
              />
              <b>{reducedSound ? 'Açık' : 'Kapalı'}</b>
            </label>
            <label className="nav-volume-row nav-volume-toggle-row">
              <span>Açılışta sessiz</span>
              <input
                type="checkbox"
                checked={startMuted}
                onChange={(event) => {
                  soundEngine.startMuted = event.target.checked
                  setStartMuted(event.target.checked)
                }}
                aria-label="Açılışta sessiz başla"
                data-a11y-start-muted={startMuted ? 'on' : 'off'}
              />
              <b>{startMuted ? 'Açık' : 'Kapalı'}</b>
            </label>
          </div>
        )}
      </div>
      {!isRpgBattle && (
        <button data-label="Ayar" onClick={onOpenSettings} title="Ayarlar & Gacha Takım Seçimi"><Settings /></button>
      )}
      <button className="log-toggle" data-label="Günlük" onClick={onOpenLog} title="Savaş Günlüğü"><ScrollText /><span>Günlük</span></button>
    </nav>
  )
}

interface MatchupHeaderBarProps {
  trainerName: string
  playerTeam: PokemonInstance[]
  foeTeam: PokemonInstance[]
  opponent: OpponentPreset
  difficulty: BotDifficulty
  rating: number
}

export const MatchupHeaderBar: React.FC<MatchupHeaderBarProps> = ({
  trainerName, playerTeam, foeTeam, opponent, difficulty, rating,
}) => (
  <div className="matchup">
    <TrainerAvatar role="player" className="matchup-avatar w-10 h-10 shrink-0" />
    <div className="matchup-name min-w-0">
      <strong className="block truncate" title={trainerName}>{trainerName}</strong>
      <div className="matchup-row" title="Takımındaki toplar sahaya çıkabilen ve bayılan Pokémon’ları gösterir">
        {playerTeam.map(m => (
          <PokeballIcon key={m.uid} state={m.fainted ? 'fainted' : 'healthy'} className="w-3 h-3" />
        ))}
        <Trophy size={12} className="ml-1" aria-label="Puan" /> <span title="Eğitmen puanı">{rating}</span>
      </div>
    </div>
    <span className="matchup-vs">VS</span>
    <div className="matchup-name min-w-0">
      <strong className="block truncate" title={opponent.name}>{opponent.name}</strong>
      <div className="matchup-row" title="Rakip takımı · Soru işareti henüz sahaya çıkmamış Pokémon’u gösterir">
        {foeTeam.map(m => (
          <PokeballIcon key={m.uid} state={!m.revealed ? 'unknown' : m.fainted ? 'fainted' : 'healthy'} className="w-3 h-3" />
        ))}
        <span className="ml-1">{opponent.id.startsWith('wild-') ? 'Vahşi' : `Bot · ${difficulty}`}</span>
      </div>
    </div>
  </div>
)

interface ActiveHudRowProps {
  turn: number
  playerMon: PokemonInstance
  foeMon: PokemonInstance
  secondsLeft: number
  timerPaused: boolean
  tacticalMode: boolean
  themeMode: ThemeMode
  hoveredPreview: MovePreview | null
  onToggleTimer: () => void
  onInspectPlayer: () => void
  onInspectFoe: () => void
}

function hpBarColor(ratio: number) {
  if (ratio > 0.5) return 'bg-[#25C163]'
  if (ratio > 0.22) return 'bg-[#F5B82E]'
  return 'bg-[#EF4444]'
}

export const ActiveHudRow: React.FC<ActiveHudRowProps> = ({
  turn,
  playerMon,
  foeMon,
  secondsLeft,
  timerPaused,
  tacticalMode,
  themeMode,
  hoveredPreview,
  onToggleTimer,
  onInspectPlayer,
  onInspectFoe,
}) => {
  const isCyber = themeMode === 'cyber'
  const playerRatio = playerMon.maxHp > 0 ? playerMon.currentHp / playerMon.maxHp : 0
  const foeRatio = foeMon.maxHp > 0 ? foeMon.currentHp / foeMon.maxHp : 0
  const foeCurrentPct = Math.max(0, Math.min(100, foeRatio * 100))
  const previewDropPct =
    hoveredPreview && hoveredPreview.maxDamage > 0
      ? Math.min(foeCurrentPct, (hoveredPreview.maxDamage / foeMon.maxHp) * 100)
      : 0
  const remainingAfterPreviewPct = Math.max(0, foeCurrentPct - previewDropPct)

  const radius = 21
  const circumference = 2 * Math.PI * radius
  const progress = Math.max(0, Math.min(1, secondsLeft / 18))
  const strokeDashoffset = circumference * (1 - progress)

  const formatTime = (sec: number) => `0:${sec.toString().padStart(2, '0')}`

  const activeCard = (mon: PokemonInstance, foe: boolean) => {
    const hp = foe ? remainingAfterPreviewPct : Math.max(0, Math.min(100, playerRatio * 100))
    const hiddenItem = foe && !mon.itemConsumed
    const xpCap = mon.nextLevelXp || xpNeededForLevel(mon.level)
    const xpPct = mon.level >= 100 ? 100 : xpCap > 0 ? Math.min(100, Math.max(0, ((mon.xp ?? 0) / xpCap) * 100)) : 0
    return (
      <section className={`health-panel ${foe ? 'foe' : 'player'}`}>
        <div className="health-row">
          <strong className="truncate" title={mon.name}>{mon.name}</strong>
          <span className="health-level">Lv.{mon.level}</span>
          <span className="held-item" title={hiddenItem ? 'Rakibin eşyası gizli' : mon.item.description}>
            {!hiddenItem && <ItemBadgeIcon kind={mon.item.iconKind} className="w-3.5 h-3.5" />}
            {hiddenItem ? 'Eşya gizli' : mon.item.name}
          </span>
          <button className="inspect-mon" onClick={foe ? onInspectFoe : onInspectPlayer} title={`${mon.name} bilgileri`}>
            <Info size={16} />
          </button>
        </div>
        <div className="health-track" role="meter" aria-label={`${mon.name} canı`} aria-valuemin={0} aria-valuemax={mon.maxHp} aria-valuenow={mon.currentHp}>
          {foe && previewDropPct > 0 && (
            <div className="absolute top-0 bottom-0 bg-rose-400/80 animate-pulse transition-all duration-200"
              style={{ left: `${hp}%`, width: `${previewDropPct}%` }} />
          )}
          <div className={`h-full rounded-full transition-all duration-500 ${hpBarColor(foe ? foeRatio : playerRatio)}`} style={{ width: `${hp}%` }} />
        </div>
        {!foe && (
          <div
            className="xp-track"
            role="meter"
            aria-label={`${mon.name} deneyim`}
            aria-valuemin={0}
            aria-valuemax={xpCap || 1}
            aria-valuenow={mon.xp ?? 0}
            title={mon.level >= 100 ? 'Maksimum seviye' : `Deneyim ${mon.xp ?? 0} / ${xpCap} · Sonraki seviyeye ${Math.max(0, xpCap - (mon.xp ?? 0))} XP`}
          >
            <div className="xp-fill" style={{ width: `${xpPct}%` }} />
          </div>
        )}
        <div className="health-details">
          <strong className="tabular-nums">{mon.currentHp}/{mon.maxHp} HP</strong>
          {foe && hoveredPreview && hoveredPreview.maxDamage > 0 && (
            <span className="hp-estimate" title="Tahmini hasar · Kritik vuruş hariç">−{damageRange(hoveredPreview)}</span>
          )}
          {mon.shiny && <ShinyBadge />}
          {mon.awakened && (
            <span
              className="mega-badge tabular-nums"
              title={
                mon.megaTurnsLeft !== undefined
                  ? `${mon.name} formu ${mon.megaTurnsLeft} tur daha sürecek`
                  : `${mon.name} formu etkin`
              }
              data-mega-turns={mon.megaTurnsLeft ?? ''}
              data-mega-form={megaFormLabel(mon.name)}
            >
              <Sparkles size={12} aria-hidden="true" />
              {megaFormLabel(mon.name).toLocaleUpperCase('tr-TR')}
              {mon.megaTurnsLeft !== undefined && <em>{mon.megaTurnsLeft} tur</em>}
            </span>
          )}
          {mon.status !== 'none' && <span className="rounded bg-amber-100 text-amber-800 px-1 font-bold">{statusNames[mon.status]}</span>}
          {foe && mon.encounterTier && mon.encounterChance !== undefined && (
            <span className="encounter-info" title={`Türün görülme oranı ${chanceLabel(mon.encounterChance)}`}>
              {mon.shiny ? `Shiny şansı 1/${SHINY_ODDS}` : `${tierLabel[mon.encounterTier]} · Görülme ${chanceLabel(mon.encounterChance)}`}
            </span>
          )}
          {tacticalMode && (
            <span className="shield-count" data-broken={mon.brokenTurns > 0} data-broken-turns={mon.brokenTurns}
              title={mon.brokenTurns > 0
                ? `Kalkan ${mon.brokenTurns} tur daha kırık kalacak: alınan hasar %35 artar, hız %35 azalır.`
                : 'Kalkan kırılırsa alınan hasar %35 artar ve hız %35 azalır.'}>
              {mon.brokenTurns > 0 ? <><ShieldOff size={13} /> Kalkan kırık · <b className="tabular-nums">{mon.brokenTurns} tur</b></>
                : <><Shield size={13} /> Kalkan {mon.shield}/{mon.maxShield}</>}
              <em className="shield-hint">
                {mon.brokenTurns > 0 ? 'hasar +%35 · hız −%35' : 'kırılınca hasar +%35'}
              </em>
            </span>
          )}
        </div>
      </section>
    )
  }

  return (
    <div className="battle-hud">
      {activeCard(playerMon, false)}
      <div className="turn-clock">
        <span>Tur {turn}</span>
        <button
          type="button"
          onClick={onToggleTimer}
          title={timerPaused ? 'Süreyi devam ettir' : 'Süreyi duraklat'}
          className={`relative w-12 h-12 rounded-full border shadow-sm flex items-center justify-center hover:scale-105 transition-transform cursor-pointer ${
            isCyber ? 'bg-slate-900 border-cyan-500/40 text-cyan-200' : 'bg-white border-slate-200/90 text-slate-800'
          }`}
        >
          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 52 52">
            <circle cx="26" cy="26" r={radius} fill="none" stroke={isCyber ? '#1E293B' : '#E2E8F0'} strokeWidth="3.5" />
            <circle
              cx="26"
              cy="26"
              r={radius}
              fill="none"
              stroke={secondsLeft <= 5 ? '#EF4444' : '#25B7C4'}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700"
            />
          </svg>
          <span className={`absolute font-mono text-xs font-extrabold ${secondsLeft <= 5 ? 'text-rose-500' : ''}`}>
            {timerPaused ? 'II' : formatTime(secondsLeft)}
          </span>
        </button>
      </div>
      {activeCard(foeMon, true)}
    </div>
  )
}
