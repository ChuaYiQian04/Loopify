import { useState, type FormEvent } from 'react'
import { Flag } from 'lucide-react'
import axios from 'axios'
import { Button } from './Button'
import { Modal } from './Modal'
import { reasons, submitReport } from '../services/moderation'
import { describeError } from '../records'
import './Reports.css'

type Props = { target: 'listing' | 'user'; id: number; name: string; compact?: boolean }
export function ReportButton({ target, id, name, compact }: Props) {
  const [open, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const title = target === 'user' ? 'Report user' : 'Report listing'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const details = String(data.get('details')).trim()
    if (!details) {
      setError('Describe what happened.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await submitReport(target, id, String(data.get('reason')), details)
      setMessage('Report submitted. Track its status in My account under Reports and blocks.')
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 409)
        setMessage(
          'You have an open report for this ' + target + '. Check Reports and blocks in My account.',
        )
      else setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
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
