import React, { useMemo, useState } from 'react'
import { Compass, HelpCircle, Sparkles, User } from 'lucide-react'
import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { TYPE_STYLES } from '../data/typeChart'
import { PokemonSprite } from './PokemonSprite'
import { TypeIcon } from './TypeIcons'
import type { InventoryState } from '../types/rpg'

interface StarterLabModalProps {
  inventory: InventoryState
  open: boolean
  onSelectStarter: (speciesId: string, trainerName: string) => void
  onEnterFreeArena: () => void
  onOpenGuide?: () => void
}

const STARTER_BY_GEN: { gen: string; ids: string[] }[] = [
  { gen: 'Gen 1 (Kanto)', ids: ['bulbasaur', 'charmander', 'squirtle', 'pikachu', 'eevee'] },
  { gen: 'Gen 2 (Johto)', ids: ['chikorita', 'cyndaquil', 'totodile'] },
  { gen: 'Gen 3 (Hoenn)', ids: ['treecko', 'torchic', 'mudkip'] },
  { gen: 'Gen 4 (Sinnoh)', ids: ['turtwig', 'chimchar', 'piplup'] },
  { gen: 'Gen 5 (Unova)', ids: ['snivy', 'tepig', 'oshawott'] },
  { gen: 'Gen 6 (Kalos)', ids: ['chespin', 'fennekin', 'froakie'] },
  { gen: 'Gen 7 (Alola)', ids: ['rowlet', 'litten', 'popplio'] },
  { gen: 'Gen 8 (Galar)', ids: ['grookey', 'scorbunny', 'sobble'] },
  { gen: 'Gen 9 (Paldea)', ids: ['sprigatito', 'fuecoco', 'quaxly'] },
]

export const StarterLabModal: React.FC<StarterLabModalProps> = ({
  inventory,
  open,
  onSelectStarter,
  onEnterFreeArena,
  onOpenGuide,
}) => {
  const [trainerName, setTrainerName] = useState('TheCzechGod')
  const [genIdx, setGenIdx] = useState(0)
  const [pickedId, setPickedId] = useState('charmander')

  const group = STARTER_BY_GEN[genIdx]
  const starterCards = useMemo(
    () =>
      group.ids
        .map((id) => FULL_POKEDEX.find((p) => p.speciesId === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [group],
  )

  const selectedTemplate = useMemo(
    () => FULL_POKEDEX.find((p) => p.speciesId === pickedId) || starterCards[0],
    [pickedId, starterCards],
  )

  if (!open) return null

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl rounded-3xl bg-white/95 border border-slate-200 shadow-2xl overflow-hidden">
        {/* Hero Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-teal-50 via-white to-amber-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-extrabold mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Profesörün Araştırma Laboratuvarı · Pokédex 0 / 1025
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              İlk Partner Pokémon’unu Seç!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Boş bir Pokédex ve Lv. 5 başlangıç ile yola çık, 6 farklı biyom haritasını keşfet, vahşi Pokémon yakala ve 6 Bölge Rozeti’ni topla.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold text-xs shadow-xs transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                Oyun & Savaş Rehberi
              </button>
            )}
            <button
              type="button"
              onClick={onEnterFreeArena}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
            >
              Serbest Savaş Arenasına Geç →
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Trainer Name + Generation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2">
              <User className="w-4 h-4 text-teal-600" />
              <span className="text-xs font-bold text-slate-500">Eğitmen:</span>
              <input
                type="text"
                value={trainerName}
                maxLength={18}
                onChange={(e) => setTrainerName(e.target.value)}
                className="bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none w-36"
                placeholder="Eğitmen Adı"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {STARTER_BY_GEN.map((g, i) => (
                <button
                  key={g.gen}
                  type="button"
                  onClick={() => {
                    setGenIdx(i)
                    setPickedId(g.ids[0])
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition-all ${
                    genIdx === i
                      ? 'bg-[#1D243B] text-white border-[#1D243B]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {g.gen.split(' ')[0]} {g.gen.split(' ')[1]}
                </button>
              ))}
            </div>
          </div>

          {/* Starter Choices */}
          <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {starterCards.map((mon) => {
              const primaryType = mon.types[0]
              const style = TYPE_STYLES[primaryType]
              const isSelected = pickedId === mon.speciesId
              return (
                <button
                  key={mon.speciesId}
                  type="button"
                  onClick={() => setPickedId(mon.speciesId)}
                  className={`rounded-2xl p-3.5 border-2 text-center transition-all flex flex-col items-center ${
                    isSelected
                      ? 'bg-teal-50/70 border-teal-500 ring-4 ring-teal-200/60 -translate-y-1 shadow-md'
                      : 'bg-white border-slate-200 hover:border-teal-300 hover:-translate-y-0.5'
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold text-slate-400">
                    #{String(mon.dexNumber).padStart(4, '0')} · Lv.5
                  </span>
                  <div className="my-2 w-20 h-20 flex items-center justify-center">
                    <PokemonSprite
                      speciesId={mon.speciesId}
                      name={mon.name}
                      side="front"
                      className="w-16 h-16"
                    />
                  </div>
                  <div className="font-extrabold text-sm text-slate-900">{mon.name}</div>
                  <div className="mt-1.5 flex items-center gap-1 flex-wrap justify-center">
                    {mon.types.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
                      >
                        <TypeIcon type={t} className="w-2.5 h-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                  <div
                    className="mt-2 w-full rounded-lg py-1 text-[10px] font-bold"
                    style={{ background: style.cardBg, color: style.text }}
                  >
                    {mon.ability.name}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Selected Starter Details & Confirm */}
          {selectedTemplate && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <PokemonSprite
                  speciesId={selectedTemplate.speciesId}
                  name={selectedTemplate.name}
                  side="icon"
                  className="w-14 h-14"
                />
                <div>
                  <div className="font-extrabold text-base text-slate-900">
                    {selectedTemplate.name} <span className="text-xs text-teal-600">(Lv. 5 Başlangıç)</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Yetenek: <strong>{selectedTemplate.ability.name}</strong> · Lv.{' '}
                    <strong>{selectedTemplate.evoLevel || 16}</strong> seviyesinde evrimleşir
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {inventory.gold} Altın · {inventory.pokeball}× Poké Ball · {inventory.greatball}× Great Ball ·{' '}
                    {inventory.potion}× Potion · {inventory.superPotion}× Super Potion · {inventory.revive}× Revive · {inventory.skillShard}× Skill Shard
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSelectStarter(
                    selectedTemplate.speciesId,
                    trainerName.trim() || 'TheCzechGod',
                  )
                }
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-sm shadow-lg transition-all hover:scale-[1.02] flex-shrink-0"
              >
                <Compass className="w-4 h-4" /> {selectedTemplate.name} ile Maceraya Başla
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
