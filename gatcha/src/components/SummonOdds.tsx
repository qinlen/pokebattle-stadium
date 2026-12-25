import { getSpriteUrls } from '../data/pokemonData'
import { Fragment, useMemo, useState } from 'react'
import { ChartNoAxesColumn, Search, X } from 'lucide-react'
import type { EncounterTier } from '../types/battle'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { CRYSTAL_SHINY_ODDS, SHINY_ODDS } from '../data/encounters'
import { typeNames } from '../data/typeChart'
import { speciesShare, guaranteedPool, rarityOdds, rarityStyle, GACHA_PITY_LIMIT, type GachaState } from '../utils/gacha'
import { buildGachaPool } from '../utils/gachaPool'
import { summonIvBandsFor, summonIvChance } from '../utils/pokemonStats'
import { chanceText } from './RarityBadge'
import { PokemonSprite } from './PokemonSprite'
import { ItemIcon } from './ItemIcon'
import { TypeIcon } from './TypeIcons'

function SummonPortrait({ id, name }: { id: string; name: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <PokemonSprite speciesId={id} name={name} side="icon" className="size-8 shrink-0" />
  return <img loading="lazy" decoding="async" alt="" className="size-8 shrink-0 object-contain"
    src={getSpriteUrls(id, 'front').primary} onError={() => setFailed(true)} />
}

function searchKey(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/ı/g, 'i').replace(/[^a-z0-9♀♂]/g, '')
}

export function SummonOdds({ gacha, payment, badgeCount }: { gacha: GachaState; payment: 'gold' | 'crystal'; badgeCount?: number }) {
  const [tier, setTier] = useState<EncounterTier>('Legendary')
  const [showSpecies, setShowSpecies] = useState(true)
  const [query, setQuery] = useState('')
  const term = searchKey(query)
  const [id, setId] = useState('')
  const [threshold, setThreshold] = useState(80)
  const [trial, setTrial] = useState(false)
  const paidReady = gacha.pity + 1 >= GACHA_PITY_LIMIT
  const trialReady = (gacha.trialPity ?? 0) + 1 >= GACHA_PITY_LIMIT
  const guarantee = trial && trialReady !== paidReady ? trialReady : paidReady
  const pool = useMemo(() => buildGachaPool(badgeCount), [badgeCount])
  const guaranteed = useMemo(() => guaranteedPool(pool, gacha), [pool, gacha])
  const groups = useMemo(() => {
    const raw = rarityOdds(payment).map(row => {
      const entries = (guarantee ? guaranteed : pool).filter(p => row.percent > 0 && p.rarity === row.rarity)
      return { ...row, entries: entries.sort((a, b) => a.summonWeight - b.summonWeight || a.name.localeCompare(b.name, 'tr')) }
    })
    const activeWeight = raw.reduce((sum, row) => sum + (row.entries.length > 0 ? row.percent : 0), 0)
    const hasLegendary = raw.some(row => row.rarity === 'Legendary' && row.entries.length > 0)
    const fallbackGuaranteeTier = [...raw].reverse().find(row => row.entries.length > 0)?.rarity
    return raw.map(row => ({
      ...row,
      chance: row.entries.length === 0
        ? 0
        : guarantee
          ? Number(hasLegendary ? row.rarity === 'Legendary' : row.rarity === fallbackGuaranteeTier)
          : activeWeight > 0 ? row.percent / activeWeight : 0,
    }))
  }, [guarantee, guaranteed, pool, payment])
  const candidateTier = guarantee || (payment === 'crystal' && tier === 'Common') ? 'Legendary' : tier
  const candidateGroup = groups.find(row => row.rarity === candidateTier)
  const group = candidateGroup && candidateGroup.entries.length > 0
    ? candidateGroup
    : [...groups].reverse().find(row => row.entries.length > 0) ?? groups[0]
  const selected = group.rarity
  const rows = useMemo(() => {
    const results = (term ? groups : [group]).flatMap(bucket => bucket.entries
      .filter(mon => !term || searchKey(mon.name).includes(term) || searchKey(mon.speciesId).includes(term))
      .map(mon => {
        const share = speciesShare(bucket.entries, mon, payment)
        return { mon, share, chance: share * bucket.chance, label: bucket.label }
      }))
    return term ? results.sort((a, b) => a.chance - b.chance) : results
  }, [group, groups, term, payment])
  const ivChance = summonIvChance(threshold, 100, payment)
  const ivBands = summonIvBandsFor(payment)
  const shinyOdds = payment === 'crystal' ? CRYSTAL_SHINY_ODDS : SHINY_ODDS
  return <section data-gacha-odds data-odds-payment={payment} className="summon-odds">
    <div className="odds-title">
      <h4><ChartNoAxesColumn size={19} />Olasılıklar</h4>
      <div>
        <button type="button" aria-pressed={showSpecies} onClick={() => setShowSpecies(true)}>Pokémon listesi</button>
        <button type="button" aria-pressed={!showSpecies} onClick={() => setShowSpecies(false)}>IV dağılımı</button>
      </div>
    </div>
    {paidReady !== trialReady && <div className="mb-2 grid grid-cols-2 gap-1">
      {['Koleksiyon', 'Deneme'].map((title, i) => <button key={title} type="button" aria-pressed={trial === !!i}
        onClick={() => setTrial(!!i)} className="min-h-10 rounded-lg text-sm font-bold aria-pressed:bg-[var(--paper)] aria-pressed:text-[var(--accent)]">{title}</button>)}
    </div>}
    <div className="summon-tiers">
      {groups.map(row => {
        const style = rarityStyle(row.rarity)
        const active = !(showSpecies && term) && row.rarity === selected
        return <button key={row.rarity} type="button" data-tier={row.rarity} aria-pressed={active}
          disabled={!row.entries.length} onClick={() => { setTier(row.rarity); setQuery(''); setId('') }}
          style={{'--tier': style.border, '--shade':style.bg} as React.CSSProperties}>
          <b>{row.entries.length ? chanceText(row.chance) : 'Kilitli'}</b>
          <span>{row.label}</span>
          <small>{row.entries.length} tür</small>
        </button>
      })}
    </div>
    <div className="summon-shiny-odds" data-shiny-odds={shinyOdds}>
      <b><ItemIcon item="shiny" />Shiny</b>
      <span>Tekli <b>1/{shinyOdds}</b></span>
      <span>10'luda en az bir <b>{chanceText(1 - (1 - 1 / shinyOdds) ** 10)}</b></span>
    </div>
    {guarantee && gacha.pinnedType && !guaranteed[0]?.types?.includes(gacha.pinnedType) &&
      <p className="text-xs">Seçili türde efsanevi yok. Tüm efsaneviler çekilişe katılır.</p>}
    {!showSpecies && <div className="summon-iv summon-scroll">
      <p className="text-sm font-extrabold">{group.label} · {chanceText(group.chance)}</p>
      <table data-iv-bands={selected} className="mt-1 w-full text-right text-xs tabular-nums">
        <thead className="text-[var(--muted)]"><tr>
          <th className="text-left">IV</th><th>Kademede</th><th>Tek çekiliş</th>
        </tr></thead>
        <tbody>{ivBands.map(({ min, max }) => {
          const share = summonIvChance(min, max, payment)
          return <tr key={min} className="border-b border-[var(--rule)] last:border-0">
            <th scope="row" className="py-1 text-left font-semibold">%{min}{max !== min && '–' + max}</th>
            <td><span className="odds-bar" style={{width: share*100+'%'}}/>{chanceText(share)}</td>
            <td className="font-bold">{'%' + (100 * group.chance * share).toLocaleString('tr-TR', { maximumFractionDigits: 4 })}</td>
          </tr>
        })}</tbody>
      </table>
      <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">Oranlar Shiny bonusundan öncedir. Shiny Pokémon’larda en az üç IV 31, kalanlar en az 21 olur.</p>
    </div>}
    {showSpecies && <div className="summon-list">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-3 focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent)]">
        <Search size={16} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
        <input aria-label="Pokémon ara" placeholder={guarantee ? 'Garanti havuzunda ara' : 'Tüm kademelerde Pokémon ara'}
          value={query} onChange={e => { setQuery(e.target.value); setId('') }}
          className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)]" />
        {query && <button type="button" aria-label="Aramayı temizle" onClick={() => { setQuery(''); setId('') }}
          className="-mr-2 grid size-9 place-items-center rounded-lg hover:bg-[var(--soft)]"><X size={16} /></button>}
      </div>
      <p role="status" className="my-2 text-xs text-[var(--muted)]">
        {term ? rows.length + ' sonuç' : group.label} · Sıradaki çağırmanın oranları
      </p>
      <div key={selected + term} className="odds-table summon-scroll">
        <table data-species-odds={selected} className="w-full table-fixed text-right text-xs tabular-nums">
          <thead className="sticky top-0 z-10 bg-[var(--soft)] text-[var(--muted)]">
            <tr><th className="w-[45%] px-2 py-2 text-left">Pokémon</th><th>Kademede</th><th className="pr-2">Tek çekiliş</th></tr>
          </thead>
          <tbody>
          {!rows.length && <tr><td colSpan={3} className="p-5 text-center text-[var(--muted)]">Bu çağırmada eşleşen Pokémon yok.</td></tr>}
          {rows.map(({ mon: chosen, share, chance, label }) => {
            const open = id === chosen.speciesId
            return <Fragment key={chosen.speciesId}>
              <tr data-species={chosen.speciesId} className="border-t border-[var(--rule)] hover:bg-[var(--soft)]">
                <th scope="row" className="text-left">
                  <button type="button" aria-expanded={open} onClick={() => setId(open ? '' : chosen.speciesId)}
                    className="flex min-h-12 w-full items-center gap-1.5 px-2 text-left font-bold [overflow-wrap:anywhere]">
                    <span aria-hidden="true" className="text-[var(--accent)]">{open ? '−' : '+'}</span>
                    <SummonPortrait id={chosen.speciesId} name={chosen.name} />
                    <span className="min-w-0">{chosen.name}{term && <small className="block text-[11px] text-[var(--muted)]">{label}</small>}</span>
                  </button>
                </th>
                <td>{chanceText(share)}</td>
                <td className="pr-2 font-bold text-[var(--accent)]">{chanceText(chance)}</td>
              </tr>
              {open && <tr><td colSpan={3} className="bg-[var(--soft)] p-3 text-left">
                    <div className="flex gap-2 items-center">
                      <PokemonSprite speciesId={chosen.speciesId} name={chosen.name} side="front" dexNumber={findPokedexTemplate(chosen.speciesId)?.dexNumber} className="h-12 w-12 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <b>{chosen.name}</b>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">{chosen.types.map(t => (
                          <span key={t} className="inline-flex items-center gap-1"><TypeIcon type={t} className="w-3 h-3" />{typeNames[t]}</span>
                        ))}</p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-2 text-xs tabular-nums">
                      <label className="flex items-center justify-between gap-2">En düşük IV
                        <select aria-label="En düşük IV" className="min-h-9 rounded-lg px-2 bg-[var(--soft)] text-[var(--ink)] font-bold"
                          value={threshold} onChange={e => setThreshold(Number(e.target.value))}>
                          {[50, 60, 70, 80, 90, 95, 99, 100].map(v => <option key={v} value={v}>%{v}</option>)}
                        </select>
                      </label>
                      <p className="flex flex-wrap justify-between gap-1"><span>Shiny bonusu öncesi IV ≥ %{threshold}</span><b>{chanceText(ivChance)}</b></p>
                      <p data-combined-chance className="flex flex-wrap justify-between gap-1 border-t border-[var(--rule)] pt-2"><span>Tek çekilişte ikisi birlikte</span><b>{chanceText(chance * ivChance)}</b></p>
                    </div>
              </td></tr>}
            </Fragment>
          })}</tbody>
        </table>
      </div>
    </div>}
  </section>
}
