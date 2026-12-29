import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Category } from '../types/listing'
import { Button } from './Button'
import { ListingImage } from './ListingImage'

export function CollectionGrid({
  collections,
  onSelect,
}: {
  collections: Category[]
  onSelect: (name: string) => void
}) {
  const [page, setPage] = useState(0)
  const total = Math.ceil(collections.length / 2)
  const start = Math.min(page, total - 1) * 2
  const move = (step: number) => setPage(start / 2 + step)
  return (
    <section aria-labelledby="collections-heading">
      <div className="section-heading">
        <h2 id="collections-heading">Collections</h2>
        {total > 1 && (
          <div className="collection-controls">
            <Button
              variant="icon"
              disabled={start === 0}
              aria-label="Previous collections"
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="icon"
              disabled={start + 2 >= collections.length}
              aria-label="Next collections"
              onClick={() => move(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <div className="collections" aria-live="polite">
        {collections.slice(start, start + 2).map((collection) => {
          return (
            <Button
              key={collection.slug}
              variant="plain"
              className="collection"
              onClick={() => onSelect(collection.slug)}
            >
              <span className="collection-photo" aria-hidden="true">
                <ListingImage image={collection.cover} alt="" />
              </span>
              <span className="collection-label">
                <span>{collection.name}</span>
                <small>
                  {collection.count} {collection.count === 1 ? 'listing' : 'listings'}
                </small>
                <ArrowRight />
              </span>
            </Button>
          )
        })}
      </div>
    </section>
  )
}
