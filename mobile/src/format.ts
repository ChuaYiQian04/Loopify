import { locale } from './i18n';
export function stamp(at: string) {
  return new Date(at).toLocaleString(locale(), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// A non-secret UUID for deduplicating retries on native runtimes without randomUUID.
export function requestKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const n = Math.floor(Math.random() * 16);
    return (ch === 'x' ? n : 8 + (n % 4)).toString(16);
  });
}

export const money = (n: number) => 'RM ' + n.toFixed(2);
export function validPhone(value: string) {
  return /^[+]?[0-9 ()-]+$/.test(value.trim()) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
}
