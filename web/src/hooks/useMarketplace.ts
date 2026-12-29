import { startChat } from '../services/chat'
import * as api from '../services/marketplace'
import { addToCart } from '../services/purchase'
import { useAction, useData } from './useServer'
export function useCategories() {
  return useData(['categories'], api.categories)
}
export function usePhotos(id: number) {
  return useData(['photos', id], (signal) => api.photos(id, signal))
}
export function useRelated(category: string, id: number) {
  const { data } = useData(['related', category], (signal) =>
    api.listings(new URLSearchParams({ category }), false, signal)
  )
  return data?.items.filter((i) => i.id !== id).slice(0, 4) ?? []
}
export function useListingActions() {
  const cart = useAction(addToCart, 'cart')
  const chat = useAction(startChat)
  return { addToCart: cart.run, startChat: chat.run }
}
