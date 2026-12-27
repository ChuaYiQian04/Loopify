import { useState, type FormEvent } from 'react'
import { Button } from './Button'
import { ReportSummary } from './ReportSummary'
import { decide, statuses, type Report } from '../services/moderation'
import { useRecords, describeError } from '../records'
import { RefreshCw } from 'lucide-react'
import './Reports.css'

function Decision({ report, reload }: { report: Report; reload: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const info = report.admin
  if (!info) return null
  async function act(action: string, note?: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await decide(report, action, note)
      reload()
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const note = String(data.get('note')).trim()
    if (!note) {
      setError('Enter a private decision note.')
      return
    }
    void act(String(data.get('action')), note)
  }
  return (
    <article className="case">
      <ReportSummary report={report} />
      {report.status === 'OPEN' ? (
        <Button disabled={busy} onClick={() => act('CLAIM')}>
          Start review
        </Button>
      ) : report.status === 'IN_REVIEW' ? (
        info.assignedToMe ? (
          <form className="report-form" onSubmit={submit}>
            <label>
              Decision
              <select aria-label="Decision" required name="action" defaultValue="">
                <option disabled value="">
                  Choose an action
                </option>
                {report.listing ? (
                  !info.hidden && <option value="HIDE_LISTING">Hide listing and resolve</option>
                ) : (
                  <option value="WARN_USER">Warn user and resolve</option>
                )}
                <option value="RESOLVE">Resolve without further action</option>
                <option value="DISMISS">Dismiss report</option>
              </select>
            </label>
            <label>
              Private decision note
              <textarea rows={3} required maxLength={2000} name="note" />
            </label>
            <Button type="submit" variant="primary" disabled={busy}>
              Confirm decision
            </Button>
          </form>
        ) : (
          <small>Assigned to another moderator</small>
        )
      ) : (
        <p>
          <strong>Private decision note</strong>
          <br />
          {info.note}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  )
}
export function ReportQueue() {
  const { data, error, reload } = useRecords<Report>('/admin/reports')
  const [search, find] = useState('')
  const [feedback, notify] = useState('')
  const [status, setStatus] = useState('pending')
  const rows = data?.filter((report) => {
    const matches =
      status === 'pending'
        ? ['OPEN', 'IN_REVIEW'].includes(report.status)
        : report.status === status
    return (
      matches &&
      [report.target, report.id, report.details, report.reason]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    )
  })
  return (
    <section className="case-list" aria-label="Report queue">
      <div className="case-filters admin-tools">
        <input
          type="search"
          aria-label="Search reports"
          placeholder="Search reports"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Report status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="pending">All pending reports</option>
          {Object.entries(statuses).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <Button onClick={reload} aria-label="Refresh reports">
          <RefreshCw />
        </Button>
      </div>
      {feedback && (
        <p className="admin-success" role="status">
          {feedback}
        </p>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows ? (
        <p role="status">Loading reports…</p>
      ) : !rows.length ? (
        <p>No reports in this view.</p>
      ) : (
        rows.map((report) => (
          <Decision
            key={report.id + '-' + report.version}
            report={report}
            reload={() => {
              notify(report.status === 'OPEN' ? 'Report assigned to you.' : 'Decision saved.')
              reload()
            }}
          />
        ))
      )}
    </section>
  )
}
