import { useSyncExternalStore } from 'react'
import { messages } from './messages'

export const languages = { en: 'English', ms: 'Bahasa Melayu', zh: '简体中文' }
export type Language = keyof typeof languages
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function valid(value: unknown): value is Language {
  return value === 'ms' || value === 'zh' || value === 'en'
}

function translator(language: Language) {
  return (source: string) => {
    if (language === 'en' || !source) return source
    const key = source.trim()
    if (!Object.prototype.hasOwnProperty.call(messages, key)) return source
    return source.replace(key, messages[key][language === 'ms' ? 0 : 1])
  }
}
const translations = { en: translator('en'), ms: translator('ms'), zh: translator('zh') }

export function useLanguage() {
  return useSyncExternalStore(subscribe, () => current)
}

export function useT() {
  return translations[useLanguage()]
}

export function locale() {
  return current === 'zh' ? 'zh-CN' : current + '-MY'
}

const key = 'loopify.language'
function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(key)
    if (valid(saved)) return saved
  } catch { /* Browser storage can be disabled. */ }
  return 'en'
}
let current = readLanguage()
document.documentElement.lang = locale()

export function changeLanguage(value: string) {
  if (!valid(value)) return
  current = value
  document.documentElement.lang = locale()
  listeners.forEach(listener => listener())
  try {
    localStorage.setItem(key, value)
  } catch { /* Keep the selection for this visit. */ }
}
