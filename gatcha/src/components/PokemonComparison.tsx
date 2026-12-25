import { MoveIcon } from './MoveIcon'
import { abilityLabel, attackStyle, attackTypes } from './IndividualSummary'
import { useState } from 'react'
import { Check, Columns3, Plus, X } from 'lucide-react'
import { statsAtLevel } from '../data/fullPokedexDb'
import type { PokemonInstance } from '../types/battle'
import { ivQuality, PERFECT_IVS, statRows } from '../utils/pokemonStats'
import { RarityBadge } from './RarityBadge'
import { PokemonSprite } from './PokemonSprite'

interface ComparisonProps {
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  selected: string[]
  onSelect: (uids: string[]) => void
}

const modes = {
  iv: ['IV', 'Bireysel değerler 0–31 arasındadır. Yüzde, toplam IV puanının 186’ya oranıdır.'],
  current: ['Şimdi', 'Mevcut seviyedeki statlar. Can, tam sağlık değeridir.'],
  equal: ['Lv.50', 'Hepsi 50. seviyede olsaydı bu statlara sahip olurdu. Evrim hesaba katılmaz.'],
  base: ['Baz', 'Baz değerler aynı tür ve formda sabittir. Altı baz değerin toplamı BST’dir.'],
}

export function PokemonComparison({ party, pcBox, selected, onSelect }: ComparisonProps) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('slot')
  const [mode, setMode] = useState<keyof typeof modes>('iv')
  const [listOpen, setListOpen] = useState(selected.length < 2)
  const roster = [...party, ...pcBox].map((mon, i) => ({
    mon, quality: ivQuality(mon.ivs),
    slot: i < party.length ? `Takım ${i + 1}` : `PC ${i - party.length + 1}`,
  }))
  const query = search.trim().toLowerCase().replace(/^#0*/, '')
  const matches = roster.filter(({ mon }) =>
    mon.name.toLowerCase().includes(query) || String(mon.dexNumber).includes(query))
  if (sort === 'iv') matches.sort((a, b) => b.quality.total - a.quality.total)
  if (sort === 'level') matches.sort((a, b) => b.mon.level - a.mon.level)
  const picks = selected.flatMap(uid => {
    const entry = roster.find(({ mon }) => mon.uid === uid)
    if (!entry) return []
    const { mon } = entry
    const stats = mode === 'equal' && mon.baseStats ? statsAtLevel(mon.baseStats, 50, mon.ivs) : mon
    const values = mode === 'iv' ? mon.ivs ?? PERFECT_IVS : mode === 'base' ? mon.baseStats
      : { ...stats.stats, hp: stats.maxHp }
    return [{ ...entry, values }]
  })
  const remove = (uid: string) => {
    onSelect(selected.filter(id => id !== uid))
    setListOpen(true)
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden md:grid md:grid-cols-[minmax(250px,30%)_1fr] battle-scroll">
      <div className={`${listOpen ? 'flex' : 'hidden md:flex'} flex-col min-h-0 bg-[var(--soft)] border-b md:border-r border-[var(--rule)]`}>
        <div className="p-2.5 sm:p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Takım ve PC · {roster.length}</span>
            <button onClick={() => onSelect([])} disabled={!selected.length} className="text-[var(--accent)] disabled:text-[var(--muted)]">Seçimi temizle</button>
          </div>
          <div className="flex gap-1.5">
            <input type="search" aria-label="Koleksiyonda ara" placeholder="Ad veya #No" value={search}
              onChange={e => setSearch(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-[var(--rule)] text-xs" />
            <select aria-label="Koleksiyonu sırala" className="text-xs font-bold bg-[var(--paper)] border rounded-xl px-1.5" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="slot">Konum</option><option value="iv">En iyi IV</option><option value="level">Seviye</option>
            </select>
          </div>
        </div>
        <div className="max-h-[22vh] md:max-h-none overflow-y-auto px-2.5 pb-2.5 sm:px-4 space-y-1.5 battle-scroll">
          {matches.map(({ mon, slot, quality }) => {
            const active = selected.includes(mon.uid)
            return (
              <button key={mon.uid} aria-pressed={active} disabled={!active && selected.length >= 3}
                onClick={() => {
                  if (active) return remove(mon.uid)
                  onSelect([...selected, mon.uid])
                  if (selected.length === 2) setListOpen(false)
                }}
                className={`w-full flex items-center gap-2 text-left p-2 border rounded-xl disabled:opacity-50 ${active
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]' : 'bg-[var(--paper)] hover:border-[var(--accent)] border-[var(--rule)]'}`}>
                <PokemonSprite speciesId={mon.speciesId} name={mon.name} shiny={mon.shiny} dexNumber={mon.dexNumber} still side="front" className="w-10 h-10 shrink-0" />
                <span className="flex-1 min-w-0">
                  <strong className="block truncate text-xs">{mon.name}</strong>
                  <span className="block text-[11px] text-[var(--muted)]">{slot} · Lv.{mon.level}</span>
                </span>
                <strong className="text-xs">IV %{quality.percent}</strong>
                {active ? <Check size={16} /> : <Plus size={16} />}
              </button>
            )
          })}
          {!matches.length && <p className="text-xs text-[var(--muted)] py-3">Eşleşen Pokémon yok.</p>}
        </div>
      </div>

      <div className="md:overflow-y-auto p-2 sm:p-4 battle-scroll">
        <div className="flex items-center justify-between gap-1 flex-wrap mb-2">
          <h3 className="hidden md:block font-extrabold text-base">Karşılaştırma · {picks.length}/3</h3>
          <button className="md:hidden py-2 text-[11px] font-bold text-[var(--accent)]" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
            {listOpen ? 'Gizle' : 'Seçim'} {picks.length}/3
          </button>
          <div className="inline-flex bg-[var(--soft)] rounded-xl p-1">
            {(Object.keys(modes) as (keyof typeof modes)[]).map(key => (
              <button key={key} onClick={() => setMode(key)} aria-pressed={mode === key}
                className={`rounded-lg font-extrabold text-xs px-2 sm:px-3 py-1.5 ${mode === key ? 'bg-[#1D243B] text-white' : 'text-[var(--muted)]'}`}>
                {modes[key][0]}
              </button>
            ))}
          </div>
        </div>
        {!picks.length ? (
          <div className="flex flex-col items-center justify-center text-center gap-3 text-[var(--muted)] py-10 md:py-24">
            <Columns3 className="text-[var(--accent)]" size={36} />
            <strong className="text-sm">Listeden 2 veya 3 Pokémon seç.</strong>
            <p className="text-xs">Aynı türden Pokémon’ları da karşılaştırabilirsin.</p>
          </div>
        ) : (
          <>
            <p className="text-[11px] sm:text-xs text-[var(--muted)] mb-2">{modes[mode][1]}</p>
            <table className="w-full table-fixed text-center tabular-nums text-xs sm:text-sm">
              <thead>
                <tr className="align-bottom">
                  <th className="w-[23%] text-left p-1 sm:p-2 text-[var(--muted)] text-[11px] sm:text-xs">Pokémon</th>
                  {picks.map(({ mon, slot }) => (
                    <th key={mon.uid} className="p-0.5 sm:p-2">
                      <div className="relative bg-[var(--soft)] rounded-xl pb-2 pt-5 sm:pt-2">
                        <button className="absolute top-0 right-0 p-1 sm:p-2 text-[var(--muted)] hover:text-[var(--danger)]"
                          aria-label={`${mon.name} ${slot} seçimini kaldır`} onClick={() => remove(mon.uid)}><X size={15} /></button>
                        <PokemonSprite speciesId={mon.speciesId} name={mon.name} shiny={mon.shiny} dexNumber={mon.dexNumber} still side="front" className="w-10 h-10 sm:w-16 sm:h-16 mx-auto" />
                        <span className="block break-words text-[11px] sm:text-sm">{mon.shiny && '★ Shiny '}{mon.name}</span>
                        <span className="block text-[10px] sm:text-xs text-[var(--muted)]">{slot}<span className="hidden sm:inline"> · </span><span className="block sm:inline">Lv.{mon.level}</span></span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="bg-[var(--accent-soft)] text-[var(--accent)]">
                  <th className="text-left text-[11px] sm:text-xs p-1 sm:p-2">IV kalitesi</th>
                  {picks.map(({ mon, quality }) => (
                    <td key={mon.uid} className="py-2">
                      <strong className="block text-sm sm:text-lg">%{quality.percent}</strong>
                      <RarityBadge mon={mon} />
                      <div className="text-[10px] sm:text-xs font-bold break-words">{quality.label}</div>
                      <span className="text-[10px] sm:text-xs">{quality.total}/186</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="text-left text-[11px] sm:text-xs p-1 sm:p-2">BST</th>
                  {picks.map(({ mon }) => <td key={mon.uid} className="font-bold">{mon.bst ?? '—'}</td>)}
                </tr>
                {statRows.map(({ key, label, color }) => {
                  const values = picks.map(p => p.values?.[key] ?? 0)
                  const max = Math.max(...values)
                  const scale = mode === 'iv' ? 31 : Math.max(1, max)
                  return (
                    <tr key={key} className="border-t border-[var(--rule)]">
                      <th className="text-left p-1 sm:p-2 text-[11px] sm:text-xs text-[var(--muted)]">{label}</th>
                      {picks.map(({ mon }, i) => {
                        const best = values[i] === max && Math.min(...values) < max
                        return (
                          <td key={mon.uid} className={`py-1 sm:py-1.5 px-1 sm:px-4 font-extrabold ${best ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--ink)]'}`}>
                            {best && '↑ '}{values[i]}
                            <div className="mt-1 h-1 sm:h-1.5 rounded-full bg-[var(--soft)]">
                              <div className={`h-full rounded-full ${color}`} style={{ width: `${100 * values[i] / scale}%` }} />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
                <tr className="border-t border-[var(--rule)]">
                  <th className="text-left p-1 text-xs">Saldırı</th>
                  {picks.map(({ mon }) => <td key={mon.uid} className="font-bold">{attackStyle(mon)}</td>)}
                </tr>
                <tr>
                  <th className="text-left p-1 text-xs">Yetenek</th>
                  {picks.map(({ mon }) => <td key={mon.uid} className="break-words">{abilityLabel(mon)}</td>)}
                </tr>
                {picks.length > 1 && <tr>
                  <th className="text-left p-1 text-xs">Yalnız onda olan saldırı türleri</th>
                  {picks.map(({ mon }) => <td key={mon.uid}>
                    {attackTypes(mon).filter(type => !picks.some(p => p.mon.uid !== mon.uid && attackTypes(p.mon).includes(type))).join(', ') || '—'}
                  </td>)}
                </tr>}
                <tr>
                  <th className="text-left p-1 text-xs">Hamleler</th>
                  {picks.map(({ mon }) => <td key={mon.uid} className="align-top break-words text-[11px]">
                    {mon.moves.map(move => <div key={move.id} className="mb-1"><MoveIcon move={move} size={20} />{move.id === mon.mirrorMoveId && 'Ayna · '}{move.name}
                      {picks.some(p => p.mon.uid !== mon.uid && p.mon.moves.some(m => m.id === move.id)) && <b> · Ortak</b>}
                    </div>)}
                  </td>)}
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-[11px] sm:text-xs text-[var(--muted)]">
              {picks.length === 1 ? 'Karşılaştırmak için bir Pokémon daha seç.' : '↑ O satırdaki en yüksek değeri gösterir.'}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
