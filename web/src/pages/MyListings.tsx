import { useT } from '../i18n'
import { Package, Plus, Trash2 } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { OwnerPhoto } from '../components/OwnerPhoto'
import { useMyListings } from '../hooks/useMyListings'
import { ListingEditor } from './ListingEditor'

const labels = {
  ACTIVE: 'Published',
  INACTIVE: 'Paused',
  DRAFT: 'Draft',
  SOLD: 'Sold',
  RESERVED: 'Reserved',
}
export function MyListings({ sell, refresh }: { sell: () => void; refresh: () => void }) {
  const t = useT()
  const {
    data,
    error,
    reload,
    editing,
    edit,
    deleting,
    remove,
    busy,
    issue,
    setIssue,
    done,
    confirm,
  } = useMyListings({ refresh })
  if (editing) return <ListingEditor item={editing} cancel={() => edit(undefined)} done={done} />
  return (
    <div className="manage">
      <div className="manage-title">
        <h1>{t("My listings")}</h1>
        <Button variant="primary" onClick={sell}>
          <Plus />
          {t("Add listing")}
        </Button>
      </div>
      {error ? (
        <p role="alert">
          {t(error)} <Button onClick={reload}>{t("Retry")}</Button>
        </p>
      ) : !data ? (
        <p>{t("Loading listings…")}</p>
      ) : !data.length ? (
        <div className="empty">
          <div className="empty-icon">
            <Package />
          </div>
          <h2>{t("No listings yet")}</h2>
          <p>{t("Drafts and published items will appear here.")}</p>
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
                  {item.hidden ? t('Hidden') : t(labels[item.status])}
                </span>
                {!locked && (
                  <div className="row-actions">
                    <Button onClick={() => edit(item)}>{t("Edit")}</Button>
                    <Button
                      variant="icon"
                      aria-label={t('Remove ') + item.title}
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
        <Modal title={t("Remove listing?")} close={() => remove(undefined)}>
          <p>{t("Remove “")}{deleting.title}{t("” from your listings? This cannot be undone.")}</p>
          {issue && <p role="alert">{t(issue)}</p>}
          <div className="manage-actions">
            <Button onClick={() => remove(undefined)}>{t("Cancel")}</Button>
            <Button className="danger" disabled={busy} onClick={confirm}>
              {t("Remove listing")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
