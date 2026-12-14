import React from 'react'
import { Crown, HeartPulse, MoonStar, Shield, Sun, Compass, Users, X } from 'lucide-react'
import { TYPE_STYLES } from '../../data/typeChart'
import { chanceLabel, encountersFor, SHINY_ODDS, tierLabel } from '../../data/encounters'
import { trainerRewards } from '../../utils/progression'
import { PHASE_LABEL, type EncounterPeriod } from '../../utils/dayNight'
import { ivQuality, SHINY_MIN_IV, SHINY_PERFECT_COUNT } from '../../utils/pokemonStats'
import { PokemonInstance } from '../../types/battle'
import { MapNpc, WorldRegion } from '../../types/rpg'
import { PokemonSprite } from '../PokemonSprite'

interface PartyPanelContentProps {
  party: PokemonInstance[]
  onHealParty: () => void
  onInspectPokemon: (mon: PokemonInstance) => void
  onSetLeadPokemon: (partyIdx: number) => void
}

export const PartyPanelContent: React.FC<PartyPanelContentProps> = ({
  party,
  onHealParty,
  onInspectPokemon,
  onSetLeadPokemon,
}) => (
  <div className="space-y-2.5">
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-[var(--ink)]">
        <Users size={17} className="text-[var(--accent)]" /> Takımın <span className="text-sm text-[var(--muted)]">{party.length}/4</span>
      </h2>
      <button
        type="button"
        onClick={onHealParty}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--success-soft)] text-[var(--success)] text-xs font-extrabold hover:underline"
      >
        <HeartPulse className="w-3 h-3" /> Kamp Şifası
      </button>
    </div>

    <div className="space-y-2">
      {party.map((mon, idx) => {
        const hpPct = Math.round((mon.currentHp / Math.max(1, mon.maxHp)) * 100)
        const xpPct = mon.level >= 100 ? 100 : mon.nextLevelXp
          ? Math.min(99, Math.floor(((mon.xp || 0) / mon.nextLevelXp) * 100))
          : 0
        const canEvolve = Boolean(mon.evos?.[0] && mon.evoLevel && mon.level >= mon.evoLevel)
        return (
          <div
            key={mon.uid}
            className={`p-2.5 ${
              idx === 0
                ? 'rounded-xl bg-[var(--accent-soft)]'
                : 'border-t border-[var(--rule)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <PokemonSprite
                speciesId={mon.speciesId}
                shiny={mon.shiny}
                name={mon.name}
                dexNumber={mon.dexNumber}
                side="front"
                fainted={mon.fainted}
                className="w-14 h-14 flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-sm text-[var(--ink)] leading-tight line-clamp-2 break-words">{mon.name}</span>
                  <span className="shrink-0 text-xs font-bold text-[var(--muted)]">Lv.{mon.level} · <span className="text-[var(--accent)]">IV %{ivQuality(mon.ivs).percent}</span></span>
                </div>

                <div className="mt-1 h-1.5 rounded-full bg-[var(--rule)] overflow-hidden">
                  <div
                    className={`h-full ${
                      hpPct > 50 ? 'bg-emerald-500' : hpPct > 20 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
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
                  {idx > 0 ? (
                    <button
                      type="button"
                      onClick={() => onSetLeadPokemon(idx)}
                      className="text-xs font-bold text-[var(--accent)] hover:underline"
                    >
                      Lider Yap
                    </button>
                  ) : (
                    <span className="text-xs font-black text-[var(--accent)] uppercase">LİDER</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  </div>
)

interface TrainersPanelContentProps {
  region: WorldRegion
  period: EncounterPeriod
  defeatedNpcIds: string[]
  exploredPercent: number
  onChallengeNpc: (npc: MapNpc) => void
}

export const TrainersPanelContent: React.FC<TrainersPanelContentProps> = ({
  region,
  period,
  defeatedNpcIds,
  exploredPercent,
  onChallengeNpc,
}) => (
  <div className="space-y-4">
    <div>
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-[var(--ink)] mb-3">
        <Compass size={17} className="text-[var(--accent)]" /> Bölge
        <span className="ml-auto text-xs text-[var(--muted)]">{exploredPercent}% keşif</span>
      </h3>
      <div className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">Eğitmenler</div>
      <div className="space-y-2">
        {region.npcs.map((npc) => {
          const defeated = defeatedNpcIds.includes(npc.id)
          const rewards = trainerRewards(npc, defeated)
          const isBoss = npc.role === 'boss'
          return (
            <div
              key={npc.id}
              className={`px-2.5 py-2 ${
                isBoss
                  ? 'rounded-xl bg-[var(--warn-soft)]'
                  : 'border-t border-[var(--rule)] first:border-0'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isBoss && <Crown className="w-3.5 h-3.5 text-[var(--warn)] flex-shrink-0" />}
                    <span className="font-extrabold text-sm text-[var(--ink)] leading-tight line-clamp-2 break-words">{npc.name}</span>
                  </div>
                  <div className="text-xs mt-0.5 font-semibold text-[var(--muted)]">
                    {npc.title} · {npc.teamSpec.length} Pokémon
                  </div>
                </div>
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChallengeNpc(npc)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex-shrink-0 transition-all ${
                      defeated
                        ? 'bg-[var(--success-soft)] text-[var(--success)] hover:underline'
                        : isBoss
                        ? 'bg-[var(--accent)] text-[var(--paper)] hover:underline'
                        : 'bg-[var(--accent-soft)] text-[var(--accent)] hover:underline'
                    }`}
                  >
                    {defeated ? 'Rövanş' : 'Savaş'}
                  </button>
                  <span className="text-xs font-extrabold text-[var(--warn)]">{rewards.rewardGold} G</span>
                </div>
              </div>
              {rewards.rewardBadge && (
                <div className="mt-2 space-y-1 text-xs font-bold text-[var(--warn)]">
                  <span className="flex items-center gap-1"><Shield size={14} /> İlk zafer · {rewards.rewardBadge.name}</span>
                  <span className="block">{rewards.rewardShards} Beceri Parçası · {rewards.rewardCrystals} Evrim Kristali</span>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>

    <div className="border-t border-[var(--rule)] pt-3 space-y-2.5">
      <div className="text-xs font-extrabold uppercase text-[var(--muted)]">Vahşi Türler</div>
      <p className="text-sm leading-relaxed text-[var(--muted)]">{region.subtitle}</p>
      <div className="flex flex-wrap gap-1">
        {region.preferredTypes.map((t) => (
          <span
            key={t}
            className="px-2 py-0.5 rounded-full text-xs font-extrabold"
            style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
          >
            {t}
          </span>
        ))}
      </div>
      <EncounterList region={region} period={period} />
      <div className="border-t border-[var(--rule)] pt-2.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-[var(--muted)]">
          <span>Bölge keşfi</span>
          <span data-explored-percent={exploredPercent}>{exploredPercent}%</span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-[var(--rule)] overflow-hidden">
          <div className="h-full bg-[var(--accent)]" style={{ width: `${exploredPercent}%` }} />
        </div>
        <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
          {exploredPercent >= 100
            ? 'Keşif tamamlandı · +1 Evrim Kristali kazanıldı'
            : 'Tüm yürünebilir karoları gez · tamamlayınca +1 Evrim Kristali'}
        </p>
      </div>
    </div>
  </div>
)

const EncounterList = React.memo(({ region, period }: { region: WorldRegion; period: EncounterPeriod }) => {
  const [open, setOpen] = React.useState(false)
  const [preview, setPreview] = React.useState<EncounterPeriod | null>(null)
  const shown = preview ?? period
  const table = encountersFor(region, shown)
  return (
    <details onToggle={event => {
      setOpen(event.currentTarget.open)
      if (!event.currentTarget.open) setPreview(null)
    }} className="text-xs text-[var(--ink)]">
      <summary className="cursor-pointer font-bold">Görülme oranları · Şu an {PHASE_LABEL[period].toLocaleLowerCase('tr-TR')} · {encountersFor(region, period).length} tür</summary>
      {open && <>
        <div className="flex gap-1 mt-2" role="group" aria-label="Karşılaşma listesi">
          {(['day', 'night'] as const).map(time => {
            const Icon = time === 'day' ? Sun : MoonStar
            return (
              <button key={time} type="button" aria-pressed={time === shown}
                onClick={() => setPreview(time === period ? null : time)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg font-bold ${time !== shown
                  ? 'bg-[var(--soft)] text-[var(--muted)]' : time === 'day' ? 'bg-[var(--warn-soft)] text-[var(--warn)] ring-1 ring-inset ring-[var(--warn)]' : 'bg-[var(--indigo-soft)] text-[var(--indigo)] ring-1 ring-inset ring-[var(--indigo)]'}`}>
                <Icon size={14} /> {PHASE_LABEL[time]} · {encountersFor(region, time).length}
              </button>
            )
          })}
        </div>
        <p className="mt-2 font-bold text-[var(--accent)]" role="status">
          {shown === period ? 'Şu an · ' + PHASE_LABEL[period] : 'Önizleme · ' + PHASE_LABEL[shown] + ' / Şu an · ' + PHASE_LABEL[period]}
        </p>
        <p className="mt-1">Ortak türler her iki vakitte de çıkar. {shown !== period && 'Önizleme oyun saatini değiştirmez.'}</p>
        <p className="my-2">✦ Shiny şansı 1/{SHINY_ODDS}. En az {SHINY_PERFECT_COUNT} stat 31 IV, diğerleri en az {SHINY_MIN_IV} IV.</p>
        <div key={shown} className="max-h-52 overflow-y-auto battle-scroll">
          <table className="w-full text-right tabular-nums">
            <thead className="sticky top-0 bg-[var(--soft)]"><tr><th className="text-left">Pokémon</th><th className="text-left">Vakit</th><th>Normal</th><th>Sunak</th></tr></thead>
            <tbody>{table.map(({ mon, tier, availability, normal, shrine }, i) => (
              <React.Fragment key={mon.speciesId}>
                {table[i - 1]?.tier !== tier && <tr><th colSpan={4} className="text-left pt-2 text-[var(--accent)]">{tierLabel[tier]}</th></tr>}
                <tr>
                  <td className="text-left">{mon.name}</td>
                  <td className={`text-left ${availability === 'both' ? 'text-[var(--muted)]' : availability === 'day' ? 'font-bold text-[var(--warn)]' : 'font-bold text-[var(--indigo)]'}`}>
                    {availability === 'both' ? 'Ortak' : PHASE_LABEL[availability]}
                  </td>
                  <td>{chanceLabel(normal)}</td><td>{chanceLabel(shrine)}</td>
                </tr>
              </React.Fragment>
            ))}</tbody>
          </table>
        </div>
      </>}
    </details>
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
          aria-label="Kapat"
          className="absolute right-3 top-3 w-8 h-8 rounded-xl bg-[var(--soft)] hover:bg-[var(--rule)] flex items-center justify-center text-[var(--ink)]"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}
