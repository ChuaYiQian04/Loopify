import { useEffect, useState } from 'react'
import { apiBase, request } from './session'

export type Listing = {
  id: number
  title: string
  details: string
  price: number
  city: string
  stateRegion: string
  courier: boolean
  courierFee: number
  pickup: boolean
  condition: string
  sellerId: number
  sellerBio: string | null
  seller: string
  avatar: string | null
  createdAt: string
  image: string | null
  categorySlug: string
  views: number
  saved: boolean
}
export type Category = { slug: string; name: string; count: number; cover: string | null }
export type SellerSummary = {
  id: number
  name: string
  bio: string | null
  avatar: string | null
  joined: string
  active: number
  sold: number
}
type Catalogue = {
  sellerProfile?: SellerSummary
  items: Listing[]
  total: number
  pages: number
  page: number
  savedCount: number
  categories: Category[]
  cities: string[]
  conditions: string[]
}

export function mediaUrl(key: string | null) {
  if (!key || key.split('/').some((part) => !part || part === '.' || part === '..')) return
  return (
    (import.meta.env.VITE_MEDIA_BASE_URL || apiBase + '/media/').replace(/\/?$/, '/') +
    key.split('/').map(encodeURIComponent).join('/')
  )
}

const guestKey = 'loopify.guestViews'
function guestViews(): number[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(guestKey) || '[]')
    return Array.isArray(ids) ? ids.filter(Number.isSafeInteger).slice(0, 50) : []
  } catch {
    return []
  }
}

export function useCatalogue(search: string, userId: number | undefined, restoring: boolean) {
  const [result, setResult] = useState<{
    key: string
    userId?: number
    search: string
    data?: Catalogue
  }>()
  const [revision, reload] = useState(0)
  const [warning, warn] = useState('')
  const key = JSON.stringify([search, userId, revision])
  const current = result?.userId === userId ? result : undefined
  const refresh = () => reload((n) => n + 1)

  useEffect(() => {
    if (restoring) return
    const controller = new AbortController()
    const params = new URLSearchParams(search)
    params.delete('recent')
    if (!userId && params.get('section') === 'Recently viewed') {
      const ids = guestViews()
      if (ids.length) params.set('recent', ids.join(','))
    }
    const timeout = setTimeout(
      async () => {
        try {
          const data = await request<Catalogue>('/listings?' + params, 'GET', !!userId, {
            signal: controller.signal,
          })
          if (!controller.signal.aborted) setResult({ key, userId, search, data })
        } catch {
          if (!controller.signal.aborted) setResult({ key, userId, search })
        }
      },
      params.has('q') ? 200 : 0,
    )
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [search, userId, key, restoring])

  async function remember(id: number) {
    warn('')
    try {
      if (!userId) {
        sessionStorage.setItem(
          guestKey,
          JSON.stringify([id, ...guestViews().filter((i) => i !== id)].slice(0, 50)),
        )
      } else {
        await request('/listings/' + id + '/views', 'POST')
      }
      if (new URLSearchParams(search).get('section') === 'Recently viewed') refresh()
    } catch {
      warn('Could not save your viewing history.')
    }
  }

  async function favourite(item: Listing) {
    warn('')
    try {
      await request('/listings/' + item.id + '/favourite', item.saved ? 'DELETE' : 'PUT')
      refresh()
      return true
    } catch {
      warn('Could not update favourites. Please try again.')
      return false
    }
  }
  return {
    data:
      current?.search === search || !new URLSearchParams(search).has('listing')
        ? current?.data
        : undefined,
    loading: restoring || current?.key !== key,
    refresh,
    remember,
    favourite,
    warning,
  }
}
