import type { PokemonInstance } from '../types/battle'
import { useI18n } from '../i18n'
import { rarityStyle } from '../utils/gacha'
import { speciesTier } from '../utils/gachaPool'
import { ivQuality, summonIvChance } from '../utils/pokemonStats'

export function chanceText(p: number, lang: 'tr' | 'en' = 'tr') {
  if (p < 1 && p >= 0.9999) return lang === 'en' ? '>99.99%' : '>%99,99'
  const number = (Math.max(0, p) * 100).toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', { maximumSignificantDigits: 4 })
  return lang === 'en' ? number + '%' : '%' + number
}

export function RarityBadge({ mon, quality = false }: { mon: Pick<PokemonInstance, 'speciesId' | 'ivs'>, quality?: boolean }) {
  const { t, lang } = useI18n()
  const tier = speciesTier(mon.speciesId)
  const style = rarityStyle(tier)
  return <span className="inline-flex flex-wrap items-center justify-center gap-1 text-[11px] font-bold leading-4">
    <span data-rarity={tier} className="rounded-md px-1.5 py-0.5" style={{ color: style.color, background: style.bg }}>{t(`rarity.${tier}` as const)}</span>
    {quality && <span className="tabular-nums">IV {chanceText(ivQuality(mon.ivs).percent / 100, lang)}</span>}
  </span>
}

export function IndividualOdds({ mon, payment = 'gold' }: { mon: PokemonInstance; payment?: 'gold' | 'crystal' | 'orb' }) {
  const { t, lang } = useI18n()
  const { percent } = ivQuality(mon.ivs)
  return <div className="text-[11px] leading-4" data-iv-chance>
    {t('odds.ivBeforeShiny', { threshold: percent })} · <b>{chanceText(summonIvChance(percent, 100, payment), lang)}</b>
  </div>
}
