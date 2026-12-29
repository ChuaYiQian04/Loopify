import { useT } from '../i18n'
import { useAccountSafety } from '../hooks/useAccountSafety'
import { stamp } from '../utils/format'
import { Button } from './Button'
import { ReportSummary } from './ReportSummary'

export function AccountSafety() {
  const t = useT()
  const { reports, blocks, busy, error, unblock } = useAccountSafety()
  return (
    <div className="safety">
      <h3>{t("My reports")}</h3>
      {reports.error ? (
        <p role="alert">
          {t(reports.error)} <Button onClick={reports.reload}>{t("Retry")}</Button>
        </p>
      ) : !reports.data ? (
        <p role="status">{t("Loading reports…")}</p>
      ) : reports.data.length ? (
        reports.data.map((report) => <ReportSummary key={report.id} report={report} />)
      ) : (
        <p>{t("No reports submitted.")}</p>
      )}
      <h3>{t("Blocked users")}</h3>
      {blocks.error ? (
        <p role="alert">
          {t(blocks.error)} <Button onClick={blocks.reload}>{t("Retry")}</Button>
        </p>
      ) : !blocks.data ? (
        <p role="status">{t("Loading blocked users…")}</p>
      ) : blocks.data.length ? (
        blocks.data.map((user) => (
          <div className="account-row" key={user.id}>
            <div>
              <strong>{user.name}</strong>
              <small>{t("Blocked")} {stamp(user.blockedAt)}</small>
            </div>
            <Button disabled={busy} onClick={() => unblock(user.id)}>
              {t("Unblock")}
            </Button>
          </div>
        ))
      ) : (
        <p>{t("No blocked users.")}</p>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  )
}
