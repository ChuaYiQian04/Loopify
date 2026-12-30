import { readLanguage, saveLanguage } from '../storage';
import { useSyncExternalStore } from 'react';
import en from './locales/en.json';
import ms from './locales/ms.json';
import zh from './locales/zh.json';

export const languages = { en: 'English', ms: 'Bahasa Melayu', zh: '简体中文' };
export type Language = keyof typeof languages;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function valid(value: unknown): value is Language {
  return value === 'ms' || value === 'zh' || value === 'en';
}

// English keys are stable identifiers. Edit the values to change the displayed copy.
const catalogs: Record<Language, typeof en> = { en, ms, zh };

function translator(language: Language) {
  const messages: Record<string, string> = catalogs[language];
  return (source: string) => {
    if (!source) return source;
    const key = source.trim();
    if (!Object.prototype.hasOwnProperty.call(messages, key)) return source;
    return source.replace(key, () => messages[key]);
  };
}
const translations = { en: translator('en'), ms: translator('ms'), zh: translator('zh') };

export function useLanguage() {
  return useSyncExternalStore(subscribe, () => current);
}

export function useT() {
  return translations[useLanguage()];
}

export function locale() {
  return current === 'zh' ? 'zh-CN' : current + '-MY';
}

let current: Language = 'en';
let selected = false;
function apply(value: Language) {
  current = value;
  listeners.forEach((listener) => listener());
}

// A selection made during startup takes priority over a slow storage read.
readLanguage()
  .then((saved) => {
    if (!selected && valid(saved)) apply(saved);
  })
  .catch(() => {});

let pending = Promise.resolve();
export function changeLanguage(value: string) {
  if (!valid(value)) return;
  selected = true;
  apply(value);
  pending = pending.then(() => saveLanguage(value)).catch(() => {});
}
