import { useEventRates } from '../services/useLiveBulletin'
import { useI18n } from '../i18n'
import { getSpriteUrls } from '../data/pokemonData'
import { Fragment, useMemo, useState, type CSSProperties } from 'react'
import { ChartNoAxesColumn, ChevronRight, Search, X } from 'lucide-react'
import type { EncounterTier } from '../types/battle'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { CRYSTAL_SHINY_ODDS, ORB_SHINY_ODDS, SHINY_ODDS } from '../data/encounters'
import { WeightBadge } from './EventIcon'
import { adjustedPool, speciesShare, guaranteedPool, rarityOdds, rarityStyle, GACHA_PITY_LIMIT, type GachaCost, type GachaState } from '../utils/gacha'
import { buildGachaPool } from '../utils/gachaPool'
import { summonIvBandsFor, summonIvChance } from '../utils/pokemonStats'
import {
  calculateShinyOddsBreakdown,
  formatShinyCompactRatio,
  formatShinyOddsSummary,
  formatShinyRatio,
} from '../utils/eventBonuses'
import { chanceText } from './RarityBadge'
import { PokemonSprite } from './PokemonSprite'
import { ItemIcon } from './ItemIcon'
import { TypeIcon } from './TypeIcons'

const ACCORDION_ORDER: EncounterTier[] = ['Legendary', 'Epic', 'Rare', 'Uncommon', 'Common']

function SummonPortrait({ id, name }: { id: string; name: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <PokemonSprite speciesId={id} name={name} side="icon" className="size-8 shrink-0" />
  return <img loading="lazy" decoding="async" alt="" className="size-8 shrink-0 object-contain"
    src={getSpriteUrls(id, 'front').primary} onError={() => setFailed(true)} />
}

function searchKey(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/ı/g, 'i').replace(/[^a-z0-9♀♂]/g, '')
}

export function SummonOdds({ gacha, payment }: { gacha: GachaState; payment: GachaCost['kind'] }) {
  const { shiny, boosts } = useEventRates()
  const { lang, t, typeName } = useI18n()
  const [ivTier, setIvTier] = useState<EncounterTier>('Legendary')
  const [openTiers, setOpenTiers] = useState<Partial<Record<EncounterTier, boolean>>>({})
  const [showSpecies, setShowSpecies] = useState(true)
  const [query, setQuery] = useState('')
  const term = searchKey(query)
  const [id, setId] = useState('')
  const [threshold, setThreshold] = useState(80)
  const [trial, setTrial] = useState(false)
  const paidReady = gacha.pity + 1 >= GACHA_PITY_LIMIT
  const trialReady = (gacha.trialPity ?? 0) + 1 >= GACHA_PITY_LIMIT
  const guarantee = trial && trialReady !== paidReady ? trialReady : paidReady
  const pool = useMemo(() => adjustedPool(buildGachaPool(), boosts), [boosts])
  const guaranteed = useMemo(() => guaranteedPool(pool, gacha), [pool, gacha])

  const groups = useMemo(() => {
    const raw = rarityOdds(payment, pool).map(row => {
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

  const accordionGroups = useMemo(() => {
    const byRarity = new Map(groups.map(row => [row.rarity, row]))
    return ACCORDION_ORDER.map(rarity => {
      const bucket = byRarity.get(rarity)!
      const filtered = term
        ? bucket.entries.filter(mon => searchKey(mon.name).includes(term) || searchKey(mon.speciesId).includes(term))
        : bucket.entries
      const rows = filtered.map(mon => {
        const share = speciesShare(bucket.entries, mon, payment)
        return { mon, share, chance: share * bucket.chance }
      })
      return {
        ...bucket,
        filteredCount: rows.length,
        rows: term ? rows.sort((a, b) => b.chance - a.chance) : rows,
      }
    })
  }, [groups, term, payment])

  const totalMatches = useMemo(
    () => accordionGroups.reduce((sum, row) => sum + row.filteredCount, 0),
    [accordionGroups],
  )
  const anyOpen = ACCORDION_ORDER.some(rarity => openTiers[rarity])

  const candidateTier = guarantee || (payment !== 'gold' && ivTier === 'Common') ? 'Legendary' : ivTier
  const candidateGroup = groups.find(row => row.rarity === candidateTier)
  const group = candidateGroup && candidateGroup.entries.length > 0
    ? candidateGroup
    : [...groups].reverse().find(row => row.entries.length > 0) ?? groups[0]
  const selected = group.rarity

  const rarityLabel = (rarity: EncounterTier) => t(`rarity.${rarity}` as const)
  const pct = (p: number) => chanceText(p, lang)
  const formatPct = (val: number) => lang === 'en'
    ? `${val.toLocaleString('en-US', { maximumFractionDigits: 4 })}%`
    : `%${val.toLocaleString('tr-TR', { maximumFractionDigits: 4 })}`
  const ivChance = summonIvChance(threshold, 100, payment)
  const ivBands = summonIvBandsFor(payment)
  const baseShinyDenom = payment === 'orb' ? ORB_SHINY_ODDS : payment === 'crystal' ? CRYSTAL_SHINY_ODDS : SHINY_ODDS
  const shinyBreakdown = calculateShinyOddsBreakdown({
    baseDenominator: baseShinyDenom,
    modifiers: [{ id: 'event', label: lang === 'en' ? 'Event' : 'Etkinlik', multiplier: shiny }],
  })
  const shinyOdds = shinyBreakdown.effectiveDenominator

  const toggleTier = (rarity: EncounterTier) => {
    setOpenTiers(prev => ({ ...prev, [rarity]: !prev[rarity] }))
  }

  return <section data-gacha-odds data-odds-payment={payment} className="summon-odds">
    <div className="odds-title">
      <h4><ChartNoAxesColumn size={19} />{t('odds.title')}</h4>
      <div>
        <button type="button" aria-pressed={showSpecies} onClick={() => setShowSpecies(true)}>{t('odds.listTab')}</button>
        <button type="button" aria-pressed={!showSpecies} onClick={() => setShowSpecies(false)}>{t('odds.ivTab')}</button>
      </div>
    </div>
    {paidReady !== trialReady && <div className="mb-2 grid grid-cols-2 gap-1">
      {[t('odds.collectionTab'), t('odds.trialTab')].map((title, i) => <button key={title} type="button" aria-pressed={trial === !!i}
        onClick={() => setTrial(!!i)} className="min-h-10 rounded-lg text-sm font-bold aria-pressed:bg-[var(--paper)] aria-pressed:text-[var(--accent)]">{title}</button>)}
    </div>}
    <div className="summon-shiny-odds" data-shiny-odds={shinyOdds} title={formatShinyOddsSummary(shinyBreakdown, lang)}>
      <b><ItemIcon item="shiny" />Shiny{shiny > 1 && ' ×' + shiny}</b>
      <span>
        {t('odds.single')}{' '}
        <b>{shinyBreakdown.isBoosted ? formatShinyCompactRatio(shinyBreakdown, lang) : formatShinyRatio(shinyBreakdown.baseDenominator, lang)}</b>
      </span>
      <span>{t('odds.tenAtLeastOne')} <b>{pct(1 - (1 - shinyBreakdown.effectiveProbability) ** 10)}</b></span>
      {shinyBreakdown.isBoosted && (
        <small className="text-[11px] opacity-80">
          {lang === 'en' ? 'Chance-based · not guaranteed' : 'Şansa bağlı · garanti değil'}
        </small>
      )}
    </div>
    {guarantee && gacha.pinnedType && !guaranteed[0]?.types?.includes(gacha.pinnedType) &&
      <p className="text-xs">{t('odds.noPinnedLegend')}</p>}
    {!showSpecies && <>
      <div className="summon-tiers">
        {groups.map(row => {
          const style = rarityStyle(row.rarity)
          const active = row.rarity === selected
          const tierBoost = boosts['rarity:' + row.rarity] ?? 1
          return <button key={row.rarity} type="button" data-tier={row.rarity} aria-pressed={active}
            disabled={!row.entries.length || row.chance <= 0} onClick={() => setIvTier(row.rarity)}
            style={{ '--tier': style.border, '--shade': style.bg } as CSSProperties}>
            <b>{row.entries.length && row.chance > 0 ? pct(row.chance) : pct(0)}</b>
            <span className="inline-flex items-center gap-1">{rarityLabel(row.rarity)}</span>
            {tierBoost > 1 && <WeightBadge factor={tierBoost} />}
            <small>{t('odds.speciesCount', { count: row.entries.length })}</small>
          </button>
        })}
      </div>
      <div className="summon-iv summon-scroll">
        <p className="text-sm font-extrabold">{rarityLabel(selected)} · {pct(group.chance)}</p>
        <table data-iv-bands={selected} className="mt-1 w-full text-right text-xs tabular-nums">
          <thead className="text-[var(--muted)]"><tr>
            <th className="text-left">IV</th><th>{t('odds.colInTier')}</th><th>{t('odds.colPerPull')}</th>
          </tr></thead>
          <tbody>{ivBands.map(({ min, max }) => {
            const share = summonIvChance(min, max, payment)
            return <tr key={min} className="border-b border-[var(--rule)] last:border-0">
              <th scope="row" className="py-1 text-left font-semibold">{lang === 'en' ? `${min}${max !== min ? '–' + max : ''}%` : `%${min}${max !== min ? '–' + max : ''}`}</th>
              <td><span className="odds-bar" style={{ width: share * 100 + '%' }} />{pct(share)}</td>
              <td className="font-bold">{formatPct(100 * group.chance * share)}</td>
            </tr>
          })}</tbody>
        </table>
        <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{t('odds.ivNote')}</p>
      </div>
    </>}
    {showSpecies && <div className="summon-list">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-3 focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent)]">
        <Search size={16} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
        <input aria-label={t('odds.searchAria')} placeholder={guarantee ? t('odds.searchGuaranteed') : t('odds.searchAll')}
          value={query} onChange={e => { setQuery(e.target.value); setId('') }}
          className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--muted)]" />
        {query && <button type="button" aria-label={t('odds.clearSearch')} onClick={() => { setQuery(''); setId('') }}
          className="-mr-2 grid size-9 place-items-center rounded-lg hover:bg-[var(--soft)]"><X size={16} /></button>}
      </div>
      <div className="odds-status-bar">
        <p role="status" className="text-xs text-[var(--muted)]">
          {term ? t('odds.resultsCount', { count: totalMatches }) : t('odds.clickRarityHint')}
        </p>
        {!term && anyOpen ? (
          <button type="button" className="odds-collapse-all" onClick={() => { setOpenTiers({}); setId('') }}>
            {t('odds.collapseAll')}
          </button>
        ) : (
          <span className="text-[11px] text-[var(--muted)]">{t('odds.nextPullRates')}</span>
        )}
      </div>
      <div className="odds-accordion summon-scroll" data-odds-accordion>
        {term && totalMatches === 0 && (
          <p className="rounded-xl border border-[var(--rule)] p-5 text-center text-xs text-[var(--muted)]">{t('odds.empty')}</p>
        )}
        {accordionGroups.map(row => {
          if (term && row.filteredCount === 0) return null
          const style = rarityStyle(row.rarity)
          const available = row.entries.length > 0 && row.chance > 0
          const expanded = available && (term ? row.filteredCount > 0 : Boolean(openTiers[row.rarity]))
          const rarityBoost = boosts['rarity:' + row.rarity] ?? 1
          return (
            <div
              key={row.rarity}
              className="odds-acc-group"
              data-open={expanded}
              data-unavailable={!available || undefined}
              style={{ '--tier': style.border, '--shade': style.bg, '--pill-ink': style.color } as CSSProperties}
            >
              <button
                type="button"
                className="odds-acc-head"
                data-tier={row.rarity}
                data-accordion-tier={row.rarity}
                aria-expanded={expanded}
                disabled={!available}
                onClick={() => toggleTier(row.rarity)}
              >
                <span className="odds-acc-left">
                  <ChevronRight size={17} aria-hidden="true" className="odds-acc-chevron" />
                  <span className="odds-acc-pill">{rarityLabel(row.rarity)}</span>
                  {rarityBoost > 1 && <WeightBadge factor={rarityBoost} />}
                  <span className="odds-acc-count">
                    {t('odds.speciesCount', { count: term ? row.filteredCount : row.entries.length })}
                  </span>
                  {guarantee && row.rarity === 'Legendary' && available && (
                    <span className="odds-acc-guarantee">{t('summon.guaranteeShort')}</span>
                  )}
                </span>
                <span className="odds-acc-right">
                  {available ? (
                    <b className="odds-acc-pct">{pct(row.chance)}</b>
                  ) : (
                    <span className="odds-acc-empty-tag">{pct(0)} · {t('odds.notInBanner')}</span>
                  )}
                </span>
              </button>
              {expanded && (
                <div className="odds-acc-body summon-scroll">
                  <table data-species-odds={row.rarity} className="w-full table-fixed text-right text-xs tabular-nums">
                    <thead className="sticky top-0 z-10 bg-[var(--soft)] text-[var(--muted)]">
                      <tr>
                        <th className="w-[46%] px-2 py-2 text-left">Pokémon</th>
                        <th>{t('odds.colInTier')}</th>
                        <th className="pr-2">{t('odds.colPerPull')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {row.rows.map(({ mon: chosen, share, chance }) => {
                        const open = id === chosen.speciesId
                        const speciesBoost = boosts['species:' + chosen.speciesId] ?? 1
                        const rowBoost = speciesBoost > rarityBoost ? speciesBoost : 1
                        return <Fragment key={chosen.speciesId}>
                          <tr data-species={chosen.speciesId} className="border-t border-[var(--rule)] hover:bg-[var(--soft)]">
                            <th scope="row" className="text-left">
                              <button type="button" aria-expanded={open} onClick={() => setId(open ? '' : chosen.speciesId)}
                                className="flex min-h-12 w-full items-center gap-1.5 px-2 text-left font-bold [overflow-wrap:anywhere]">
                                <span aria-hidden="true" className="text-[var(--accent)]">{open ? '−' : '+'}</span>
                                <SummonPortrait id={chosen.speciesId} name={chosen.name} />
                                <span className="min-w-0 inline-flex flex-wrap items-center gap-1.5">{chosen.name}{rowBoost > 1 && <WeightBadge factor={rowBoost} />}</span>
                              </button>
                            </th>
                            <td>{pct(share)}</td>
                            <td className="pr-2 font-bold text-[var(--accent)]">{pct(chance)}</td>
                          </tr>
                          {open && <tr><td colSpan={3} className="bg-[var(--soft)] p-3 text-left">
                            <div className="flex gap-2 items-center">
                              <PokemonSprite speciesId={chosen.speciesId} name={chosen.name} side="front" dexNumber={findPokedexTemplate(chosen.speciesId)?.dexNumber} className="h-12 w-12 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <b>{chosen.name}</b>
                                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">{chosen.types.map(tp => (
                                  <span key={tp} className="inline-flex items-center gap-1"><TypeIcon type={tp} className="w-3 h-3" />{typeName(tp)}</span>
                                ))}</p>
                              </div>
                            </div>
                            <div className="mt-3 space-y-2 text-xs tabular-nums">
                              <label className="flex items-center justify-between gap-2">{t('odds.minIv')}
                                <select aria-label={t('odds.minIv')} className="min-h-9 rounded-lg px-2 bg-[var(--soft)] text-[var(--ink)] font-bold"
                                  value={threshold} onChange={e => setThreshold(Number(e.target.value))}>
                                  {[50, 60, 70, 80, 90, 95, 99, 100].map(v => <option key={v} value={v}>{lang === 'en' ? `${v}%` : `%${v}`}</option>)}
                                </select>
                              </label>
                              <p className="flex flex-wrap justify-between gap-1"><span>{t('odds.ivBeforeShiny', { threshold })}</span><b>{pct(ivChance)}</b></p>
                              <p data-combined-chance className="flex flex-wrap justify-between gap-1 border-t border-[var(--rule)] pt-2"><span>{t('odds.combinedPerPull')}</span><b>{pct(chance * ivChance)}</b></p>
                            </div>
                          </td></tr>}
                        </Fragment>
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>}
  </section>
}
