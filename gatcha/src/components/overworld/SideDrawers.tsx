import React, { useEffect } from 'react'
import { Crown, HeartPulse, Shield, Swords, Users, X } from 'lucide-react'
import { TYPE_STYLES } from '../../data/typeChart'
import { chanceLabel, encountersFor, SHINY_ODDS, tierLabel } from '../../data/encounters'
import { trainerGold } from '../../utils/progression'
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
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800">
        <Users size={17} className="text-teal-600" /> Takımın <span className="text-ui-bases text-slate-500">{party.length}/4</span>
      </h2>
      <button
        type="button"
        onClick={onHealParty}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 text-[11px] font-extrabold hover:bg-emerald-500/25 transition-colors"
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
            className={`rounded-2xl p-2.5 border transition-all ${
              idx === 0
                ? 'bg-teal-50/75 border-teal-400/80 shadow-xs'
                : 'bg-slate-50 border-slate-200'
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
                  <span className="font-extrabold text-sm text-slate-900 truncate">{mon.name}</span>
                  <span className="shrink-0 text-[11px] font-bold text-slate-500">Lv.{mon.level} · <span className="text-teal-700">IV %{ivQuality(mon.ivs).percent}</span></span>
                </div>

                <div className="mt-1 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className={`h-full ${
                      hpPct > 50 ? 'bg-emerald-500' : hpPct > 20 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div
                  className="mt-1 h-1 rounded-full bg-slate-200/60 overflow-hidden"
                  title={mon.level >= 100 ? 'MAKS.' : `EXP ${mon.xp ?? 0} / ${mon.nextLevelXp}`}
                >
                  <div className="h-full bg-sky-400" style={{ width: `${xpPct}%` }} />
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onInspectPokemon(mon)}
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg transition-colors ${
                      canEvolve
                        ? 'bg-amber-400 text-amber-950 animate-pulse'
                        : 'bg-white/85 border border-slate-200/80 text-slate-700 hover:bg-teal-50'
                    }`}
                  >
                    {canEvolve ? 'Evrime Hazır! ★' : 'İncele / Beceri'}
                  </button>
                  {idx > 0 ? (
                    <button
                      type="button"
                      onClick={() => onSetLeadPokemon(idx)}
                      className="text-[10px] font-bold text-teal-700 hover:underline"
                    >
                      Lider Yap
                    </button>
                  ) : (
                    <span className="text-[9px] font-black text-teal-700 uppercase">LİDER</span>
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
  defeatedNpcIds: string[]
  exploredPercent: number
  onChallengeNpc: (npc: MapNpc) => void
}

export const TrainersPanelContent: React.FC<TrainersPanelContentProps> = ({
  region,
  defeatedNpcIds,
  exploredPercent,
  onChallengeNpc,
}) => (
  <div className="space-y-4">
    <div>
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800 mb-3">
        <Swords size={17} className="text-teal-600" /> Bölge Eğitmenleri
      </h3>
      <div className="space-y-2">
        {region.npcs.map((npc) => {
          const defeated = defeatedNpcIds.includes(npc.id)
          const isBoss = npc.role === 'boss'
          return (
            <div
              key={npc.id}
              className={`rounded-2xl p-2.5 border transition-all ${
                isBoss
                  ? 'bg-gradient-to-r from-amber-50/90 to-orange-50/75 border-amber-300/90'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isBoss && <Crown className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />}
                    <span className="font-extrabold text-ui-sm text-slate-900 truncate">{npc.name}</span>
                  </div>
                  <div className="text-[11px] mt-0.5 font-semibold text-slate-500">
                    {npc.title} · {npc.teamSpec.length} Pokémon
                  </div>
                </div>
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChallengeNpc(npc)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold flex-shrink-0 transition-all ${
                      defeated
                        ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                        : isBoss
                        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                        : 'bg-[#1D243B] hover:bg-slate-800 text-white'
                    }`}
                  >
                    {defeated ? 'Rövanş' : 'Savaş'}
                  </button>
                  <span className="text-[10px] font-extrabold text-amber-700">{trainerGold(npc.rewardGold, defeated)} G</span>
                </div>
              </div>
              {npc.rewardBadge && !defeated && (
                <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                  <Shield className="w-3 h-3" /> Ödül: {npc.rewardBadge.name}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>

    <div className="border-t border-slate-200 pt-3 space-y-2.5">
      <div className="text-[11px] font-extrabold uppercase text-slate-500">Vahşi Türler</div>
      <p className="text-ui-bases leading-relaxed text-slate-600">{region.subtitle}</p>
      <div className="flex flex-wrap gap-1">
        {region.preferredTypes.map((t) => (
          <span
            key={t}
            className="px-2 py-0.5 rounded-full text-[10px] font-extrabold"
            style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
          >
            {t}
          </span>
        ))}
      </div>
      <EncounterList region={region} />
      <div className="border-t border-slate-200 pt-2.5">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
          <span>Bölge keşfi</span>
          <span data-explored-percent={exploredPercent}>{exploredPercent}%</span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div className="h-full bg-teal-500" style={{ width: `${exploredPercent}%` }} />
        </div>
        <p className="mt-1 text-[10px] font-semibold text-slate-500">
          {exploredPercent >= 100
            ? 'Keşif tamamlandı · +1 Evo Kristal kazanıldı'
            : 'Tüm yürünebilir karoları gez · tamamlayınca +1 Evo Kristal'}
        </p>
      </div>
    </div>
  </div>
)

const EncounterList = React.memo(({ region }: { region: WorldRegion }) => {
  const [open, setOpen] = React.useState(false)
  const table = encountersFor(region)
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)} className="text-[11px] text-slate-700">
      <summary className="cursor-pointer font-bold">Görülme oranları · {table.length} tür</summary>
      {open && <>
        <p className="my-2">✦ Shiny şansı 1/{SHINY_ODDS}. En az {SHINY_PERFECT_COUNT} stat 31 IV, diğerleri en az {SHINY_MIN_IV} IV.</p>
        <div className="max-h-52 overflow-y-auto battle-scroll">
          <table className="w-full text-right tabular-nums">
            <thead className="sticky top-0 bg-slate-100"><tr><th className="text-left">Pokémon</th><th>Normal</th><th>Sunak</th></tr></thead>
            <tbody>{table.map(({ mon, tier, normal, shrine }, i) => (
              <React.Fragment key={mon.speciesId}>
                {table[i - 1]?.tier !== tier && <tr><th colSpan={3} className="text-left pt-2 text-teal-700">{tierLabel[tier]}</th></tr>}
                <tr><td className="text-left">{mon.name}</td><td>{chanceLabel(normal)}</td><td>{chanceLabel(shrine)}</td></tr>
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
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`world-drawer relative h-full w-[352px] max-w-[94vw] bg-white/95 backdrop-blur-xl border-white/70 shadow-2xl p-4 overflow-y-auto ${
          side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="absolute right-3 top-3 w-8 h-8 rounded-xl bg-slate-200/70 hover:bg-slate-300 flex items-center justify-center text-slate-700"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}
