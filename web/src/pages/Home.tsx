import { ArrowUpRight, ArrowRight, ChevronRight, Tag } from 'lucide-react'
import { CollectionCarousel } from '../components/CollectionCarousel'
import { ListingGrid, type ListingActions } from '../components/ListingGrid'
import { Button } from '../components/Button'
import { CategoryIcon } from '../components/CategoryIcon'
import type { Listing, Category } from '../catalogue'
import { EmptyListings } from '../components/EmptyListings'
import './Home.css'

type Browse = (values: Record<string, string>) => void

function MarketIntro({ browse }: { browse: Browse }) {
  return (
    <section className="market-intro" data-enter="" aria-labelledby="market-heading">
      <div>
        <h1 id="market-heading">
          Preloved finds,
          <br />
          closer to home.
        </h1>
        <p>Buy and sell secondhand across Malaysia.</p>
        <Button variant="primary" onClick={() => browse({ section: 'Explore' })}>
          Explore listings <ArrowRight />
        </Button>
      </div>
      <img src="/market.webp" alt="" fetchPriority="high" />
    </section>
  )
}

type Root = Pick<Category, 'name' | 'slug'>
function Categories({ roots, browse }: { roots: Root[]; browse: Browse }) {
  return (
    <section aria-label="Shop by category" className="category-shelf">
      {roots.map(({ slug, name }) => (
        <Button key={slug} variant="plain" onClick={() => browse({ category: slug })}>
          <span data-category={slug}>
            <CategoryIcon slug={slug} />
          </span>
          {name}
        </Button>
      ))}
    </section>
  )
}

function SellPrompt({ browse }: { browse: Browse }) {
  return (
    <div className="sell-prompt">
      <Tag aria-hidden="true" />
      <strong>Something to sell?</strong>
      <p>Take a photo, set a price and choose how buyers can collect it.</p>
      <Button variant="plain" onClick={() => browse({ section: 'Sell' })}>
        List an item <ArrowUpRight />
      </Button>
    </div>
  )
}

export function Home({
  items,
  categories,
  roots,
  browse,
  refresh,
  ...actions
}: ListingActions & {
  items: Listing[]
  categories: Category[]
  roots: Root[]
  browse: Browse
  refresh: () => void
}) {
  const collections = categories.filter((c) => c.cover)
  return (
    <div className="home">
      <MarketIntro browse={browse} />
      {!!roots.length && <Categories roots={roots} browse={browse} />}
      {items.length ? (
        <section aria-labelledby="recent-heading">
          <div className="section-heading">
            <h2 id="recent-heading">Recently listed</h2>
            <Button variant="plain" className="view-all" onClick={() => browse({ section: 'Explore' })}>
              View all
              <ChevronRight />
            </Button>
          </div>
          <div className={items.length === 1 ? 'single-find' : undefined}>
            <ListingGrid items={items.slice(0, 10)} {...actions} />
            {items.length === 1 && <SellPrompt browse={browse} />}
          </div>
        </section>
      ) : (
        <EmptyListings state="market" browse={refresh} />
      )}
      {collections.length >= 2 && (
        <CollectionCarousel collections={collections} onSelect={(category) => browse({ category })} />
      )}
    </div>
  )
}
