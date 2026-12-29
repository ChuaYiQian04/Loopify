import { RefreshCw, Search } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAdminData } from '../hooks/useAdminData'
import {
  adminDate,
  type AdminRow,
  type Listing,
  type Member,
  type Page,
  readable,
  type Table,
  tables,
} from '../services/admin'
import { money } from '../utils/format'
import { AdminDecision } from './AdminDecision'
import { Button } from './Button'
import { ListingImage } from './ListingImage'
import { Status } from './admin/Status'

function sortKey(row: AdminRow) {
  if ('admin' in row) return row.name
  if ('visibility' in row) return row.price
  if ('buyer' in row) return row.total
  if ('reference' in row) return row.amount
  return row.created
}

function cells(row: AdminRow, review: (row: Member | Listing) => void): ReactNode[] {
  if ('admin' in row)
    return [
      <strong>
        {row.name} · #{row.id}
      </strong>,
      row.admin ? 'Admin' : 'Member',
      adminDate(row.joined),
      <Status value={row.status} />,
      row.admin || row.status === 'DEACTIVATED' ? (
        '—'
      ) : (
        <Button onClick={() => review(row)}>
          {row.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
        </Button>
      ),
    ]
  if ('visibility' in row)
    return [
      <span className="admin-thumb">
        <ListingImage image={row.image} alt="" />
        <strong>
          {row.title} · #{row.id}
        </strong>
      </span>,
      row.seller,
      money(row.price),
      readable(row.status),
      <Status value={row.visibility} />,
      row.own ? (
        'Your listing'
      ) : (
        <Button onClick={() => review(row)}>
          {row.visibility === 'VISIBLE' ? 'Review' : 'Restore'}
        </Button>
      ),
    ]
  if ('buyer' in row)
    return [
      '#' + row.id,
      adminDate(row.placed),
      row.buyer,
      row.seller,
      money(row.total),
      <Status value={row.status} />,
    ]
  if ('reference' in row)
    return [
      '#' + row.orderId,
      row.reference,
      readable(row.method.replace('SIMULATED_', '')),
      money(row.amount),
      <Status value={row.status} />,
      readable(row.refund),
      adminDate(row.created),
    ]
  return [
    adminDate(row.created),
    row.actor ? row.actor + ' · #' + row.actorId : 'System',
    readable(row.action),
    readable(row.resource) + (row.resourceId ? ' #' + row.resourceId : ''),
    row.reason ? readable(row.reason) : '—',
  ]
}
export function AdminRecords({ section }: { section: Table }) {
  const [params, update] = useSearchParams()
  const { columns, filters, placeholder } = tables[section]
  const [item, review] = useState<Member | Listing>()
  const [success, announce] = useState('')
  const page = Math.max(0, Math.min(10000, Number.parseInt(params.get('page') || '0', 10) || 0))
  const search = (params.get('q') || '').slice(0, 100)
  const filter = filters.find((value) => value === params.get('status')) || ''
  const sort = params.get('sort') || ''
  const field = {
    users: 'Name',
    listings: 'Price',
    payments: 'Amount',
    orders: 'Total',
    activity: 'Date',
  }[section]
  function change(key: string, value: string) {
    // A previous navigation may have updated the URL before React renders it.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page' && key !== 'sort') next.delete('page')
    announce('')
    update(next)
  }
  const { data, error, reload } = useAdminData<Page<AdminRow>>(
    'records/' +
      section +
      '?' +
      new URLSearchParams({ q: search, status: filter, page: String(page) })
  )
  const rows = data?.items.slice() ?? []
  if (sort === 'asc' || sort === 'desc') {
    rows.sort((a, b) => {
      const left = sortKey(a),
        right = sortKey(b)
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), 'en-MY')
      return sort === 'asc' ? result : -result
    })
  }
  return (
    <>
      <div className="admin-tools">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            change('q', String(new FormData(e.currentTarget).get('q')).trim())
          }}
        >
          <input
            aria-label={'Search ' + section}
            key={search}
            defaultValue={search}
            name="q"
            maxLength={100}
            type="search"
            placeholder={placeholder}
            onChange={(e) => {
              if (!e.target.value) {
                if (search) change('q', '')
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
            change('status', e.target.value)
          }}
        >
          <option value="">
            All{' '}
            {section === 'activity'
              ? 'resources'
              : section === 'listings'
              ? 'visibility'
              : 'statuses'}
          </option>
          {filters.map((code) => (
            <option key={code} value={code}>
              {readable(code)}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort this page"
          value={sort}
          onChange={(e) => change('sort', e.target.value)}
        >
          <option value="">Sort this page</option>
          <option value="asc">{field} · ascending</option>
          <option value="desc">{field} · descending</option>
        </select>
        <Button variant="icon" aria-label="Refresh records" onClick={reload}>
          <RefreshCw />
        </Button>
      </div>
      {success && (
        <p role="status" className="admin-success">
          {success}
        </p>
      )}
      {section === 'payments' && <p className="admin-note">Payments and refunds are simulated.</p>}
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Loading records…</p>
      ) : (
        <>
          {!data.items.length ? (
            <p className="admin-empty">No matching records.</p>
          ) : (
            <div className="admin-grid">
              <table aria-label={section}>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th
                        scope="col"
                        key={c}
                        data-amount={['Total', 'Price', 'Amount'].includes(c)}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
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
            <Button disabled={page === 0} onClick={() => change('page', String(page - 1))}>
              Previous
            </Button>
            <span>Page {page + 1}</span>
            <Button disabled={!data.more} onClick={() => change('page', String(page + 1))}>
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
            announce('admin' in item ? 'Account status updated.' : 'Listing visibility updated.')
            review(undefined)
            reload()
          }}
        />
      )}
    </>
  )
}
