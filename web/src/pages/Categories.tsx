import { ReportQueue } from '../components/ReportQueue'
import { useState, type FormEvent } from 'react'
import { CornerDownRight, Plus, Folder } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { request } from '../session'
import { describeError, useRecords } from '../records'
import { orderedCategories, type CategoryEntry } from '../selling'

export function Categories({ refresh }: { refresh: () => void }) {
  const { data, error, reload } = useRecords<CategoryEntry>('/admin/categories')
  const [queue, setQueue] = useState(false)
  const [current, setCurrent] = useState<CategoryEntry | null>()
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState('')
  function open(row: CategoryEntry | null) {
    setCurrent(row)
    setIssue('')
  }
  function close() {
    if (!busy) setCurrent(undefined)
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const data = {
      name: form.get('name'),
      parentId: current ? current.parentId : Number(form.get('parent')) || null,
      version: current?.version ?? 0,
      active: form.has('active'),
    }
    setBusy(true)
    setIssue('')
    try {
      await request(
        current ? '/admin/categories/' + current.id : '/admin/categories',
        current ? 'PUT' : 'POST',
        true,
        { data },
      )
      setCurrent(undefined)
      reload()
      refresh()
    } catch (e) {
      setIssue(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="manage">
      <div className="manage-title">
        <h1>Categories &amp; reports</h1>
        <Button variant="primary" disabled={!data} onClick={() => open(null)}>
          <Plus />
          Add category
        </Button>
      </div>
      <Button className="reports-toggle" aria-expanded={queue} onClick={() => setQueue(!queue)}>
        Review reports
      </Button>
      {queue && <ReportQueue refresh={refresh} />}
      {error ? (
        <p role="alert">
          {error} <Button onClick={reload}>Retry</Button>
        </p>
      ) : !data ? (
        <p>Loading categories…</p>
      ) : (
        <ul className="records">
          {orderedCategories(data).map((c) => (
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
            <small>Inactive categories, their subcategories and listings are hidden from buyers.</small>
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
