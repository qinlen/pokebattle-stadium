import { useSyncExternalStore } from 'react'

interface TranslationSession {
  translate(text: string, options: { signal: AbortSignal }): Promise<string>
  destroy(): void
}
interface TranslationAPI {
  availability(options: typeof pair): Promise<string>
  create(options: typeof pair & {
    signal: AbortSignal
    monitor: (monitor: EventTarget) => void
  }): Promise<TranslationSession>
}

const pair = { sourceLanguage: 'tr', targetLanguage: 'en' }
const unsupported = 'Türkçe → İngilizce çevirisi bu tarayıcıda kullanılamıyor. Güncel masaüstü Chrome’da HTTPS veya localhost üzerinden açın.'
let session: Promise<TranslationSession> | undefined
let progress: number | null = null
const listeners = new Set<() => void>()
function report(value: number | null) {
  progress = value
  listeners.forEach(listener => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function useTranslationProgress() {
  return useSyncExternalStore(subscribe, () => progress)
}

async function openTranslator() {
  const api = (globalThis as typeof globalThis & { Translator?: TranslationAPI }).Translator
  if (!api || await api.availability(pair) === 'unavailable') throw Error(unsupported)
  try {
    return await api.create({
      ...pair, signal: AbortSignal.timeout(120000),
      monitor: monitor => monitor.addEventListener('downloadprogress', event => {
        report(Math.round((event as ProgressEvent).loaded * 100))
      }),
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'NotAllowedError')
      throw Error('Dil paketini başlatmak için yeniden dene düğmesine basın.')
    throw Error('Dil paketi hazırlanamadı. İnternet bağlantısını ve boş alanı kontrol edip yeniden deneyin.')
  } finally { report(null) }
}

// Panel ve sürüm arşivi aynı dil paketini ve indirme isteğini paylaşır.
export async function deviceTranslate(texts: string[]): Promise<string[]> {
  const request = session ??= openTranslator()
  let translator: TranslationSession | undefined
  try {
    translator = await request
    const result: string[] = []
    for (const text of texts) {
      result.push(await translator.translate(text, { signal: AbortSignal.timeout(20000) }))
    }
    return result
  } catch (error) {
    if (session === request) {
      session = undefined
      translator?.destroy()
    }
    if (!translator) throw error
    throw Error('Tarayıcı çeviriyi tamamlayamadı. Yeniden deneyin.')
  }
}
