import type { PokemonInstance } from '../types/battle'
import type { Journal } from './adventure'
import { partnerMissions, paths, routeOf, type PartnerMission } from '../data/partnerRoutes'
import { STARTER_AVATAR_IDS } from './avatarUnlock'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { WORLD_REGIONS } from '../data/worldMaps'

export interface Partner {
  uid: string
  origin: string
  form: string
  wins: number
  regions: string[]
}

// Evrim, laboratuvar kaydını ve benzersiz kimliği korur. Avatar veya takım sırası yoldaşı belirlemez.
export function originOf(mon: PokemonInstance) {
  if (mon.caughtBiome !== "Professor's Lab") return
  let id = mon.speciesId
  for (let i = 0; i < 3 && id; i++) {
    if (STARTER_AVATAR_IDS.includes(id)) return id
    id = findPokedexTemplate(id)?.prevo ?? ''
  }
}

export function restorePartner(j: Journal, owned: PokemonInstance[], raw?: Partner): Journal {
  const lab = owned.filter(mon => mon.caughtBiome === "Professor's Lab")
  const mon = lab.find(m => m.uid === raw?.uid) ?? (lab.length === 1 ? lab[0] : undefined)
  const origin = mon && originOf(mon)
  if (!mon || !origin) return j
  const previous = raw?.uid === mon.uid && raw.origin === origin ? raw : undefined
  const wins = previous && Number.isSafeInteger(previous.wins) && previous.wins >= 0 ? previous.wins : 0
  const regions = WORLD_REGIONS.filter(r => Array.isArray(previous?.regions) && previous.regions.includes(r.id)).map(r => r.id)
  return { ...j, partner: { uid: mon.uid, origin, form: mon.speciesId, wins, regions } }
}

export function recordPartner(j: Journal, party: PokemonInstance[], region?: string, participants?: Set<string>): Journal {
  const p = j.partner
  if (!p) return j
  const mon = party.find(m => m.uid === p.uid)
  if (!mon) return j
  const won = !!region && participants?.has(p.uid)
  if (!won && p.form === mon.speciesId) return j
  const regions = won && !p.regions.includes(region) ? [...p.regions, region] : p.regions
  return { ...j, partner: { ...p, form: mon.speciesId, wins: p.wins + (won ? 1 : 0), regions } }
}

export function missionOf(j: Journal, region: string) {
  const partner = j.partner
  if (!partner) return
  const route = routeOf(partner.origin)
  return partnerMissions.find(m => m.route === route && m.region === region)
}

export function siteSolved(j: Journal, mission: PartnerMission) {
  return j.entries[mission.id]?.credit[0]?.includes(mission.id) ?? false
}

export function siteAccess(j: Journal, party: PokemonInstance[], region: string, pos: { x: number; y: number }) {
  const mission = missionOf(j, region)
  const partner = party.find(m => m.uid === j.partner?.uid)
  if (!mission || !j.entries[mission.id] || pos.x !== mission.x || pos.y !== mission.y ||
    !partner || partner.fainted || partner.currentHp <= 0) return
  return mission
}

export function bond(j: Journal) {
  const p = j.partner
  if (!p) return
  const route = routeOf(p.origin)
  const completed = partnerMissions.filter(m => m.route === route && j.entries[m.id]?.finished)
  const score = p.wins + completed.length * 3
  const rank = score >= 18 ? 3 : score >= 8 ? 2 : score >= 3 ? 1 : 0
  const name = findPokedexTemplate(p.form)!.name
  const first = findPokedexTemplate(p.origin)!.name
  const title = ['İlk adımlar','Güven','Uyum','Can dostu'][rank]
  return { ...p, rank, title, score, name, first, completed, path: paths[route], route }
}

export function evolutionMemory(origin: string, form: string) {
  const path = paths[routeOf(origin)]
  return findPokedexTemplate(form)?.prevo === origin ? path.first : path.last
}

export function partnerEnding(j: Journal) {
  const b = bond(j)
  if (!b) return ''
  const tail = b.rank === 3 ? ' Bir işaretine bile gerek kalmadı. Artık adımlarınız aynı anda başlıyor.' : ''
  return ' ' + b.name + ' yanında durdu. ' + (b.completed.length ? b.path.ending :
    'Bunca yolun sonunda ilk karşılaştığınız laboratuvarı hatırladın. O gün de sana böyle bakmıştı.') + tail
}
