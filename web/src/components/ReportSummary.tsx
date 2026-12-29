import { reasons, statuses, type Report } from '../services/moderation'
import { stamp } from '../utils/format'

export function ReportSummary({ report }: { report: Report }) {
  return (
    <div className="report-summary">
      <div>
        <small>
          #{report.id} · {report.listing ? 'Listing' : 'User'}
          {report.admin && ' #' + report.admin.targetId}
        </small>
        <strong>{statuses[report.status]}</strong>
      </div>
      <h3>{report.target}</h3>
      <small>
        {reasons[report.reason]} · {stamp(report.createdAt)}
      </small>
      <p>{report.details}</p>
      {report.admin?.context && (
        <details>
          <summary>
            {report.listing ? 'Current listing description' : 'Current profile bio'}
          </summary>
          <p>{report.admin.context}</p>
        </details>
      )}
      {report.status !== 'OPEN' && <small>Updated {stamp(report.updatedAt)}</small>}
    </div>
  )
}
