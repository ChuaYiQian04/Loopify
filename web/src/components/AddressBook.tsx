import { useT } from '../i18n'
import { MapPin, Plus, Trash2 } from 'lucide-react'
import { useAddressBook } from '../hooks/useAddressBook'
import { useAddressForm } from '../hooks/useAddressForm'
import type { Address, Profile } from '../types/user'
import { Button } from './Button'

function AddressForm({
  address,
  user,
  done,
  cancel,
}: {
  address: Address | null
  user: Profile
  done: () => void
  cancel: () => void
}) {
  const t = useT()
  const { error, busy, country, setCountry, save } = useAddressForm({ address, done })
  return (
    <form className="personal-form" onSubmit={save}>
      <h3>{address ? t('Edit address') : t('Add address')}</h3>
      <label>
        {t("Label")}
        <input
          name="label"
          required
          maxLength={40}
          placeholder={t("Home or work")}
          defaultValue={address?.label}
        />
      </label>
      <div className="pair">
        <label>
          {t("Recipient name")}
          <input
            name="recipientName"
            autoComplete="shipping name"
            required
            maxLength={100}
            defaultValue={address?.recipientName ?? user.displayName}
          />
        </label>
        <label>
          {t("Phone number")}
          <input
            name="phone"
            type="tel"
            autoComplete="shipping tel"
            required
            maxLength={32}
            defaultValue={address?.phone ?? user.phone ?? ''}
          />
        </label>
      </div>
      <label>
        {t("Street address")}
        <input
          name="line1"
          autoComplete="shipping address-line1"
          required
          maxLength={255}
          defaultValue={address?.line1}
        />
      </label>
      <label>
        {t("Unit, floor or building (optional)")}
        <input
          name="line2"
          autoComplete="shipping address-line2"
          maxLength={255}
          defaultValue={address?.line2 ?? ''}
        />
      </label>
      <div className="pair">
        <label>
          {t("City")}
          <input
            name="city"
            autoComplete="shipping address-level2"
            required
            maxLength={100}
            defaultValue={address?.city}
          />
        </label>
        <label>
          {t("State or region")}
          <input
            name="stateRegion"
            autoComplete="shipping address-level1"
            required
            maxLength={100}
            defaultValue={address?.stateRegion}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          {t("Postcode")}
          <input
            name="postalCode"
            autoComplete="shipping postal-code"
            required
            maxLength={20}
            inputMode={country === 'MY' ? 'numeric' : 'text'}
            pattern={country === 'MY' ? '[0-9]{5}' : undefined}
            title={country === 'MY' ? t('Enter a five-digit postcode') : undefined}
            defaultValue={address?.postalCode}
          />
        </label>
        <label>
          {t("Country code")}
          <input
            name="countryCode"
            autoComplete="shipping country"
            required
            maxLength={2}
            minLength={2}
            value={country}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
          />
        </label>
      </div>
      {error && <p role="alert">{t(error)}</p>}
      <div className="manage-actions">
        <Button disabled={busy} onClick={cancel}>
          {t("Cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {t("Save address")}
        </Button>
      </div>
    </form>
  )
}

export function AddressBook({ user }: { user: Profile }) {
  const t = useT()
  const { data, error, reload, editing, edit, deleting, remove, busy, issue, setIssue, confirm } =
    useAddressBook()
  if (editing !== undefined)
    return (
      <AddressForm
        address={editing}
        user={user}
        cancel={() => edit(undefined)}
        done={() => {
          edit(undefined)
          reload()
        }}
      />
    )
  if (deleting)
    return (
      <div>
        <h3>{t("Delete “")}{deleting.label}”?</h3>
        <p>{t("This will remove the address from your address book.")}</p>
        {issue && <p role="alert">{t(issue)}</p>}
        <div className="manage-actions">
          <Button disabled={busy} onClick={() => remove(undefined)}>
            {t("Cancel")}
          </Button>
          <Button className="danger" disabled={busy} onClick={() => confirm(deleting)}>
            {t("Delete address")}
          </Button>
        </div>
      </div>
    )
  if (error)
    return (
      <p role="alert">
        {t(error)} <Button onClick={reload}>{t("Retry")}</Button>
      </p>
    )
  if (!data) return <p>{t("Loading addresses…")}</p>
  return (
    <div className="address-book">
      <div className="account-row">
        <h3>{t("Delivery addresses")}</h3>
        <Button variant="primary" onClick={() => edit(null)}>
          <Plus />
          {t("Add address")}
        </Button>
      </div>
      {!data.length && (
        <div className="address-blank">
          <MapPin />
          {t("No saved addresses")}
        </div>
      )}
      {data.map((a) => (
        <section className="address-card" key={a.id}>
          <div className="account-row">
            <h3>{a.label}</h3>
            <div>
              <Button variant="plain" onClick={() => edit(a)} aria-label={t('Edit ') + a.label}>
                {t("Edit")}
              </Button>
              <Button
                variant="icon"
                aria-label={t('Delete ') + a.label}
                onClick={() => {
                  remove(a)
                  setIssue('')
                }}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
          <strong>{a.recipientName}</strong> · {a.phone}
          <address>
            {[a.line1, a.line2].filter(Boolean).join(', ')}
            <br />
            {a.postalCode} {a.city}, {a.stateRegion}, {a.countryCode}
          </address>
        </section>
      ))}
    </div>
  )
}
