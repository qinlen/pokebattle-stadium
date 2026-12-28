import { campaign, goalParts, tasks, type Goal, type Task } from '../data/campaign'
import { partnerMissions } from '../data/partnerRoutes'
import { missionOf, type Partner } from './partner'
import { errands, questArchetype, type QuestArchetype } from '../data/errands'
import { WORLD_REGIONS, isWalkableTile, wasOpenSquare } from '../data/worldMaps'
import type { InventoryState, MapTileType } from '../types/rpg'
import type { EncounterPeriod } from './dayNight'

export const SHRINE_TILES = 8
export const SHRINE_WINS = 2
export const SIDE_LIMIT = 3
export const DECLINE_COOLDOWN_STEPS = 36
const RECENT_ARCHETYPE_LIMIT = 3
const VALID_ARCHETYPES = new Set<QuestArchetype>(['explore', 'battle', 'hunt', 'field'])

export type Entry = { won?: boolean; path: number; credit: string[][]; finished: boolean; claimed: boolean }
type Charge = { squares: string[]; wins: number }
export interface Journal {
  /** undefined = otomatik, null = kapalı, diğer değerler sabitlenen görev. */
  tracked?: string | null
  partner?: Partner
  steps: number
  entries: Record<string, Entry>
  charges: Record<string, Charge>
  declined: Record<string, number>
  /** Son tamamlanan yan görevlerin arketipleri (tekrar önleme için). */
  recentArchetypes?: QuestArchetype[]
}
export const emptyJournal = (): Journal => ({ steps: 0, entries: {}, charges: {}, declined: {}, recentArchetypes: [] })
export type Quest = typeof campaign[number] | typeof errands[number] | typeof partnerMissions[number]
export const quests: Quest[] = [...campaign, ...errands, ...partnerMissions]
export const questById = new Map(quests.map(q => [q.id, q]))
export const goalsOf = (q: Quest, path: number): Goal[] => 'paths' in q ? q.paths[path].goals : q.goals
export const nextScene = (j: Journal) => campaign.find(q => !j.entries[q.id]?.finished)
export const chargeOf = (j: Journal, region: string): Charge => j.charges[region] ?? { squares: [], wins: 0 }
export const charged = (c: Charge) => c.squares.length >= SHRINE_TILES && c.wins >= SHRINE_WINS

export function spendCharge(j: Journal, region: string) {
  if (!charged(chargeOf(j, region))) return j
  return advance({ ...j, charges: { ...j.charges, [region]: { squares: [], wins: 0 } } }, region, { call: true })
}

export function goalProgress(q: Quest, entry: Entry) {
  return goalsOf(q, entry.path).map((goal, i) => {
    const [task, total] = goalParts(goal)
    const count = entry.credit[i].length
    const label = task === 'witness' && entry.won ? 'Kampa dön' : tasks[task]
    return { task, total, count, label }
  })
}

export function done(q: Quest, entry: Entry) {
  return goalsOf(q, entry.path).every((g, i) => entry.credit[i].length >= goalParts(g)[1])
}

export function questStatus(j: Journal, q: Quest) {
  const entry = j.entries[q.id]
  if (!entry) return 'available'
  if (entry.finished) return entry.claimed ? 'claimed' : 'reward'
  return done(q, entry) ? 'ready' : 'active'
}

export function restoreJournal(input: unknown) {
  const j = emptyJournal()
  if (!input || typeof input !== 'object') return j
  const raw = input as Journal
  if (Number.isSafeInteger(raw.steps) && raw.steps >= 0) j.steps = raw.steps
  for (const r of WORLD_REGIONS) {
    const c = raw.charges?.[r.id]
    if (!c || !Array.isArray(c.squares)) continue
    const squares = [...new Set(c.squares.filter(p => {
      if (typeof p !== 'string' || !/^\d+,\d+$/.test(p)) return false
      const [x, y] = p.split(',').map(Number)
      return p === x + ',' + y && (isWalkableTile(r.tiles[y]?.[x]) || wasOpenSquare(r.id, x, y)) && !r.npcs.some(n => n.x === x && n.y === y)
    }))]
    j.charges[r.id] = { squares: squares.slice(0, SHRINE_TILES),
      wins: Number.isInteger(c.wins) && c.wins >= 0 ? Math.min(SHRINE_WINS, c.wins) : 0 }
  }
  for (const q of quests) {
    const until = raw.declined?.[q.id]
    if (Number.isSafeInteger(until) && until > j.steps) j.declined[q.id] = Math.min(until, j.steps + DECLINE_COOLDOWN_STEPS)
    const e = raw.entries?.[q.id]
    if (!e || !Array.isArray(e.credit)) continue
    const path = 'paths' in q && e.path === 1 ? 1 : 0
    const credit = goalsOf(q, path).map((g, i) => Array.isArray(e.credit[i])
      ? [...new Set(e.credit[i].filter(v => typeof v === 'string' && v.length > 0 && v.length < 100))].slice(0, goalParts(g)[1])
      : [])
    const entry = { path, credit, won: e.won === true, finished: false, claimed: false }
    if ('route' in q && credit[0][0] !== q.id) credit[0] = []
    entry.finished = e.finished === true && done(q, entry)
    entry.claimed = e.claimed === true && entry.finished
    j.entries[q.id] = entry
  }
  if (Array.isArray(raw.recentArchetypes)) {
    j.recentArchetypes = raw.recentArchetypes
      .filter((a): a is QuestArchetype => typeof a === 'string' && VALID_ARCHETYPES.has(a as QuestArchetype))
      .slice(-RECENT_ARCHETYPE_LIMIT)
  }
  if (raw.tracked === null || (typeof raw.tracked === 'string' && trackable(j, raw.tracked))) j.tracked = raw.tracked
  return j
}

export function trackable(j: Journal, id: string) {
  return questById.has(id) && !!j.entries[id] && !j.entries[id].claimed
}

export const activeSides = (j: Journal) => errands.filter(q => j.entries[q.id] && !j.entries[q.id].finished)
export function offerFor(j: Journal, owner: string, period: EncounterPeriod, teamSize: number, balls: number) {
  const active = activeSides(j)
  if (active.length >= SIDE_LIMIT || active.some(q => q.owner === owner)) return
  const index = campaign.findIndex(q => q.owner === owner)
  const ownerOffset = index >= 0 ? index : owner.length
  const turn = Math.floor(j.steps / 6) + ownerOffset + (period === 'night' ? 2 : 0)
  // Aynı konuşmayı art arda açmak yeni bir teklif üretmez.
  if (turn % 4 === 1) return
  const choices = errands.filter(q => q.owner === owner && !j.entries[q.id] && !(j.declined[q.id] > j.steps)
    && q.goals.every(g => {
      const [kind] = goalParts(g)
      if (kind === 'team') return teamSize >= 2
      if (kind === 'trio' || kind === 'catch') return balls > 0
      if (kind === 'night' || kind === 'day') return period === kind || q.goals.some(x => goalParts(x)[0] === period)
      return true
    }))
  if (!choices.length) return undefined

  // 4 katmanlı tekrar önleme: aktif görev ve son tamamlanan 2 arketipten kaçın.
  const activeArchetypes = new Set(active.map(q => questArchetype(q.goals)))
  const recent = (j.recentArchetypes ?? []).slice(-2)
  const recentSet = new Set(recent)
  const lastArchetype = recent[recent.length - 1]
  const freshBoth = choices.filter(q => {
    const a = questArchetype(q.goals)
    return !activeArchetypes.has(a) && !recentSet.has(a)
  })
  const notActive = choices.filter(q => !activeArchetypes.has(questArchetype(q.goals)))
  const notLast = choices.filter(q => questArchetype(q.goals) !== lastArchetype)
  const pool = freshBoth.length ? freshBoth : notActive.length ? notActive : notLast.length ? notLast : choices
  return pool[turn % pool.length]
}

export function accept(j: Journal, q: Quest, path: number, hasBadge: boolean): Journal {
  if (j.entries[q.id] || (path !== 0 && path !== 1)) return j
  if ('paths' in q) {
    if (nextScene(j) !== q) return j
  } else if (path !== 0 || ('route' in q ? missionOf(j, q.region) !== q
    : activeSides(j).length >= SIDE_LIMIT || activeSides(j).some(s => s.owner === q.owner))) return j
  const credit = goalsOf(q, path).map(g => g === 'leader' && hasBadge ? ['badge'] : [])
  return { ...j, entries: { ...j.entries, [q.id]: { path, credit, finished: false, claimed: false } } }
}
export function decline(j: Journal, q: Quest) {
  if ('paths' in q || 'route' in q || j.entries[q.id]?.finished) return j
  const entries = { ...j.entries }
  delete entries[q.id]
  return { ...j, tracked: j.tracked === q.id ? undefined : j.tracked, entries, declined: { ...j.declined, [q.id]: j.steps + DECLINE_COOLDOWN_STEPS } }
}

export type JournalCommand =
  | { type: 'track'; id?: string | null }
  | { type: 'solve'; answer: string }
  | { type: 'shortcut' }
  | { type: 'accept'; id: string; path: number }
  | { type: 'decline' | 'finish' | 'claim'; id: string }
  | { type: 'visit'; event: Pick<Credits, 'talk' | 'interview' | 'mark' | 'sign' | 'shrine'> }
export type ShrineResult = 'answered' | 'silent' | 'blocked' | 'saveError'
type Credits = Partial<Record<Task, string | boolean>>
export function advance(j: Journal, region: string, event: Credits): Journal {
  let next = j
  for (const id of Object.keys(j.entries)) {
    const entry = j.entries[id]
    const q = questById.get(id)
    if (entry.finished || !q || q.region !== region) continue
    const won = entry.won || !!event.wild || !!event.duel
    let changed = !!won && !entry.won && goalsOf(q, entry.path).includes('witness')
    const credit = goalsOf(q, entry.path).map((goal, i) => {
      const [kind, limit] = goalParts(goal)
      const list = entry.credit[i]
      const value = kind === 'witness' ? entry.won && event.camp : event[kind]
      if (!value || list.length >= limit) return list
      const key = value === true ? String(list.length + 1) : value
      if (list.includes(key)) return list
      changed = true
      return [...list, key]
    })
    if (changed) next = { ...next, entries: { ...next.entries, [id]: { ...entry, credit, won } } }
  }
  return next
}

export function walk(j: Journal, region: string, tile: MapTileType, x: number, y: number, period: EncounterPeriod): Journal {
  const square = x + ',' + y
  const c = chargeOf(j, region)
  const add = isWalkableTile(tile) && c.squares.length < SHRINE_TILES && !c.squares.includes(square)
  const charges = add ? { ...j.charges, [region]: { ...c, squares: [...c.squares, square] } } : j.charges
  const moved = { ...j, steps: j.steps + 1, charges }
  return advance(moved, region, { land: square, [period]: square, north: y < 7 && square, south: y > 7 && square,
    habitat: (tile === 'grass' || tile === 'crystal') && square, bridge: tile === 'bridge' && square,
    camp: tile === 'heal', shrine: tile === 'shrine' && square })
}

interface Win {
  wild: boolean; caught: boolean; boss: boolean; shrine: boolean
  species: string; clean: boolean; team: boolean; noItems: boolean
}
export function victory(j: Journal, region: string, win: Win) {
  const c = chargeOf(j, region)
  const charges = win.wild && !win.shrine && c.wins < SHRINE_WINS
    ? { ...j.charges, [region]: { ...c, wins: c.wins + 1 } } : j.charges
  return advance({ ...j, charges }, region, {
    wild: win.wild, catch: win.caught, species: win.wild && win.species, trio: win.caught && win.species,
    duel: !win.wild, leader: win.boss, team: win.team, clean: win.clean, survive: win.noItems,
  })
}

export function finish(j: Journal, q: Quest): Journal {
  const e = j.entries[q.id]
  if (!e || e.finished || !done(q, e)) return j
  const isSide = !('paths' in q) && !('route' in q)
  const recentArchetypes = isSide
    ? [...(j.recentArchetypes ?? []), questArchetype(q.goals)].slice(-RECENT_ARCHETYPE_LIMIT)
    : j.recentArchetypes
  return {
    ...j,
    recentArchetypes,
    entries: { ...j.entries, [q.id]: { ...e, finished: true } },
  }
}

export function reward(q: Quest, goldMultiplier = 1) {
  const order = WORLD_REGIONS.find(r => r.id === q.region)!.order
  const main = 'paths' in q
  const personal = 'route' in q
  const gold = (main ? 120 + order * 40 : 55 + 15 * order) * goldMultiplier
  const xp = main
    ? Math.round((120 + order * 110) * (1 + (order - 1) * 0.25))
    : personal
      ? Math.round((100 + order * 95) * (1 + (order - 1) * 0.2))
      : Math.round((70 + order * 65) * (1 + (order - 1) * 0.15))
  const item = personal ? 'greatball' : main ? 'skillShard' : q.id.endsWith('0') ? 'pokeball' : q.id.endsWith('1') ? 'potion' : 'greatball'
  const count = item === 'pokeball' ? 2 : 1
  const summonShards = main ? 2 : 1
  const label = { skillShard: 'Beceri Parçası', pokeball: 'Poké Ball', potion: 'Potion', greatball: 'Great Ball' }[item]
  return {
    gold,
    xp,
    item,
    count,
    summonShards,
    label: `${gold} altın · +${xp} XP · ${count} ${label} · +${summonShards} Çağırma Parçası`,
  } as const
}
export function claim(j: Journal, q: Quest, inventory: InventoryState, goldMultiplier = 1) {
  const e = j.entries[q.id]
  if (!e?.finished || e.claimed || !done(q, e)) return
  const { item, count, gold, summonShards } = reward(q, goldMultiplier)
  return {
    journal: { ...j, tracked: j.tracked === q.id ? undefined : j.tracked, entries: { ...j.entries, [q.id]: { ...e, claimed: true } } },
    inventory: {
      ...inventory,
      gold: inventory.gold + gold,
      [item]: inventory[item] + count,
      summonShard: inventory.summonShard + summonShards,
    },
  }
}
