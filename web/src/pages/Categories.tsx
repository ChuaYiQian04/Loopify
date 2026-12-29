import { useT } from '../i18n'
import { CornerDownRight, Folder, Plus } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { useCategories } from '../hooks/useCategories'

export function Categories() {
  const t = useT()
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
          aria-label={t("Search categories")}
          placeholder={t("Search categories")}
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <Button variant="primary" disabled={!data} onClick={() => open(null)}>
          <Plus />
          {t("Add category")}
        </Button>
      </div>

      {message && (
        <p className="admin-success" role="status">
          {t(message)}
        </p>
      )}
      {error ? (
        <p role="alert">
          {t(error)} <Button onClick={reload}>{t("Retry")}</Button>
        </p>
      ) : !data ? (
        <p>{t("Loading categories…")}</p>
      ) : (
        <ul className="records">
          {!rows.length && <li>{t("No matching categories.")}</li>}
          {rows.map((c) => (
            <li key={c.id} className={c.parentId ? 'child' : ''}>
              {c.parentId ? <CornerDownRight /> : <Folder />}
              <div className="record-name">{c.name}</div>
              <span className="badge" data-active={c.available}>
                {c.available ? t('Active') : c.active ? t('Parent inactive') : t('Inactive')}
              </span>
              <Button aria-label={t('Edit ') + c.name} onClick={() => open(c)}>
                {t("Edit")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {current !== undefined && (
        <Modal title={current ? t('Edit category') : t('Add category')} close={close}>
          <form onSubmit={save}>
            <label>
              {t("Name")}
              <input name="name" required maxLength={100} defaultValue={current?.name} />
            </label>
            {!current && (
              <label>
                {t("Parent category")}
                <select name="parent">
                  <option value="">{t("Top level")}</option>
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
              {t("Active")}
              <input name="active" type="checkbox" defaultChecked={current?.active ?? true} />
            </label>
            <small>
              {t("Inactive categories, their subcategories and listings are hidden from buyers.")}
            </small>
            {issue && <p role="alert">{t(issue)}</p>}
            <div className="manage-actions">
              <Button onClick={close}>{t("Cancel")}</Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {current ? t('Save changes') : t('Create category')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
