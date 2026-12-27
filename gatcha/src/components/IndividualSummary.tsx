import { useI18n } from '../i18n'
import { MoveIcon } from './MoveIcon'
import type { PokemonInstance } from '../types/battle'
import { ivQuality } from '../utils/pokemonStats'
import { typeNames } from '../data/typeChart'
import { getMoveById, supportedAbility } from '../data/fullPokedexDb'

export function qualityName(label: string, lang: 'tr' | 'en') {
  if (lang === 'tr') return label
  return ({
    Kusursuz: 'Perfect', Olağanüstü: 'Exceptional', 'Çok iyi': 'Very good', İyi: 'Good', Orta: 'Average', Düşük: 'Low',
  } as Record<string, string>)[label] ?? label
}

export function abilityLabel(mon: PokemonInstance, lang = 'tr') {
  return supportedAbility(mon.ability.name) ? mon.ability.name : `${mon.ability.name} (${lang === 'en' ? 'inactive' : 'etkisiz'})`
}

export function attackTypes(mon: PokemonInstance, name = (type: PokemonInstance['types'][number]) => typeNames[type]) {
  return [...new Set(mon.moves.filter(m => m.category !== 'Status').map(m => name(m.type)))]
}

export function attackStyle(mon: PokemonInstance, lang = 'tr') {
  if (lang === 'en') return mon.stats.atk === mon.stats.spa ? 'Mixed' : mon.stats.atk > mon.stats.spa ? 'Physical' : 'Special'
  return mon.stats.atk === mon.stats.spa ? 'Karma' : mon.stats.atk > mon.stats.spa ? 'Fiziksel' : 'Özel'
}

export function IndividualSummary({ mon }: { mon: PokemonInstance }) {
  const { typeName, lang, t } = useI18n()
  const quality = ivQuality(mon.ivs)
  return <dl className="individual-facts" data-individual={mon.uid}>
    <dt>{t('details.level')}</dt><dd>Lv.{mon.level} · {attackStyle(mon, lang)}</dd>
    <dt>{t('details.quality')}</dt><dd>IV {lang === 'en' ? `${quality.percent}%` : `%${quality.percent}`} · {qualityName(quality.label, lang)}</dd>
    {mon.shiny && <><dt>★ Shiny</dt><dd>{quality.perfect} stat 31/31</dd></>}
    <dt>{t('details.ability')}</dt><dd>{abilityLabel(mon, lang)}</dd>
    <dt>{t('details.types')}</dt><dd>{attackTypes(mon, typeName).join(' / ') || t('details.support')}</dd>
    <dt>{t('details.moves')}</dt><dd>{mon.moves.map(m => (
      <span key={m.id} className="inline-block mr-2 my-0.5"><MoveIcon move={m} size={20} />{m.name}</span>
    ))}</dd>
    {mon.mirrorMoveId && <><dt>{t('details.mirror')}</dt><dd><MoveIcon move={mon.mirrorMoveId} size={20} />{getMoveById(mon.mirrorMoveId)?.name}</dd></>}
  </dl>
}
