import { useEffect, useState } from 'react'
import axios from 'axios'
import { request } from './session'

export type CategoryEntry = {
  id: number
  parentId: number | null
  name: string
  slug: string
  active: boolean
  available: boolean
  version: number
}
export type OwnedListing = {
  id: number
  title: string
  description: string
  categoryId: number
  condition: string
  price: number
  city: string
  stateRegion: string
  courier: boolean
  pickup: boolean
  courierFee: number
  images: string[]
  version: number
  status: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'RESERVED' | 'SOLD'
  hidden: boolean
}

export function describeError(e: unknown) {
  if (axios.isAxiosError(e)) {
    const response = e.response
    if (response?.status === 409)
      return 'This record changed. Reload the page to see the latest version.'
    if (response?.status === 413) return 'Choose photos smaller than 5 MB each.'
    if (response?.status === 403) return 'Your account does not have permission for this action.'
    const errors: Record<string, string> = response?.data?.errors ?? {}
    const first = Object.entries(errors)[0]
    if (first) return first[0] + ' — ' + first[1]
  }
  return 'Could not complete your request. Please try again.'
}

export function useRecords<T>(path: string, authenticated = true) {
  const [data, setData] = useState<T[]>()
  const [error, setError] = useState('')
  const [revision, update] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request<T[]>(path, 'GET', authenticated, { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) {
          setData(rows)
          setError('')
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(describeError(e))
      })
    return () => controller.abort()
  }, [path, revision, authenticated])
  return { data, error, reload: () => update((n) => n + 1) }
}

export function orderedCategories(rows: CategoryEntry[]) {
  return rows
    .filter((c) => !c.parentId)
    .flatMap((parent) => [parent, ...rows.filter((c) => c.parentId === parent.id)])
}
