import { locale, useT } from '../../i18n'
import { useState } from 'react'
import type { Overview } from '../../services/admin'
import { money } from '../../utils/format'

function label(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
  })
}

export function OrderChart({ days }: Pick<Overview, 'days'>) {
  const t = useT()
  const [metric, setMetric] = useState<'orders' | 'paid'>('orders')
  const [picked, pick] = useState(days.length - 1)
  if (!days.length) return <div className="admin-panel">{t("No daily data available.")}</div>
  const orders = days.reduce((n, day) => n + day.orders, 0)
  const paid = days.reduce((n, day) => n + day.paid, 0)
  const selected = days[picked]
  const peak = Math.max(...days.map((day) => day[metric]))
  const step = Math.max(1, Math.ceil(peak / 4))
  const x = (i: number) => (100 * i) / Math.max(1, days.length - 1)
  const y = (i: number) => 100 - (25 * days[i][metric]) / step
  const points = days.map((_, i) => x(i) + ',' + y(i)).join(' ')
  const axis = [4, 3, 2, 1, 0]
  return (
    <section className="admin-panel admin-volume">
      <div className="panel-heading">
        <h2>{t("Order trends")}</h2>
        <div className="chart-switch" role="group" aria-label={t("Chart metric")}>
          <button aria-pressed={metric === 'orders'} onClick={() => setMetric('orders')}>
            {t("Volume")}
          </button>
          <button aria-pressed={metric === 'paid'} onClick={() => setMetric('paid')}>
            {t("Paid (RM)")}
          </button>
        </div>
      </div>
      <p>
        <strong>
          {orders.toLocaleString(locale())} {orders === 1 ? t('order') : t('orders')}
        </strong>
        <span>{money(paid)} {t("paid")}</span>
      </p>
      <div className="chart-plot">
        <div className="chart-scale" aria-hidden="true">
          {axis.map((n) => (
            <span key={n}>{(step * n).toLocaleString(locale(), { notation: 'compact' })}</span>
          ))}
        </div>
        <div className="chart-lines">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="order-fill" x2="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".18" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
              </linearGradient>
            </defs>
            {axis.map((n) => (
              <line key={n} x2="100" y1={25 * n} y2={25 * n} vectorEffect="non-scaling-stroke" />
            ))}
            <polygon points={'0,100 ' + points + ' 100,100'} fill="url(#order-fill)" />
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {days.map((day, i) => (
            <span
              key={day.date}
              className="chart-point"
              data-selected={i === picked}
              style={{ left: x(i) + '%', top: y(i) + '%' }}
            />
          ))}
          {axis.map((n) => {
            const i = Math.round(((days.length - 1) * n) / 4)
            return (
              <span className="chart-date" key={n} style={{ left: x(i) + '%' }}>
                {label(days[i].date)}
              </span>
            )
          })}
          <input
            aria-label={t("Inspect daily orders and payments")}
            type="range"
            min="0"
            max={days.length - 1}
            aria-valuetext={
              label(selected.date) + ', ' + selected.orders + ' orders, ' + money(selected.paid)
            }
            value={picked}
            onChange={(e) => pick(Number(e.target.value))}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return
              const box = e.currentTarget.getBoundingClientRect()
              pick(
                Math.round(
                  Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (days.length - 1)
                )
              )
            }}
          />
        </div>
      </div>
      <output>
        {label(selected.date)} · {selected.orders} {selected.orders === 1 ? t('order') : t('orders')} ·{' '}
        {money(selected.paid)} {t("paid")}
      </output>
      <small>
        {t("Malaysian order dates. Simulated payments exclude pending and completed refunds.")}
      </small>
    </section>
  )
}
