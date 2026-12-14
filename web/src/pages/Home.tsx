import { ChevronRight } from 'lucide-react'
import { CollectionCarousel } from '../components/CollectionCarousel'
import { ListingGrid, type ListingActions } from '../components/ListingGrid'
import { Button } from '../components/Button'
import type { Listing, Category } from '../catalogue'

export function Home({
  items,
  categories,
  browse,
  ...actions
}: ListingActions & {
  items: Listing[]
  categories: Category[]
  browse: (values: Record<string, string>) => void
}) {
  const collections = categories.filter((c) => c.cover)
  return (
    <div className="home">
      {collections.length >= 2 && (
        <CollectionCarousel collections={collections} onSelect={(category) => browse({ category })} />
      )}
      <section aria-labelledby="recent-heading">
        <div className="section-heading">
          {collections.length >= 2 ? (
            <h2 id="recent-heading">Recently listed</h2>
          ) : (
            <h1 id="recent-heading">Recently listed</h1>
          )}
          <Button variant="plain" className="view-all" onClick={() => browse({ section: 'Explore' })}>
            View all
            <ChevronRight />
          </Button>
        </div>
        <ListingGrid items={items.slice(0, 10)} {...actions} />
      </section>
    </div>
  )
}
