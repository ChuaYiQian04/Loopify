import { locale, useT } from '../i18n'
import { Link } from 'react-router-dom'
import { useRelated } from '../hooks/useMarketplace'
import type { Listing } from '../types/listing'
import { Button } from './Button'
import { ListingImage } from './ListingImage'

export function RelatedListings({ item, similar }: { item: Listing; similar: () => void }) {
  const t = useT()
  const related = useRelated(item.categorySlug, item.id)
  return (
    <section className="related">
      <div className="section-heading">
        {!!related.length && <h3>{t("Similar items")}</h3>}
        <Button variant="plain" onClick={similar}>
          {t("Browse similar items")}
        </Button>
      </div>
      <div>
        {related.map((row) => (
          <Link key={row.id} to={'/?listing=' + row.id}>
            <span className="photo">
              <ListingImage image={row.image} alt="" />
            </span>
            {row.title}
            <strong>RM {row.price.toLocaleString(locale())}</strong>
          </Link>
        ))}
      </div>
    </section>
  )
}
