import { describe, expect, it, vi } from 'vitest'
import { eventDraft, emptyTranslation, sourceChanged, translateNotice, translateTexts } from './translation'
import { eventRates, localizedNotice, type GameAnnouncement } from './liveOps'
import { adjustedPool, rarityOdds, speciesShare } from '../utils/gacha'
import { bundledNotes, englishNotes } from './releaseNotes'
import { parseAccess, versionNumber } from './gameAccess'

describe('Duyuru ve sürüm çevirisi', () => {
  it('biçimi, isimleri, satırları ve değişkenleri korur', async () => {
    const tr = '• **Merhaba**, {name}!\n  Kazanç: {{xp}} %s'
    const result = await translateTexts([tr], async parts => parts.map(s => s.replace('Merhaba','Hello').replace('Kazanç','Reward')))
    expect(result).toEqual(['• **Hello**, {name}!\n  Reward: {{xp}} %s'])
    await expect(translateTexts([tr],async () => [''])).rejects.toThrow()
  })
  it('cihaz çevirisi indirme hatasından sonra tek oturumla yeniden dener ve bozulan işaretleri korur', async () => {
    const translate = vi.fn(async (s: string) =>
      s === 'Bugün **ödül** {name}' ? 'Today reward' : s.replace('Bugün', 'Today').replace('ödül', 'reward').replace('Savaş','war'))
    const create = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ translate, destroy: vi.fn() })
    vi.stubGlobal('Translator', { availability: async () => 'downloadable', create })
    try {
      await expect(translateTexts(['Bugün'])).rejects.toThrow('Dil paketi')
      const [a,b] = await Promise.all([translateTexts(['Bugün **ödül** {name}']), translateTexts(['Bugün'])])
      expect(a).toEqual(['Today **reward** {name}'])
      expect(b).toEqual(['Today'])
      expect(await translateTexts(['Savaş {war}'])).toEqual(['Battle {war}'])
      expect(create).toHaveBeenCalledTimes(2)
      expect(create).toHaveBeenCalledWith(expect.objectContaining({sourceLanguage:'tr',targetLanguage:'en'}))
    } finally { vi.unstubAllGlobals() }
  })
  it('hata, yeniden deneme, kaynak değişimi ve elle düzeltme', async () => {
    const tr = ['Takvim','Yeni']
    const failed = await translateNotice(tr,[],emptyTranslation,'none',1,async () => { throw Error('bağlantı') })
    expect(failed.state.title).toBe('error')
    expect(failed.error).toBe('bağlantı')
    const retry = await translateNotice(tr,[],failed.state,'none',1,async () => ['Calendar','New'])
    expect(retry.state.title).toBe('auto')
    const send = vi.fn(async () => ['New calendar'])
    const changed = await translateNotice(['Yeni takvim','Yeni'],['Calendar','Updated'],
      {title: sourceChanged('auto'), body: sourceChanged('manual')},'none',1,send)
    expect(send).toHaveBeenCalledWith(['Yeni takvim'])
    expect(changed.values).toEqual(['New calendar','Updated'])
    const ann = { titleTr:'Yeni takvim',titleEn:changed.values[0],bodyTr:'Yeni',bodyEn:changed.values[1],
      translation:changed.state } as GameAnnouncement
    expect(localizedNotice(ann,'en')).toEqual({title:'New calendar',body:'[TR] Yeni'})
    expect(localizedNotice(ann,'tr')).toEqual({title:'Yeni takvim',body:'Yeni'})
    expect(localizedNotice({...ann,translation:{title:'auto',body:'manual'}},'en').body).toBe('Updated')
  })
  it('arşivde kaynak değiştiyse eski çeviriyi göstermez', () => {
    const notes = englishNotes(bundledNotes)
    expect(notes[0].title).toBe('Rock-solid layout across battles and menus')
    expect(notes.find(n => n.version === 'v0.91')?.title).toBe('New scenery across six regions and updated battle effects')
    expect(notes.find(n => n.version === 'v0.82')?.title).toBe('Mobile and tablet map and battle layout')
    expect(notes.find(n => n.version === 'v0.79')?.title).toBe('Live event updates')
    expect(notes.find(n => n.version === 'v0.78')?.title).toContain('Map and summon')
    expect(notes.find(n => n.version === 'v0.77')?.title).toContain('Announcement')
    expect(notes.find(n => n.version === 'v0.76')?.title).toContain('Battle EXP')
    expect(englishNotes({})[0].title).toMatch(/^\[TR\]/)
  })
})
it('harita ve çağırma çarpanları başlangıç dahil, bitiş hariç bağımsızdır', () => {
  const interval = { startsAt: new Date(10).toISOString(), endsAt: new Date(20).toISOString() }
  const at = (now: number) => eventRates([
    { ...interval, eventKind:'species', targets:['pikachu'], multiplier:2 },
    { ...interval, eventKind:'wild_species', targets:['pikachu'], multiplier:4 },
    { ...interval, eventKind:'wild_species', targets:['pikachu'], multiplier:3 },
    { ...interval, eventKind:'wild_rarity', targets:['Rare'], multiplier:2.5 },
    { ...interval, eventKind:'wild_rarity', targets:['Rare'], multiplier:11 },
  ], now)
  expect(at(9).wildBoosts).toEqual({})
  expect(at(10).wildBoosts).toEqual({'species:pikachu':4, 'rarity:Rare':2.5})
  expect(at(19).boosts).toEqual({'species:pikachu':2})
  expect(at(20).wildBoosts).toEqual({})
})

it('taslaklar hedef, saat ve süreye uyar, özel gün uydurmaz', () => {
  const start = '2027-01-02T01:00:00+03:00'
  const end = '2027-01-02T05:30:00+03:00'
  const exp = eventDraft('exp', 2, [], start, end)
  expect(exp.tr[0]).toBe('2 kat EXP şenliği!')
  for (const [, body] of [exp.tr, exp.en]) {
    expect(body).toMatch(/22:00.*02:30 UTC/)
    expect(body).not.toMatch(/Noel|Christmas/)
  }
  const map = eventDraft('wild_rarity', 4, ['Rare'], null, null, 6 * 3600000)
  expect(map.tr[1]).toMatch(/6 saat[\s\S]*Nadir[\s\S]*4 katına/)
  expect(map.en[1]).toMatch(/6 hours[\s\S]*Rare[\s\S]*×4/)
  expect(eventDraft('species', 2, ['pikachu'], start, null).en[1]).toContain('Pikachu')
})

it('aynı anda iki etkinliği birleştirmez, sıfır olasılığı ve toplamı korur', () => {
  const interval = {startsAt:new Date(10).toISOString(), endsAt:new Date(20).toISOString()}
  const at = (now:number) => eventRates([
    {...interval, eventKind:'species',targets:['one'],multiplier:4},
    {...interval, eventKind:'rarity',targets:['Rare'],multiplier:2},
    {...interval, eventKind:'exp',multiplier:2.5},
  ],now)
  expect(at(9).boosts).toEqual({})
  expect(at(10).exp).toBe(2.5)
  expect(at(20).exp).toBe(1)
  const pool = adjustedPool(['one','two'].map(speciesId => ({ speciesId, rarity:'Rare',summonWeight:1 })),at(10).boosts)
  expect(speciesShare(pool,pool[0])).toBeCloseTo(4/6)
  const odds = rarityOdds('orb',pool)
  expect(odds.reduce((sum,r) => sum+r.percent,0)).toBeCloseTo(100)
  expect(odds[0].percent).toBe(0)
  expect(odds[2].percent).toBeCloseTo(14400/196)
})
it('hatalı sürüm politikası kilitlemez, geçerli engel korunur', () => {
  const release = {current_version:'v0.76', minimum_version:'v0.76',code_hash:'0123456789abcdef'}
  expect(versionNumber('v0.9')).toBeLessThan(versionNumber('v0.75'))
  expect(parseAccess({allowed:false,release}).allowed).toBe(false)
  expect(parseAccess({allowed:false,release:{...release,minimum_version:'v0.99'}}).allowed).toBe(true)
  expect(parseAccess({allowed:true}).allowed).toBe(true)
})
