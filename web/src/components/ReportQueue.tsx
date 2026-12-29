import { useT } from '../i18n'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useAdminData } from '../hooks/useAdminData'
import { useReportDecision } from '../hooks/useReportDecision'
import { type Report, statuses } from '../services/moderation'
import { Button } from './Button'
import './Reports.css'
import { ReportSummary } from './ReportSummary'

function Decision({ report, reload }: { report: Report; reload: () => void }) {
  const t = useT()
  const { busy, error, info, act, submit } = useReportDecision({ report, reload })
  if (!info) return null
  return (
    <article className="case">
      <ReportSummary report={report} />
      {report.status === 'OPEN' ? (
        <Button disabled={busy} onClick={() => act('CLAIM')}>
          {t("Start review")}
        </Button>
      ) : report.status === 'IN_REVIEW' ? (
        info.assignedToMe ? (
          <form className="report-form" onSubmit={submit}>
            <label>
              {t("Decision")}
              <select aria-label={t("Decision")} required name="action" defaultValue="">
                <option disabled value="">
                  {t("Choose an action")}
                </option>
                {report.listing ? (
                  !info.hidden && <option value="HIDE_LISTING">{t("Hide listing and resolve")}</option>
                ) : (
                  <option value="WARN_USER">{t("Warn user and resolve")}</option>
                )}
                <option value="RESOLVE">{t("Resolve without further action")}</option>
                <option value="DISMISS">{t("Dismiss report")}</option>
              </select>
            </label>
            <label>
              {t("Private decision note")}
              <textarea rows={3} required maxLength={2000} name="note" />
            </label>
            <Button type="submit" variant="primary" disabled={busy}>
              {t("Confirm decision")}
            </Button>
          </form>
        ) : (
          <small>{t("Assigned to another moderator")}</small>
        )
      ) : (
        <p>
          <strong>{t("Private decision note")}</strong>
          <br />
          {info.note}
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </article>
  )
}
export function ReportQueue() {
  const t = useT()
  const { data, error, reload } = useAdminData<Report[]>('reports')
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
    <section className="case-list" aria-label={t("Report queue")}>
      <div className="case-filters admin-tools">
        <input
          type="search"
          aria-label={t("Search reports")}
          placeholder={t("Search reports")}
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label={t("Report status")}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="pending">{t("All pending reports")}</option>
          {Object.entries(statuses).map(([key, label]) => (
            <option key={key} value={key}>
              {t(label)}
            </option>
          ))}
        </select>
        <Button onClick={reload} aria-label={t("Refresh reports")}>
          <RefreshCw />
        </Button>
      </div>
      {feedback && (
        <p className="admin-success" role="status">
          {t(feedback)}
        </p>
      )}
      {error ? (
        <p role="alert">{t(error)}</p>
      ) : !rows ? (
        <p role="status">{t("Loading reports…")}</p>
      ) : !rows.length ? (
        <p>{t("No reports in this view.")}</p>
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
