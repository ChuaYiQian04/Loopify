import { apiBase } from '../api/client'
export function mediaUrl(key: string | null) {
  if (!key || key.split('/').some((part) => !part || part === '.' || part === '..')) return
  return (
    (import.meta.env.VITE_MEDIA_BASE_URL || apiBase + '/media/').replace(/\/?$/, '/') +
    key.split('/').map(encodeURIComponent).join('/')
  )
}
