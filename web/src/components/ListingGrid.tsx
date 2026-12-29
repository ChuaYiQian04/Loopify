import type { Listing } from '../types/listing'
import { ListingCard } from './ListingCard'

export type ListingActions = {
  toggle: (item: Listing) => void
  open: (item: Listing) => void
}

export function ListingGrid({
  items,
  list = false,
  toggle,
  open,
}: ListingActions & { items: Listing[]; list?: boolean }) {
  return (
    <div className={list ? 'products rows' : 'products'}>
      {items.map((item) => (
        <ListingCard
          key={item.id}
          item={item}
          toggle={() => toggle(item)}
          open={() => open(item)}
        />
      ))}
    </div>
  )
}
