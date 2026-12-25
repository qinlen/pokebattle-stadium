import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { typeNames as typeNamesTr } from '../data/typeChart'
import type { PokemonType } from '../types/battle'
import { tr, type TranslationKey } from './tr'
import { en } from './en'
import { TYPE_NAMES_EN } from './enContent'

export type AppLang = 'tr' | 'en'
export const LANG_STORAGE_KEY = 'pokebattle.lang'

export function readStoredLanguage(): AppLang {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'tr'
  } catch {
    return 'tr'
  }
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    const val = vars[key]
    return val === undefined ? match : String(val)
  })
}

export function translate(lang: AppLang, key: TranslationKey, vars?: Record<string, string | number>): string {
  const dict = lang === 'en' ? en : tr
  return interpolate(dict[key] ?? tr[key], vars)
}

interface I18nContextValue {
  lang: AppLang
  setLang: (next: AppLang) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  typeName: (type: PokemonType) => string
  formatNumber: (value: number) => string
  formatPlaytime: (ms: number) => string
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'tr',
  setLang: () => {},
  t: (key, vars) => translate('tr', key, vars),
  typeName: (type) => typeNamesTr[type],
  formatNumber: (value) => value.toLocaleString('tr-TR'),
  formatPlaytime: (ms) => {
    const totalMin = Math.floor(Math.max(0, ms) / 60_000)
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60
    return h > 0 ? `${h} sa ${m} dk` : `${m} dk`
  },
})

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(readStoredLanguage)

  const setLang = useCallback((next: AppLang) => {
    setLangState(next)
    try { localStorage.setItem(LANG_STORAGE_KEY, next) } catch { /* ignore */ }
    if (typeof document !== 'undefined') document.documentElement.lang = next
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<I18nContextValue>(() => ({
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
    typeName: (type) => (lang === 'en' ? TYPE_NAMES_EN[type] : typeNamesTr[type]),
    formatNumber: (n) => n.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR'),
    formatPlaytime: (ms) => {
      const totalMin = Math.floor(Math.max(0, ms) / 60_000)
      const h = Math.floor(totalMin / 60)
      const m = totalMin % 60
      if (lang === 'en') return h > 0 ? `${h}h ${m}m` : `${m}m`
      return h > 0 ? `${h} sa ${m} dk` : `${m} dk`
    },
  }), [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
