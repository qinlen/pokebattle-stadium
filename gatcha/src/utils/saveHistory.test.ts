import { beforeEach, describe, expect, it } from 'vitest'
import {
  SNAPSHOT_LIMIT,
  SNAPSHOT_STORAGE_KEY,
  clearSnapshots,
  exportSaveCode,
  exportSaveJson,
  importSaveCode,
  importSaveJson,
  importSavePackage,
  MAX_SAVE_FILE_BYTES,
  loadSnapshots,
  pushSnapshot,
  restoreSnapshot,
  snapshotLabel,
} from './saveHistory'

const SAVE_KEY = 'test.save'
const save = (name: string) => JSON.stringify({ party: [{ name }] })

class MemoryStorage {
  private map = new Map<string, string>()
  get length() { return this.map.size }
  clear() { this.map.clear() }
  getItem(key: string) { return this.map.has(key) ? this.map.get(key)! : null }
  key(index: number) { return [...this.map.keys()][index] ?? null }
  removeItem(key: string) { this.map.delete(key) }
  setItem(key: string, value: string) { this.map.set(key, String(value)) }
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(), configurable: true, writable: true,
  })
})

describe('pushSnapshot', () => {
  it('en yeni kaydı başa alır', () => {
    pushSnapshot(save('a'), { at: 1000, minGapMs: 0 })
    const list = pushSnapshot(save('b'), { at: 2000, minGapMs: 0 })
    expect(list[0].raw).toBe(save('b'))
    expect(list[1].raw).toBe(save('a'))
  })

  it('aynı kaydı tekrar eklemez', () => {
    pushSnapshot(save('a'), { at: 1000, minGapMs: 0 })
    const list = pushSnapshot(save('a'), { at: 2000, minGapMs: 0 })
    expect(list).toHaveLength(1)
  })

  it('çok sık kayıtta yeni görüntü biriktirmez', () => {
    pushSnapshot(save('a'), { at: 1000, minGapMs: 60_000 })
    const list = pushSnapshot(save('b'), { at: 2000, minGapMs: 60_000 })
    expect(list).toHaveLength(1)
    expect(list[0].raw).toBe(save('a'))
  })

  it('sınırı aşınca en eskiyi düşürür', () => {
    for (let i = 0; i < SNAPSHOT_LIMIT + 2; i++) pushSnapshot(save(String(i)), { at: 1000 + i * 10, minGapMs: 0 })
    const list = loadSnapshots()
    expect(list).toHaveLength(SNAPSHOT_LIMIT)
    expect(list[0].raw).toBe(save(String(SNAPSHOT_LIMIT + 1)))
  })

  it('boş kaydı yok sayar', () => {
    expect(pushSnapshot('', { at: 1000, minGapMs: 0 })).toEqual([])
  })
})

describe('restoreSnapshot', () => {
  it('seçilen görüntüyü kayıt anahtarına yazar', () => {
    const list = pushSnapshot(save('a'), { at: 1000, minGapMs: 0 })
    expect(restoreSnapshot(list[0].id, SAVE_KEY)).toBe(true)
    expect(localStorage.getItem(SAVE_KEY)).toBe(save('a'))
  })

  it('bilinmeyen kimlikte false döner', () => {
    expect(restoreSnapshot('yok', SAVE_KEY)).toBe(false)
  })
})

describe('dışa aktarma kodu', () => {
  it('kodu geri çözünce aynı kayıt çıkar', () => {
    const raw = save('çğışü')
    expect(importSaveCode(exportSaveCode(raw))).toBe(raw)
  })

  it('bozuk kod reddedilir', () => {
    expect(importSaveCode('')).toBeNull()
    expect(importSaveCode('bozuk')).toBeNull()
    expect(importSaveCode(btoa(JSON.stringify({ v: 1, save: '{"party":[]}' })))).toBeNull()
  })

  it('tek paket keşif verisini de taşır', () => {
    const raw = save('çğışü')
    const exploration = { 'verdant-meadow': { tiles: ['1,1'], rewarded: false } }
    const pkg = importSavePackage(exportSaveCode(raw, { exploration }))
    expect(pkg?.save).toBe(raw)
    expect(pkg?.exploration).toEqual(exploration)
    expect(importSaveCode(exportSaveCode(raw, { exploration }))).toBe(raw)
  })

  it('eski sürüm kodu keşifsiz paket olarak okunur', () => {
    const raw = save('eski')
    const pkg = importSavePackage(btoa(JSON.stringify({ v: 1, save: raw })))
    expect(pkg).toEqual({ save: raw })
  })

  it('JSON dosya yedeği dışa ve içe aktarımda keşif verisini korur', () => {
    const raw = save('çğışü')
    const exploration = { 'verdant-meadow': { tiles: ['2,3'], rewarded: false } }
    const json = exportSaveJson(raw, { exploration })
    const pkg = importSaveJson(json)
    expect(pkg?.save).toBe(raw)
    expect(pkg?.exploration).toEqual(exploration)
  })

  it('JSON dosya yedeği ham kaydı kabul eder, bozuk veya aşırı büyük dosyayı reddeder', () => {
    const raw = save('ham')
    expect(importSaveJson(raw)?.save).toBe(raw)
    expect(importSaveJson('{bozuk')).toBeNull()
    expect(importSaveJson(JSON.stringify({ party: [] }))).toBeNull()
    expect(importSaveJson('x'.repeat(MAX_SAVE_FILE_BYTES + 1))).toBeNull()
  })
})

describe('snapshotLabel', () => {
  it('gün.ay saat:dakika biçiminde yazar', () => {
    expect(snapshotLabel(new Date(2026, 11, 14, 9, 5).getTime())).toBe('14.12 09:05')
  })
})

describe('clearSnapshots', () => {
  it('depoyu boşaltır', () => {
    pushSnapshot(save('a'), { at: 1000, minGapMs: 0 })
    clearSnapshots()
    expect(localStorage.getItem(SNAPSHOT_STORAGE_KEY)).toBeNull()
    expect(loadSnapshots()).toEqual([])
  })
})
