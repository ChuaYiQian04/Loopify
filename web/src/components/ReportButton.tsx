import { useT } from '../i18n'
import { Flag } from 'lucide-react'
import { type Props, useReport } from '../hooks/useReport'
import { reasons } from '../services/moderation'
import { Button } from './Button'
import { Modal } from './Modal'
import './Reports.css'

export function ReportButton({ target, id, name, compact }: Props) {
  const t = useT()
  const { open, show, busy, message, setMessage, error, setError, title, submit } = useReport({
    target,
    id,
  })
  return (
    <>
      <Button
        variant="plain"
        className="report-link"
        aria-label={t(title)}
        title={t(title)}
        onClick={() => {
          show(true)
          setMessage('')
          setError('')
        }}
      >
        <Flag />
        {!compact && t(title)}
      </Button>
      {open && (
        <Modal
          kind="report-dialog"
          title={t(title)}
          close={() => {
            if (!busy) show(false)
          }}
        >
          <strong>{name}</strong>
          {message ? (
            <>
              <p role="status">{t(message)}</p>
              <Button onClick={() => show(false)}>{t("Done")}</Button>
            </>
          ) : (
            <>
              <p>{t("Only moderators can see what you submit. Leave out contact and payment details.")}</p>
              <form className="report-form" onSubmit={submit}>
                <label>
                  {t("Reason")}
                  <select name="reason" defaultValue="" required>
                    <option disabled value="">
                      {t("Select a reason")}
                    </option>
                    {Object.entries(reasons)
                      .filter(([key]) => target === 'listing' || key !== 'PROHIBITED_ITEM')
                      .map(([key, label]) => (
                        <option key={key} value={key}>
                          {t(label)}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  {t("What happened?")}
                  <textarea name="details" rows={4} required maxLength={2000} />
                </label>
                {error && <p role="alert">{t(error)}</p>}
                <Button type="submit" variant="primary" disabled={busy}>
                  {t("Submit report")}
                </Button>
              </form>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
