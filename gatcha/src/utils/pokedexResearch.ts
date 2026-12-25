export interface SpeciesResearch {
  caught: boolean
  movesSeen: number
  defeatedOrEvolved: boolean
}

export type ResearchRecord = Record<string, SpeciesResearch>

export const RESEARCH_MOVE_TARGET = 3

export function emptySpeciesResearch(): SpeciesResearch {
  return { caught: false, movesSeen: 0, defeatedOrEvolved: false }
}

export function restoreResearch(raw: unknown): ResearchRecord {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: ResearchRecord = {}
  for (const [speciesId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const e = entry as Partial<SpeciesResearch>
    const caught = e.caught === true
    const movesSeen = Number.isSafeInteger(e.movesSeen) && e.movesSeen! > 0 ? Math.min(99, e.movesSeen!) : 0
    const defeatedOrEvolved = e.defeatedOrEvolved === true
    if (caught || movesSeen > 0 || defeatedOrEvolved) {
      out[speciesId] = { caught, movesSeen, defeatedOrEvolved }
    }
  }
  return out
}

export function recordResearchEvent(
  record: ResearchRecord,
  speciesId: string,
  event: 'caught' | 'move' | 'evolved-or-defeated',
): ResearchRecord {
  const prev = record[speciesId] ?? emptySpeciesResearch()
  const next: SpeciesResearch = {
    caught: prev.caught || event === 'caught',
    movesSeen: event === 'move' ? Math.min(99, prev.movesSeen + 1) : prev.movesSeen,
    defeatedOrEvolved: prev.defeatedOrEvolved || event === 'evolved-or-defeated',
  }
  if (
    next.caught === prev.caught &&
    next.movesSeen === prev.movesSeen &&
    next.defeatedOrEvolved === prev.defeatedOrEvolved
  ) {
    return record
  }
  return { ...record, [speciesId]: next }
}

export function researchProgress(entry?: SpeciesResearch): { done: number; total: number; mastered: boolean } {
  const e = entry ?? emptySpeciesResearch()
  const done = (e.caught ? 1 : 0) + (e.movesSeen >= RESEARCH_MOVE_TARGET ? 1 : 0) + (e.defeatedOrEvolved ? 1 : 0)
  return { done, total: 3, mastered: done === 3 }
}

export function masteredSpeciesCount(record: ResearchRecord): number {
  return Object.values(record).filter(entry => researchProgress(entry).mastered).length
}

export function restoreClaimedSecretShrines(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && id.length > 0))]
}

export const SECRET_SHRINE_REWARDS: Record<string, { label: string; gold: number; evoCrystal: number; skillShard: number; summonShard: number; masterball: number }> = {
  'verdant-meadow': { label: 'Antik Çayır Hazinesi', gold: 250, evoCrystal: 0, skillShard: 1, summonShard: 3, masterball: 0 },
  'azure-coast': { label: 'Mercan Tapınağı Hazinesi', gold: 350, evoCrystal: 1, skillShard: 1, summonShard: 4, masterball: 0 },
  'obsidian-mines': { label: 'Obsidyen Damar Hazinesi', gold: 450, evoCrystal: 1, skillShard: 1, summonShard: 5, masterball: 0 },
  'crimson-caldera': { label: 'Magma Ocağı Hazinesi', gold: 600, evoCrystal: 1, skillShard: 2, summonShard: 6, masterball: 0 },
  'aether-ruins': { label: 'Yıldız Sunak Hazinesi', gold: 750, evoCrystal: 2, skillShard: 2, summonShard: 7, masterball: 0 },
  'apex-sanctum': { label: 'Gök Zirvesi Kutsal Hazinesi', gold: 1000, evoCrystal: 2, skillShard: 3, summonShard: 10, masterball: 1 },
}
