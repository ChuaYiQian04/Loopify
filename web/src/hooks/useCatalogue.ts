import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import * as api from '../services/marketplace'
import type { Listing } from '../types/listing'
import { useAction } from './useServer'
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
  const [warning, warn] = useState('')
  const params = new URLSearchParams(search)
  params.delete('recent')
  const query = useQuery({
    queryKey: ['catalogue', search, userId],
    enabled: !restoring,
    placeholderData: params.has('listing') ? undefined : keepPreviousData,
    queryFn: async ({ signal }) => {
      if (!userId && params.get('section') === 'Recently viewed') {
        const ids = guestViews()
        if (ids.length) params.set('recent', ids.join(','))
      }
      // Let a superseded search cancel before opening a connection.
      await new Promise((resolve) => setTimeout(resolve, params.has('q') ? 200 : 0))
      signal.throwIfAborted()
      return api.listings(params, !!userId, signal)
    },
  })
  const refresh = () => {
    void query.refetch()
  }
  const view = useAction(api.view)
  const save = useAction(api.favourite, 'catalogue')
  async function remember(id: number) {
    warn('')
    try {
      if (!userId) {
        sessionStorage.setItem(
          guestKey,
          JSON.stringify([id, ...guestViews().filter((i) => i !== id)].slice(0, 50))
        )
      } else {
        await view.run(id)
      }
      if (new URLSearchParams(search).get('section') === 'Recently viewed') refresh()
    } catch {
      warn('Could not save your viewing history.')
    }
  }

  async function favourite(item: Listing) {
    warn('')
    try {
      await save.run(item)
      return true
    } catch {
      warn('Could not update favourites. Please try again.')
      return false
    }
  }
  return {
    data: query.isError ? undefined : query.data,
    loading: restoring || query.isFetching,
    refresh,
    remember,
    favourite,
    warning,
  }
}
