import { useAdminDecision } from '../hooks/useAdminDecision'
import { type Listing, type Member, readable } from '../services/admin'
import { Button } from './Button'
import { ListingImage } from './ListingImage'
import { Modal } from './Modal'

export function AdminDecision({
  row,
  close,
  changed,
}: {
  row: Member | Listing
  close: () => void
  changed: () => void
}) {
  const { busy, error, action, labels, explanation, submit } = useAdminDecision({
    row,
    changed,
  })
  const member = 'admin' in row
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
