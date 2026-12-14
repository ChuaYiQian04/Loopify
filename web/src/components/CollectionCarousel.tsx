import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Category } from '../catalogue'
import { ListingImage } from './ListingImage'
import { Button } from './Button'

export function CollectionCarousel({
  collections,
  onSelect,
}: {
  collections: Category[]
  onSelect: (name: string) => void
}) {
  const [start, setStart] = useState(0)
  const total = collections.length
  const move = (step: number) => setStart((current) => (current + step + total) % total)
  return (
    <section aria-labelledby="collections-heading" aria-roledescription="carousel">
      <div className="section-heading">
        <h1 id="collections-heading">Collections</h1>
        {total > 2 && (
          <div className="collection-controls">
            <Button variant="icon" aria-label="Previous collections" onClick={() => move(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="icon" aria-label="Next collections" onClick={() => move(1)}>
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      <div className="collections" aria-live="polite">
        {[start % total, (start + 1) % total].map((index) => {
          const collection = collections[index]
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
