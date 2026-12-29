import { CornerDownRight, Folder, Plus } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { useCategories } from '../hooks/useCategories'

export function Categories() {
  const {
    data,
    error,
    reload,
    search,
    find,
    message,
    rows,
    current,
    busy,
    issue,
    open,
    close,
    save,
  } = useCategories()
  return (
    <div className="manage">
      <div className="manage-title">
        <input
          type="search"
          aria-label="Search categories"
          placeholder="Search categories"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <Button variant="primary" disabled={!data} onClick={() => open(null)}>
          <Plus />
          Add category
        </Button>
      </div>

      {message && (
        <p className="admin-success" role="status">
          {message}
        </p>
      )}
      {error ? (
        <p role="alert">
          {error} <Button onClick={reload}>Retry</Button>
        </p>
      ) : !data ? (
        <p>Loading categories…</p>
      ) : (
        <ul className="records">
          {!rows.length && <li>No matching categories.</li>}
          {rows.map((c) => (
            <li key={c.id} className={c.parentId ? 'child' : ''}>
              {c.parentId ? <CornerDownRight /> : <Folder />}
              <div className="record-name">{c.name}</div>
              <span className="badge" data-active={c.available}>
                {c.available ? 'Active' : c.active ? 'Parent inactive' : 'Inactive'}
              </span>
              <Button aria-label={'Edit ' + c.name} onClick={() => open(c)}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}
      {current !== undefined && (
        <Modal title={current ? 'Edit category' : 'Add category'} close={close}>
          <form onSubmit={save}>
            <label>
              Name
              <input name="name" required maxLength={100} defaultValue={current?.name} />
            </label>
            {!current && (
              <label>
                Parent category
                <select name="parent">
                  <option value="">Top level</option>
                  {data
                    ?.filter((c) => !c.parentId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="choice">
              Active
              <input name="active" type="checkbox" defaultChecked={current?.active ?? true} />
            </label>
            <small>
              Inactive categories, their subcategories and listings are hidden from buyers.
            </small>
            {issue && <p role="alert">{issue}</p>}
            <div className="manage-actions">
              <Button onClick={close}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {current ? 'Save changes' : 'Create category'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
