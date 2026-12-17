import { useMenuLayer } from '../hooks/useMenuLayer'
import React, { useMemo, useState } from 'react'
import {
  BookOpen,
  Columns3,
  Dices,
  Search,
  Shield,
  Sparkles,
  Swords,
  Wand2,
  X,
} from 'lucide-react'
import {
  FULL_POKEDEX,
  getAbilityDefinition,
  getAllDatabaseMoves,
  rollRandomTeam,
} from '../data/fullPokedexDb'
import { DEFAULT_PLAYER_TEAM, ITEMS } from '../data/pokemonData'
import { usePokedexLore } from '../data/pokedexLore'
import { describeMove } from '../utils/moveRules'
import { TYPE_STYLES } from '../data/typeChart'
import {
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
} from '../types/battle'
import { PokedexDiscoveryStatus } from '../types/rpg'
import { PokemonSprite } from './PokemonSprite'
import { PokemonComparison } from './PokemonComparison'
import { ivQuality, statRows } from '../utils/pokemonStats'
import { ItemBadgeIcon, TypeIcon } from './TypeIcons'

interface PokedexModalProps {
  open: boolean
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  compareUid: string | null
  comparePartnerUid?: string
  currentPlayerTeam: PokemonTemplate[]
  currentOpponentTeam: PokemonTemplate[]
  discoveryMap?: Record<string, PokedexDiscoveryStatus>
  isRpgMode?: boolean
  arenaEnabled?: boolean
  onClose: () => void
  onApplyTeams: (playerTeam: PokemonTemplate[], opponentTeam: PokemonTemplate[]) => void
  /** PC kutusundaki bir bireyi serbest bırakır. */
  onReleasePokemon?: (uid: string) => void
}

const ALL_TYPES: PokemonType[] = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
]

type SortKey = 'dex' | 'bst' | typeof statRows[number]['key']
type DexView = 'dex' | 'compare' | 'builder'
const speciesCount = new Set(FULL_POKEDEX.map(p => p.dexNumber)).size

export const PokedexModal: React.FC<PokedexModalProps> = ({
  open,
  party,
  pcBox,
  compareUid,
  comparePartnerUid,
  currentPlayerTeam,
  currentOpponentTeam,
  discoveryMap,
  isRpgMode = false,
  arenaEnabled = false,
  onClose,
  onApplyTeams,
  onReleasePokemon,
}) => {
  const lore = usePokedexLore()
  const abilitiesOf = (mon: PokemonTemplate) => lore?.abilities[mon.speciesId] ?? mon.allAbilities ?? []
  const [search, setSearch] = useState('')
  const [genFilter, setGenFilter] = useState<'all' | number>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | PokemonType>('all')
  const [rarityFilter, setRarityFilter] = useState<'all' | 'Legendary' | 'Rare' | 'Standard' | 'NFE'>('all')
  const [status, setStatus] = useState('all')
  const [view, setView] = useState<DexView>('dex')
  const [selected, setSelected] = useState<string[]>([])
  const [showDetail, setShowDetail] = useState(false)
  const [compact, setCompact] = useState(() => window.innerWidth < 768)
  React.useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const resize = () => setCompact(!query.matches)
    query.addEventListener('change', resize)
    return () => query.removeEventListener('change', resize)
  }, [])
  const builder = arenaEnabled && (!isRpgMode || view === 'builder')
  const progress = useMemo(() => {
    const seen = new Set<number>()
    const caught = new Set<number>()
    for (const mon of FULL_POKEDEX) {
      const state = discoveryMap?.[mon.speciesId]
      if (state === 'seen' || state === 'caught') seen.add(mon.dexNumber)
      if (state === 'caught') caught.add(mon.dexNumber)
    }
    return { seen: seen.size, caught: caught.size }
  }, [discoveryMap])

  React.useEffect(() => {
    if (!open) return
    setView(compareUid ? 'compare' : 'dex')
    setSelected(compareUid ? (comparePartnerUid ? [compareUid, comparePartnerUid] : [compareUid]) : [])
    setShowDetail(false)
  }, [open, compareUid, comparePartnerUid])
  const [sortBy, setSortBy] = useState<SortKey>('dex')
  const [selectedMon, setSelectedMon] = useState<PokemonTemplate>(() => {
    if (isRpgMode && discoveryMap) {
      const firstDiscovered = FULL_POKEDEX.find(
        (p) => discoveryMap[p.speciesId] === 'caught' || discoveryMap[p.speciesId] === 'seen',
      )
      if (firstDiscovered) return firstDiscovered
    }
    return FULL_POKEDEX[0]
  })

  React.useEffect(() => {
    if (!open || !isRpgMode || !discoveryMap) return
    const curStatus = discoveryMap[selectedMon.speciesId] || 'unseen'
    if (curStatus === 'unseen') {
      const firstDiscovered = FULL_POKEDEX.find(
        (p) => discoveryMap[p.speciesId] === 'caught' || discoveryMap[p.speciesId] === 'seen',
      )
      if (firstDiscovered) setSelectedMon(firstDiscovered)
    }
  }, [discoveryMap, isRpgMode, open, selectedMon.speciesId])

  const [draftPlayer, setDraftPlayer] = useState<PokemonTemplate[]>(currentPlayerTeam)
  const [draftOpponent, setDraftOpponent] = useState<PokemonTemplate[]>(currentOpponentTeam)
  const [activeEditTarget, setActiveEditTarget] = useState<'player' | 'opponent'>('player')
  const [activeSlot, setActiveSlot] = useState(0)
  const [editingMoveIdx, setEditingMoveIdx] = useState<number | null>(null)
  useMenuLayer(open && showDetail && view === 'dex' && compact,
    () => setShowDetail(false), '.dex-detail')
  useMenuLayer(open && editingMoveIdx !== null, () => setEditingMoveIdx(null))
  const [moveSearch, setMoveSearch] = useState('')
  const [limit, setLimit] = useState(48)

  const allMoves = useMemo(() => getAllDatabaseMoves(), [])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#0*/, '')
    const list = FULL_POKEDEX.filter((p) => {
      const discStatus: PokedexDiscoveryStatus =
        !isRpgMode || !discoveryMap ? 'caught' : discoveryMap[p.speciesId] || 'unseen'
      if (isRpgMode && status !== 'all' && (status === 'known' ? discStatus === 'unseen' : discStatus !== status)) return false
      if (genFilter !== 'all' && p.gen !== genFilter) return false
      if (typeFilter !== 'all' && !p.types.includes(typeFilter)) return false
      if (rarityFilter === 'NFE' && !p.isNfe) return false
      if (
        (rarityFilter === 'Legendary' || rarityFilter === 'Rare' || rarityFilter === 'Standard') &&
        p.rarity !== rarityFilter
      ) {
        return false
      }
      if (q) {
        if (isRpgMode && discStatus === 'unseen') {
          return String(p.dexNumber).includes(q)
        }
        const hitName = p.name.toLowerCase().includes(q)
        const hitDex = String(p.dexNumber).includes(q)
        const hitAbility =
          p.ability.name.toLowerCase().includes(q) ||
          Boolean((lore?.abilities[p.speciesId] ?? p.allAbilities)?.some((a) => a.toLowerCase().includes(q)))
        const hitMove = p.moves.some((m) => m.name.toLowerCase().includes(q))
        if (!hitName && !hitDex && !hitAbility && !hitMove) return false
      }
      return true
    })

    list.sort((a, b) => {
      switch (sortBy) {
        case 'bst':
          return (b.bst || 0) - (a.bst || 0)
        case 'dex':
          return a.dexNumber - b.dexNumber
        default:
          return (b.baseStats?.[sortBy] ?? 0) - (a.baseStats?.[sortBy] ?? 0)
      }
    })
    return list
  }, [status, discoveryMap, genFilter, isRpgMode, lore, rarityFilter, search, sortBy, typeFilter])

  const filteredMoves = useMemo(() => {
    const q = moveSearch.trim().toLowerCase()
    if (!q) return allMoves.slice(0, 60)
    return allMoves
      .filter((m) => m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      .slice(0, 60)
  }, [allMoves, moveSearch])

  if (!open) return null

  const assignToSlot = (template: PokemonTemplate) => {
    if (activeEditTarget === 'player') {
      const next = [...draftPlayer]
      next[activeSlot] = template
      setDraftPlayer(next)
      setActiveSlot((s) => (s + 1) % 4)
    } else {
      const next = [...draftOpponent]
      next[activeSlot] = template
      setDraftOpponent(next)
      setActiveSlot((s) => (s + 1) % 4)
    }
  }

  const updateSelectedAbility = (abilityName: string) => {
    setSelectedMon((prev) => ({
      ...prev,
      ability: getAbilityDefinition(abilityName),
    }))
  }

  const updateSelectedItem = (itemId: string) => {
    const item = ITEMS[itemId]
    if (!item) return
    setSelectedMon((prev) => ({ ...prev, item }))
  }

  const owned = [...party, ...pcBox].filter(p => p.speciesId === selectedMon.speciesId)
    .sort((a, b) => ivQuality(b.ivs).total - ivQuality(a.ivs).total)

  const bs = selectedMon.baseStats || {
    hp: Math.round(selectedMon.maxHp / 2.5),
    atk: selectedMon.stats.atk,
    def: selectedMon.stats.def,
    spa: selectedMon.stats.spa,
    spd: selectedMon.stats.spd,
    spe: selectedMon.stats.spe,
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ulusal Pokédex"
      className="fixed inset-0 z-[85] bg-[var(--scrim)] backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1160px] h-[96dvh] sm:h-[90vh] rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-3 sm:px-5 py-2.5 border-b border-[var(--rule)] bg-gradient-to-r from-[var(--accent-soft)] via-[var(--paper)] to-[var(--warn-soft)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[var(--ink)] text-[var(--paper)] flex items-center justify-center shadow-[var(--shadow-1)]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-extrabold text-base sm:text-lg text-[var(--ink)]">
                  Ulusal Pokédex
                </h2>
                <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-extrabold">
                  {speciesCount} tür · {FULL_POKEDEX.length} form
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-[var(--muted)]">
                {isRpgMode ? `${progress.caught}/${speciesCount} yakalandı · ${progress.seen} görüldü` : 'Takım kurucu · Gen 1–9'}
              </p>
              {isRpgMode && <div className="mt-1 h-1 w-full rounded-full bg-[var(--elev-2)] overflow-hidden">
                <div className="h-full bg-[var(--accent)]" style={{ width: `${progress.caught * 100 / speciesCount}%` }} />
              </div>}
            </div>
          </div>

          {isRpgMode && (
            <div className="flex order-last md:order-none w-full md:w-auto p-1 gap-1 rounded-xl bg-[var(--elev-2)]">
              {(arenaEnabled ? ['dex', 'compare', 'builder'] as const : ['dex', 'compare'] as const).map(tab => (
                <button key={tab} aria-pressed={view === tab} onClick={() => { setView(tab); setShowDetail(false) }}
                  className={`flex-1 md:flex-none px-2 sm:px-4 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap ${view === tab
                    ? 'bg-[var(--ink)] text-[var(--paper)]' : 'text-[var(--muted)] hover:bg-[var(--paper)]'}`}>
                  {tab === 'dex' ? 'Türler' : tab === 'compare' ? 'Karşılaştır' : '4v4'}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            {builder && <>
            <button
              type="button"
              onClick={() => {
                setDraftPlayer(rollRandomTeam(4, false))
                setDraftOpponent(rollRandomTeam(4, false))
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--cta-ink)] font-extrabold text-xs shadow-[var(--shadow-1)] hover:brightness-105"
            >
              <Dices className="w-3.5 h-3.5" /> Rastgele 4v4
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftPlayer(rollRandomTeam(4, true))
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--special)] text-[var(--paper)] font-bold text-xs shadow-[var(--shadow-1)] hover:bg-[var(--special)]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Efsanevi Çek
            </button>
            </>}
            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label="Pokédex’i kapat"
              className="w-8 h-8 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] flex items-center justify-center hover:bg-[var(--soft)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isRpgMode && view === 'compare' ? (
          <PokemonComparison party={party} pcBox={pcBox} selected={selected} onSelect={setSelected} />
        ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_340px] lg:grid-cols-[1fr_390px] overflow-hidden">
          {/* Left Pane: Search, Filters & Pokémon Grid */}
          <div className={`${showDetail ? 'hidden md:flex' : 'flex'} flex-col min-w-0 min-h-0 border-r border-[var(--rule)] bg-[var(--soft)]`}>
            {/* Filter Controls */}
            <div className="p-2.5 sm:p-3.5 bg-[var(--paper)] border-b border-[var(--rule)] space-y-2.5">
              <div className="grid grid-cols-2 lg:grid-cols-3 items-center gap-1.5 [&>select]:min-w-0">
                <div className="relative col-span-2">
                  <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setLimit(48)
                    }}
                    placeholder="Ad, #No, yetenek veya hareket ara"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--rule)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-line)] bg-[var(--soft)]"
                  />
                </div>

                <select
                  value={genFilter}
                  onChange={(e) => setGenFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="all">Tüm Nesiller (1–9)</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                    <option key={g} value={g}>
                      Gen {g}
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | PokemonType)}
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="all">Tüm 18 Tür</option>
                  {ALL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  value={rarityFilter}
                  onChange={(e) =>
                    setRarityFilter(e.target.value as 'all' | 'Legendary' | 'Rare' | 'Standard' | 'NFE')
                  }
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="all">Tüm nadirlikler</option>
                  <option value="Legendary">Legendary / Mythical</option>
                  <option value="Rare">Nadir (BST 490+)</option>
                  <option value="Standard">Standart</option>
                  <option value="NFE">Eviolite (NFE)</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="dex">Sırala: #Dex</option>
                  <option value="bst">Sırala: BST</option>
                  {statRows.map(row => <option key={row.key} value={row.key}>Sırala · {row.label}</option>)}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--muted)] font-semibold">
                <span>{filteredList.length} sonuç</span>
                <div className="flex items-center gap-2">
                  {isRpgMode && (
                    <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Keşif durumu"
                      className="py-1.5 px-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-bold">
                      <option value="all">Tümü</option>
                      <option value="known">Keşfedilenler</option>
                      <option value="caught">Yakalananlar</option>
                      <option value="seen">Sadece görülenler</option>
                      <option value="unseen">Keşfedilmemiş</option>
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setGenFilter('all')
                      setTypeFilter('all')
                      setRarityFilter('all')
                      setStatus('all')
                      setSortBy('dex')
                    }}
                    className="text-[var(--accent)] hover:underline"
                  >
                    Temizle
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Species Grid */}
            <div className="flex-1 overflow-y-auto p-3.5 battle-scroll">
              {!filteredList.length && <p className="text-xs text-[var(--muted)]">Bu filtrelerle eşleşen Pokémon yok.</p>}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5" data-pokedex-grid="true">
                {filteredList.slice(0, limit).map((mon) => {
                  const isSel = selectedMon.speciesId === mon.speciesId
                  const discStatus: PokedexDiscoveryStatus =
                    !isRpgMode || !discoveryMap ? 'caught' : discoveryMap[mon.speciesId] || 'unseen'
                  const isUnseen = discStatus === 'unseen'
                  const isSeenOnly = discStatus === 'seen'

                  return (
                    <button
                      key={mon.speciesId}
                      disabled={isUnseen}
                      type="button"
                      onClick={() => {
                        if (!isUnseen) {
                          setSelectedMon(mon)
                          setShowDetail(true)
                          setEditingMoveIdx(null)
                        }
                      }}
                      className={`group min-w-0 rounded-2xl p-2.5 text-left border transition-all flex flex-col items-center relative ${
                        isUnseen
                          ? 'bg-[var(--elev-2)] border-[var(--rule)] opacity-65 cursor-default'
                          : isSel
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-line)] ring-2 ring-[var(--accent-line)] shadow-[var(--shadow-1)]'
                          : 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--accent-line)] hover:shadow-[var(--shadow-1)]'
                      }`}
                    >
                      <div className="w-full flex flex-wrap items-center justify-between text-[10px] font-mono font-bold text-[var(--muted)]">
                        <span>#{String(mon.dexNumber).padStart(4, '0')}</span>
                        <span className={`text-[9px] px-1 rounded ${isRpgMode && discStatus === 'caught' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[var(--elev-2)] text-[var(--muted)]'}`}>
                          {isUnseen ? '???' : isSeenOnly ? 'Görüldü' : isRpgMode ? 'Yakalandı' : `BST ${mon.bst || '—'}`}
                        </span>
                      </div>

                      {isUnseen ? (
                        <div className="w-12 h-12 my-1 rounded-full bg-[var(--elev-2)] border border-[var(--rule)] flex items-center justify-center font-black text-lg text-[var(--muted)]">
                          ?
                        </div>
                      ) : (
                        <PokemonSprite
                          speciesId={mon.speciesId}
                          name={mon.name}
                          side="icon"
                          fillTarget={0.8}
                          className="w-12 h-12 my-1 group-hover:scale-110 transition-transform"
                        />
                      )}

                      <div className="font-extrabold text-xs text-[var(--ink)] text-center truncate w-full">
                        {isUnseen ? '???' : mon.name}
                      </div>
                      {isRpgMode && !isUnseen && <span className="text-[10px] text-[var(--muted)] font-bold">BST {mon.bst}</span>}

                      <div className="mt-1 flex items-center justify-center gap-1 flex-wrap">
                        {isUnseen ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--elev-2)] text-[var(--muted)]">
                            Bilinmiyor
                          </span>
                        ) : (
                          mon.types.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.2 rounded text-[9px] font-bold"
                              style={{
                                background: TYPE_STYLES[t].cardBg,
                                color: TYPE_STYLES[t].text,
                              }}
                            >
                              {t}
                            </span>
                          ))
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>

              {filteredList.length > limit && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setLimit((l) => l + 60)}
                    className="px-5 py-2 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-xs font-extrabold text-[var(--ink)] hover:bg-[var(--soft)] shadow-[var(--shadow-1)]"
                  >
                    Daha fazla yükle ({filteredList.length - limit} kaldı)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Pane: Selected Pokémon Inspector + Squad Builder */}
          <div key={selectedMon.speciesId} className={`dex-detail ${showDetail ? 'flex' : 'hidden md:flex'} flex-col min-h-0 min-w-0 bg-[var(--paper)] overflow-y-auto battle-scroll`}>
            <button data-back onClick={() => setShowDetail(false)} className="md:hidden text-left px-4 pt-3 text-[var(--accent)] font-extrabold text-xs">← Listeye dön</button>
            {/* Selected Species Details */}
            <div className="p-4 border-b border-[var(--rule)] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--soft)] to-[var(--accent-soft)] border border-[var(--rule)] flex items-center justify-center">
                    <PokemonSprite
                      speciesId={selectedMon.speciesId}
                      name={selectedMon.name}
                      side="front"
                      className="w-14 h-14"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[var(--muted)]">
                        #{String(selectedMon.dexNumber).padStart(4, '0')}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--elev-2)] text-[var(--muted)] text-[10px] font-bold">
                        Gen {selectedMon.gen || 1}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                          selectedMon.rarity === 'Legendary'
                            ? 'bg-[var(--warn-soft)] text-[var(--warn)]'
                            : selectedMon.rarity === 'Rare'
                            ? 'bg-[var(--special-soft)] text-[var(--special)]'
                            : 'bg-[var(--elev-2)] text-[var(--muted)]'
                        }`}
                      >
                        {selectedMon.rarity || 'Standard'}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-lg text-[var(--ink)] leading-tight mt-0.5">
                      {selectedMon.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-1">
                      {selectedMon.types.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                          style={{
                            background: TYPE_STYLES[t].cardBg,
                            color: TYPE_STYLES[t].text,
                          }}
                        >
                          <TypeIcon type={t} className="w-3 h-3" />
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Base Stats Breakdown */}
              <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-3">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-[var(--muted)] uppercase mb-2">
                  <span>Türün baz statları</span>
                  <span className="font-mono text-[var(--ink)]">
                    BST {selectedMon.bst || bs.hp + bs.atk + bs.def + bs.spa + bs.spd + bs.spe}
                  </span>
                </div>
                <div className="space-y-1">
                  {statRows.map((row) => {
                    const val = bs[row.key]
                    const pct = Math.min(100, Math.round((val / 200) * 100))
                    return (
                      <div key={row.key} className="flex items-center gap-2 text-[11px]">
                        <span className="w-20 font-bold text-[var(--muted)]">{row.label}</span>
                        <span className="w-7 font-mono font-bold text-[var(--ink)] text-right">{val}</span>
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--elev-2)] overflow-hidden">
                          <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {!builder ? (
                <div className="space-y-3 text-xs text-[var(--muted)]">
                  <p>BST, altı baz statın toplamıdır. Aynı tür ve formda sabittir. Yakaladığın her bireyin IV değerleri farklı olabilir.</p>
                  <div className="rounded-2xl border border-[var(--accent-line)] bg-[var(--accent-soft)] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-1 font-extrabold text-[var(--accent)]">
                      <span>Koleksiyonum · {owned.length}</span>
                      {owned.length > 0 && <span>En iyi IV %{ivQuality(owned[0].ivs).percent}</span>}
                    </div>
                    {owned.length > 0 ? (
                      <button onClick={() => {
                        setSelected(owned.slice(0, 3).map(p => p.uid))
                        setView('compare')
                      }} className="w-full flex justify-center items-center gap-2 rounded-xl p-2 bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--paper)] font-extrabold">
                        <Columns3 size={15} /> {owned.length > 3 ? 'En iyi 3 bireyi karşılaştır' : 'Karşılaştır'}
                      </button>
                    ) : <p>Takımında veya PC'de bu formdan Pokémon yok.</p>}
                  </div>
                  <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3 space-y-2" data-pc-box={pcBox.length}>
                    <div className="flex items-center justify-between gap-1 font-extrabold text-[var(--ink)]">
                      <span>PC Kutusu · {pcBox.length}</span>
                      <span className="text-[10px] text-[var(--muted)]">Serbest bırakma geri alınamaz</span>
                    </div>
                    {pcBox.length > 0 ? (
                      <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                        {pcBox.map((mon) => (
                          <div key={mon.uid} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--soft)] border border-[var(--rule)] px-2 py-1">
                            <span className="min-w-0 truncate font-bold text-[var(--ink)]">
                              {mon.name}
                              <span className="ml-1 font-semibold text-[var(--muted)]">Lv.{mon.level} · IV %{ivQuality(mon.ivs).percent}</span>
                            </span>
                            <button
                              type="button"
                              data-release-uid={mon.uid}
                              onClick={() => onReleasePokemon?.(mon.uid)}
                              className="shrink-0 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-2 py-1 text-[10px] font-extrabold text-[var(--danger)] hover:brightness-95"
                            >
                              Serbest bırak
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : <p>PC kutusu boş.</p>}
                  </div>
                  <div><strong>Yetenekler</strong><p className="mt-1">{abilitiesOf(selectedMon).join(' · ') || selectedMon.ability.name}</p></div>
                  {selectedMon.evoLevel && <p><strong>Evrim seviyesi</strong> · Lv.{selectedMon.evoLevel}</p>}
                </div>
              ) : <>
              {/* Ability & Held Item Selectors */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-extrabold uppercase text-[var(--muted)] flex items-center gap-1">
                    <Shield className="w-3 h-3 text-[var(--accent)]" /> Yetenek
                  </label>
                  <select
                    value={selectedMon.ability.name}
                    onChange={(e) => updateSelectedAbility(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                  >
                    {(abilitiesOf(selectedMon).length > 0
                      ? abilitiesOf(selectedMon)
                      : [selectedMon.ability.name]
                    ).map((ab) => (
                      <option key={ab} value={ab}>
                        {ab}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold uppercase text-[var(--muted)] flex items-center gap-1">
                    <ItemBadgeIcon kind={selectedMon.item.iconKind} className="w-3 h-3" /> Tutulan Eşya
                  </label>
                  <select
                    value={selectedMon.item.id}
                    onChange={(e) => updateSelectedItem(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                  >
                    {Object.values(ITEMS).map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Customizable 4 Moves */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[var(--muted)] mb-1.5">
                  <span>Hamleler (incelemek veya değiştirmek için seç)</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedMon.moves.map((m, idx) => (
                    <button
                      key={`${m.id}-${idx}`}
                      type="button"
                      onClick={() => setEditingMoveIdx(editingMoveIdx === idx ? null : idx)}
                      style={{
                        background: TYPE_STYLES[m.type].cardBg,
                        color: TYPE_STYLES[m.type].text,
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-left text-xs font-bold flex items-center justify-between shadow-2xs transition-transform hover:scale-[1.02] ${
                        editingMoveIdx === idx ? 'ring-2 ring-[var(--focus-ring)]' : ''
                      }`}
                    >
                      <span className="truncate">{m.name}</span>
                      <span className="text-[10px] opacity-85 ml-1">
                        {m.power > 0 ? m.power : '—'}
                      </span>
                    </button>
                  ))}
                </div>

                {editingMoveIdx !== null && (
                  <div className="mt-2 p-2.5 rounded-xl bg-[var(--soft)] border border-[var(--rule)] space-y-2">
                    <p className="text-xs leading-relaxed text-[var(--ink)]">
                      <strong>{selectedMon.moves[editingMoveIdx].name} · İsabet %{selectedMon.moves[editingMoveIdx].accuracy}</strong>
                      <br />
                      {describeMove(selectedMon.moves[editingMoveIdx], 1, selectedMon.moves)}
                    </p>
                    <input
                      type="text"
                      value={moveSearch}
                      onChange={(e) => setMoveSearch(e.target.value)}
                      placeholder="Hamle adı veya türüyle ara…"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--rule)] text-xs bg-[var(--paper)]"
                    />
                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 gap-1 battle-scroll">
                      {filteredMoves.map((mv) => (
                        <button
                          key={mv.id}
                          type="button"
                          onClick={() => {
                            const nextMoves = [...selectedMon.moves]
                            nextMoves[editingMoveIdx] = mv
                            setSelectedMon({ ...selectedMon, moves: nextMoves })
                            setEditingMoveIdx(null)
                          }}
                          className="px-2 py-1 rounded bg-[var(--paper)] hover:bg-[var(--accent-soft)] border border-[var(--rule)] text-left text-[11px] font-bold text-[var(--ink)]"
                        >
                          {mv.name} · {mv.type} · Güç {mv.power || '—'} · İsabet %{mv.accuracy}
                          <span className="block font-normal">
                            {describeMove(mv, 1, selectedMon.moves.map((m, i) => i === editingMoveIdx ? mv : m))}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => assignToSlot(selectedMon)}
                className="w-full py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--paper)] font-extrabold text-xs shadow-[var(--shadow-1)] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {selectedMon.name}’i {activeEditTarget === 'player' ? 'Takım' : 'Rakip'} Slot {activeSlot + 1}’e Ata
              </button>
              </>}
            </div>

            {/* Active 4v4 Squad Slots */}
            {builder && (
            <div className="p-4 space-y-3 bg-[var(--soft)] flex-1">
              <div className="flex items-center justify-between">
                <div className="flex rounded-xl bg-[var(--elev-2)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveEditTarget('player')}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      activeEditTarget === 'player' ? 'bg-[var(--paper)] text-[var(--ink)] shadow-2xs' : 'text-[var(--muted)]'
                    }`}
                  >
                    Takımın
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveEditTarget('opponent')}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      activeEditTarget === 'opponent' ? 'bg-[var(--paper)] text-[var(--ink)] shadow-2xs' : 'text-[var(--muted)]'
                    }`}
                  >
                    Rakip Takım
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDraftPlayer(DEFAULT_PLAYER_TEAM)}
                  className="text-[11px] font-bold text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  Klasik Takım
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(activeEditTarget === 'player' ? draftPlayer : draftOpponent).map((m, i) => (
                  <button
                    key={`${m.speciesId}-${i}`}
                    type="button"
                    onClick={() => {
                      setActiveSlot(i)
                      setSelectedMon(m)
                    }}
                    className={`rounded-xl p-1.5 border flex flex-col items-center text-center transition-all ${
                      activeSlot === i
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-line)] ring-2 ring-[var(--accent-line)]'
                        : 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--rule)]'
                    }`}
                  >
                    <span className="text-[9px] font-mono font-bold text-[var(--muted)]">#{i + 1}</span>
                    <PokemonSprite speciesId={m.speciesId} name={m.name} side="icon" fillTarget={0.8} className="w-9 h-9" />
                    <span className="text-[10px] font-bold text-[var(--ink)] truncate w-full">{m.name}</span>
                  </button>
                ))}
              </div>
            </div>
            )}
          </div>
        </div>
        )}

        {builder && arenaEnabled && (
        <div className="px-5 py-3 bg-[var(--paper)] border-t border-[var(--rule)] flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--muted)] hidden sm:block">
            İpucu: Soldaki herhangi bir Pokémon’a tıklayarak tüm Gen 1–9 statlarını inceleyebilir, skill değiştirebilir veya istediğin slota atayabilirsin.
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-bold text-xs text-[var(--muted)] hover:bg-[var(--elev-2)]"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyTeams(draftPlayer, draftOpponent)
                onClose()
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--ink)] hover:bg-[var(--ink)] text-[var(--paper)] font-extrabold text-xs shadow-[var(--shadow-1)]"
            >
              <Swords className="w-4 h-4 text-[var(--warn)]" /> Özel 4v4 Savaşı Başlat
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  )
}
