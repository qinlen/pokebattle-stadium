export const SNAPSHOT_STORAGE_KEY = 'pokebattle.snapshots.v1'
export const SNAPSHOT_LIMIT = 3
export const SNAPSHOT_MIN_GAP_MS = 60_000

export interface SaveSnapshot {
  id: string
  at: number
  label: string
  raw: string
}

function readStore(): SaveSnapshot[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap(item => {
      const entry = item as Partial<SaveSnapshot>
      if (typeof entry?.id !== 'string' || typeof entry.raw !== 'string') return []
      return [{
        id: entry.id,
        at: Number(entry.at) || 0,
        label: typeof entry.label === 'string' ? entry.label : '',
        raw: entry.raw,
      }]
    })
  } catch {
    return []
  }
}

function writeStore(list: SaveSnapshot[]): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(list.slice(0, SNAPSHOT_LIMIT)))
    return true
  } catch {
    return false
  }
}

export function loadSnapshots(): SaveSnapshot[] {
  return readStore().sort((a, b) => b.at - a.at)
}

export function snapshotLabel(at: number): string {
  const date = new Date(at)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Aynı kayıt tekrar yazılmaz ve çok sık anlık görüntü biriktirilmez.
export function pushSnapshot(
  raw: string,
  options: { at?: number; minGapMs?: number } = {},
): SaveSnapshot[] {
  const at = options.at ?? Date.now()
  const minGapMs = options.minGapMs ?? SNAPSHOT_MIN_GAP_MS
  const current = loadSnapshots()
  if (!raw) return current
  if (current[0] && current[0].raw === raw) return current
  if (current[0] && at - current[0].at < minGapMs) return current
  const next: SaveSnapshot[] = [
    { id: `${at}-${Math.random().toString(36).slice(2, 7)}`, at, label: snapshotLabel(at), raw },
    ...current,
  ].slice(0, SNAPSHOT_LIMIT)
  writeStore(next)
  return next
}

export function restoreSnapshot(id: string, saveKey: string): boolean {
  const snapshot = readStore().find(item => item.id === id)
  if (!snapshot || typeof localStorage === 'undefined') return false
  try {
    localStorage.setItem(saveKey, snapshot.raw)
    return true
  } catch {
    return false
  }
}

export function clearSnapshots(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(SNAPSHOT_STORAGE_KEY)
  } catch {
    // Depolama kapalıysa yapılacak bir şey yok.
  }
}

export interface SavePackageExtras {
  exploration?: unknown
}

export interface SavePackage {
  save: string
  exploration?: unknown
}

export function exportSaveCode(raw: string, extras: SavePackageExtras = {}): string {
  const payload: { v: number; save: string; exploration?: unknown } = { v: 2, save: raw }
  if (extras.exploration !== undefined) payload.exploration = extras.exploration
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  let binary = ''
  bytes.forEach(byte => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

export function importSavePackage(code: string): SavePackage | null {
  const trimmed = code.trim()
  if (!trimmed) return null
  try {
    const binary = atob(trimmed)
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { v?: number; save?: string; exploration?: unknown }
    if (typeof parsed.save !== 'string') return null
    const save = JSON.parse(parsed.save) as { party?: unknown }
    if (!Array.isArray(save.party) || !save.party.length) return null
    return parsed.exploration === undefined
      ? { save: parsed.save }
      : { save: parsed.save, exploration: parsed.exploration }
  } catch {
    return null
  }
}

export function importSaveCode(code: string): string | null {
  return importSavePackage(code)?.save ?? null
}

export const MAX_SAVE_FILE_BYTES = 2 * 1024 * 1024

export function exportSaveJson(raw: string, extras: SavePackageExtras = {}): string {
  const payload: {
    v: number
    format: string
    exportedAt: string
    save: string
    exploration?: unknown
  } = {
    v: 2,
    format: 'pokebattle-save',
    exportedAt: new Date().toISOString(),
    save: raw,
  }
  if (extras.exploration !== undefined) payload.exploration = extras.exploration
  return JSON.stringify(payload, null, 2)
}

export function importSaveJson(text: string): SavePackage | null {
  if (!text || typeof text !== 'string') return null
  if (new TextEncoder().encode(text).byteLength > MAX_SAVE_FILE_BYTES) return null
  const trimmed = text.trim()
  if (!trimmed) return null
  try {
    const parsed = JSON.parse(trimmed) as { save?: unknown; exploration?: unknown; party?: unknown }
    if (typeof parsed.save === 'string') {
      const saveObj = JSON.parse(parsed.save) as { party?: unknown }
      if (!Array.isArray(saveObj.party) || !saveObj.party.length) return null
      return parsed.exploration === undefined
        ? { save: parsed.save }
        : { save: parsed.save, exploration: parsed.exploration }
    }
    if (Array.isArray(parsed.party) && parsed.party.length > 0) {
      return parsed.exploration === undefined
        ? { save: trimmed }
        : { save: trimmed, exploration: parsed.exploration }
    }
    return null
  } catch {
    return null
  }
}
