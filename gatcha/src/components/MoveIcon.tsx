import type { MoveDefinition } from '../types/battle'
import moves from '../data/fullMoves.json'
import { ITEMS } from '../data/pokemonData'
import { SHOP_CATALOG } from '../data/shop'
import { ItemIcon, type itemArt } from './ItemIcon'
import { CampArt, EggArt } from './CampArt'
import { BERRY_DEFS, CAMP_RECIPES } from '../utils/campCooking'
import { EGG_VARIANT_INFO, type EggVariant } from '../utils/eggIncubator'
import { spriteUrl } from '../utils/assetUrl'

type MoveRef = Pick<MoveDefinition, 'id'> | string

export function MoveIcon({ move, size }: { move: MoveRef; size?: number }) {
  const id = (typeof move === 'string' ? move : move.id).toLowerCase().replace(/[^a-z0-9]/g, '')
  return (
    <img src={spriteUrl(`sprites/moves/${id}.webp`)} data-move-icon={id}
      className={size ? 'inline-move-icon' : undefined}
      loading={size ? 'lazy' : 'eager'} alt="" draggable={false}
      width={size ?? 112} height={size ?? 112} />
  )
}

// Battle messages and rewards use display names, including localized healing items.
const items = new Map<string, keyof typeof itemArt>([
  ...Object.values(ITEMS).map(item => [item.name, item.iconKind] as const),
  ...SHOP_CATALOG.map(item => [item.name, item.key] as const),
  ['Master Ball', 'masterball'], ['İksir', 'potion'], ['Süper İksir', 'superPotion'],
  ['Hiper İksir', 'hyperPotion'], ['Canlandırıcı', 'revive'],
])
const foods = new Map([...BERRY_DEFS, ...CAMP_RECIPES].map(food => [food.name, food.id] as const))
const eggs = new Map((Object.keys(EGG_VARIANT_INFO) as EggVariant[]).map(variant => [EGG_VARIANT_INFO[variant].name, variant] as const))
const names = [...Object.values(moves).map(m => m.name), ...items.keys(), ...foods.keys(), ...eggs.keys()]
  .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
const labels = new RegExp(`(?<![\\p{L}\\d])(${names.sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\d])`, 'u')

export function MoveText({ text }: { text: string }) {
  return <>{text.split(labels).map((part, i) => {
    if (i % 2 === 0) return part
    const item = items.get(part)
    const food = foods.get(part)
    const egg = eggs.get(part)
    const iconClass = 'inline-block align-middle size-5 mr-1'
    return <span key={i} data-camp-food={food}>{item ? <ItemIcon item={item} className={iconClass} />
      : food ? <CampArt id={food} className={iconClass} />
      : egg ? <EggArt variant={egg} className={iconClass} />
      : <MoveIcon move={part} size={18} />}{part}</span>
  })}</>
}
