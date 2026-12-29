import { useT } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { Clock3, Search, X, ArrowUpLeft } from 'lucide-react'
import { Button } from './Button'

function recent(key: string): string[] {
  try {
    const values: unknown = JSON.parse(sessionStorage.getItem(key) || '[]')
    return Array.isArray(values) ? values.filter((v) => typeof v === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}
export function SearchBox({
  query,
  onSearch,
  suggestions,
  account,
}: {
  query: string
  onSearch: (text: string) => void
  suggestions: string[]
  account?: number
}) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const key = 'loopify.search.' + (account ?? 'guest')
  const [history, update] = useState(() => recent(key))
  const [expanded, expand] = useState(false)
  const [index, select] = useState(-1)
  const term = query.trim().toLowerCase()
  const options = term
    ? [...new Set([...history, ...suggestions])]
        .filter((s) => s.toLowerCase().includes(term) && s.toLowerCase() !== term)
        .slice(0, 5)
    : history
  const visible = expanded && options.length > 0
  function save(next: string[]) {
    update(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Storage can be disabled. */
    }
  }
  function submit(value: string) {
    const text = value.trim()
    if (text) save([text, ...history.filter((s) => s.toLowerCase() !== text.toLowerCase())].slice(0, 5))
    onSearch(text)
    expand(false)
    select(-1)
  }
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector('dialog[open]') &&
        !document.activeElement?.matches('input,textarea,select,[contenteditable]')
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <div
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          expand(false)
          select(-1)
        }
      }}
    >
      <label htmlFor="listing-search">
        <Search /> {t("Search")}
      </label>
      <input
        ref={input}
        id="listing-search"
        role="combobox"
        autoComplete="off"
        aria-label={t("Search listings")}
        aria-expanded={visible}
        aria-controls={visible ? 'matches' : undefined}
        aria-autocomplete="list"
        aria-activedescendant={visible && options[index] ? 'match-' + index : undefined}
        placeholder={t("What are you looking for?")}
        value={query}
        onFocus={() => expand(true)}
        onClick={() => expand(true)}
        onChange={(e) => {
          onSearch(e.target.value)
          select(-1)
          expand(true)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            expand(false)
            select(-1)
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            submit(visible ? (options[index] ?? query) : query)
          }
          if (options.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            expand(true)
            select(
              e.key === 'ArrowDown'
                ? (index + 1) % options.length
                : index <= 0
                  ? options.length - 1
                  : index - 1,
            )
          }
        }}
      />
      {query ? (
        <Button
          variant="icon"
          aria-label={t("Clear search")}
          onClick={() => {
            onSearch('')
            expand(true)
            select(-1)
            input.current?.focus()
          }}
        >
          <X />
        </Button>
      ) : (
        <kbd>/</kbd>
      )}
      {visible && (
        <div className="suggest" onMouseDown={(e) => e.preventDefault()}>
          <div>
            <span>{term ? t('Suggestions') : t('Recent searches')}</span>
            {!term && (
              <Button
                variant="plain"
                onClick={() => {
                  save([])
                  input.current?.focus()
                }}
              >
                {t("Clear history")}
              </Button>
            )}
          </div>
          <ul role="listbox" id="matches" aria-label={t("Listing suggestions")}>
            {options.map((s, i) => (
              <li
                key={s}
                role="option"
                aria-selected={index === i}
                id={'match-' + i}
                onClick={() => submit(s)}
              >
                {history.includes(s) ? <Clock3 /> : <Search />}
                <span>{s}</span>
                <ArrowUpLeft />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
