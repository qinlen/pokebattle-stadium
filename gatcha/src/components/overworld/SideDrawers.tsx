import { WeightBadge } from '../EventIcon'
import { useEventRates } from '../../services/useLiveBulletin'
import { useI18n } from '../../i18n'
import { MoveText } from '../MoveIcon'
import { RegionBadge } from '../AdventureArt'
import { ItemIcon } from '../ItemIcon'
import type { StoryLog } from '../../data/fieldStories'
import React from 'react'
import { statusNames } from '../../utils/moveRules'
import {
  Crown, MoonStar, Sun, Users, X, ArrowUp, ArrowDown, Warehouse,
  Swords, Sparkles, Gift, Lock, CheckCircle2,
} from 'lucide-react'
import { TYPE_STYLES, typeNames } from '../../data/typeChart'
import { chanceLabel, encountersFor, SHINY_ODDS, SHRINE_SHINY_ODDS, tierLabel } from '../../data/encounters'
import { trainerRewards, individualRepairCost, softLevelCapForBadges } from '../../utils/progression'
import { bossChallengeGate } from '../../data/worldMaps'
import { MASTERY_RULES, masteryTitle, type MasteryRecord } from '../../utils/mastery'
import { PHASE_LABEL, type EncounterPeriod } from '../../utils/dayNight'
import { RarityBadge } from '../RarityBadge'
import { ivQuality, SHINY_MIN_IV, SHINY_PERFECT_COUNT } from '../../utils/pokemonStats'
import { PokemonInstance } from '../../types/battle'
import { MapNpc, WorldRegion } from '../../types/rpg'
import {
  GOLD_DROP_AMOUNT,
  GOLD_DROP_LABEL,
  dropLevelGapMultiplier,
  dropRegionUnlockHint,
  formatDropPercent,
  getBattleDropTable,
  isGoldDrop,
  type BattleDropContext,
  type WildDrop,
} from '../../utils/battleReceipt'
import { itemDisplayName } from '../../utils/summonShards'
import { TEAM_PRESET_LIMIT, type TeamPreset } from '../../utils/teamPresets'
import { PokemonSprite } from '../PokemonSprite'
import './RegionPanel.css'

const conditionOf = (mon: PokemonInstance) => !mon.currentHp || mon.fainted ? 'Baygın'
  : mon.status && mon.status !== 'none' ? statusNames[mon.status] : ''

export function PartySlot({ mon, active, onInspect }: {
  mon: PokemonInstance; active: boolean; onInspect: (mon: PokemonInstance) => void
}) {
  const condition = conditionOf(mon)
  const canEvolve = Boolean(mon.evos?.[0] && mon.evoLevel && mon.level >= mon.evoLevel)
  const hp = mon.currentHp / Math.max(1, mon.maxHp)
  const info = [mon.name, active && 'Aktif', condition, canEvolve && 'Evrime hazır', 'Lv.' + mon.level, mon.currentHp + '/' + mon.maxHp + ' HP'].filter(Boolean).join(' · ')
  return <button type="button" className="field-member" data-active={active} data-fainted={!hp}
    data-evo-ready={canEvolve ? 'true' : undefined}
    aria-label={info + ' · İncele'} title={info} onClick={() => onInspect(mon)}>
    <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} dexNumber={mon.dexNumber}
      side="front" fainted={!hp} className="field-portrait" />
    <span><strong>{mon.shiny && '★ '}{mon.name}</strong><small>{mon.level}</small></span>
    <i><b style={{ width: 100 * hp + '%', background: hp > .5 ? 'var(--mint)' : hp > .2 ? 'var(--gold)' : 'var(--coral)' }} /></i>
    {condition ? <em>{condition}</em> : canEvolve ? <em className="field-evo-badge">★ Evrim</em> : null}
  </button>
}

interface PartyPanelContentProps {
  active?: string
  onStorage: () => void
  gold: number
  onRepair?: (uid: string) => void
  repairDiscount?: number
  party: PokemonInstance[]
  teamPresets?: TeamPreset[]
  presetLimit?: number
  onSavePreset?: (name: string) => void
  onApplyPreset?: (presetId: string) => void
  onDeletePreset?: (presetId: string) => void
  onInspectPokemon: (mon: PokemonInstance) => void
  onSetLeadPokemon: (partyIdx: number, destination?: number) => void
}

export const PartyPanelContent: React.FC<PartyPanelContentProps> = ({
  party, gold, onRepair, repairDiscount = 0, active, onStorage,
  teamPresets = [], presetLimit = TEAM_PRESET_LIMIT, onSavePreset, onApplyPreset, onDeletePreset,
  onInspectPokemon,
  onSetLeadPokemon,
}) => {
  const [presetName, setPresetName] = React.useState('')
  return (
  <div className="party-order space-y-2.5">
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-[var(--ink)]">
        <Users size={17} className="text-[var(--accent)]" /> Takımın <span className="text-sm text-[var(--muted)]">{party.length}/4</span>
      </h2>
    </div>

    <div className="space-y-2">
      {party.map((mon, idx) => {
        const hpPct = Math.round((mon.currentHp / Math.max(1, mon.maxHp)) * 100)
        const xpPct = mon.level >= 100 ? 100 : mon.nextLevelXp
          ? Math.min(99, Math.floor(((mon.xp || 0) / mon.nextLevelXp) * 100))
          : 0
        const basePrice = individualRepairCost(mon)
        const price = basePrice > 0 && repairDiscount > 0 ? Math.max(1, Math.round(basePrice * (1 - repairDiscount))) : basePrice
        const canEvolve = Boolean(mon.evos?.[0] && mon.evoLevel && mon.level >= mon.evoLevel)
        return (
          <div
            key={mon.uid}
            className={`p-2.5 ${
              mon.uid === active
                ? 'rounded-xl bg-[var(--accent-soft)]'
                : 'border-t border-[var(--rule)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="party-position">
                <PokemonSprite
                speciesId={mon.speciesId}
                shiny={mon.shiny}
                name={mon.name}
                dexNumber={mon.dexNumber}
                side="front"
                fainted={mon.fainted}
                className="w-14 h-14 flex-shrink-0"
                />
                {party.length > 1 && <div>
                  <button type="button" aria-label={mon.name + ' yukarı'} disabled={!idx} onClick={() => onSetLeadPokemon(idx, idx - 1)}><ArrowUp size={17}/></button>
                  <button type="button" aria-label={mon.name + ' aşağı'} disabled={idx === party.length - 1} onClick={() => onSetLeadPokemon(idx, idx + 1)}><ArrowDown size={17}/></button>
                </div>}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-sm text-[var(--ink)] leading-tight line-clamp-2 break-words">{mon.name}</span>
                  <span className="shrink-0 text-xs font-bold text-[var(--muted)]">Lv.{mon.level} · <span className="text-[var(--accent)]">IV %{ivQuality(mon.ivs).percent}</span></span>
                </div>

                <div className="party-health">
                  <b>{mon.currentHp}/{mon.maxHp} HP</b>
                  {conditionOf(mon) && <strong>{conditionOf(mon)}</strong>}
                  <RarityBadge mon={mon} />
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-[var(--rule)] overflow-hidden">
                  <div
                    className={`h-full ${
                      hpPct > 50 ? 'bg-emerald-500' : hpPct > 20 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="mt-1 flex gap-1" role="img" aria-label={`Kalkan ${mon.shield}/${mon.maxShield}`}>
                  {Array.from({ length: mon.maxShield }, (_, i) => (
                    <span key={i} className={`h-1 flex-1 rounded-full ${i < mon.shield ? 'bg-sky-400' : 'bg-[var(--rule)]'}`} />
                  ))}
                </div>
                <div
                  className="mt-1 h-1 rounded-full bg-[var(--rule)] overflow-hidden"
                  title={mon.level >= 100 ? 'MAKS.' : `EXP ${mon.xp ?? 0} / ${mon.nextLevelXp}`}
                >
                  <div className="h-full bg-[var(--info)]" style={{ width: `${xpPct}%` }} />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onInspectPokemon(mon)}
                    className={`text-xs font-extrabold px-2 py-1 rounded-lg hover:underline ${
                      canEvolve
                        ? 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        : 'bg-[var(--elev-1)] text-[var(--ink)]'
                    }`}
                  >
                    {canEvolve ? 'Evrime Hazır! ★' : 'İncele / Beceri'}
                  </button>
                  {onRepair && price > 0 && (
                    <button type="button" data-repair-uid={mon.uid} disabled={gold < price}
                      className="rounded-lg bg-[var(--elev-1)] px-2 py-1 text-xs font-bold text-[var(--accent)] disabled:opacity-60"
                      onClick={() => onRepair(mon.uid)}>
                      Kalkanı onar · {price} altın
                    </button>
                  )}
                  {mon.uid !== active && mon.currentHp > 0 && !mon.fainted ? (
                    <button
                      type="button"
                      onClick={() => onSetLeadPokemon(idx)}
                      className="text-xs font-bold text-[var(--accent)] hover:underline"
                    >
                      Lider Yap
                    </button>
                  ) : mon.uid === active && (
                    <span className="text-xs font-black text-[var(--accent)] uppercase">Aktif</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
    <button type="button" className="party-storage" onClick={onStorage} title="Yedek Pokémon deposu">
      <Warehouse size={17} /> PC Kutusu <small className="opacity-75 font-semibold">· Yedek depo</small>
    </button>
    {onSavePreset && onApplyPreset && onDeletePreset && (
      <section className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] p-2.5 space-y-2" data-team-presets>
        <div className="flex items-center justify-between text-xs font-extrabold text-[var(--ink)]">
          <span>Takım Reçeteleri</span>
          <span className="text-[var(--muted)]">{teamPresets.length}/{presetLimit}</span>
        </div>
        {teamPresets.length > 0 && (
          <div className="space-y-1.5">
            {teamPresets.map((preset) => (
              <div key={preset.id} data-preset-row={preset.id} className="flex items-center gap-1.5 rounded-lg bg-[var(--paper)] border border-[var(--rule)] px-2 py-1">
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-xs text-[var(--ink)]">{preset.name}</strong>
                  <span className="text-[10px] text-[var(--muted)]">{preset.uids.length} Pokémon</span>
                </div>
                <button
                  type="button"
                  data-preset-apply={preset.id}
                  onClick={() => onApplyPreset(preset.id)}
                  className="rounded-md bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-extrabold text-[var(--accent)] hover:underline"
                >
                  Uygula
                </button>
                <button
                  type="button"
                  data-preset-delete={preset.id}
                  aria-label={`${preset.name} reçetesini sil`}
                  onClick={() => onDeletePreset(preset.id)}
                  className="rounded-md px-1.5 py-1 text-[11px] font-bold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                >
                  Sil
                </button>
              </div>
            ))}
          </div>
        )}
        {teamPresets.length < presetLimit && (
          <form
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              const trimmed = presetName.trim()
              if (!trimmed) return
              onSavePreset(trimmed)
              setPresetName('')
            }}
          >
            <input
              type="text"
              maxLength={28}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Reçete adı (ör. Salon)"
              aria-label="Takım reçetesi adı"
              data-preset-input
              className="min-w-0 flex-1 rounded-lg border border-[var(--rule)] bg-[var(--paper)] px-2 py-1 text-xs font-semibold text-[var(--ink)]"
            />
            <button
              type="submit"
              disabled={!presetName.trim()}
              data-preset-save
              className="shrink-0 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-extrabold text-[var(--paper)] disabled:opacity-45"
            >
              Kaydet
            </button>
          </form>
        )}
      </section>
    )}
  </div>
  )
}

interface TrainersPanelContentProps {
  stories: StoryLog
  party: PokemonInstance[]
  rematchHints: Record<string, string>
  region: WorldRegion
  period: EncounterPeriod
  defeatedNpcIds: string[]
  badges?: string[]
  exploredPercent: number
  mastery?: MasteryRecord
  onChallengeNpc: (npc: MapNpc) => void
}

type RegionPanelTab = 'trainers' | 'wild' | 'drops'

const DROP_MODES: readonly { ctx: BattleDropContext; short: string; label: string }[] = [
  { ctx: 'wild', short: 'Vahşi', label: 'Vahşi zafer / yakalama' },
  { ctx: 'shrine', short: 'Sunak', label: 'Sunak vahşi' },
  { ctx: 'npc', short: 'Eğitmen', label: 'Eğitmen savaşı' },
  { ctx: 'boss', short: 'Salon Lideri', label: 'Salon lideri' },
]

const REGION_2_UNLOCKS: readonly WildDrop[] = ['greatball', 'superPotion', 'revive', 'xpCandyM', 'goldM']
const REGION_3_UNLOCKS: readonly WildDrop[] = ['ultraball', 'hyperPotion', 'xpCandyL', 'summonOrb', 'goldL']

const npcLevelRange = (npc: MapNpc) => {
  const levels = npc.teamSpec.map(m => m.level)
  return { min: Math.min(...levels), max: Math.max(...levels) }
}

const dropItemTitle = (item: WildDrop) =>
  isGoldDrop(item) ? GOLD_DROP_LABEL[item] : itemDisplayName(item)

export const TrainersPanelContent: React.FC<TrainersPanelContentProps> = ({
  region, party, rematchHints, stories,
  period,
  defeatedNpcIds,
  badges = [],
  exploredPercent,
  mastery,
  onChallengeNpc,
}) => {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = React.useState<RegionPanelTab>('trainers')
  const lead = party.find(m => !m.fainted && m.currentHp > 0) ?? party[0]
  const maxWildLv = region.levelRange[1]
  const leadMult = lead ? dropLevelGapMultiplier(lead.level, maxWildLv) : 1
  const defeatedCount = region.npcs.filter(n => defeatedNpcIds.includes(n.id)).length
  const currentWildCount = encountersFor(region, period).length
  const exploredComplete = exploredPercent >= 100

  return (
    <div className="region-panel">
      <header className="region-hero">
        <div className="region-hero-top">
          <div className="region-hero-badge">
            <RegionBadge id={region.badgeId} name={region.badgeName} />
          </div>
          <div className="region-hero-info">
            <h3 className="region-hero-title">{region.name}</h3>
            <div className="region-hero-meta">
              <span className="region-chip region-chip-accent">Bölge {region.order}/6</span>
              <span className="region-chip">Vahşi Lv.{region.levelRange[0]}–{region.levelRange[1]}</span>
              <span className="region-chip" data-region-level-cap={softLevelCapForBadges(badges.length)}>
                Eşik Lv.{softLevelCapForBadges(badges.length)}
              </span>
            </div>
          </div>
        </div>
        <div className="region-exploration">
          <div className="region-exploration-row">
            <span>{t('map.regionExplore')} · <b data-explored-percent={exploredPercent}>{exploredPercent}%</b></span>
            <span className={`region-exploration-reward ${exploredComplete ? 'is-complete' : ''}`}>
              <ItemIcon item="evoCrystal" />
              {exploredComplete ? 'Tamamlandı (+1 Kristal)' : 'Tamamlayınca +1 Kristal'}
            </span>
          </div>
          <div className="region-exploration-bar">
            <i style={{ width: `${Math.min(100, Math.max(0, exploredPercent))}%` }} />
          </div>
        </div>
      </header>

      <div className="region-tabs" role="tablist" aria-label="Bölge paneli sekmeleri">
        <button
          type="button"
          role="tab"
          data-region-tab="trainers"
          aria-selected={activeTab === 'trainers'}
          onClick={() => setActiveTab('trainers')}
          className="region-tab"
        >
          <span className="region-tab-top"><Swords size={13} /> {t('map.tabTrainers')}</span>
          <span className="region-tab-pill">{defeatedCount}/{region.npcs.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          data-region-tab="wild"
          aria-selected={activeTab === 'wild'}
          onClick={() => setActiveTab('wild')}
          className="region-tab"
        >
          <span className="region-tab-top"><Sparkles size={13} /> {t('map.tabWild')}</span>
          <span className="region-tab-pill">{currentWildCount}</span>
        </button>
        <button
          type="button"
          role="tab"
          data-region-tab="drops"
          aria-selected={activeTab === 'drops'}
          onClick={() => setActiveTab('drops')}
          className="region-tab"
        >
          <span className="region-tab-top"><Gift size={13} /> {t('map.tabDrops')}</span>
          <span className={`region-tab-pill ${leadMult < 1 ? 'is-warn' : ''}`}>
            {leadMult < 1 ? `%${Math.round(leadMult * 100)}` : `Bölge ${region.order}`}
          </span>
        </button>
      </div>

      {activeTab === 'trainers' && (
        <RegionTrainersTab
          region={region}
          party={party}
          rematchHints={rematchHints}
          stories={stories}
          defeatedNpcIds={defeatedNpcIds}
          badges={badges}
          mastery={mastery}
          onChallengeNpc={onChallengeNpc}
        />
      )}

      {activeTab === 'wild' && (
        <RegionWildTab region={region} period={period} />
      )}

      {activeTab === 'drops' && (
        <RegionLootTab
          region={region}
          lead={lead}
          leadMult={leadMult}
        />
      )}
    </div>
  )
}

const RegionTrainersTab: React.FC<{
  region: WorldRegion
  party: PokemonInstance[]
  rematchHints: Record<string, string>
  stories: StoryLog
  defeatedNpcIds: string[]
  badges: string[]
  mastery?: MasteryRecord
  onChallengeNpc: (npc: MapNpc) => void
}> = ({ region, party, rematchHints, stories, defeatedNpcIds, badges, mastery, onChallengeNpc }) => {
  const { gold } = useEventRates()
  const boss = region.npcs.find(npc => npc.role === 'boss')
  const bossGate = bossChallengeGate(region, defeatedNpcIds, badges)
  const normals = region.npcs.filter(npc => npc.role !== 'boss')
  const normalsDefeated = normals.filter(npc => defeatedNpcIds.includes(npc.id)).length
  const alive = party.filter(m => !m.fainted && m.currentHp > 0)
  const maxAliveLv = alive.length ? Math.max(...alive.map(m => m.level)) : 0

  return (
    <div className="region-section-body" role="tabpanel" aria-label="Eğitmenler">
      {boss && (() => {
        const defeated = defeatedNpcIds.includes(boss.id)
        const rewards = trainerRewards(boss, defeated)
        const { min: minBossLv, max: maxBossLv } = npcLevelRange(boss)
        const underPrepared = !defeated && (maxAliveLv < minBossLv - 1 || alive.length < 2)
        const warnings = party
          .filter(m => !m.fainted)
          .map(m => {
            const items = [
              m.brokenTurns > 0 && 'Kalkan kırık',
              m.moves.every(move => !move.pp) ? 'PP bitti' : m.moves.some(move => move.pp <= 1) && 'PP az',
            ].filter(Boolean)
            return items.length ? `${m.name} · ${items.join(' · ')}` : null
          })
          .filter((v): v is string => Boolean(v))

        return (
          <section className={`region-boss-card ${defeated ? 'is-defeated' : ''}`}>
            <div className="region-boss-kicker">
              <Crown size={13} />
              <span>Salon Lideri</span>
              <span>· Lv.{minBossLv}–{maxBossLv}</span>
              <span>· {boss.teamSpec.length} Pokémon</span>
              {defeated && (
                <span className="region-defeated-tag">
                  <CheckCircle2 size={11} /> Yenildi
                </span>
              )}
            </div>

            <div className="region-npc-main">
              <div className="region-npc-info">
                <div className="region-npc-name">{boss.name}</div>
                <div className="region-npc-sub">{boss.title}</div>
              </div>
              <div className="region-npc-actions">
                <button
                  type="button"
                  onClick={() => onChallengeNpc(bossGate.unlocked || !bossGate.remainingNpcs[0] ? boss : bossGate.remainingNpcs[0])}
                  className={`region-go-btn ${defeated ? 'is-defeated' : bossGate.unlocked ? 'is-boss' : ''}`}
                >
                  {bossGate.unlocked ? 'Yanına git' : 'Eğitmene git'}
                </button>
                <span className="region-gold-tag">
                  <ItemIcon item="gold" /> {rewards.rewardGold * gold} G
                </span>
              </div>
            </div>

            {!bossGate.unlocked && (
              <p data-boss-gate-locked className="region-prep-pill is-warn">
                <Lock size={12} /> {bossGate.reason}
              </p>
            )}

            {stories[boss.id] && (
              <p className="region-story-hint">
                {stories[boss.id] === 'done' ? 'Hikâye tamamlandı' : stories[boss.id] === 'found' ? 'İpucunu anlat' : 'İpucunu araştır'}
              </p>
            )}

            <div data-boss-prep className="region-boss-prep">
              {underPrepared ? (
                <p data-boss-advice className="region-prep-pill is-warn">
                  Önerilen: Lv.{minBossLv}+ ve en az 2 Pokémon · Takım {alive.length}/{party.length} hazır
                </p>
              ) : !defeated ? (
                <p className="region-prep-pill is-ready">
                  <CheckCircle2 size={13} /> Takımın hazır ({alive.length}/{party.length})
                </p>
              ) : null}
              {warnings.map(line => (
                <p key={line} className="region-prep-pill is-warn">{line}</p>
              ))}
              {!defeated && rematchHints[boss.id] && (
                <p className="region-npc-sub">Son yenilgi · <MoveText text={rematchHints[boss.id]} /></p>
              )}
            </div>

            {rewards.rewardBadge && (
              <div className="region-boss-rewards">
                <span className="region-reward-chip is-badge">
                  <RegionBadge id={rewards.rewardBadge.id} name={rewards.rewardBadge.name} />
                  {rewards.rewardBadge.name}
                </span>
                <span className="region-reward-chip">
                  <ItemIcon item="skillShard" /> {rewards.rewardShards} Parça
                </span>
                <span className="region-reward-chip">
                  <ItemIcon item="evoCrystal" /> {rewards.rewardCrystals} Kristal
                </span>
                {rewards.rewardMasterball > 0 && (
                  <span className="region-reward-chip">
                    <ItemIcon item="masterball" /> {rewards.rewardMasterball} Master Ball
                  </span>
                )}
              </div>
            )}

            {defeated && (() => {
              const earned = mastery?.[region.id] ?? []
              const title = masteryTitle(region.name, earned.length)
              return (
                <div data-mastery-panel className="region-mastery-box">
                  <div className="font-extrabold text-[var(--ink)] mb-1">
                    Ustalık sınavları{title ? ` · ${title}` : ''}
                  </div>
                  {MASTERY_RULES.map(rule => {
                    const done = earned.includes(rule.id)
                    return (
                      <p key={rule.id} data-mastery-rule={rule.id} data-mastery-done={done}
                        className={done ? 'text-[var(--success)] font-bold' : ''}>
                        {done ? '★' : '☆'} <b>{rule.label}</b> — {rule.description}
                      </p>
                    )
                  })}
                  <p className="mt-1 opacity-80">Lidere tekrar meydan okuyarak sınavı tamamla.</p>
                </div>
              )
            })()}
          </section>
        )
      })()}

      {normals.length > 0 && (
        <div>
          <div className="region-section-head">
            <span>Bölge Eğitmenleri</span>
            <span>{normalsDefeated}/{normals.length} yenildi</span>
          </div>
          <div className="region-trainer-list mt-1.5">
            {normals.map(npc => {
              const defeated = defeatedNpcIds.includes(npc.id)
              const rewards = trainerRewards(npc, defeated)
              const { min, max } = npcLevelRange(npc)
              return (
                <div key={npc.id} className={`region-trainer-card ${defeated ? 'is-defeated' : ''}`}>
                  <div className="region-npc-main">
                    <div className="region-npc-info">
                      <div className="region-npc-name-row">
                        <span className="region-npc-name">{npc.name}</span>
                        {defeated && (
                          <span className="region-defeated-tag">
                            <CheckCircle2 size={10} /> Yenildi
                          </span>
                        )}
                      </div>
                      <div className="region-npc-sub">
                        {npc.title} · Lv.{min === max ? min : `${min}–${max}`} · {npc.teamSpec.length} Pokémon
                      </div>
                    </div>
                    <div className="region-npc-actions">
                      <button
                        type="button"
                        onClick={() => onChallengeNpc(npc)}
                        className={`region-go-btn ${defeated ? 'is-defeated' : ''}`}
                      >
                        Yanına git
                      </button>
                      <span className="region-gold-tag">
                        <ItemIcon item="gold" /> {rewards.rewardGold * gold} G
                      </span>
                    </div>
                  </div>
                  {stories[npc.id] && (
                    <p className="region-story-hint">
                      {stories[npc.id] === 'done' ? 'Hikâye tamamlandı' : stories[npc.id] === 'found' ? 'İpucunu anlat' : 'İpucunu araştır'}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

const RegionWildTab = React.memo(({ region, period }: { region: WorldRegion; period: EncounterPeriod }) => {
  const { shiny, wildBoosts } = useEventRates()
  const [preview, setPreview] = React.useState<EncounterPeriod | null>(null)
  const shown = preview ?? period
  const table = encountersFor(region, shown, wildBoosts)
  return (
    <div className="region-section-body" role="tabpanel" aria-label="Vahşi Türler">
      <div className="region-wild-intro">
        <p className="region-wild-desc">{region.subtitle}</p>
        <div className="region-type-row">
          {region.preferredTypes.map((t) => (
            <span
              key={t}
              className="region-type-pill"
              style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
            >
              {typeNames[t]}
            </span>
          ))}
        </div>
      </div>

      <div className="region-period-switch" role="group" aria-label="Karşılaşma listesi">
        {(['day', 'night'] as const).map(time => {
          const Icon = time === 'day' ? Sun : MoonStar
          return (
            <button
              key={time}
              type="button"
              aria-pressed={time === shown}
              onClick={() => setPreview(time === period ? null : time)}
              className={`region-period-btn ${time === 'day' ? 'is-day' : 'is-night'}`}
            >
              <Icon size={14} /> {PHASE_LABEL[time]} · {encountersFor(region, time).length}
            </button>
          )
        })}
      </div>

      <div className="region-shiny-banner">
        <ItemIcon item="shiny" />
        <span>
          <b>Shiny</b> 1/{SHINY_ODDS / shiny} (sunakta 1/{SHRINE_SHINY_ODDS / shiny}) · En az {SHINY_PERFECT_COUNT} stat 31 IV, diğerleri {SHINY_MIN_IV}+
          {shown !== period ? ` · Önizleme (${PHASE_LABEL[shown]})` : ''}
        </span>
      </div>

      <div key={shown} className="region-encounter-scroll battle-scroll">
        <table className="region-encounter-table">
          <thead>
            <tr>
              <th>Pokémon</th>
              <th>Vakit</th>
              <th>Normal</th>
              <th>Sunak</th>
            </tr>
          </thead>
          <tbody>
            {table.map(({ mon, tier, availability, normal, shrine }, i) => {
              const tierBoost = wildBoosts['rarity:' + tier] ?? 1
              const speciesBoost = wildBoosts['species:' + mon.speciesId] ?? 1
              const rowBoost = speciesBoost > tierBoost ? speciesBoost : 1
              return (
              <React.Fragment key={mon.speciesId}>
                {table[i - 1]?.tier !== tier && (
                  <tr className="region-encounter-tier">
                    <th colSpan={4}>
                      <span className="inline-flex items-center gap-2">
                        {tierLabel[tier]}
                        {tierBoost > 1 && <WeightBadge wild factor={tierBoost} />}
                      </span>
                    </th>
                  </tr>
                )}
                <tr>
                  <td>
                    <div className="region-encounter-mon">
                      <PokemonSprite
                        speciesId={mon.speciesId}
                        name={mon.name}
                        dexNumber={mon.dexNumber}
                        side="front"
                        className="region-encounter-sprite"
                      />
                      <span>{mon.name}</span>
                    </div>
                  </td>
                  <td style={{ textAlign: 'left' }}>
                    <span className={`region-time-badge ${availability === 'day' ? 'is-day' : availability === 'night' ? 'is-night' : ''}`}>
                      {availability === 'both' ? 'Ortak' : PHASE_LABEL[availability]}
                    </span>
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5">
                      {chanceLabel(normal)}
                      {rowBoost > 1 && <WeightBadge wild factor={rowBoost} />}
                    </span>
                  </td>
                  <td>{chanceLabel(shrine)}</td>
                </tr>
              </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
})

const RegionLootTab = React.memo(({ region, lead, leadMult }: {
  region: WorldRegion
  lead?: PokemonInstance
  leadMult: number
}) => {
  const { gold } = useEventRates()
  const [dropMode, setDropMode] = React.useState<BattleDropContext>('wild')
  const maxWildLv = region.levelRange[1]
  const activeMeta = DROP_MODES.find(m => m.ctx === dropMode) ?? DROP_MODES[0]
  const rows = getBattleDropTable(dropMode, { regionOrder: region.order })
  const total = rows.reduce((sum, entry) => sum + entry.chance, 0)
  const maxChance = rows.reduce((max, entry) => Math.max(max, entry.chance), 0.01)

  return (
    <div data-drop-rates className="region-section-body" role="tabpanel" aria-label="Ganimet">
      <div className="region-loot-status">
        <div className="region-loot-tier-row">
          <span className="region-tier-badge">Bölge {region.order}/6</span>
          <span data-drop-tier-note>{dropRegionUnlockHint(region.order)} Rövanşlarda oran %35’e düşer; Seviye Şekeri ve Özel Küre düşmez.</span>
        </div>

        {lead && leadMult < 1 ? (
          <div data-drop-level-penalty className="region-level-banner is-penalty">
            <span className="region-level-mult">%{Math.round(leadMult * 100)}</span>
            <span>
              {lead.name} (Lv.{lead.level}) bu bölge (Lv.{region.levelRange[0]}–{maxWildLv}) için yüksek seviye · ganimet şansı %{Math.round(leadMult * 100)}
            </span>
          </div>
        ) : (
          <div className="region-level-banner is-ok">
            <span className="region-level-mult">%100</span>
            <span>Bölge seviyesine uygun · 4+ seviye farkta genel oran kademeli düşer (min. %10).</span>
          </div>
        )}
      </div>

      <div className="region-loot-modes" role="group" aria-label="Savaş türüne göre ganimet">
        {DROP_MODES.map(({ ctx, short }) => {
          const modeRows = getBattleDropTable(ctx, { regionOrder: region.order })
          const modeTotal = modeRows.reduce((sum, entry) => sum + entry.chance, 0)
          return (
            <button
              key={ctx}
              type="button"
              data-drop-mode={ctx}
              aria-pressed={dropMode === ctx}
              onClick={() => setDropMode(ctx)}
              className="region-loot-mode"
            >
              <span>{short}</span>
              <span className="region-loot-mode-total">{formatDropPercent(modeTotal)}</span>
            </button>
          )
        })}
      </div>

      <section data-drop-rate={dropMode} className="region-loot-card">
        <div className="region-loot-card-head">
          <span className="region-loot-card-title">{activeMeta.label}</span>
          <span className="region-loot-card-sum">
            Toplam {formatDropPercent(total)}
            {leadMult < 1 && <small>Liderle ~{formatDropPercent(total * leadMult)}</small>}
          </span>
        </div>
        <div className="region-loot-list">
          {rows.map(({ item, chance }) => {
            const barWidth = Math.max(6, Math.round((chance / maxChance) * 100))
            return (
              <div key={item} className="region-loot-row">
                <div className="region-loot-icon">
                  <ItemIcon item={isGoldDrop(item) ? 'gold' : item} />
                </div>
                <span className="region-loot-name">
                  {dropItemTitle(item)}
                  {isGoldDrop(item) && <small>+{GOLD_DROP_AMOUNT[item] * gold} G</small>}
                </span>
                <span className="region-loot-chance">{formatDropPercent(chance)}</span>
                <div className="region-loot-bar">
                  <i style={{ width: `${barWidth}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {region.order < 3 && (
        <div className="region-locked-box">
          <div className="region-locked-title">
            <Lock size={12} /> Sonraki bölgelerde açılır
          </div>
          {region.order === 1 && (
            <div className="region-locked-group">
              <span className="region-locked-label">Bölge 2</span>
              <div className="region-locked-chips">
                {REGION_2_UNLOCKS.map(item => (
                  <span key={item} className="region-locked-chip">
                    <ItemIcon item={isGoldDrop(item) ? 'gold' : item} />
                    {dropItemTitle(item)}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="region-locked-group">
            <span className="region-locked-label">Bölge 3</span>
            <div className="region-locked-chips">
              {REGION_3_UNLOCKS.map(item => (
                <span key={item} className="region-locked-chip">
                  <ItemIcon item={isGoldDrop(item) ? 'gold' : item} />
                  {dropItemTitle(item)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
})

export const SlideOverDrawer: React.FC<{
  open: boolean
  side: 'left' | 'right'
  title: string
  onClose: () => void
  children: React.ReactNode
}> = ({ open, side, title, onClose, children }) => {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-xs flex"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`world-drawer relative h-full w-[352px] max-w-[94vw] bg-[var(--paper)] text-[var(--ink)] border-[var(--rule)] shadow-[var(--shadow-2)] p-4 overflow-y-auto ${
          side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          data-back aria-label="Kapat"
          className="absolute right-4 top-4 z-10 w-8 h-8 rounded-xl bg-[var(--soft)] hover:bg-[var(--rule)] flex items-center justify-center text-[var(--ink)]"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}
