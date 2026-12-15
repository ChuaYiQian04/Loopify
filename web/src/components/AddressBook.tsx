import { useState, type FormEvent } from 'react'
import { Plus, MapPin, Trash2 } from 'lucide-react'
import { Button } from './Button'
import { request, type Profile } from '../session'
import { describeError, useRecords } from '../records'

const path = '/users/me/addresses'
export type Address = {
  id: number
  label: string
  recipientName: string
  phone: string
  line1: string
  line2: string | null
  city: string
  stateRegion: string
  postalCode: string
  countryCode: string
  updatedAt: string
}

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
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [country, setCountry] = useState(address?.countryCode ?? 'MY')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = {
      ...Object.fromEntries(new FormData(event.currentTarget)),
      updatedAt: address?.updatedAt,
    }
    setBusy(true)
    setError('')
    try {
      await request(address ? path + '/' + address.id : path, address ? 'PUT' : 'POST', true, { data })
      done()
    } catch (e) {
      setError(describeError(e))
      setBusy(false)
    }
  }
  return (
    <form className="personal-form" onSubmit={save}>
      <h3>{address ? 'Edit address' : 'Add address'}</h3>
      <label>
        Label
        <input
          name="label"
          required
          maxLength={40}
          placeholder="Home or work"
          defaultValue={address?.label}
        />
      </label>
      <div className="pair">
        <label>
          Recipient name
          <input
            name="recipientName"
            autoComplete="shipping name"
            required
            maxLength={100}
            defaultValue={address?.recipientName ?? user.displayName}
          />
        </label>
        <label>
          Phone number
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
        Street address
        <input
          name="line1"
          autoComplete="shipping address-line1"
          required
          maxLength={255}
          defaultValue={address?.line1}
        />
      </label>
      <label>
        Unit, floor or building (optional)
        <input
          name="line2"
          autoComplete="shipping address-line2"
          maxLength={255}
          defaultValue={address?.line2 ?? ''}
        />
      </label>
      <div className="pair">
        <label>
          City
          <input
            name="city"
            autoComplete="shipping address-level2"
            required
            maxLength={100}
            defaultValue={address?.city}
          />
        </label>
        <label>
          State or region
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
          Postcode
          <input
            name="postalCode"
            autoComplete="shipping postal-code"
            required
            maxLength={20}
            inputMode={country === 'MY' ? 'numeric' : 'text'}
            pattern={country === 'MY' ? '[0-9]{5}' : undefined}
            title={country === 'MY' ? 'Enter a five-digit postcode' : undefined}
            defaultValue={address?.postalCode}
          />
        </label>
        <label>
          Country code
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
      {error && <p role="alert">{error}</p>}
      <div className="manage-actions">
        <Button disabled={busy} onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          Save address
        </Button>
      </div>
    </form>
  )
}

export function AddressBook({ user }: { user: Profile }) {
  const { data, error, reload } = useRecords<Address>(path)
  const [editing, edit] = useState<Address | null>()
  const [deleting, remove] = useState<Address>()
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState('')
  async function confirm(address: Address) {
    setBusy(true)
    try {
      await request(
        path + '/' + address.id + '?updatedAt=' + encodeURIComponent(address.updatedAt),
        'DELETE',
      )
      remove(undefined)
      reload()
    } catch (e) {
      setIssue(describeError(e))
    } finally {
      setBusy(false)
    }
  }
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
        <h3>Delete “{deleting.label}”?</h3>
        <p>This will remove the address from your address book.</p>
        {issue && <p role="alert">{issue}</p>}
        <div className="manage-actions">
          <Button disabled={busy} onClick={() => remove(undefined)}>
            Cancel
          </Button>
          <Button className="danger" disabled={busy} onClick={() => confirm(deleting)}>
            Delete address
          </Button>
        </div>
      </div>
    )
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </p>
    )
  if (!data) return <p>Loading addresses…</p>
  return (
    <div className="address-book">
      <div className="account-row">
        <h3>Delivery addresses</h3>
        <Button variant="primary" onClick={() => edit(null)}>
          <Plus />
          Add address
        </Button>
      </div>
      {!data.length && (
        <div className="address-blank">
          <MapPin />
          No saved addresses
        </div>
      )}
      {data.map((a) => (
        <section className="address-card" key={a.id}>
          <div className="account-row">
            <h3>{a.label}</h3>
            <div>
              <Button variant="plain" onClick={() => edit(a)} aria-label={'Edit ' + a.label}>
                Edit
              </Button>
              <Button
                variant="icon"
                aria-label={'Delete ' + a.label}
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
