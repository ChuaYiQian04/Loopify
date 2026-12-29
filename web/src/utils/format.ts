import { locale } from '../i18n'
export function money(amount: number) {
  return (
    'RM ' + amount.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  )
}
export function stamp(time: string) {
  return new Date(time).toLocaleString(locale(), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}
