import { request } from '../api/client'
import type { Address } from '../types/user'
import type { Review } from './reviews'
export function addToCart(id: number) {
  return request('/cart/' + id, 'PUT')
}

export type CartItem = {
  listingId: number
  sellerId: number
  seller: string
  title: string
  image: string | null
  itemCondition: string
  version: number
  price: number
  offerId: number | null
  courier: boolean
  pickup: boolean
  courierFee: number
  available: boolean
}
export type Delivery = {
  method?: 'COURIER' | 'SELF_PICKUP'
  addressId?: number
  pickupLocation?: string
}
export type PurchaseProps = {
  browse: (values: Record<string, string>) => void
  refresh: () => void
}
export type DeliveryProgress = {
  status: 'PREPARING' | 'READY_FOR_PICKUP' | 'SHIPPED' | 'DELIVERED' | 'COLLECTED' | 'CANCELLED'
  courier: string | null
  tracking: string | null
  shippedAt: string | null
  readyAt: string | null
  confirmedAt: string | null
}
export type Order = {
  buyer: string
  recipient: string | null
  phone: string | null
  placedAt: string
  paidAt: string | null
  completedAt: string | null
  reviewed: boolean
  myReview: Review | null
  receivedReview: Review | null
  delivery: DeliveryProgress | null
  id: number
  seller: string
  status: string
  method: string
  destination: string | null
  subtotal: number
  shipping: number
  total: number
  due: string
  items: { title: string; price: number }[]
}
export function sellerGroup(
  items: CartItem[],
  excluded: number[],
  choice: Delivery,
  addresses: Address[]
) {
  const selected = items.filter((i) => i.available && !excluded.includes(i.listingId))
  const courier = selected.every((i) => i.courier)
  const pickup = selected.every((i) => i.pickup)
  const fee = Math.max(0, ...selected.map((i) => i.courierFee))
  const method =
    courier && pickup
      ? choice.method ?? 'COURIER'
      : courier
      ? 'COURIER'
      : pickup
      ? 'SELF_PICKUP'
      : undefined
  const address = addresses.find((a) => a.id === choice.addressId) ?? addresses[0]
  const location = choice.pickupLocation?.trim()
  const shipping = method === 'COURIER' ? fee : 0
  const subtotal = selected.reduce((n, i) => n + Math.round(i.price * 100), 0) / 100
  const sellerId = items[0].sellerId
  const delivery =
    method === 'COURIER'
      ? { sellerId, method, addressId: address?.id, addressUpdatedAt: address?.updatedAt }
      : { sellerId, method, pickupLocation: location }
  return {
    items,
    selected,
    delivery,
    subtotal,
    shipping,
    fee,
    courier,
    pickup,
    address,
    ready: method === 'COURIER' ? !!address : !!method && !!location,
  }
}
export type SellerGroup = ReturnType<typeof sellerGroup>

export const cart = (signal: AbortSignal) => request<CartItem[]>('/cart', 'GET', true, { signal })
export const discard = (id: number) => request('/cart/' + id, 'DELETE')
export const checkout = (data: {
  items: Pick<CartItem, 'listingId' | 'version' | 'price' | 'offerId'>[]
  deliveries: unknown[]
  key: string
}) => request('/checkout', 'POST', true, { data })
export const orders = (sales: boolean, signal: AbortSignal) =>
  request<Order[]>(sales ? '/orders/sales' : '/orders', 'GET', true, { signal })
export const cancelOrder = (id: number) => request('/orders/' + id + '/cancel', 'POST')
export const delivery = (
  id: number,
  action: string,
  data?: { courier: string; tracking: string }
) => request('/orders/' + id + '/' + action, 'POST', true, { data })
