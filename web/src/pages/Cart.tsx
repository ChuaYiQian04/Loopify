import { ArrowLeft, ShoppingCart, Store, Trash2 } from 'lucide-react'
import { AddressBook } from '../components/AddressBook'
import { Button } from '../components/Button'
import { DeliveryOptions } from '../components/DeliveryOptions'
import { ListingImage } from '../components/ListingImage'
import { Modal } from '../components/Modal'
import { useCart } from '../hooks/useCart'
import { money } from '../utils/format'
import { type PurchaseProps } from '../services/purchase'
import type { Profile } from '../types/user'
import './Purchase.css'

export function Cart({ user, browse, refresh }: PurchaseProps & { user: Profile }) {
  const {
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
  } = useCart({ browse, refresh })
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
                                : [...excluded, i.listingId]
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
                  Items are reserved for 15 minutes. Simulate payment separately for each order in
                  My orders.
                </p>
              </>
            ) : (
              <p>Adding items to your cart doesn’t reserve them.</p>
            )}
            {overLimit && <p role="alert">Select up to 50 items per checkout.</p>}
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
                  disabled={!lines.length || overLimit || busy}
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
