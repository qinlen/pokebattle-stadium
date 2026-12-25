import { MoveIcon } from './MoveIcon'
import type { PokemonInstance } from '../types/battle'
import { ivQuality } from '../utils/pokemonStats'
import { typeNames } from '../data/typeChart'
import { getMoveById, supportedAbility } from '../data/fullPokedexDb'

export function abilityLabel(mon: PokemonInstance) {
  return supportedAbility(mon.ability.name) ? mon.ability.name : `${mon.ability.name} (etkisiz)`
}

export function attackTypes(mon: PokemonInstance) {
  return [...new Set(mon.moves.filter(m => m.category !== 'Status').map(m => typeNames[m.type]))]
}

export function attackStyle(mon: PokemonInstance) {
  return mon.stats.atk === mon.stats.spa ? 'Karma' : mon.stats.atk > mon.stats.spa ? 'Fiziksel' : 'Özel'
}

export function IndividualSummary({ mon }: { mon: PokemonInstance }) {
  const quality = ivQuality(mon.ivs)
  return <dl className="individual-facts" data-individual={mon.uid}>
    <dt>Seviye</dt><dd>Lv.{mon.level} · {attackStyle(mon)} saldırı</dd>
    <dt>Kalite</dt><dd>IV %{quality.percent} · {quality.label}</dd>
    {mon.shiny && <><dt>★ Shiny</dt><dd>{quality.perfect} stat 31/31</dd></>}
    <dt>Yetenek</dt><dd>{abilityLabel(mon)}</dd>
    <dt>Saldırı türü</dt><dd>{attackTypes(mon).join(' / ') || 'Destek hamleleri'}</dd>
    <dt>Hamleler</dt><dd>{mon.moves.map(m => (
      <span key={m.id} className="inline-block mr-2 my-0.5"><MoveIcon move={m} size={20} />{m.name}</span>
    ))}</dd>
    {mon.mirrorMoveId && <><dt>Ayna</dt><dd><MoveIcon move={mon.mirrorMoveId} size={20} />{getMoveById(mon.mirrorMoveId)?.name}</dd></>}
  </dl>
}
