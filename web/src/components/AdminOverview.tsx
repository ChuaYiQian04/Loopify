import {
  ArrowRight,
  ArrowUpRight,
  CircleDollarSign,
  Flag,
  History,
  Package,
  RefreshCw,
  Users,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAdminData } from '../hooks/useAdminData'
import {
  type Activity,
  adminDate,
  adminPath,
  type Order,
  type Overview,
  type Page,
  readable,
} from '../services/admin'
import { money } from '../utils/format'
import { Button } from './Button'
import { OrderChart } from './admin/OrderChart'
import { Status } from './admin/Status'

function Metrics({ data }: { data: Overview }) {
  const metrics = [
    ['users', 'Active accounts', data.activeUsers, data.suspendedUsers + ' suspended', Users],
    ['listings', 'Public listings', data.activeListings, data.hiddenListings + ' hidden', Package],
    ['reports', 'Pending reports', data.pendingReports, 'Open or in review', Flag],
    ['payments', 'Pending refunds', data.pendingRefunds, 'Awaiting completion', CircleDollarSign],
  ] as const
  return (
    <div className="admin-metrics">
      {metrics.map(([key, title, value, caption, Icon]) => (
        <Link key={key} to={adminPath(key) + (key === 'payments' ? '?status=REFUND_PENDING' : '')}>
          <span>
            <Icon />
            {title}
            <ArrowUpRight />
          </span>
          <strong>{value.toLocaleString('en-MY')}</strong>
          <small>{caption}</small>
        </Link>
      ))}
    </div>
  )
}

export function AdminOverview() {
  const [params, update] = useSearchParams()
  const range = params.get('days') === '30' ? '30' : '7'
  const { data, error, reload } = useAdminData<Overview>('overview?days=' + range)
  const recent = useAdminData<Page<Order>>('records/orders')
  const activity = useAdminData<Page<Activity>>('records/activity')
  return (
    <>
      <div className="overview-tools">
        <h1>Marketplace overview</h1>
        <select
          aria-label="Order date range"
          value={range}
          onChange={(event) => update({ days: event.target.value })}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        <Button
          variant="icon"
          aria-label="Refresh overview"
          title="Refresh overview"
          onClick={() => {
            reload()
            recent.reload()
            activity.reload()
          }}
        >
          <RefreshCw />
        </Button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <div className="admin-loading" role="status">
          Loading dashboard…
        </div>
      ) : (
        <>
          <Metrics data={data} />
          <div className="admin-overview">
            <OrderChart key={range} days={data.days} />
            <section className="admin-panel admin-activity">
              <div className="panel-heading">
                <h2>Recent activity</h2>
                <Link to={adminPath('activity')}>
                  Audit log <ArrowRight />
                </Link>
              </div>
              {activity.error ? (
                <p role="alert">{activity.error}</p>
              ) : !activity.data ? (
                <p role="status">Loading activity…</p>
              ) : !activity.data.items.length ? (
                <p className="admin-empty">No administrative actions yet.</p>
              ) : (
                <ol>
                  {activity.data.items.slice(0, 4).map((row) => (
                    <li key={row.id}>
                      <History />
                      <div>
                        <strong>
                          {readable(row.action)}
                          {row.resourceId ? ' · #' + row.resourceId : ''}
                        </strong>
                        <small>
                          {row.actor || 'System'} · {adminDate(row.created)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
          <section className="admin-panel latest-orders">
            <div className="panel-heading">
              <h2>Recent orders</h2>
              <Link to={adminPath('orders')}>
                View orders <ArrowRight />
              </Link>
            </div>
            {recent.error ? (
              <p role="alert">{recent.error}</p>
            ) : !recent.data ? (
              <p role="status">Loading orders…</p>
            ) : !recent.data.items.length ? (
              <p className="admin-empty">No orders yet.</p>
            ) : (
              <div className="admin-grid">
                <table aria-label="Recent orders">
                  <thead>
                    <tr>
                      {['Order', 'Placed', 'Buyer', 'Seller', 'Status', 'Total'].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recent.data.items.slice(0, 5).map((order) => (
                      <tr key={order.id}>
                        <td data-label="Order">
                          <strong>#{order.id}</strong>
                        </td>
                        <td data-label="Placed">{adminDate(order.placed)}</td>
                        <td data-label="Buyer">{order.buyer}</td>
                        <td data-label="Seller">{order.seller}</td>
                        <td data-label="Status">
                          <Status value={order.status} />
                        </td>
                        <td data-label="Total">
                          <strong>{money(order.total)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
