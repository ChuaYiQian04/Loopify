import { Flag } from 'lucide-react'
import { type Props, useReport } from '../hooks/useReport'
import { reasons } from '../services/moderation'
import { Button } from './Button'
import { Modal } from './Modal'
import './Reports.css'

export function ReportButton({ target, id, name, compact }: Props) {
  const { open, show, busy, message, setMessage, error, setError, title, submit } = useReport({
    target,
    id,
  })
  return (
    <>
      <Button
        variant="plain"
        className="report-link"
        aria-label={title}
        title={title}
        onClick={() => {
          show(true)
          setMessage('')
          setError('')
        }}
      >
        <Flag />
        {!compact && title}
      </Button>
      {open && (
        <Modal
          kind="report-dialog"
          title={title}
          close={() => {
            if (!busy) show(false)
          }}
        >
          <strong>{name}</strong>
          {message ? (
            <>
              <p role="status">{message}</p>
              <Button onClick={() => show(false)}>Done</Button>
            </>
          ) : (
            <>
              <p>Only moderators can see what you submit. Leave out contact and payment details.</p>
              <form className="report-form" onSubmit={submit}>
                <label>
                  Reason
                  <select name="reason" defaultValue="" required>
                    <option disabled value="">
                      Select a reason
                    </option>
                    {Object.entries(reasons)
                      .filter(([key]) => target === 'listing' || key !== 'PROHIBITED_ITEM')
                      .map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  What happened?
                  <textarea name="details" rows={4} required maxLength={2000} />
                </label>
                {error && <p role="alert">{error}</p>}
                <Button type="submit" variant="primary" disabled={busy}>
                  Submit report
                </Button>
              </form>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
