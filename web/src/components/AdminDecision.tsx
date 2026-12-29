import { useT } from '../i18n'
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
  const t = useT()
  const { busy, error, action, labels, explanation, submit } = useAdminDecision({
    row,
    changed,
  })
  const member = 'admin' in row
  return (
    <Modal
      title={t(labels[action])}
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
      <p>{t(explanation[action])}</p>
      <form onSubmit={submit}>
        <label>
          {t("Reason")}
          <select name="reason" required defaultValue="">
            <option value="" disabled>
              {t("Choose a reason")}
            </option>
            {(action === 'RESTORE' || action === 'REACTIVATE'
              ? ['APPEAL_APPROVED', 'CORRECTION']
              : ['SPAM', 'SCAM', 'HARASSMENT', 'POLICY_VIOLATION', 'CORRECTION']
            ).map((code) => (
              <option key={code} value={code}>
                {t(readable(code))}
              </option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{t(error)}</p>}
        <div className="manage-actions">
          <Button disabled={busy} onClick={close}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {t(labels[action])}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
