import React from 'react'
import {
  BookOpen,
  ChevronDown,
  Compass,
  Headphones,
  HelpCircle,
  Info,
  Settings,
  Shield,
  ShieldOff,
  Sparkles,
  Swords,
  Trophy,
  VolumeX,
} from 'lucide-react'
import {
  BotDifficulty,
  GameMode,
  MovePreview,
  OpponentPreset,
  PokemonInstance,
  StageKey,
  ThemeMode,
} from '../types/battle'
import { ItemBadgeIcon, PokeballIcon, TypeIcon } from './TypeIcons'
import { TrainerAvatar } from './TrainerAvatar'
import { CampArt } from './CampArt'
import type { CampRecipe } from '../utils/campCooking'
import { StatusBadge } from './StatusBadge'
import { useI18n } from '../i18n'
import { damageRange, getStageMultiplier, statNames } from '../utils/moveRules'
import { TYPE_STYLES } from '../data/typeChart'
import { ShinyBadge } from './PokemonSprite'
import { chanceLabel, tierLabel } from '../data/encounters'
import { xpNeededForLevel } from '../data/fullPokedexDb'
import { megaFormLabel } from '../utils/battleEngine'

interface TopUtilityBarProps {
  soundEnabled: boolean
  pokedexCount: number
  gameMode: GameMode
  nextMode: GameMode
  gauntletRound: number | null
  isRpgBattle?: boolean
  regionName?: string
  onReturnToMap?: () => void
  returnLabel?: string
  exitLocked?: boolean
  onToggleSound: () => void
  onToggleGameMode: () => void
  onOpenPokedex: () => void
  onOpenGuide: () => void
  onOpenSettings: () => void
  onOpenArena: () => void
  /** Serbest arena kapatıldığında giriş düğmesi devre dışı kalır. */
  arenaDisabled?: boolean
}

export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({
  soundEnabled, pokedexCount, gameMode, nextMode, gauntletRound, isRpgBattle, regionName,
  onReturnToMap, returnLabel = 'Harita', exitLocked, onToggleSound, onToggleGameMode,
  onOpenPokedex, onOpenGuide, onOpenSettings, onOpenArena, arenaDisabled = false,
}) => {
  const soundLabel = soundEnabled ? 'Sesi kapat' : 'Sesi aç'
  const modeLabel = gameMode === 'tactical' ? 'Taktik' : 'Klasik'
  const nextLabel = nextMode === 'tactical' ? 'Taktik' : 'Klasik'
  const modeHint = `Bu savaş · ${modeLabel}. Sonraki savaş · ${nextLabel}. Sonraki modu değiştirmek için dokun.`
  return (
    <nav className="game-nav" aria-label="Savaş araçları">
      {onReturnToMap && (
        <button data-label={isRpgBattle ? 'Harita' : 'Geri'} disabled={exitLocked} onClick={onReturnToMap}
          aria-label={returnLabel} title={isRpgBattle ? `Harita · ${regionName}` : returnLabel}>
          <Compass /><span>{returnLabel}</span>
        </button>
      )}
      {isRpgBattle ? (
        <button data-label={modeLabel} onClick={onToggleGameMode} title={modeHint}
          aria-pressed={nextMode === 'tactical'} aria-label={`Savaş modu · ${modeHint}`}>
          <Sparkles /><span>{modeLabel}</span>
          {gameMode !== nextMode && <strong className="queued-mode" role="status">Sonraki savaş · {nextLabel}</strong>}
        </button>
      ) : (
        <button data-label={arenaDisabled ? 'Arena kapalı' : gauntletRound !== null ? `Seri ${gauntletRound}/5` : 'Arena'}
          onClick={onOpenArena} disabled={arenaDisabled} data-arena={arenaDisabled ? 'closed' : 'open'}
          className="nav-feature" aria-label={arenaDisabled ? 'Serbest arena kapalı' : 'Arena hazırlığı'}
          aria-disabled={arenaDisabled}
          title={arenaDisabled ? 'Serbest arena kapatıldı · savaşlar macera haritasından' : 'Arena hazırlığı'}>
          <Swords /><span>{arenaDisabled ? 'Arena kapalı' : 'Arena hazırlığı'}</span>
          {gauntletRound !== null && <b>Gauntlet {gauntletRound}/5</b>}
        </button>
      )}
      <button data-label="Dex" onClick={onOpenPokedex} aria-label="Pokédex" title={`Pokédex · ${pokedexCount}`}>
        <BookOpen /><span>Pokédex</span><b>{pokedexCount}</b>
      </button>
      <button data-label="Rehber" onClick={onOpenGuide} aria-label="Oyun rehberi" title="Oyun rehberi [H]">
        <HelpCircle /><span>Rehber</span>
      </button>
      <button data-label="Ses" onClick={onToggleSound} title={soundLabel} aria-label={soundLabel} aria-pressed={!soundEnabled}>
        {soundEnabled ? <Headphones /> : <VolumeX />}
      </button>
      <button data-label="Ayarlar" onClick={onOpenSettings} title="Ayarlar" aria-label="Ayarlar">
        <Settings /><span>Ayarlar</span>
      </button>
    </nav>
  )
}

interface MatchupHeaderBarProps {
  trainerName: string
  playerAvatarSpeciesId?: string
  playerTeam: PokemonInstance[]
  foeTeam: PokemonInstance[]
  opponent: OpponentPreset
  difficulty: BotDifficulty
  rating: number
  isRpgBattle?: boolean
  battleKindLabel?: string
  campMeal?: CampRecipe
  leaderRegionId?: string
  onOpenAvatarPicker?: () => void
}

const STAGE_SHORT: Record<StageKey, string> = {
  atk: 'ATK',
  def: 'DEF',
  spa: 'SPA',
  spd: 'SPD',
  spe: 'SPE',
  accuracy: 'İSB',
  evasion: 'KAÇ',
}

export const MatchupHeaderBar: React.FC<MatchupHeaderBarProps> = ({
  trainerName, playerAvatarSpeciesId, playerTeam, foeTeam, opponent, difficulty, rating,
  isRpgBattle = false, battleKindLabel, campMeal, leaderRegionId, onOpenAvatarPicker,
}) => (
  <div className="matchup">
    <button
      type="button"
      onClick={onOpenAvatarPicker}
      disabled={!onOpenAvatarPicker}
      aria-label="Avatar seç"
      title="Avatar seç"
      data-avatar-trigger="battle"
      className="matchup-avatar-trigger rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-line)] disabled:cursor-default"
    >
      <TrainerAvatar role="player" speciesId={playerAvatarSpeciesId} className="matchup-avatar w-10 h-10 shrink-0" />
    </button>
    <div className="matchup-name min-w-0">
      <strong className="block truncate" title={trainerName}>{trainerName}</strong>
      <div className="matchup-row" title="Takımındaki toplar sahaya çıkabilen ve bayılan Pokémon’ları gösterir">
        {playerTeam.map(m => (
          <PokeballIcon key={m.uid} ball={m.caughtBall} state={m.fainted ? 'fainted' : 'healthy'} className="w-3 h-3" />
        ))}
        {!isRpgBattle ? (
          <>
            <Trophy size={12} className="ml-1" aria-label="Puan" /> <span title="Eğitmen puanı">{rating}</span>
          </>
        ) : campMeal ? (
          <span className="ml-1 text-[10px] font-bold text-amber-300 truncate" title={`Aktif yemek: ${campMeal.name}`}>
            <CampArt id={campMeal.id} className="inline-block size-4 align-middle" /> {campMeal.name}
          </span>
        ) : null}
      </div>
    </div>
    <span className="matchup-vs">VS</span>
    {leaderRegionId && (
      <TrainerAvatar regionId={leaderRegionId} leader title={opponent.name} className="matchup-avatar shrink-0 hidden lg:flex" />
    )}
    <div className="matchup-name min-w-0">
      <strong className="block truncate" title={opponent.name}>{opponent.name}</strong>
      <div className="matchup-row" title="Rakip takımı · Soru işareti henüz sahaya çıkmamış Pokémon’u gösterir">
        {foeTeam.map(m => (
          <PokeballIcon key={m.uid} ball={m.caughtBall} state={!m.revealed ? 'unknown' : m.fainted ? 'fainted' : 'healthy'} className="w-3 h-3" />
        ))}
        <span className="ml-1">
          {battleKindLabel ?? (opponent.id.startsWith('wild-') ? 'Vahşi' : `Rakip · ${{ Easy: 'Kolay', Pro: 'Pro', Master: 'Usta' }[difficulty]}`)}
        </span>
      </div>
    </div>
  </div>
)

interface ActiveHudRowProps {
  children?: React.ReactNode
  isRpgBattle: boolean
  turn: number
  playerMon: PokemonInstance
  foeMon: PokemonInstance
  secondsLeft: number
  timerPaused: boolean
  tacticalMode: boolean
  /** Kırılma anında atanan tepe kırık tur sayısı (ölçüm kancası). */
  breakPeak?: number
  /** Rakip sahaya çıkış animasyonundayken tür rozetleri gizlenir. */
  foeTypesHidden?: boolean
  themeMode: ThemeMode
  resonanceCount?: number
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

function HealthBadges({ name, children }: { name: string; children: React.ReactNode }) {
  const list = React.useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = React.useState(false)

  React.useLayoutEffect(() => {
    const el = list.current!
    const measure = () => setOverflow(el.scrollHeight > el.clientHeight + 1)
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(el.firstElementChild!)
    measure()
    return () => observer.disconnect()
  }, [])

  function nextRow() {
    const el = list.current!
    el.scrollTop = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 ? 0 : el.scrollTop + el.clientHeight
  }

  return (
    <div className="health-badges">
      <div ref={list} className="badge-list" role="group" aria-label={`${name} · Durum ve etkiler`} tabIndex={overflow ? 0 : undefined}>
        <div>{children}</div>
      </div>
      {overflow && <button type="button" onClick={nextRow} aria-label={`${name} · Sonraki durum rozetleri`} title="Sonraki durum rozetleri"><ChevronDown size={16} aria-hidden="true" /></button>}
    </div>
  )
}

export const ActiveHudRow: React.FC<ActiveHudRowProps> = ({
  children,
  isRpgBattle,
  turn,
  playerMon,
  foeMon,
  secondsLeft,
  timerPaused,
  tacticalMode,
  breakPeak = 0,
  foeTypesHidden = false,
  themeMode,
  resonanceCount = 0,
  hoveredPreview,
  onToggleTimer,
  onInspectPlayer,
  onInspectFoe,
}) => {
  const isCyber = themeMode === 'cyber'
  const { t, typeName } = useI18n()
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
    const hideTypes = foe && (foeTypesHidden || !mon.revealed)
    const hiddenItem = foe && !mon.itemConsumed
    const itemState = ['berry', 'sash'].includes(mon.item.id) ? mon.itemConsumed ? 'Kullanıldı' : 'Hazır' : ''
    const inspect = foe ? onInspectFoe : onInspectPlayer
    const xpCap = mon.nextLevelXp || xpNeededForLevel(mon.level)
    const xpPct = mon.level >= 100 ? 100 : xpCap > 0 ? Math.min(100, Math.max(0, ((mon.xp ?? 0) / xpCap) * 100)) : 0
    return (
      <section className={`health-panel ${foe ? 'foe' : 'player'}`}>
        <div className="health-row">
          <strong className="truncate" title={mon.name}>{mon.name}</strong>
          {tacticalMode && mon.masterPhase && (
            <span className="inline-flex shrink-0 gap-0.5" role="img" data-master-phase={mon.masterPhase}
              aria-label={`Usta · ${mon.masterPhase}. faz · ${mon.shield} kalkan`} title={`Bölge ustası · ${mon.masterPhase}. faz`}>
              {[1, 2].map(pip => <Shield key={pip} size={12} fill={mon.shield >= pip ? '#0ea5e9' : 'none'}
                className={mon.shield >= pip ? 'text-sky-600' : 'text-slate-400'} />)}
            </span>
          )}
          <span className="health-level">Lv.{mon.level}</span>
          <span className="held-item" title={hiddenItem ? 'Rakibin eşyası gizli' : itemState ? `${mon.item.name} · ${itemState} · Kampta yenilenir. ${mon.item.description}` : mon.item.description}>
            {!hiddenItem && <ItemBadgeIcon kind={mon.item.iconKind} className="w-3.5 h-3.5" />}
            {hiddenItem ? 'Eşya gizli' : itemState || mon.item.name}
          </span>
          <button className="inspect-mon" aria-label={`${mon.name} bilgileri · ${hiddenItem ? 'Eşya gizli' : mon.item.name + ' ' + itemState}`} onClick={inspect} title={`${mon.name} bilgileri`}>
            <Info size={16} />
          </button>
        </div>
        <div className="type-row" data-types={hideTypes ? '' : mon.types.join(' ')} data-side={foe ? 'foe' : 'player'}
          data-types-hidden={hideTypes ? 'true' : undefined}
          title={hideTypes ? 'Türler sahaya çıkınca görünür' : `Tür: ${mon.types.map(typeName).join(' / ')}`}>
          {hideTypes ? (
            <span className="type-chip type-chip-hidden" data-type="hidden">
              <TypeIcon type="Normal" className="w-3 h-3" />
              <span>Tür gizli</span>
            </span>
          ) : mon.types.map(t => (
            <span key={t} className={`type-chip ${TYPE_STYLES[t].pillBg} ${TYPE_STYLES[t].pillText}`} data-type={t}>
              <TypeIcon type={t} className="w-3 h-3" colored />
              <span>{typeName(t)}</span>
            </span>
          ))}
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
          <span className="hp-readout tabular-nums">
            <strong>{mon.currentHp}/{mon.maxHp}<span className="hp-unit"> HP</span></strong>
            {foe && hoveredPreview && hoveredPreview.maxDamage > 0 && (
              <span className="hp-estimate" title="Tahmini hasar · Kritik vuruş hariç">−{damageRange(hoveredPreview)}</span>
            )}
          </span>
          <HealthBadges key={mon.uid} name={mon.name}>
            {!mon.fainted && mon.status !== 'none' && <StatusBadge kind={mon.status} abilityId={mon.ability.id} onInspect={inspect} />}
            {!mon.fainted && mon.seeded && <StatusBadge kind="seed" abilityId={mon.ability.id} onInspect={inspect} />}
            {mon.shiny && <ShinyBadge />}
            {!foe && tacticalMode && resonanceCount > 0 && <span className="font-bold text-[var(--special)]">{t('condition.resonance')} ×{resonanceCount}</span>}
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
            {(Object.entries(mon.stages) as [StageKey, number][])
              .filter(([, value]) => value !== 0)
              .map(([key, value]) => {
                const mult = getStageMultiplier(value)
                const pct = Math.round((mult - 1) * 100)
                return (
                  <span
                    key={key}
                    className="hud-stage-chip"
                    data-stage-chip={key}
                    data-stage-dir={value > 0 ? 'up' : 'down'}
                    title={`${statNames[key]}: ${value > 0 ? '+' : ''}${value} kademe (${pct > 0 ? '+' : ''}${pct}%)`}
                  >
                    {STAGE_SHORT[key]} {value > 0 ? `+${value}` : value}
                  </span>
                )
              })}
            {foe && mon.encounterTier && mon.encounterChance !== undefined && (mon.shiny || ['Rare', 'Epic', 'Legendary'].includes(mon.encounterTier)) && (
              <span className="encounter-info" title={`Türün görülme oranı ${chanceLabel(mon.encounterChance)}`}>
                {mon.shiny ? '✦ Shiny' : `${tierLabel[mon.encounterTier]} · ${chanceLabel(mon.encounterChance)}`}
              </span>
            )}
          </HealthBadges>
          {tacticalMode && (
            <span className="shield-count" data-broken={mon.brokenTurns > 0} data-broken-turns={mon.brokenTurns}
              data-side={foe ? 'foe' : 'player'} data-shield={mon.shield} data-shield-max={mon.maxShield}
              data-hp={mon.currentHp} data-hp-max={mon.maxHp}
              data-break-peak={breakPeak}
              aria-label={mon.brokenTurns > 0 ? `${t('condition.broken')} · ${t(mon.brokenTurns === 1 ? 'condition.oneTurn' : 'condition.turns', { turns: mon.brokenTurns })}` : `${t('condition.shield')} ${mon.shield}/${mon.maxShield}`}
              title={t(mon.brokenTurns > 0 ? 'condition.brokenHint' : mon.masterPhase === 1 ? 'condition.secondShield' : 'condition.shieldHint')}>
              {mon.brokenTurns > 0 ? <><ShieldOff size={13} /><span>{t('condition.broken')} ·</span><b className="tabular-nums">{t(mon.brokenTurns === 1 ? 'condition.oneTurn' : 'condition.turns', { turns: mon.brokenTurns })}</b></>
                : <><Shield size={13} /><span>{t('condition.shield')}</span><b className="tabular-nums">{mon.shield}/{mon.maxShield}</b></>}
              <em className="shield-hint">
                {t(mon.brokenTurns > 0 ? 'condition.brokenHint' : mon.masterPhase === 1 ? 'condition.secondShield' : 'condition.shieldHint')}
              </em>
            </span>
          )}
        </div>
      </section>
    )
  }

  return (
    <div className="battle-hud" data-tactical={tacticalMode}>
      {activeCard(playerMon, false)}
      <div className="turn-clock">
        <span data-battle-turn={turn}>{t('battle.turn')} <b>{turn}</b></span>
        {!isRpgBattle && <button
          type="button"
          onClick={onToggleTimer}
          title={timerPaused ? 'Süreyi devam ettir' : 'Süreyi duraklat'}
          className={`relative w-12 h-12 rounded-full border shadow-sm flex items-center justify-center hover:brightness-105 transition-[filter] cursor-pointer ${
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
        </button>}
      </div>
      {activeCard(foeMon, true)}
      {children}
    </div>
  )
}
