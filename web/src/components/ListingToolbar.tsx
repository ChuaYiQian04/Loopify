import { useT } from '../i18n'
import { OptionPicker } from './OptionPicker'
import { ArrowDownUp, LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { Button } from './Button'

const orders = ['Recently listed', 'Price: low to high', 'Price: high to low', 'Most viewed']
type Props = {
  title: string
  filters: number
  recent: boolean
  sort: string
  list: boolean
  setList: (value: boolean) => void
  onFilter: () => void
  onSort: (order: string) => void
}
export function ListingToolbar({
  title,
  filters,
  recent,
  sort,
  list,
  setList,
  onFilter,
  onSort,
}: Props) {
  const t = useT()
  return (
    <div className="toolbar">
      <h1>{title}</h1>
      <Button className="filter" onClick={onFilter}>
        <SlidersHorizontal />
        {t("Filters")}{filters > 0 ? ' (' + filters + ')' : ''}
      </Button>
      <OptionPicker
        label={t("Sort listings")}
        variant="sort"
        icon={ArrowDownUp}
        value={sort}
        onChange={onSort}
        values={['', '1', '2', 'popular']}
        choices={recent ? ['Last viewed', ...orders.slice(1)] : orders}
      />
      <div className="switch">
        <Button
          variant="plain"
          aria-label={t("Grid view")}
          aria-pressed={!list}
          onClick={() => setList(false)}
        >
          <LayoutGrid />
        </Button>
        <Button variant="plain" aria-label={t("List view")} aria-pressed={list} onClick={() => setList(true)}>
          <List />
        </Button>
      </div>
    </div>
  )
}
