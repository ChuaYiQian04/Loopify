import { useState, type FormEvent } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'
import { ListingImage } from './ListingImage'
import { moderate, readable, type Member, type Listing } from '../services/admin'
import { describeError } from '../records'

export function AdminDecision({
  row,
  close,
  changed,
}: {
  row: Member | Listing
  close: () => void
  changed: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  const member = 'admin' in row
  const action = member
    ? row.status === 'ACTIVE'
      ? 'SUSPEND'
      : 'REACTIVATE'
    : row.visibility === 'VISIBLE'
      ? 'HIDE'
      : 'RESTORE'
  const labels = {
    SUSPEND: 'Suspend account',
    REACTIVATE: 'Reactivate account',
    HIDE: 'Hide listing',
    RESTORE: 'Restore listing',
  }
  const explanation = {
    SUSPEND:
      'This signs the user out on every device and hides their listings. Existing orders are unchanged.',
    REACTIVATE: 'The user can sign in again. Previous sessions stay revoked.',
    HIDE: 'This removes the listing from public browsing. The seller will be notified.',
    RESTORE:
      'The listing can appear again if it is active and the seller and category are eligible. The seller will be notified.',
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await moderate(row, action, String(new FormData(event.currentTarget).get('reason')))
      changed()
    } catch (e) {
      fail(describeError(e))
      setBusy(false)
    }
  }
  return (
    <Modal
      title={labels[action]}
      close={() => {
        if (!busy) close()
      }}
      kind="admin-decision"
    >
      <strong>
        #{row.id} · {member ? row.name : row.title}
      </strong>
      {!member && (
        <>
          <ListingImage image={row.image} alt={row.title} />
          <p>{row.description}</p>
        </>
      )}
      <p>{explanation[action]}</p>
      <form onSubmit={submit}>
        <label>
          Reason
          <select name="reason" required defaultValue="">
            <option value="" disabled>
              Choose a reason
            </option>
            {(action === 'RESTORE' || action === 'REACTIVATE'
              ? ['APPEAL_APPROVED', 'CORRECTION']
              : ['SPAM', 'SCAM', 'HARASSMENT', 'POLICY_VIOLATION', 'CORRECTION']
            ).map((code) => (
              <option key={code} value={code}>
                {readable(code)}
              </option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="manage-actions">
          <Button disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {labels[action]}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
