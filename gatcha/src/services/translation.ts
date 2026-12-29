import { isWild, targetNames, type EventKind, type Translation, type TranslationState } from './liveOps'
import { deviceTranslate } from './deviceTranslator'
import { supabase } from './supabaseClient'

export const labels: Record<TranslationState, string> = {
  manual: 'Elle düzenlendi', auto: 'Otomatik', stale: 'Kaynak değişti · onay bekliyor', error: 'Çeviri başarısız', missing: 'Eksik',
}

export function eventCopy(kind: EventKind, rate: number, en = false) {
  if (kind === 'none') return ['', '']
  if (kind === 'shiny') return en ? ['Shiny event ×' + rate,
    'Your chance of finding a Shiny Pokémon is **' + rate + ' times higher**!\nApplies to wild encounters, fishing, outbreaks, eggs and summons.'] : ['Shiny etkinliği ×' + rate,
    'Shiny Pokémon bulma şansı **' + rate + ' katına** çıkıyor!\nVahşi karşılaşmalar, balıkçılık, sürüler, yumurtalar ve çağırmalarda geçerli.']
  if (kind === 'exp') return en ? ['Battle EXP ×' + rate, 'Earn **×' + rate + ' EXP** from battles and captures.'] :
    ['Savaş EXP’si ×' + rate, 'Zafer ve yakalamalarda **×' + rate + ' EXP** kazan!']
  if (isWild(kind)) return en ? ['Map event ×' + rate, 'In eligible areas, the selected Pokémon have **×' + rate + ' encounter weight** during normal searches.'] :
    ['Harita etkinliği ×' + rate, 'Normal harita aramalarında seçilen Pokémon’ların karşılaşma ağırlığı **' + rate + ' katına** çıkıyor. İyi avlar!']
  if (kind !== 'gold') return en ? ['Summon event ×' + rate, 'Selected Pokémon have **×' + rate + ' summon weight**. Guaranteed pulls still apply.'] :
    ['Çağırma etkinliği ×' + rate, 'Seçilen Pokémon’ların çağırma ağırlığı **×' + rate + '** oldu. Garanti kuralı korunur.']
  return en ? ['Gold event ×' + rate, 'Earn **×' + rate + ' gold** on your adventure!\nApplies to battles, quests and roadmap rewards.'] : ['Altın etkinliği ×' + rate,
    'Macera ödüllerinden **' + rate + ' kat** altın kazan!\nSavaşlar, görevler ve yol haritası ödüllerinde geçerli.']
}

export function eventDraft(kind: EventKind, rate: number, targets: string[], start: string | null,
  end: string | null, durationMs?: number) {
  const copy = (en: boolean) => {
    const [title, description] = eventCopy(kind, rate, en)
    const names = targetNames(kind, targets, en ? 'en' : 'tr')
    const list = names.slice(0, 10).join(', ') + (names.length > 10 ?
      en ? ' and ' + (names.length - 10) + ' more' : ' ve ' + (names.length - 10) + ' diğer hedef' : '')
    const stamp = (iso: string) => new Date(iso).toLocaleString(en ? 'en-GB' : 'tr-TR',
      { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
    let when: string
    if (start) when = stamp(start) + (end ? ' – ' + stamp(end) + ' UTC' : en ? ' UTC onwards' : ' UTC itibarıyla süresiz')
    else if (durationMs) {
      const hours = durationMs / 3600000
      when = en ? 'Runs for ' + hours + (hours === 1 ? ' hour' : ' hours') + ' from launch.' : 'Etkinlik ' + hours + ' saat sürer.'
    } else if (end) when = en ? 'Until ' + stamp(end) + ' UTC' : 'Bitiş · ' + stamp(end) + ' UTC'
    else when = en ? 'No scheduled end.' : 'Süresiz etkinlik.'
    const effect = !en && (kind === 'species' || kind === 'rarity') ?
      'Seçilen Pokémon’ların çağırma ağırlığı **' + rate + ' katına** çıkıyor. Garantili çağırma hakkınız korunur.' :
      kind === 'exp' ? en ? 'Earn **×' + rate + ' EXP** from victories and captures. Happy hunting!' :
      'Zafer ve yakalamalarda **' + rate + ' kat EXP** kazanın! Kaçırmayın, iyi avlar!' : description
    const heading = kind === 'exp' ? en ? 'EXP festival ×' + rate : rate + ' kat EXP şenliği!' : title
    const label = kind.endsWith('rarity') ? en ? 'Rarity' : 'Nadirlik' : 'Pokémon'
    return [heading, [when, list && label + ' · ' + list, effect].filter(Boolean).join('\n')]
  }
  return { tr: copy(false), en: copy(true) }
}

const protectedParts = /(\$?\{\{?[^{}\n]+\}\}?|%\d*\$?[sdf]|\*\*|\r?\n|•|https?:\/\/[^\s*]+|`[^`\n]+`)/g

function gameTerms(source: string, english: string) {
  const parts = english.split(protectedParts)
  return parts.map((part, i) => {
    if (i % 2) return part
    let text = part
    if (/savaş/iu.test(source)) text = text.replace(/\bwar(s?)\b/gi, (_, s) => 'battle' + s)
    if (/akıcılık/iu.test(source) && /harita|ekran|oyun/iu.test(source))
      text = text.replace(/\bfluency\b/gi, 'smooth performance')
    if (i === 0 && /^\p{Lu}/u.test(source.trim())) text = text.replace(/^[a-z]/, c => c.toUpperCase())
    return text
  }).join('')
}

export const useLocalTranslation = import.meta.env.VITE_TRANSLATION_PROVIDER !== 'libretranslate'

export async function translateTexts(sources: string[], send = useLocalTranslation ? deviceTranslate : translateRemote) {
  if (send === deviceTranslate) {
    // Cümle bağlamını koru. Model biçimi veya değişkenleri bozarsa sabit parçaları ayırarak yeniden çevir.
    const lines = sources.map(source => source.split(/(\r?\n)/))
    const queue = lines.flat().filter(line => /\p{L}/u.test(line.replace(protectedParts,'')))
    if (!queue.length) return sources
    const translated = await send(queue.map(line => line.trim()))
    let index = 0
    const output = lines.map(parts => parts.map(line => {
      if (!/\p{L}/u.test(line.replace(protectedParts,''))) return line
      const result = translated[index++]?.trim()
      if (!result) throw Error('Çeviri eksik.')
      return line.replace(line.trim(), () => gameTerms(line, result))
    }).join(''))
    for (let i = 0; i < sources.length; i++) {
      if (JSON.stringify(output[i].match(protectedParts)) !== JSON.stringify(sources[i].match(protectedParts)))
        output[i] = (await translateSegments([sources[i]], send))[0]
    }
    return output
  }
  return translateSegments(sources, send)
}

async function translateSegments(sources: string[], send: typeof translateRemote) {
  const segments: string[] = []
  const parts = sources.map(source => source.split(protectedParts).map((part, index) => {
    if (index % 2 || !/\p{L}/u.test(part)) return part
    const key = segments.push(part.trim()) - 1
    return { key, part }
  }))
  const result = segments.length ? await send(segments) : []
  if (!Array.isArray(result) || result.length !== segments.length ||
    result.some(s => typeof s !== 'string' || !s.trim() || s.match(protectedParts))) throw Error('Eksik veya biçimi bozuk çeviri.')
  return parts.map(line => line.map(p => typeof p === 'string' ? p :
    p.part.replace(p.part.trim(), () => result[p.key].trim())).join(''))
}

async function translateRemote(texts: string[]): Promise<string[]> {
  if (!supabase) throw Error('Bulut bağlantısı yok.')
  const { data, error } = await supabase.functions.invoke('translate-tr', { body: { texts }, signal: AbortSignal.timeout(16000) })
  if (error || !data?.texts) throw Error(data?.error ?? 'Çeviri servisine ulaşılamadı. translate-tr yapılandırmasını kontrol edin.')
  return data.texts
}

export const emptyTranslation: Translation = { title: 'missing', body: 'missing' }
export function sourceChanged(state: TranslationState): TranslationState {
  return state === 'manual' || state === 'stale' ? 'stale' : 'missing'
}

export async function translateNotice(tr: string[], en: string[], state: Translation, kind: EventKind, rate: number, translate = translateTexts) {
  const fields = ['title', 'body'] as const
  const next = { ...state }
  const values = [...en]
  const pending: number[] = []
  fields.forEach((field,i) => {
    if (state[field] === 'manual' || state[field] === 'stale' || state[field] === 'auto') return
    values[i] = ''
    if (tr[i] && tr[i] === eventCopy(kind,rate)[i]) {
      values[i] = eventCopy(kind,rate,true)[i]
      next[field] = 'auto'
    } else if (tr[i]) pending.push(i)
  })
  let error = ''
  if (pending.length) {
    try {
      const results = await translate(pending.map(i => tr[i]))
      if (pending.some((i,j) => !results[j]?.trim() || results[j].length > (i ? 500 : 120)))
        throw Error('Çeviri eksik veya karakter sınırını aşıyor.')
      pending.forEach((i,j) => { values[i] = results[j]; next[fields[i]] = 'auto' })
    } catch (e) {
      error = e instanceof Error ? e.message : 'Çeviri başarısız.'
      pending.forEach(i => { next[fields[i]] = 'error' })
    }
  }
  return { values, state: next, error }
}
