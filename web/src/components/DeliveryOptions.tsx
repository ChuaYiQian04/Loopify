import { useT } from '../i18n'
import { MapPin, Truck } from 'lucide-react'
import { money } from '../utils/format'
import type { Delivery, SellerGroup } from '../services/purchase'
import type { Address } from '../types/user'
import { Button } from './Button'
import { OptionPicker } from './OptionPicker'

type Props = {
  group: SellerGroup
  addresses: Address[]
  choice: Delivery
  update: (d: Delivery) => void
  manage: () => void
}
export function DeliveryOptions({ group, addresses, choice, update, manage }: Props) {
  const t = useT()
  const { delivery, address, pickup, courier, fee } = group
  const shipping = delivery.method === 'COURIER'
  if (!delivery.method)
    return (
      <p role="alert">
        {t("These items have no delivery method in common. Select fewer items from this seller.")}
      </p>
    )
  return (
    <div className="delivery">
      <div className="delivery-choices">
        {courier && (
          <Button aria-pressed={shipping} onClick={() => update({ method: 'COURIER' })}>
            <Truck />
            {t("Courier ·")} {fee ? money(fee) : t('Free')}
          </Button>
        )}
        {pickup && (
          <Button aria-pressed={!shipping} onClick={() => update({ method: 'SELF_PICKUP' })}>
            <MapPin />
            {t("Self-pickup · Free")}
          </Button>
        )}
      </div>
      {shipping ? (
        <>
          {address && (
            <>
              <OptionPicker
                label={t("Deliver to")}
                choices={addresses.map(
                  (a) => a.label + ' · ' + a.recipientName + ' · ' + a.postalCode
                )}
                values={addresses.map((a) => String(a.id))}
                value={String(address.id)}
                onChange={(id) => update({ addressId: Number(id) })}
              />
              <p>
                {[
                  address.line1,
                  address.line2,
                  address.postalCode,
                  address.city,
                  address.stateRegion,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </>
          )}
          <Button variant="plain" className="address-link" onClick={manage}>
            {address ? t('Manage addresses') : t('Add a delivery address')}
          </Button>
        </>
      ) : (
        <label>
          {t("Agreed pickup location")}
          <input
            required
            maxLength={500}
            placeholder={t("Meeting point agreed with the seller")}
            value={choice.pickupLocation ?? ''}
            onChange={(e) => update({ pickupLocation: e.target.value })}
          />
        </label>
      )}
    </div>
  )
}
