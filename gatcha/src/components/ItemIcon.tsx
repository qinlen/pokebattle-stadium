import type { BallType, ItemDefinition } from '../types/battle'
import type { ShopKey } from '../data/shop'
import gold from '../assets/items/gold.png'
import evoCrystal from '../assets/items/crystal.png'
import gift from '../assets/items/daily-gift.png'
import shiny from '../assets/items/shiny-star.png'
import pokeball from '../assets/items/pokeball.webp'
import greatball from '../assets/items/greatball.webp'
import ultraball from '../assets/items/ultraball.webp'
import masterball from '../assets/items/masterball.webp'
import potion from '../assets/items/voyage-potion.webp'
import superPotion from '../assets/items/voyage-superPotion.webp'
import hyperPotion from '../assets/items/voyage-hyperPotion.webp'
import revive from '../assets/items/voyage-revive.webp'
import boots from '../assets/items/boots.webp'
import eviolite from '../assets/items/eviolite.webp'
import berry from '../assets/items/berry.webp'
import leftovers from '../assets/items/leftovers.webp'
import orb from '../assets/items/orb.webp'
import band from '../assets/items/band.webp'
import sash from '../assets/items/sash.webp'
import bag from '../assets/items/bag.webp'
import skillShard from '../assets/items/skillShard.webp'
import xpCandyS from '../assets/items/voyage-xpCandyS.webp'
import xpCandyM from '../assets/items/voyage-xpCandyM.webp'
import xpCandyL from '../assets/items/voyage-xpCandyL.webp'
import summonShard from '../assets/items/voyage-summonShard.webp'
import summonOrb from '../assets/items/voyage-summonOrb.webp'

export const itemArt = {
  gold, evoCrystal, gift, shiny, bag, skillShard,
  pokeball, greatball, ultraball, masterball,
  potion, superPotion, hyperPotion, revive,
  boots, eviolite, berry, leftovers, orb, band, sash,
  xpCandyS, xpCandyM, xpCandyL,
  summonShard, summonOrb,
} satisfies Record<ShopKey | BallType | ItemDefinition['iconKind'] | 'gold' | 'gift' | 'shiny' | 'bag' | 'summonShard' | 'summonOrb', string>

export function BattleBall({ item }: { item: BallType }) {
  return <>
    <div><ItemIcon item={item} /></div>
    <div><ItemIcon item={item} /></div>
    <i />
  </>
}

export function ItemIcon({ item, className = 'item-icon' }: { item: keyof typeof itemArt; className?: string }) {
  return <img className={`${className} object-contain`} data-item-icon={item}
    src={itemArt[item]} alt="" draggable={false} />
}
