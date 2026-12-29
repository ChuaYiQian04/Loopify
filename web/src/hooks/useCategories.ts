import { type FormEvent, useState } from 'react'
import { type CategoryEntry, orderedCategories } from '../selling'
import { saveCategory } from '../services/admin'
import { describeError } from '../utils/errors'
import { useAdminData } from './useAdminData'
import { useAction } from './useServer'

export function useCategories() {
  const { data, error, reload } = useAdminData<CategoryEntry[]>('categories')
  const change = useAction(saveCategory, 'categories')
  const [search, find] = useState('')
  const [message, announce] = useState('')
  const rows = orderedCategories(data ?? []).filter((c) =>
    c.name.toLowerCase().includes(search.trim().toLowerCase())
  )
  const [current, setCurrent] = useState<CategoryEntry | null>()
  const busy = change.busy
  const [issue, setIssue] = useState('')
  function open(row: CategoryEntry | null) {
    announce('')
    setCurrent(row)
    setIssue('')
  }
  function close() {
    if (!busy) setCurrent(undefined)
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const data = {
      name: String(form.get('name')).trim(),
      parentId: current ? current.parentId : Number(form.get('parent')) || null,
      version: current?.version ?? 0,
      active: form.has('active'),
    }
    if (!data.name) return setIssue('Enter a category name.')
    setIssue('')
    try {
      await change.run(current?.id, data)
      announce(current ? 'Category updated.' : 'Category created.')
      setCurrent(undefined)
      reload()
    } catch (e) {
      setIssue(describeError(e))
    }
  }

  return {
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
  }
}
