import { useT } from '../i18n'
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
  const t = useT()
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
        <p role="alert">{t(cart.error)}</p>
        <Button onClick={reload}>{t("Retry")}</Button>
      </div>
    )
  if (!cart.data) return <p role="status">{t("Loading cart…")}</p>

  return (
    <div className="purchase">
      <div className="purchase-heading">
        <h1>{review ? t('Checkout') : t('Shopping cart')}</h1>
        <Button onClick={orders}>{t("My orders")}</Button>
      </div>
      {!items.length ? (
        <div className="empty">
          <ShoppingCart />
          <h2>{t("Your cart is empty")}</h2>
          <Button variant="primary" onClick={explore}>
            {t("Explore listings")}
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
                          aria-label={t('Select ') + i.title}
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
                            ? t('Unavailable')
                            : i.offerId
                            ? t('Agreed price')
                            : i.itemCondition.toLowerCase().replaceAll('_', ' ')}
                        </small>
                      </div>
                      <strong>{money(i.price)}</strong>
                      {!review && (
                        <Button
                          variant="icon"
                          disabled={busy}
                          aria-label={t('Remove ') + i.title}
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
                        <span>{t("Seller total")}</span>
                        <strong>{money(group.subtotal + group.shipping)}</strong>
                      </div>
                    </>
                  )}
                </section>
              )
            })}
          </div>
          <section className="purchase-card purchase-summary">
            <h2>{t("Order summary")}</h2>
            <div>
              <span>{t("Items (")}{lines.length})</span>
              <span>{money(subtotal)}</span>
            </div>
            <div>
              <span>{t("Delivery")}</span>
              <span>{review ? money(shipping) : t('At checkout')}</span>
            </div>
            <div className="purchase-total">
              <strong>{review ? t('Total') : t('Subtotal')}</strong>
              <strong>{money(subtotal + (review ? shipping : 0))}</strong>
            </div>
            {review ? (
              <>
                <p>{t("Only the highest courier fee per seller applies. Pickup is free.")}</p>
                <p>
                  {t("Items are reserved for 15 minutes. Simulate payment separately for each order in My orders.")}
                </p>
              </>
            ) : (
              <p>{t("Adding items to your cart doesn’t reserve them.")}</p>
            )}
            {overLimit && <p role="alert">{t("Select up to 50 items per checkout.")}</p>}
            {review && book.error && (
              <p role="alert">
                {t(book.error)}
                <Button onClick={book.reload}>{t("Retry")}</Button>
              </p>
            )}
            {error && (
              <p role="alert">
                {t(error)} <Button onClick={reload}>{t("Refresh cart")}</Button>
              </p>
            )}
            {review ? (
              <>
                <Button variant="primary" disabled={!ready || busy} onClick={checkout}>
                  {busy
                    ? t('Placing orders…')
                    : selected.length === 1
                    ? t('Place order')
                    : t('Place ') + selected.length + t(' orders')}
                </Button>
                <Button variant="plain" disabled={busy} onClick={() => setReview(false)}>
                  <ArrowLeft />
                  {t("Back to cart")}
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
                  {t("Checkout")}
                </Button>
                <Button variant="plain" onClick={explore}>
                  {t("Continue shopping")}
                </Button>
              </>
            )}
          </section>
        </div>
      )}
      {editing && (
        <Modal
          title={t("Delivery addresses")}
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
