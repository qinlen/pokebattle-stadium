import { TRACKER_ACTIONS_EN } from '../i18n/enContent'
import type { Task } from '../data/campaign'
import { testimony } from '../data/testimony'
import { WORLD_REGIONS } from '../data/worldMaps'
import type { WorldRegion } from '../types/rpg'
import type { Interaction } from '../components/overworld/interactions'
import type { GridPoint } from '../components/overworld/pathfinding'
import { goalProgress, nextScene, quests, questStatus, type Journal, type Quest } from './adventure'

const actions: Record<Task, string> = {
  partnerSite: 'Bilmeceyi çöz', land: 'Farklı karelere bas', bridge: 'Köprüde farklı kareye bas',
  habitat: 'Farklı çimlere bas', interview: 'Tanıklara sor', talk: 'Eğitmenlerle konuş',
  camp: 'Kampta dinlen', sign: 'Tabelayı oku', shrine: 'Sunağı incele', wild: 'Yabani yen veya yakala',
  catch: 'Yabani yakala', species: 'Farklı türleri yen veya yakala', duel: 'Eğitmen veya lider yen',
  leader: 'Bölge rozetini kazan', team: 'İki üyeyle savaş ve kazan', clean: 'Kayıpsız kazan',
  day: 'Gündüz farklı karelere bas', night: 'Gece farklı karelere bas', buy: 'Marketten alışveriş yap',
  mark: 'Savaş izini incele', call: 'Sunakta çağrı yap', survive: 'Eşyasız kazan',
  witness: 'Savaş kazan', trail: 'Sarı izi takip et', trio: 'Farklı türler yakala',
  north: 'İlk 7 sırada kareleri gez', south: 'Son 7 sırada kareleri gez',
}

type Objective = {
  q: Quest
  state: ReturnType<typeof questStatus>
  action: string
  progress?: string
  task?: Task
  credit?: string[]
}

function objective(j: Journal, q: Quest, region: string, english: boolean): Objective {
  const state = questStatus(j, q)
  const world = WORLD_REGIONS.find(r => r.id === q.region)!
  const person = world.npcs.find(n => n.id === q.owner)!
  if (state === 'reward') return { q, state, action: english ? 'Claim your reward' : 'Ödül bekliyor' }
  if (q.region !== region) return { q, state, action: english ? 'Travel to ' + world.name : world.name + ' bölgesine git' }
  if (state === 'available') return { q, state, action: english ? 'Talk to ' + person.name : person.name + ' ile konuş' }
  if (state === 'ready') return { q, state, action: person.name + (english ? ' · Turn in' : ' · Teslim et') }
  const entry = j.entries[q.id]
  const goals = goalProgress(q, entry)
  const index = goals.findIndex(goal => goal.count < goal.total)
  const { task, total, count, label } = goals[index]
  const returnToCamp = task === 'witness' && entry.won
  const crystals = task === 'habitat' && world.tiles.some(row => row.includes('crystal'))
  const action = english
    ? returnToCamp ? 'Return to camp' : crystals ? 'Explore grass or crystals' : TRACKER_ACTIONS_EN[task]
    : returnToCamp ? label : crystals ? 'Çim veya kristalleri gez' : actions[task]
  return { q, state, action, progress: count + '/' + total, task: returnToCamp ? 'camp' : task, credit: entry.credit[index] }
}

export function questTracker(j: Journal, region: string, english = false) {
  let selected: Quest | undefined
  const choices: Quest[] = []
  let priority = Infinity
  let ready = 0, rewards = 0
  for (const q of quests) {
    if (!j.entries[q.id] || j.entries[q.id].claimed) continue
    choices.push(q)
    const state = questStatus(j, q)
    if (state === 'ready') ready++
    if (state === 'reward') rewards++
    if (j.tracked === null) continue
    const rank = state === 'ready' ? 0 : state === 'reward' ? 4 : 'paths' in q ? 1 : 'route' in q ? 2 : 3
    const score = j.tracked === q.id ? -1 : rank * 2 + Number(region !== q.region)
    if (score < priority) {
      selected = q
      priority = score
    }
  }
  const preview = !selected && j.tracked !== null && nextScene(j)
  return { ready, rewards, choices, target: selected && objective(j, selected, region, english),
    preview: preview ? objective(j, preview, region, english) : undefined }
}

export function questDestination(objective: Objective, world: WorldRegion, player: GridPoint, targets: Interaction[]) {
  const { q, state, task, credit = [] } = objective
  if (q.region !== world.id || state === 'reward') return
  if (state === 'available' || state === 'ready') return world.npcs.find(npc => npc.id === q.owner)
  if (task === 'partnerSite' && 'route' in q) return { x: q.x, y: q.y, name: q.title }
  const distance = (point: GridPoint) => Math.abs(point.x - player.x) + Math.abs(point.y - player.y)
  const closest = <T extends GridPoint>(points: T[]) => points.sort((a, b) => distance(a) - distance(b))[0]
  if (task === 'interview' || task === 'talk' || task === 'leader' || task === 'duel') {
    return closest(world.npcs.filter(n => !credit.includes(n.id) && (task === 'interview' ? testimony[q.owner]?.[n.id]
      : task === 'leader' ? n.role === 'boss' : task === 'duel' ? n.role === 'trainer' : true)))
  }
  if (task === 'bridge' || task === 'habitat') {
    const points: (GridPoint & { name: string })[] = []
    world.tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (task === 'bridge' ? tile !== 'bridge' : tile !== 'grass' && tile !== 'crystal') return
      if (player.x === x && player.y === y || credit.includes(x + ',' + y)) return
      if (targets.some(t => t.x === x && t.y === y)) return
      points.push({ x, y, name: tile === 'bridge' ? 'Köprü' : tile === 'grass' ? 'Çim' : 'Kristal' })
    }))
    return closest(points)
  }
  const kind = task === 'camp' ? 'heal' : task === 'buy' ? 'shop' : task === 'call' ? 'shrine' : task
  return closest(targets.filter(t => t.kind === kind && !credit.includes(t.x + ',' + t.y)))
}
