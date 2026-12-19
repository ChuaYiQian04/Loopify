import { useState, type ReactNode } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { Button } from './Button'
import { AdminDecision } from './AdminDecision'
import {
  tables,
  readable,
  useAdminData,
  type AdminRow,
  type Member,
  type Listing,
  type Table,
  type Page,
} from '../services/admin'
import { money } from '../services/chat'

function date(value: string) {
  return new Date(value).toLocaleString('en-MY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kuala_Lumpur',
  })
}
function status(value: string) {
  return (
    <span className="admin-status" data-status={value}>
      {readable(value)}
    </span>
  )
}
function cells(row: AdminRow, review: (row: Member | Listing) => void): ReactNode[] {
  if ('admin' in row)
    return [
      <strong>
        {row.name} · #{row.id}
      </strong>,
      row.admin ? 'Admin' : 'Member',
      date(row.joined),
      status(row.status),
      row.admin || row.status === 'DEACTIVATED' ? (
        '—'
      ) : (
        <Button onClick={() => review(row)}>{row.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}</Button>
      ),
    ]
  if ('visibility' in row)
    return [
      <strong>
        {row.title} · #{row.id}
      </strong>,
      row.seller,
      money(row.price),
      readable(row.status),
      status(row.visibility),
      row.own ? (
        'Your listing'
      ) : (
        <Button onClick={() => review(row)}>
          {row.visibility === 'VISIBLE' ? 'Review' : 'Restore'}
        </Button>
      ),
    ]
  if ('buyer' in row)
    return ['#' + row.id, date(row.placed), row.buyer, row.seller, money(row.total), status(row.status)]
  if ('reference' in row)
    return [
      '#' + row.orderId,
      row.reference,
      readable(row.method.replace('SIMULATED_', '')),
      money(row.amount),
      status(row.status),
      readable(row.refund),
      date(row.created),
    ]
  return [
    date(row.created),
    row.actor ? row.actor + ' · #' + row.actorId : 'System',
    readable(row.action),
    readable(row.resource) + (row.resourceId ? ' #' + row.resourceId : ''),
    row.reason ? readable(row.reason) : '—',
  ]
}
export function AdminRecords({ section, refresh }: { section: Table; refresh: () => void }) {
  const [page, go] = useState(0)
  const [filter, select] = useState('')
  const [search, find] = useState('')
  const [item, review] = useState<Member | Listing>()
  const { columns, filters, placeholder } = tables[section]
  const { data, error, reload } = useAdminData<Page<AdminRow>>(
    'records/' + section + '?' + new URLSearchParams({ q: search, status: filter, page: String(page) }),
  )
  return (
    <>
      <div className="admin-tools">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            find(String(new FormData(e.currentTarget).get('q')).trim())
            go(0)
          }}
        >
          <input
            aria-label={'Search ' + section}
            name="q"
            maxLength={100}
            type="search"
            placeholder={placeholder}
            onChange={(e) => {
              if (!e.target.value) {
                find('')
                go(0)
              }
            }}
          />
          <Button variant="icon" type="submit" aria-label="Run search">
            <Search />
          </Button>
        </form>
        <select
          aria-label="Filter records"
          value={filter}
          onChange={(e) => {
            select(e.target.value)
            go(0)
          }}
        >
          <option value="">
            All{' '}
            {section === 'activity' ? 'resources' : section === 'listings' ? 'visibility' : 'statuses'}
          </option>
          {filters.map((code) => (
            <option key={code} value={code}>
              {readable(code)}
            </option>
          ))}
        </select>
        <Button variant="icon" aria-label="Refresh records" onClick={reload}>
          <RefreshCw />
        </Button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Loading records…</p>
      ) : (
        <>
          {!data.items.length ? (
            <p>No matching records.</p>
          ) : (
            <div className="admin-grid">
              <table aria-label={section}>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      {cells(row, review).map((value, i) => (
                        <td key={columns[i]} data-label={columns[i]}>
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="admin-pages">
            <Button disabled={page === 0} onClick={() => go(page - 1)}>
              Previous
            </Button>
            <span>Page {page + 1}</span>
            <Button disabled={!data.more} onClick={() => go(page + 1)}>
              Next
            </Button>
          </div>
        </>
      )}
      {item && (
        <AdminDecision
          row={item}
          close={() => review(undefined)}
          changed={() => {
            review(undefined)
            reload()
            refresh()
          }}
        />
      )}
    </>
  )
}
