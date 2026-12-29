import { locale, useT } from '../i18n'
import { useState } from 'react'
import { usePhotos } from '../hooks/useMarketplace'
import { RelatedListings } from './RelatedListings'
import { ReportButton } from './ReportButton'
import { UserReviews } from './Reviews'
import { ShareLink } from './ShareLink'

import { Heart, MapPin, MessageCircle, ShoppingCart, Truck } from 'lucide-react'
import type { Listing } from '../types/listing'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { ListingImage } from './ListingImage'
import { Modal } from './Modal'

type Props = { item: Listing; toggle: () => void; open: () => void }
function Photo({ item }: { item: Listing }) {
  return (
    <div className="photo">
      <ListingImage image={item.image} alt={item.title} />
    </div>
  )
}
function Seller({ item }: { item: Listing }) {
  return (
    <div className="seller">
      <Avatar source={item.avatar} name={item.seller} size={20} />
      <span className="seller-name">{item.seller}</span>
      <span>·</span>
      <time dateTime={item.createdAt}>
        {new Date(item.createdAt).toLocaleDateString(locale(), {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}
      </time>
    </div>
  )
}
function Info({ item }: { item: Listing }) {
  const t = useT()
  return (
    <div className="item-info">
      <h3>{item.title}</h3>
      <div className="item-price">
        <strong>
          RM {item.price.toLocaleString(locale(), { minimumFractionDigits: item.price % 1 ? 2 : 0 })}
        </strong>
        <span>{t(item.condition)}</span>
      </div>
      <Seller item={item} />
    </div>
  )
}
export function ListingCard({ item, toggle, open }: Props) {
  const t = useT()
  return (
    <article className="listing">
      <Photo item={item} />
      <div className="listing-copy">
        <Info item={item} />
        <span className="listing-place">
          <MapPin />
          {item.city}
        </span>
      </div>
      <Button
        variant="plain"
        className="open-item"
        aria-label={t('View ') + item.title}
        onClick={open}
      />
      <Button
        variant="icon"
        className="heart"
        aria-label={t('Favourite ') + item.title}
        aria-pressed={item.saved}
        onClick={toggle}
      >
        <Heart />
      </Button>
    </article>
  )
}
export function Details({
  item,
  toggle,
  open,
  visit,
  similar,
  owner,
  signedIn,
  chat,
  cart,
}: Props & {
  similar: () => void
  visit: () => void
  owner: boolean
  signedIn: boolean
  chat: () => Promise<void>
  cart: () => Promise<void>
}) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function start(action: 'chat' | 'cart') {
    setBusy(true)
    setError('')
    try {
      await (action === 'chat' ? chat() : cart())
    } catch {
      setError(
        action === 'cart'
          ? 'Unable to add this item. Check that it is still available.'
          : 'Unable to start this conversation. Check the listing and try again.'
      )
      setBusy(false)
    }
  }
  const { data: images } = usePhotos(item.id)
  const [active, setActive] = useState(0)
  return (
    <Modal title={t("Listing details")} kind="detail" close={open}>
      <div>
        <Photo item={{ ...item, image: images?.[active] ?? item.image }} />
        {images && images.length > 1 && (
          <div className="gallery">
            {images.map((image, index) => (
              <Button
                key={image}
                variant="plain"
                className="thumb"
                aria-label={t('Photo ') + (index + 1)}
                aria-pressed={active === index}
                onClick={() => setActive(index)}
              >
                <ListingImage image={image} alt="" />
              </Button>
            ))}
          </div>
        )}
        <ShareLink title={item.title} path={'/?listing=' + item.id} />
      </div>
      <div className="detail-copy">
        <Info item={item} />
        <UserReviews key={item.sellerId} userId={item.sellerId} />
        <p className="place">
          <MapPin />
          {[item.city, item.stateRegion].filter(Boolean).join(', ')}
        </p>
        {(item.pickup || item.courier) && (
          <p className="place">
            <Truck />
            {[
              item.pickup && t('Self-pickup'),
              item.courier &&
                (item.courierFee
                  ? t('Courier RM ') + item.courierFee.toFixed(2)
                  : t('Free courier delivery')),
            ]
              .filter(Boolean)
              .join(' / ')}
          </p>
        )}
        <p>{item.details}</p>
        <p className="availability">
          {t("Available")}{' '}
          {item.views > 0 && (
            <span>
              {' '}
              · {item.views} {item.views === 1 ? t('view') : t('views')} {t("by signed-in shoppers")}
            </span>
          )}
        </p>
        <Button variant="plain" className="visit-seller" onClick={visit}>
          {t("View seller profile")}
        </Button>
        {error && <p role="alert">{t(error)}</p>}
        {!owner && (
          <>
            <Button
              className="chat-start"
              variant="primary"
              disabled={busy}
              onClick={() => start('cart')}
            >
              <ShoppingCart />
              {t("Add to cart")}
            </Button>
            <Button className="contact-seller" disabled={busy} onClick={() => start('chat')}>
              <MessageCircle />
              {t("Chat with seller")}
            </Button>
          </>
        )}
        <Button onClick={toggle} aria-pressed={item.saved}>
          <Heart />
          {item.saved ? t('Remove favourite') : t('Add to favourites')}
        </Button>
        {signedIn && !owner && <ReportButton target="listing" id={item.id} name={item.title} />}
      </div>
      {item.categorySlug && <RelatedListings item={item} similar={similar} />}
    </Modal>
  )
}
