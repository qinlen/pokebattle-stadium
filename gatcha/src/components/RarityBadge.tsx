import type { PokemonInstance } from '../types/battle'
import { rarityStyle } from '../utils/gacha'
import { speciesTier } from '../utils/gachaPool'
import { ivQuality, summonIvChance } from '../utils/pokemonStats'

export function chanceText(p: number) {
  if (p <= 0) return '%0'
  if (p < 1 && p >= 0.9999) return '>%99,99'
  return '%' + (p * 100).toLocaleString('tr-TR', { maximumSignificantDigits: 4 })
}

export function RarityBadge({ mon, quality = false }: { mon: Pick<PokemonInstance, 'speciesId' | 'ivs'>, quality?: boolean }) {
  const tier = speciesTier(mon.speciesId)
  const style = rarityStyle(tier)
  return <span className="inline-flex flex-wrap items-center justify-center gap-1 text-[11px] font-bold leading-4">
    <span data-rarity={tier} className="rounded-md px-1.5 py-0.5" style={{ color: style.color, background: style.bg }}>{style.label}</span>
    {quality && <span className="tabular-nums">IV %{ivQuality(mon.ivs).percent}</span>}
  </span>
}

export function IndividualOdds({ mon, payment = 'gold' }: { mon: PokemonInstance; payment?: 'gold' | 'crystal' | 'orb' }) {
  const { percent } = ivQuality(mon.ivs)
  return <div className="text-[11px] leading-4" data-iv-chance>
    Sunakta bonus öncesi IV ≥ %{percent} · <b>{chanceText(summonIvChance(percent, 100, payment))}</b>
  </div>
}
