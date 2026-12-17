import React, { useMemo, useState } from 'react'
import { Compass, HelpCircle, Sparkles, User } from 'lucide-react'
import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { TYPE_STYLES } from '../data/typeChart'
import { PokemonSprite } from './PokemonSprite'
import { AvatarGrid } from './AvatarGrid'
import { TypeIcon } from './TypeIcons'
import { STARTER_BY_GEN, isAvatarUnlocked, nextAvatarThreshold } from '../utils/avatarUnlock'
import type { InventoryState } from '../types/rpg'

interface StarterLabModalProps {
  inventory: InventoryState
  open: boolean
  /** Yakalanan tür sayısı; avatar kilidini açar. */
  caughtCount?: number
  onSelectStarter: (speciesId: string, trainerName: string, avatarSpeciesId: string) => void
  onOpenGuide?: () => void
}

export const StarterLabModal: React.FC<StarterLabModalProps> = ({
  inventory,
  open,
  caughtCount = 0,
  onSelectStarter,
  onOpenGuide,
}) => {
  const [trainerName, setTrainerName] = useState('')
  const [genIdx, setGenIdx] = useState(0)
  const [pickedId, setPickedId] = useState('charmander')
  const [avatarId, setAvatarId] = useState('charmander')

  const speciesCount = useMemo(() => new Set(FULL_POKEDEX.map((p) => p.dexNumber)).size, [])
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
      <div className="w-full max-w-4xl rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden">
        {/* Hero Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[var(--accent-soft)] via-[var(--paper)] to-[var(--warn-soft)] border-b border-[var(--rule)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-extrabold mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Profesörün Araştırma Laboratuvarı · Pokédex {caughtCount} / {speciesCount}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[var(--ink)] tracking-tight">
              İlk Partner Pokémon’unu Seç!
            </h1>
            <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
              Boş bir Pokédex ve Lv. 5 başlangıç ile yola çık, 6 farklı biyom haritasını keşfet, vahşi Pokémon yakala ve 6 Bölge Rozeti’ni topla.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--special)] hover:bg-[var(--special)] text-[var(--paper)] font-extrabold text-xs shadow-[var(--shadow-1)] transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[var(--warn)]" />
                Oyun & Savaş Rehberi
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Trainer Name + Generation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-[var(--soft)] border border-[var(--rule)] rounded-2xl px-3 py-2">
              <User className="w-4 h-4 text-[var(--accent)]" />
              <span className="text-xs font-bold text-[var(--muted)]">Eğitmen:</span>
              <input
                type="text"
                value={trainerName}
                maxLength={18}
                onChange={(e) => setTrainerName(e.target.value)}
                className="bg-transparent text-sm font-extrabold text-[var(--ink)] focus:outline-none w-36"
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
                      ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]'
                      : 'bg-[var(--paper)] text-[var(--muted)] border-[var(--rule)] hover:bg-[var(--soft)]'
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
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-line)] ring-4 ring-[var(--accent-line)] -translate-y-1 shadow-md'
                      : 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--accent-line)] hover:-translate-y-0.5'
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold text-[var(--muted)]">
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
                  <div className="font-extrabold text-sm text-[var(--ink)]">{mon.name}</div>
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

          {/* Avatar Picker */}
          <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[var(--ink)]">Eğitmen Avatarı</h2>
              <span className="text-[11px] font-bold text-[var(--muted)]" data-avatar-caught={caughtCount}
                data-avatar-next={nextAvatarThreshold(caughtCount) ?? ''}>
                Yakalanan tür: {caughtCount} · {nextAvatarThreshold(caughtCount) === null
                  ? 'Tüm avatarlar açık'
                  : `Sıradaki avatar eşiği: ${nextAvatarThreshold(caughtCount)} tür`}
              </span>
            </div>
            <AvatarGrid caughtCount={caughtCount} selectedId={avatarId} onPick={setAvatarId} />
          </div>

          {/* Selected Starter Details & Confirm */}
          {selectedTemplate && (
            <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <PokemonSprite
                  speciesId={selectedTemplate.speciesId}
                  name={selectedTemplate.name}
                  side="icon"
                  className="w-14 h-14"
                />
                <div>
                  <div className="font-extrabold text-base text-[var(--ink)]">
                    {selectedTemplate.name} <span className="text-xs text-[var(--accent)]">(Lv. 5 Başlangıç)</span>
                  </div>
                  <div className="text-xs text-[var(--muted)] mt-0.5">
                    Yetenek: <strong>{selectedTemplate.ability.name}</strong> · Lv.{' '}
                    <strong>{selectedTemplate.evoLevel || 16}</strong> seviyesinde evrimleşir
                  </div>
                  <div className="text-xs text-[var(--muted)] mt-1">
                    {inventory.gold} Altın · {inventory.pokeball}× Poké Ball · {inventory.greatball}× Great Ball ·{' '}
                    {inventory.potion}× Potion · {inventory.superPotion}× Super Potion · {inventory.revive}× Revive · {inventory.skillShard}× Beceri Parçası
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSelectStarter(
                    selectedTemplate.speciesId,
                    trainerName.trim() || 'Eğitmen',
                    isAvatarUnlocked(avatarId, caughtCount) ? avatarId : selectedTemplate.speciesId,
                  )
                }
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[var(--accent)] to-[var(--success)] hover:from-[var(--accent)] hover:to-[var(--success)] text-[var(--paper)] font-extrabold text-sm shadow-[var(--shadow-2)] transition-all hover:scale-[1.02] flex-shrink-0"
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
