import { MoveIcon } from './MoveIcon'
import { ItemIcon } from './ItemIcon'
import { TYPE_PALETTE } from '../data/typePalette'
import { EvolutionArt } from './AdventureArt'
import { RarityBadge } from './RarityBadge'
import { speciesTier } from '../utils/gachaPool'
import { rarityOdds } from '../utils/gacha'
import type { EncounterTier } from '../types/battle'
import { useMenuLayer } from '../hooks/useMenuLayer'
import { useI18n } from '../i18n'
import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Eye,
  SlidersHorizontal,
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
  getMoveById,
  rollRandomTeam,
} from '../data/fullPokedexDb'
import { DEFAULT_PLAYER_TEAM, getSpriteUrls, ITEMS } from '../data/pokemonData'
import { usePokedexLore } from '../data/pokedexLore'
import { describeMove } from '../utils/moveRules'
import { TYPE_STYLES, typeNames } from '../data/typeChart'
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
import { useEventRates } from '../services/useLiveBulletin'
import { habitatFor, habitatSummary, periodText, regionRequirement, regionUnlocked } from '../utils/habitat'
import { chanceLabel, tierLabel } from '../data/encounters'
import {
  masteredSpeciesCount,
  RESEARCH_MOVE_TARGET,
  researchProgress,
  type ResearchRecord,
} from '../utils/pokedexResearch'

interface PokedexModalProps {
  open: boolean
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  compareUid: string | null
  comparePartnerUid?: string
  currentPlayerTeam: PokemonTemplate[]
  currentOpponentTeam: PokemonTemplate[]
  discoveryMap?: Record<string, PokedexDiscoveryStatus>
  research?: ResearchRecord
  isRpgMode?: boolean
  arenaEnabled?: boolean
  badges?: string[]
  onClose: () => void
  onApplyTeams: (playerTeam: PokemonTemplate[], opponentTeam: PokemonTemplate[]) => void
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

type SortKey = 'known' | 'dex' | 'bst' | typeof statRows[number]['key']
type DexView = 'dex' | 'compare' | 'builder'
const speciesCount = new Set(FULL_POKEDEX.map(p => p.dexNumber)).size

function DexPortrait({ mon, shiny }: { mon: PokemonTemplate; shiny: boolean }) {
  const [showShiny, setShowShiny] = useState(shiny)
  return (
    <div className="dex-feature" data-element={mon.types[0]}>
      <span>#{String(mon.dexNumber).padStart(4, '0')}</span>
      <RarityBadge mon={mon} />
      <PokemonSprite key={Number(showShiny)} speciesId={mon.speciesId} name={mon.name}
        dexNumber={mon.dexNumber} side="front" still shiny={showShiny} className="dex-portrait" />
      <button type="button" className="dex-variant" aria-pressed={showShiny}
        onClick={() => setShowShiny(value => !value)}>
        <Sparkles size={14} /> Shiny
      </button>
    </div>
  )
}

export const PokedexModal: React.FC<PokedexModalProps> = ({
  open,
  party,
  pcBox,
  compareUid,
  comparePartnerUid,
  currentPlayerTeam,
  currentOpponentTeam,
  discoveryMap,
  research,
  isRpgMode = false,
  arenaEnabled = false,
  badges = [],
  onClose,
  onApplyTeams,
}) => {
  const lore = usePokedexLore()
  const abilitiesOf = (mon: PokemonTemplate) => lore?.abilities[mon.speciesId] ?? mon.allAbilities ?? []
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const gridPanel = React.useRef<HTMLDivElement>(null)
  const [genFilter, setGenFilter] = useState<'all' | number>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | PokemonType>('all')
  const [rarityFilter, setRarityFilter] = useState<'all' | EncounterTier | 'NFE'>('all')
  const [status, setStatus] = useState('all')
  const [view, setView] = useState<DexView>('dex')
  const [selected, setSelected] = useState<string[]>([])
  const [showDetail, setShowDetail] = useState(false)
  const [compact, setCompact] = useState(() => window.innerWidth < 768)
  React.useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const resize = () => {
      setCompact(!query.matches)
      // İki sütuna geçildiğinde tek sütunlu görünümün ayrıntı seçimini sıfırla.
      if (query.matches) setShowDetail(false)
    }
    query.addEventListener('change', resize)
    return () => query.removeEventListener('change', resize)
  }, [])
  const builder = arenaEnabled && (!isRpgMode || view === 'builder')
  const shinyForms = useMemo(() => new Set(
    [...party, ...pcBox].filter(mon => mon.shiny).map(mon => mon.speciesId),
  ), [party, pcBox])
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
    setFiltersOpen(false)
    setView(compareUid ? 'compare' : 'dex')
    setSelected(compareUid ? (comparePartnerUid ? [compareUid, comparePartnerUid] : [compareUid]) : [])
    setShowDetail(false)
  }, [open, compareUid, comparePartnerUid])
  const defaultSort = isRpgMode ? 'known' : 'dex'
  const [sortBy, setSortBy] = useState<SortKey>(defaultSort)
  const [selectedMon, setSelectedMon] = useState<PokemonTemplate>(() => {
    if (isRpgMode && discoveryMap) {
      const firstDiscovered = FULL_POKEDEX.find(
        (p) => discoveryMap[p.speciesId] === 'caught' || discoveryMap[p.speciesId] === 'seen',
      )
      if (firstDiscovered) return firstDiscovered
    }
    return FULL_POKEDEX[0]
  })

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

  const { entries: filteredList, hiddenForms } = useMemo(() => {
    const q = search.trim().toLowerCase()
    const dexNumber = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null
    const stateOf = (mon: PokemonTemplate): PokedexDiscoveryStatus =>
      !isRpgMode || !discoveryMap ? 'caught' : discoveryMap[mon.speciesId] ?? 'unseen'
    const list = FULL_POKEDEX.filter((p) => {
      const discStatus = stateOf(p)
      if (isRpgMode && status !== 'all' && (status === 'known' ? discStatus === 'unseen' : discStatus !== status)) return false
      if (genFilter !== 'all' && p.gen !== genFilter) return false
      if (typeFilter !== 'all' && !p.types.includes(typeFilter)) return false
      if (rarityFilter === 'NFE' && !p.isNfe) return false
      if (
        rarityFilter !== 'all' && rarityFilter !== 'NFE' && speciesTier(p.speciesId) !== rarityFilter
      ) {
        return false
      }
      if (q) {
        if (dexNumber !== null) return p.dexNumber === dexNumber
        if (isRpgMode && discStatus === 'unseen') return false
        const hitName = p.name.toLowerCase().includes(q)
        const hitAbility =
          p.ability.name.toLowerCase().includes(q) ||
          Boolean((lore?.abilities[p.speciesId] ?? p.allAbilities)?.some((a) => a.toLowerCase().includes(q)))
        const hitMove = p.moves.some(m => m.name.toLowerCase().includes(q)) ||
          Object.keys(p.learnset ?? {}).some(id => getMoveById(id)?.name.toLowerCase().includes(q))
        if (!hitName && !hitAbility && !hitMove) return false
      }
      return true
    })

    list.sort((a, b) => {
      switch (sortBy) {
        case 'known':
          return Number(stateOf(a) === 'unseen') - Number(stateOf(b) === 'unseen') || a.dexNumber - b.dexNumber
        case 'bst':
          return (b.bst || 0) - (a.bst || 0)
        case 'dex':
          return a.dexNumber - b.dexNumber
        default:
          return (b.baseStats?.[sortBy] ?? 0) - (a.baseStats?.[sortBy] ?? 0)
      }
    })
    const hiddenForms = new Map<string, number>()
    const entries = list.filter(mon => {
      if (stateOf(mon) !== 'unseen') return true
      // Combine only identical silhouettes, never distinct artwork with the same number.
      const art = getSpriteUrls(mon.speciesId, 'front', mon.dexNumber).primary
      const count = hiddenForms.get(art) ?? 0
      hiddenForms.set(art, count + 1)
      return !count
    })
    return { entries, hiddenForms }
  }, [status, discoveryMap, genFilter, isRpgMode, lore, rarityFilter, search, sortBy, typeFilter])

  const filterCount = [genFilter, typeFilter, rarityFilter, status].filter(value => value !== 'all').length + Number(sortBy !== defaultSort)
  const selectionVisible = filteredList.some(mon => mon.speciesId === selectedMon.speciesId)
    && (!isRpgMode || !discoveryMap || ['caught', 'seen'].includes(discoveryMap[selectedMon.speciesId]))
  React.useEffect(() => {
    if (builder || selectionVisible) return
    const first = filteredList.find(mon => !isRpgMode || !discoveryMap || ['caught', 'seen'].includes(discoveryMap[mon.speciesId]))
    if (first) {
      setSelectedMon(first)
      setSelected([])
    }
  }, [builder, selectionVisible, filteredList, isRpgMode, discoveryMap])
  React.useLayoutEffect(() => {
    if (gridPanel.current) gridPanel.current.scrollTop = 0
    setLimit(48)
  }, [genFilter, typeFilter, rarityFilter, status, sortBy, search, filtersOpen])

  const filteredMoves = useMemo(() => {
    const q = moveSearch.trim().toLowerCase()
    if (!q) return allMoves.slice(0, 60)
    return allMoves
      .filter((m) => m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      .slice(0, 60)
  }, [allMoves, moveSearch])

  const masteredCount = useMemo(() => (research ? masteredSpeciesCount(research) : 0), [research])

  const { wildBoosts } = useEventRates()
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
  const habitat = habitatFor(selectedMon.speciesId, wildBoosts)

  const bs = selectedMon.baseStats || {
    hp: Math.round(selectedMon.maxHp / 2.5),
    atk: selectedMon.stats.atk,
    def: selectedMon.stats.def,
    spa: selectedMon.stats.spa,
    spd: selectedMon.stats.spd,
    spe: selectedMon.stats.spe,
  }

  const selectedResearch = research?.[selectedMon.speciesId]
  const selectedResearchState = researchProgress(selectedResearch)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ulusal Pokédex"
      className="fixed inset-0 z-[85] bg-[var(--scrim)] backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="dex-shell w-full max-w-[1160px] h-[96dvh] sm:h-[90vh] rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="dex-head" data-builder={builder}>
          <ItemIcon item="pokeball" />
          <div className="dex-title">
            <h2>{view === 'compare' ? t('dex.compare') : t('dex.title')}</h2>
            {isRpgMode ? <p><b>{progress.caught}/{speciesCount}</b> yakalandı · {progress.seen} görüldü{research && <> · <b className="dex-gold-count">★ {masteredCount}</b> Altın Dex</>}</p>
              : <p>Takım kurucu · Nesil 1–9</p>}
          </div>
          {isRpgMode && <>
            {(view === 'compare' || party.length + pcBox.length > 1) && (
              <button className="dex-mode" aria-label={view === 'compare' ? 'Türlere dön' : 'Karşılaştır'}
                onClick={() => {
                  if (view === 'compare') setView('dex')
                  else {
                    if (!selected.length) setSelected(owned.slice(0, 3).map(p => p.uid))
                    setView('compare')
                  }
                }}>
                {view === 'compare' ? <ArrowLeft size={18} /> : <Columns3 size={18} />}
                <span>{view === 'compare' ? 'Türlere dön' : 'Karşılaştır'}</span>
              </button>
            )}
            {arenaEnabled && <button className="dex-mode" onClick={() => {
              setView(builder ? 'dex' : 'builder')
              setShowDetail(false)
            }}>{builder ? 'Türler' : '4v4'}</button>}
          </>}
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
              className="dex-close"
            >
              <X className="w-4 h-4" />
            </button>
        </header>

        {isRpgMode && view === 'compare' ? (
          <PokemonComparison party={party} pcBox={pcBox} selected={selected} onSelect={setSelected} />
        ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_400px] overflow-hidden">
          {/* Left Pane: Search, Filters & Pokémon Grid */}
          <div className={`${showDetail ? 'hidden md:flex' : 'flex'} flex-col min-w-0 min-h-0 border-r border-[var(--rule)] bg-[var(--soft)]`}>
            <div className="dex-tools">
              <div className="relative min-w-0 flex-1">
                <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  aria-label="Pokédex’te ara" placeholder={compact ? "Ad veya no" : "Ad, no, yetenek, hamle"}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--rule)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-line)] bg-[var(--soft)]"
                />
              </div>
              <button aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
                <SlidersHorizontal size={16} /> Filtreler{filterCount > 0 && ' · ' + filterCount}
              </button>
              <span role="status">{filteredList.length} sonuç</span>
              {(search || filterCount > 0) && <button type="button" aria-label="Temizle" onClick={() => {
                setSearch('')
                setGenFilter('all')
                setTypeFilter('all')
                setRarityFilter('all')
                setStatus('all')
                setSortBy(defaultSort)
                setFiltersOpen(false)
              }}><X size={16} /><span>Temizle</span></button>}
            </div>
            <div ref={gridPanel} className="dex-results flex-1 min-h-0 overflow-y-auto battle-scroll"
              onScroll={({ currentTarget }) => {
                if (limit < filteredList.length && currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 300) {
                  setLimit(l => l + 48)
                }
              }}>
              {filtersOpen && <div className="dex-filters">
                <select
                  aria-label="Nesil" value={genFilter}
                  onChange={(e) => setGenFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="all">Tüm nesiller</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                    <option key={g} value={g}>
                      {g}. Nesil
                    </option>
                  ))}
                </select>

                <div className="dex-type-filter" role="group" aria-label="Tür">
                  <button
                    type="button"
                    aria-pressed={typeFilter === 'all'}
                    onClick={() => setTypeFilter('all')}
                  >
                    Tümü
                  </button>
                  {ALL_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={typeFilter === t}
                      data-type-filter={t}
                      onClick={() => setTypeFilter(t)}
                    >
                      <TypeIcon type={t} className="w-4 h-4" />
                      {typeNames[t]}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Nadirlik" value={rarityFilter}
                  onChange={(e) =>
                    setRarityFilter(e.target.value as 'all' | EncounterTier | 'NFE')
                  }
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  <option value="all">Tüm nadirlikler</option>
                  {rarityOdds().map(row => <option key={row.rarity} value={row.rarity}>{row.label}</option>)}
                  <option value="NFE">Evrilebilir (NFE)</option>
                </select>

                <select
                  aria-label="Sıralama" value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs font-bold text-[var(--ink)] bg-[var(--paper)]"
                >
                  {isRpgMode && <option value="known">Önce bilinenler</option>}
                  <option value="dex">Numara</option>
                  <option value="bst">Toplam değer</option>
                  {statRows.map(row => <option key={row.key} value={row.key}>{row.label}</option>)}
                </select>
                {isRpgMode && (
                  <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Keşif durumu"
                    className="py-1.5 px-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-bold">
                    <option value="all">{t('dex.all')}</option>
                    <option value="known">Keşfedilenler</option>
                    <option value="caught">{t('dex.caught')}</option>
                    <option value="seen">{t('dex.seen')}</option>
                    <option value="unseen">Keşfedilmemiş</option>
                  </select>
                )}
              </div>}
              {!filteredList.length && <p className="text-xs text-[var(--muted)]">Bu filtrelerle eşleşen Pokémon yok.</p>}
              <div data-pokedex-grid="true">
                {filteredList.slice(0, limit).map(mon => {
                  const state = !isRpgMode || !discoveryMap ? 'caught' : discoveryMap[mon.speciesId] ?? 'unseen'
                  const locked = state === 'unseen'
                  const number = '#' + String(mon.dexNumber).padStart(4, '0')
                  const silhouette = locked ? getSpriteUrls(mon.speciesId, 'front', mon.dexNumber).primary : ''
                  const forms = hiddenForms.get(silhouette) ?? 0
                  const shiny = !locked && shinyForms.has(mon.speciesId)
                  const res = !locked && isRpgMode && research ? researchProgress(research[mon.speciesId]) : null
                  return (
                    <button key={mon.speciesId} disabled={locked} type="button" className="dex-card"
                      aria-pressed={!locked && selectedMon.speciesId === mon.speciesId}
                      aria-label={locked ? number + ' · Keşfedilmedi' : number + ' · ' + (shiny ? 'Shiny ' : '') + mon.name +
                        (isRpgMode ? state === 'caught' ? ' · Yakalandı' : ' · Görüldü' : '') +
                        (res?.mastered ? ' · Altın Araştırma' : res && res.done > 0 ? ` · Araştırma ${res.done}/${res.total}` : '')}
                      style={{ '--species-color': locked ? 'var(--muted)' : TYPE_PALETTE[mon.types[0]].base } as React.CSSProperties}
                      onClick={() => {
                        setSelectedMon(mon)
                        setSelected([])
                        setShowDetail(compact)
                        setEditingMoveIdx(null)
                      }}>
                      <span className="dex-number">{number}
                        {locked ? forms > 1 && <small>{forms} form</small> : !isRpgMode ? <small>BST {mon.bst}</small>
                          : res?.mastered ? <span className="dex-research-pill is-mastered" title="Altın Araştırma tamamlandı">★ 3/3</span>
                          : res && res.done > 0 ? <span className="dex-research-pill" title={`Araştırma ${res.done}/${res.total}`}>{res.done}/{res.total}</span>
                          : state === 'caught' ? <ItemIcon item="pokeball" /> : <Eye size={16} />}
                      </span>
                      <span className="dex-art">
                        {locked ? <img loading="lazy" decoding="async" alt="" draggable={false}
                          src={silhouette} />
                          : <PokemonSprite speciesId={mon.speciesId} name={mon.name} dexNumber={mon.dexNumber}
                            side="front" still shiny={shiny} className="size-full" />}
                      </span>
                      {!locked && <strong title={mon.name}>{mon.name}</strong>}
                      {!locked && <span className="dex-types">
                        {mon.types.map(t => <TypeIcon key={t} type={t} className="size-4" colored />)}
                      </span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Right Pane: Selected Pokémon Inspector + Squad Builder */}
          {!selectionVisible && !builder ? <div className="hidden md:grid place-items-center text-sm text-[var(--muted)]">
            {filteredList.length > 0 && 'İncelemek için keşfettiğin bir tür seç.'}
          </div> : (
          <div key={selectedMon.speciesId} className={`dex-detail ${showDetail ? 'flex' : 'hidden md:flex'} flex-col min-h-0 min-w-0 bg-[var(--paper)] overflow-y-auto battle-scroll`}>
            <button data-back onClick={() => setShowDetail(false)} className="md:hidden text-left min-h-11 px-4 text-[var(--accent)] font-extrabold text-xs">← Listeye dön</button>
            <div className="dex-profile">
              <DexPortrait mon={selectedMon} shiny={shinyForms.has(selectedMon.speciesId)} />
              <div className="dex-identity">
                <h3>{selectedMon.name}</h3>
                <div>{selectedMon.types.map(t => (
                  <span key={t} style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}>
                    <TypeIcon type={t} className="size-4" />{typeNames[t]}
                  </span>
                ))}</div>
              </div>
              <section className="dex-base">
                <h4>Temel değerler <span>Toplam <b>{selectedMon.bst || Object.values(bs).reduce((a, b) => a + b, 0)}</b></span></h4>
                <dl>
                  {statRows.map(row => (
                    <div key={row.key}>
                      <dt>{row.label}</dt>
                      <dd>{bs[row.key]}</dd>
                      <span><i className={row.color} style={{ width: Math.min(100, bs[row.key] / 2) + '%' }} /></span>
                    </div>
                  ))}
                </dl>
              </section>

              {!builder ? <>
                <dl className="dex-facts">
                  <dt>Nesil</dt><dd>{selectedMon.gen || 1}. nesil</dd>
                  <dt>Yetenekler</dt><dd>{abilitiesOf(selectedMon).join(' · ') || selectedMon.ability.name}</dd>
                  {selectedMon.evoLevel && <>
                    <dt>Evrim</dt>
                    <dd>Lv. {selectedMon.evoLevel}
                      <EvolutionArt ids={selectedMon.evos?.filter(id => !isRpgMode || ['seen','caught'].includes(discoveryMap?.[id] ?? ''))} />
                    </dd>
                  </>}
                  <dt>Koleksiyon</dt>
                  <dd>{owned.length ? <>{owned.length} birey · En iyi IV %{ivQuality(owned[0].ivs).percent}
                    {shinyForms.has(selectedMon.speciesId) && <span className="dex-shiny">★ Shiny</span>}</>
                    : discoveryMap?.[selectedMon.speciesId] === 'caught' ? 'Takımda veya PC’de yok' : 'Henüz yakalanmadı'}</dd>
                  {owned.length > 0 && <>
                    <dt>{owned.length > 1 ? 'En yüksek IV’li bireyin hamleleri' : 'Hamleler'}</dt>
                    <dd>{owned[0].moves.map(move => (
                      <span key={move.id} className="inline-flex items-center">
                        <MoveIcon move={move} size={24} />{move.name}
                      </span>
                    ))}</dd>
                  </>}
                </dl>
                {isRpgMode && (
                  <section className={`dex-research${selectedResearchState.mastered ? ' is-mastered' : ''}`} data-dex-research={selectedMon.speciesId}>
                    <div className="dex-research-head">
                      <h4>Araştırma Görevleri</h4>
                      <span className={`dex-research-badge${selectedResearchState.mastered ? ' is-mastered' : ''}`}>
                        {selectedResearchState.mastered ? '★ Altın Araştırma Tamamlandı' : `${selectedResearchState.done}/${selectedResearchState.total}`}
                      </span>
                    </div>
                    <ul className="dex-research-list">
                      <li data-done={selectedResearch?.caught ? 'true' : 'false'}>
                        <span className="dex-research-check" aria-hidden="true">{selectedResearch?.caught ? '✓' : '○'}</span>
                        <span>Türü yakala</span>
                      </li>
                      <li data-done={(selectedResearch?.movesSeen ?? 0) >= RESEARCH_MOVE_TARGET ? 'true' : 'false'}>
                        <span className="dex-research-check" aria-hidden="true">{(selectedResearch?.movesSeen ?? 0) >= RESEARCH_MOVE_TARGET ? '✓' : '○'}</span>
                        <span>Savaşta {RESEARCH_MOVE_TARGET} hamle kullan</span>
                        <small>{Math.min(selectedResearch?.movesSeen ?? 0, RESEARCH_MOVE_TARGET)}/{RESEARCH_MOVE_TARGET}</small>
                      </li>
                      <li data-done={selectedResearch?.defeatedOrEvolved ? 'true' : 'false'}>
                        <span className="dex-research-check" aria-hidden="true">{selectedResearch?.defeatedOrEvolved ? '✓' : '○'}</span>
                        <span>Yen veya evrimleştir</span>
                      </li>
                    </ul>
                  </section>
                )}
                <section className="dex-habitat" data-habitat={selectedMon.speciesId}>
                  <h4>Nerede bulunur?</h4>
                  {habitat.regions.length > 0 ? (
                    <ul>
                      {habitat.regions.map(row => {
                        const unlocked = regionUnlocked(row.regionId, badges)
                        return (
                          <li key={row.regionId} data-habitat-region={row.regionId} data-habitat-tier={row.tier}>
                            <span className="dex-habitat-place">
                              <b>{row.order}. {row.regionName}</b>
                              <small>{tierLabel[row.tier]} · {periodText(row.periods)} · Çim {chanceLabel(row.normal)} · Sunak {chanceLabel(row.shrine)}</small>
                            </span>
                            {unlocked
                              ? <small className="dex-habitat-warp" data-habitat-warp={row.regionId}>Açık · Warp ile git</small>
                              : <small className="dex-habitat-lock" data-habitat-lock={row.regionId}>Kilitli · {regionRequirement(row.regionId)}</small>}
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p data-habitat-none>{habitatSummary(habitat)}</p>
                  )}
                  {(habitat.summonRarity || habitat.evolvesFrom.length > 0) && (
                    <p className="dex-habitat-extra" data-habitat-extra>
                      {habitat.summonRarity && <>Çağrı: {tierLabel[habitat.summonRarity]}</>}
                      {habitat.summonRarity && habitat.evolvesFrom.length > 0 && ' · '}
                      {habitat.evolvesFrom.length > 0 && <>Evrimle: {habitat.evolvesFrom.map(item => item.name + (item.level ? ` (Lv. ${item.level})` : '')).join(', ')}</>}
                    </p>
                  )}
                </section>
              </> : <>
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
                    <ItemBadgeIcon kind={selectedMon.item.iconKind} className="size-6" /> Tutulan Eşya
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
                      <MoveIcon move={m} size={26} />
                      <span className="min-w-0 flex-1 break-words">{m.name}</span>
                      <span className="text-[10px] opacity-85 ml-1">
                        {m.power > 0 ? m.power : '—'}
                      </span>
                    </button>
                  ))}
                </div>

                {editingMoveIdx !== null && (
                  <div className="mt-2 p-2.5 rounded-xl bg-[var(--soft)] border border-[var(--rule)] space-y-2">
                    <p className="text-xs leading-relaxed text-[var(--ink)]">
                      <strong><MoveIcon move={selectedMon.moves[editingMoveIdx]} size={24} />{selectedMon.moves[editingMoveIdx].name} · İsabet %{selectedMon.moves[editingMoveIdx].accuracy}</strong>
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
                          <MoveIcon move={mv} size={26} />{mv.name} · {mv.type} · Güç {mv.power || '—'} · İsabet %{mv.accuracy}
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
          </div>)}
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
