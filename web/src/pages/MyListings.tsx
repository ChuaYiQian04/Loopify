import { useState } from 'react'
import { Plus, Trash2, Package } from 'lucide-react'
import { Button } from '../components/Button'
import { OwnerPhoto } from '../components/OwnerPhoto'
import { Modal } from '../components/Modal'
import { request } from '../session'
import { describeError, useRecords } from '../records'
import { type OwnedListing } from '../selling'
import { ListingEditor } from './ListingEditor'

const labels = {
  ACTIVE: 'Published',
  INACTIVE: 'Paused',
  DRAFT: 'Draft',
  SOLD: 'Sold',
  RESERVED: 'Reserved',
}
export function MyListings({ sell, refresh }: { sell: () => void; refresh: () => void }) {
  const { data, error, reload } = useRecords<OwnedListing>('/users/me/listings')
  const [editing, edit] = useState<OwnedListing>()
  const [deleting, remove] = useState<OwnedListing>()
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState('')
  function done() {
    edit(undefined)
    remove(undefined)
    reload()
    refresh()
  }
  async function confirm() {
    if (!deleting) return
    setBusy(true)
    try {
      await request('/listings/' + deleting.id + '?version=' + deleting.version, 'DELETE')
      done()
    } catch (e) {
      setIssue(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  if (editing) return <ListingEditor item={editing} cancel={() => edit(undefined)} done={done} />
  return (
    <div className="manage">
      <div className="manage-title">
        <h1>My listings</h1>
        <Button variant="primary" onClick={sell}>
          <Plus />
          Add listing
        </Button>
      </div>
      {error ? (
        <p role="alert">
          {error} <Button onClick={reload}>Retry</Button>
        </p>
      ) : !data ? (
        <p>Loading listings…</p>
      ) : !data.length ? (
        <div className="empty">
          <div className="empty-icon">
            <Package />
          </div>
          <h2>No listings yet</h2>
          <p>Drafts and published items will appear here.</p>
        </div>
      ) : (
        <ul className="records">
          {data.map((item) => {
            const locked = item.status === 'RESERVED' || item.status === 'SOLD'
            return (
              <li key={item.id}>
                <div className="thumb">
                  {item.images.length ? (
                    <OwnerPhoto key={item.images[0]} source={item.images[0]} />
                  ) : (
                    <Package />
                  )}
                </div>
                <div className="record-name">
                  <h3>{item.title}</h3>
                  <small>
                    RM {item.price.toFixed(2)} · {item.city}
                  </small>
                </div>
                <span className="badge" data-active={item.status === 'ACTIVE' && !item.hidden}>
                  {item.hidden ? 'Hidden' : labels[item.status]}
                </span>
                {!locked && (
                  <div className="row-actions">
                    <Button onClick={() => edit(item)}>Edit</Button>
                    <Button
                      variant="icon"
                      aria-label={'Remove ' + item.title}
                      onClick={() => {
                        setIssue('')
                        remove(item)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {deleting && (
        <Modal title="Remove listing?" close={() => remove(undefined)}>
          <p>Remove “{deleting.title}” from your listings? This cannot be undone.</p>
          {issue && <p role="alert">{issue}</p>}
          <div className="manage-actions">
            <Button onClick={() => remove(undefined)}>Cancel</Button>
            <Button className="danger" disabled={busy} onClick={confirm}>
              Remove listing
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
