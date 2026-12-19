import { useState } from 'react'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { Button } from './Button'
import { useAdminData, type Overview, type Section, type Page, type Order } from '../services/admin'
import { money } from '../services/chat'

type Props = { select: (section: Section) => void }
function label(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })
}
function Volume({ days }: { days: Overview['days'] }) {
  const [picked, pick] = useState(days.length - 1)
  const selected = days[picked]
  const max = Math.max(1, ...days.map((day) => day.orders))
  return (
    <section className="admin-volume">
      <h2>Order volume</h2>
      <p>
        {days.reduce((n, d) => n + d.orders, 0)} orders · {money(days.reduce((n, d) => n + d.paid, 0))}{' '}
        paid
      </p>
      <div className="volume-bars" role="group" aria-label="Daily order counts">
        {days.map((day, i) => (
          <button
            key={day.date}
            type="button"
            aria-label={label(day.date) + ', ' + day.orders + ' orders'}
            aria-pressed={picked === i}
            onClick={() => pick(i)}
            onFocus={() => pick(i)}
          >
            <span style={{ height: day.orders ? Math.max(3, (day.orders * 100) / max) + '%' : '2px' }} />
          </button>
        ))}
      </div>
      <div className="volume-axis">
        <span>{label(days[0].date)}</span>
        <span>{label(days.at(-1)!.date)}</span>
      </div>
      <output>
        {label(selected.date)} · {selected.orders} {selected.orders === 1 ? 'order' : 'orders'} ·{' '}
        {money(selected.paid)} paid
      </output>
      <small>By order date in Malaysia. Paid totals exclude pending and completed refunds.</small>
    </section>
  )
}

export function AdminOverview({ select }: Props) {
  const [range, setRange] = useState('7')
  const { data, error, reload } = useAdminData<Overview>('overview?days=' + range)
  const recent = useAdminData<Page<Order>>('records/orders')
  function metric(section: Section, title: string, value: number, caption: string) {
    return (
      <Button variant="plain" onClick={() => select(section)}>
        <span>
          {title}
          <ArrowUpRight />
        </span>
        <strong>{value.toLocaleString()}</strong>
        <small>{caption}</small>
      </Button>
    )
  }
  return (
    <>
      <div className="overview-tools">
        <h2>Marketplace overview</h2>
        <select
          aria-label="Order date range"
          value={range}
          onChange={(event) => setRange(event.target.value)}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        <Button
          variant="icon"
          aria-label="Refresh overview"
          onClick={() => {
            reload()
            recent.reload()
          }}
        >
          <RefreshCw />
        </Button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Loading dashboard…</p>
      ) : (
        <>
          <div className="admin-metrics">
            {metric('users', 'Active accounts', data.activeUsers, data.suspendedUsers + ' suspended')}
            {metric(
              'listings',
              'Public listings',
              data.activeListings,
              data.hiddenListings + ' hidden by moderators',
            )}
            {metric('reports', 'Pending reports', data.pendingReports, 'Open or in review')}
            {metric('payments', 'Pending refunds', data.pendingRefunds, 'Awaiting completion')}
          </div>
          <div className="admin-overview">
            <Volume key={range} days={data.days} />
            <section className="latest-orders">
              <h2>Recent orders</h2>
              {recent.error ? (
                <p role="alert">{recent.error}</p>
              ) : !recent.data ? (
                <p role="status">Loading orders…</p>
              ) : !recent.data.items.length ? (
                <p>No orders yet.</p>
              ) : (
                recent.data.items.slice(0, 5).map((order) => (
                  <div key={order.id}>
                    <span>
                      #{order.id} · {order.buyer}
                    </span>
                    <strong>{money(order.total)}</strong>
                  </div>
                ))
              )}
              <Button variant="plain" onClick={() => select('orders')}>
                View orders <ArrowUpRight />
              </Button>
            </section>
          </div>
        </>
      )}
    </>
  )
}
