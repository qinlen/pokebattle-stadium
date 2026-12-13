import React from 'react'
import {
  BookOpen,
  Bot,
  Compass,
  Flame,
  Headphones,
  HelpCircle,
  Info,
  Moon,
  ScrollText,
  Settings,
  Shield,
  ShieldOff,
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

interface TopUtilityBarProps {
  difficulty: BotDifficulty
  soundEnabled: boolean
  pokedexCount: number
  gameMode: GameMode
  themeMode: ThemeMode
  gauntletRound: number | null
  isRpgBattle?: boolean
  regionName?: string
  onReturnToMap?: () => void
  onToggleSound: () => void
  onCycleDifficulty: () => void
  onToggleGameMode: () => void
  onToggleThemeMode: () => void
  onStartGauntlet: () => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSettings: () => void
  onOpenLog: () => void
}

export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({
  difficulty,
  soundEnabled,
  pokedexCount,
  gameMode,
  themeMode,
  gauntletRound,
  isRpgBattle,
  regionName,
  onReturnToMap,
  onToggleSound,
  onCycleDifficulty,
  onToggleGameMode,
  onToggleThemeMode,
  onStartGauntlet,
  onOpenPokedex,
  onOpenGuide,
  onOpenSettings,
  onOpenLog,
}) => {
  const isCyber = themeMode === 'cyber'
  return (
    <nav className="game-nav" aria-label="Savaş araçları">
      {isRpgBattle && onReturnToMap ? (
        <button onClick={onReturnToMap} title={`Harita · ${regionName}`}>
          <Compass /><span>Harita · {regionName}</span>
        </button>
      ) : (
        <button onClick={onCycleDifficulty} title={`Bot zorluğunu değiştir · ${difficulty}`}>
          <Bot /><span>Bot · {difficulty}</span>
        </button>
      )}
      <button onClick={onToggleGameMode} title="Tactical 2.0 / Klasik Mod arasında geçiş yap" aria-pressed={gameMode === 'tactical'}>
        <Sparkles /><span>{gameMode === 'tactical' ? 'Tactical 2.0' : 'Klasik'}</span>
      </button>
      <button onClick={onOpenPokedex} title={`Pokédex · ${pokedexCount}`}>
        <BookOpen /><span>Pokédex</span><b>{pokedexCount}</b>
      </button>
      <button onClick={onOpenGuide} title="Oyun Rehberi [H]">
        <HelpCircle /><span>Rehber</span>
      </button>
      {!isRpgBattle && (
        <button onClick={onStartGauntlet} className="nav-feature" title="Gauntlet">
          <Flame /><span>{gauntletRound !== null ? `Gauntlet ${gauntletRound}/5` : 'Gauntlet'}</span>
        </button>
      )}
      <button onClick={onToggleThemeMode} title={isCyber ? 'Pastel Gündüz Temasına Geç' : 'Cyber Gece Temasına Geç'}>
        {isCyber ? <Sun /> : <Moon />}
      </button>
      <button onClick={onToggleSound} title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}>
        {soundEnabled ? <Headphones /> : <VolumeX />}
      </button>
      {!isRpgBattle && (
        <button onClick={onOpenSettings} title="Ayarlar & Gacha Takım Seçimi"><Settings /></button>
      )}
      <button className="log-toggle" onClick={onOpenLog} title="Savaş Günlüğü"><ScrollText /><span>Günlük</span></button>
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
          {mon.awakened && <span className="text-amber-600 font-extrabold">MEGA</span>}
          {mon.status !== 'none' && <span className="rounded bg-amber-100 text-amber-800 px-1 font-bold">{statusNames[mon.status]}</span>}
          {foe && mon.encounterTier && mon.encounterChance !== undefined && (
            <span className="encounter-info" title={`Türün görülme oranı ${chanceLabel(mon.encounterChance)}`}>
              {mon.shiny ? `Shiny şansı 1/${SHINY_ODDS}` : `${tierLabel[mon.encounterTier]} · ${chanceLabel(mon.encounterChance)}`}
            </span>
          )}
          {tacticalMode && (
            <span className="shield-count" data-broken={mon.brokenTurns > 0}
              title="Kalkan kırılırsa alınan hasar %35 artar ve hız %35 azalır.">
              {mon.brokenTurns > 0 ? <><ShieldOff size={13} /> Kalkan kırık</>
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
