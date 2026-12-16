import { useState, useRef } from 'react'
import axios from 'axios'
import { ShoppingCart, Trash2, Store, ArrowLeft } from 'lucide-react'
import { Button } from '../components/Button'
import { ListingImage } from '../components/ListingImage'
import { Modal } from '../components/Modal'
import { AddressBook, type Address } from '../components/AddressBook'
import { DeliveryOptions } from '../components/DeliveryOptions'
import { useRecords, describeError } from '../records'
import { request, type Profile } from '../session'
import { money } from '../services/chat'
import { sellerGroup, type CartItem, type Delivery, type PurchaseProps } from '../services/purchase'
import './Purchase.css'

export function Cart({ user, browse, refresh }: PurchaseProps & { user: Profile }) {
  const cart = useRecords<CartItem>('/cart')
  const book = useRecords<Address>('/users/me/addresses')
  const [editing, edit] = useState(false)
  const [removed, remove] = useState<number[]>([])
  const [review, setReview] = useState(false)
  const [excluded, exclude] = useState<number[]>([])
  const [choices, choose] = useState<Record<number, Delivery>>({})
  const [busy, setBusy] = useState(false)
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
    sellerGroup(items, excluded, choices[id] ?? {}, addresses),
  )
  const selected = groups.filter((g) => g.selected.length)
  const lines = selected.flatMap((g) => g.selected)
  const subtotal = selected.reduce((n, g) => n + g.subtotal, 0)
  const shipping = selected.reduce((n, g) => n + g.shipping, 0)
  const ready = lines.length > 0 && selected.every((g) => g.ready)
  const reload = () => {
    setReview(false)
    setError('')
    cart.reload()
    book.reload()
  }
  async function discard(id: number) {
    setBusy(true)
    setError('')
    try {
      await request('/cart/' + id, 'DELETE')
      remove((old) => [...old, id])
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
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
    setBusy(true)
    setError('')
    try {
      await request('/checkout', 'POST', true, { data: { ...body, key: retry.current.key } })
      refresh()
      orders()
    } catch (e) {
      setError(
        axios.isAxiosError(e) && e.response?.status === 409
          ? e.response.data?.code === 'CART_CHANGED'
            ? e.response.data.message
            : 'Your cart or address has changed. Refresh and review it before placing orders.'
          : describeError(e),
      )
    } finally {
      setBusy(false)
    }
  }
  if (cart.error)
    return (
      <div className="empty">
        <p role="alert">{cart.error}</p>
        <Button onClick={reload}>Retry</Button>
      </div>
    )
  if (!cart.data) return <p role="status">Loading cart…</p>
  return (
    <div className="purchase">
      <div className="purchase-heading">
        <h1>{review ? 'Checkout' : 'Shopping cart'}</h1>
        <Button onClick={orders}>My orders</Button>
      </div>
      {!items.length ? (
        <div className="empty">
          <ShoppingCart />
          <h2>Your cart is empty</h2>
          <Button variant="primary" onClick={explore}>
            Explore listings
          </Button>
        </div>
      ) : (
        <div className="purchase-layout">
          <div className="purchase-groups">
            {(review ? selected : groups).map((group) => {
              const { sellerId, seller } = group.items[0]
              const choice = choices[sellerId] ?? {}
              return (
                <section key={sellerId} className="purchase-card">
                  <h2>
                    <Store />
                    {seller}
                  </h2>
                  {(review ? group.selected : group.items).map((i) => (
                    <div className="cart-line" key={i.listingId}>
                      {!review && (
                        <input
                          type="checkbox"
                          aria-label={'Select ' + i.title}
                          checked={i.available && !excluded.includes(i.listingId)}
                          disabled={!i.available || busy}
                          onChange={(e) =>
                            exclude(
                              e.target.checked
                                ? excluded.filter((id) => id !== i.listingId)
                                : [...excluded, i.listingId],
                            )
                          }
                        />
                      )}
                      <div className="cart-photo">
                        <ListingImage image={i.image} alt="" />
                      </div>
                      <div>
                        <strong>{i.title}</strong>
                        <small>
                          {!i.available
                            ? 'Unavailable'
                            : i.offerId
                              ? 'Agreed price'
                              : i.itemCondition.toLowerCase().replaceAll('_', ' ')}
                        </small>
                      </div>
                      <strong>{money(i.price)}</strong>
                      {!review && (
                        <Button
                          variant="icon"
                          disabled={busy}
                          aria-label={'Remove ' + i.title}
                          onClick={() => discard(i.listingId)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                  {review && (
                    <>
                      <DeliveryOptions
                        group={group}
                        choice={choice}
                        addresses={addresses}
                        update={(d) => choose({ ...choices, [sellerId]: { ...choice, ...d } })}
                        manage={() => edit(true)}
                      />
                      <div className="purchase-total">
                        <span>Seller total</span>
                        <strong>{money(group.subtotal + group.shipping)}</strong>
                      </div>
                    </>
                  )}
                </section>
              )
            })}
          </div>
          <section className="purchase-card purchase-summary">
            <h2>Order summary</h2>
            <div>
              <span>Items ({lines.length})</span>
              <span>{money(subtotal)}</span>
            </div>
            <div>
              <span>Delivery</span>
              <span>{review ? money(shipping) : 'At checkout'}</span>
            </div>
            <div className="purchase-total">
              <strong>{review ? 'Total' : 'Subtotal'}</strong>
              <strong>{money(subtotal + (review ? shipping : 0))}</strong>
            </div>
            {review ? (
              <>
                <p>Only the highest courier fee per seller applies. Pickup is free.</p>
                <p>
                  Items are reserved for 15 minutes. Simulate payment separately for each order in My
                  orders.
                </p>
              </>
            ) : (
              <p>Adding items to your cart doesn’t reserve them.</p>
            )}
            {review && book.error && (
              <p role="alert">
                {book.error}
                <Button onClick={book.reload}>Retry</Button>
              </p>
            )}
            {error && (
              <p role="alert">
                {error} <Button onClick={reload}>Refresh cart</Button>
              </p>
            )}
            {review ? (
              <>
                <Button variant="primary" disabled={!ready || busy} onClick={checkout}>
                  {busy
                    ? 'Placing orders…'
                    : selected.length === 1
                      ? 'Place order'
                      : 'Place ' + selected.length + ' orders'}
                </Button>
                <Button variant="plain" disabled={busy} onClick={() => setReview(false)}>
                  <ArrowLeft />
                  Back to cart
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="primary"
                  disabled={!lines.length || busy}
                  onClick={() => {
                    setReview(true)
                    window.scrollTo(0, 0)
                  }}
                >
                  Checkout
                </Button>
                <Button variant="plain" onClick={explore}>
                  Continue shopping
                </Button>
              </>
            )}
          </section>
        </div>
      )}
      {editing && (
        <Modal
          title="Delivery addresses"
          kind="personal"
          close={() => {
            edit(false)
            book.reload()
          }}
        >
          <AddressBook user={user} />
        </Modal>
      )}
    </div>
  )
}
