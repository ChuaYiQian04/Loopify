import axios from 'axios'
import { useRef, useState } from 'react'
import { useAction, useData } from './useServer'
import { addresses as loadAddresses } from '../services/account'
import * as purchase from '../services/purchase'
import { type CartItem, type Delivery, type PurchaseProps, sellerGroup } from '../services/purchase'
import { describeError } from '../utils/errors'

export function useCart({ browse, refresh }: PurchaseProps) {
  const cart = useData(['cart'], purchase.cart)
  const book = useData(['addresses'], loadAddresses)
  const deletion = useAction(purchase.discard, 'cart')
  const place = useAction(purchase.checkout, 'orders', 'cart')
  const [editing, edit] = useState(false)
  const [removed, remove] = useState<number[]>([])
  const [review, setReview] = useState(false)
  const [excluded, exclude] = useState<number[]>([])
  const [choices, choose] = useState<Record<number, Delivery>>({})
  const busy = deletion.busy || place.busy
  const [error, setError] = useState('')
  const retry = useRef<{ payload: string; key: string } | null>(null)
  const orders = () => browse({ section: 'Orders' })
  const explore = () => browse({ section: 'Explore' })
  const addresses = book.data ?? []
  const items = (cart.data ?? []).filter((i) => !removed.includes(i.listingId))
  const sellers = new Map<number, CartItem[]>()
  for (const i of items) {
    if (!sellers.has(i.sellerId)) sellers.set(i.sellerId, [])
    sellers.get(i.sellerId)!.push(i)
  }
  const groups = Array.from(sellers, ([id, items]) =>
    sellerGroup(items, excluded, choices[id] ?? {}, addresses)
  )
  const selected = groups.filter((g) => g.selected.length)
  const lines = selected.flatMap((g) => g.selected)
  const subtotal = selected.reduce((n, g) => n + g.subtotal, 0)
  const shipping = selected.reduce((n, g) => n + g.shipping, 0)
  const overLimit = lines.length > 50
  const ready = lines.length > 0 && !overLimit && selected.every((g) => g.ready)
  const reload = () => {
    setReview(false)
    setError('')
    cart.reload()
    book.reload()
  }
  async function discard(id: number) {
    setError('')
    try {
      await deletion.run(id)
      remove((old) => [...old, id])
    } catch (e) {
      setError(describeError(e))
    }
  }
  async function checkout() {
    if (!ready || busy) return
    const body = {
      items: lines.map(({ listingId, version, price, offerId }) => ({
        listingId,
        version,
        price,
        offerId,
      })),
      deliveries: selected.map((g) => g.delivery),
    }
    const payload = JSON.stringify(body)
    if (retry.current?.payload !== payload) retry.current = { payload, key: crypto.randomUUID() }
    setError('')
    try {
      await place.run({ ...body, key: retry.current.key })
      refresh()
      orders()
    } catch (e) {
      setError(
        axios.isAxiosError(e) && e.response?.status === 409
          ? e.response.data?.code === 'CART_CHANGED'
            ? e.response.data.message
            : 'Your cart or address has changed. Refresh and review it before placing orders.'
          : describeError(e)
      )
    }
  }

  return {
    cart,
    book,
    editing,
    edit,
    review,
    setReview,
    excluded,
    exclude,
    choices,
    choose,
    busy,
    error,
    orders,
    explore,
    addresses,
    items,
    groups,
    selected,
    lines,
    subtotal,
    shipping,
    overLimit,
    ready,
    reload,
    discard,
    checkout,
  }
}
