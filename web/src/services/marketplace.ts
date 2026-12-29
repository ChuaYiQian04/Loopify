import { request } from '../api/client'
import type { CategoryEntry, OwnedListing } from '../selling'
import type { Catalogue, Listing } from '../types/listing'
export const categories = (signal: AbortSignal) =>
  request<CategoryEntry[]>('/categories', 'GET', false, { signal })
export const listings = (params: URLSearchParams, auth: boolean, signal: AbortSignal) =>
  request<Catalogue>('/listings?' + params, 'GET', auth, { signal })
export const photos = (id: number, signal: AbortSignal) =>
  request<string[]>('/listings/' + id + '/photos', 'GET', false, { signal })
export const inventory = (signal: AbortSignal) =>
  request<OwnedListing[]>('/users/me/listings', 'GET', true, { signal })
export const ownerPhoto = (source: string, signal: AbortSignal) =>
  request<Blob>('/media/' + encodeURIComponent(source), 'GET', true, {
    responseType: 'blob',
    signal,
  })
export const view = (id: number) => request('/listings/' + id + '/views', 'POST')
export const favourite = (item: Listing) =>
  request('/listings/' + item.id + '/favourite', item.saved ? 'DELETE' : 'PUT')
export const removeListing = ({ id, version }: OwnedListing) =>
  request('/listings/' + id + '?version=' + version, 'DELETE')
export const saveListing = (id: number | undefined, data: FormData) =>
  request(id ? '/listings/' + id : '/listings', id ? 'PUT' : 'POST', true, { data })
