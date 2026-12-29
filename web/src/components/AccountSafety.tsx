import { useAccountSafety } from '../hooks/useAccountSafety'
import { stamp } from '../utils/format'
import { Button } from './Button'
import { ReportSummary } from './ReportSummary'

export function AccountSafety() {
  const { reports, blocks, busy, error, unblock } = useAccountSafety()
  return (
    <div className="safety">
      <h3>My reports</h3>
      {reports.error ? (
        <p role="alert">
          {reports.error} <Button onClick={reports.reload}>Retry</Button>
        </p>
      ) : !reports.data ? (
        <p role="status">Loading reports…</p>
      ) : reports.data.length ? (
        reports.data.map((report) => <ReportSummary key={report.id} report={report} />)
      ) : (
        <p>No reports submitted.</p>
      )}
      <h3>Blocked users</h3>
      {blocks.error ? (
        <p role="alert">
          {blocks.error} <Button onClick={blocks.reload}>Retry</Button>
        </p>
      ) : !blocks.data ? (
        <p role="status">Loading blocked users…</p>
      ) : blocks.data.length ? (
        blocks.data.map((user) => (
          <div className="account-row" key={user.id}>
            <div>
              <strong>{user.name}</strong>
              <small>Blocked {stamp(user.blockedAt)}</small>
            </div>
            <Button disabled={busy} onClick={() => unblock(user.id)}>
              Unblock
            </Button>
          </div>
        ))
      ) : (
        <p>No blocked users.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
