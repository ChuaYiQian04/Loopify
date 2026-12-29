import { useT } from '../i18n'
import { reasons, statuses, type Report } from '../services/moderation'
import { stamp } from '../utils/format'

export function ReportSummary({ report }: { report: Report }) {
  const t = useT()
  return (
    <div className="report-summary">
      <div>
        <small>
          #{report.id} · {report.listing ? t('Listing') : t('User')}
          {report.admin && ' #' + report.admin.targetId}
        </small>
        <strong>{t(statuses[report.status])}</strong>
      </div>
      <h3>{report.target}</h3>
      <small>
        {t(reasons[report.reason])} · {stamp(report.createdAt)}
      </small>
      <p>{report.details}</p>
      {report.admin?.context && (
        <details>
          <summary>
            {report.listing ? t('Current listing description') : t('Current profile bio')}
          </summary>
          <p>{report.admin.context}</p>
        </details>
      )}
      {report.status !== 'OPEN' && <small>{t("Updated")} {stamp(report.updatedAt)}</small>}
    </div>
  )
}
