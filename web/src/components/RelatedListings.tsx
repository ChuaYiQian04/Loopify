import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../session'
import type { Listing } from '../catalogue'
import { ListingImage } from './ListingImage'
import { Button } from './Button'

export function RelatedListings({ item, similar }: { item: Listing; similar: () => void }) {
  const [related, setRelated] = useState<Listing[]>([])
  useEffect(() => {
    const controller = new AbortController()
    request<{ items: Listing[] }>(
      '/listings?category=' + encodeURIComponent(item.categorySlug),
      'GET',
      false,
      { signal: controller.signal },
    )
      .then(({ items }) => {
        if (!controller.signal.aborted) setRelated(items.filter((i) => i.id !== item.id).slice(0, 4))
      })
      .catch(() => {
        /* The category link remains usable if suggestions fail. */
      })
    return () => controller.abort()
  }, [item.id, item.categorySlug])
  return (
    <section className="related">
      <div className="section-heading">
        {!!related.length && <h3>Similar items</h3>}
        <Button variant="plain" onClick={similar}>
          Browse similar items
        </Button>
      </div>
      <div>
        {related.map((row) => (
          <Link key={row.id} to={'/?listing=' + row.id}>
            <span className="photo">
              <ListingImage image={row.image} alt="" />
            </span>
            {row.title}
            <strong>RM {row.price.toLocaleString('en-MY')}</strong>
          </Link>
        ))}
      </div>
    </section>
  )
}
