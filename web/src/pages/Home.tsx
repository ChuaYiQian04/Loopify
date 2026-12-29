import { useT } from '../i18n'
import { ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import { Button } from '../components/Button'
import { CategoryIcon } from '../components/CategoryIcon'
import { CollectionGrid } from '../components/CollectionGrid'
import { EmptyListings } from '../components/EmptyListings'
import { type ListingActions, ListingGrid } from '../components/ListingGrid'
import { WordHighlight } from '../components/WordHighlight'
import type { Category, Listing } from '../types/listing'
import './Home.css'

type Browse = (values: Record<string, string>) => void

function MarketIntro({ browse }: { browse: Browse }) {
  const t = useT()
  return (
    <section
      className="market-intro hero hero--photo"
      data-enter=""
      aria-labelledby="market-heading"
    >
      <img className="hero__bg" src="/secondhand.webp" alt="" fetchPriority="high" />
      <div className="intro-inner">
        <div className="intro-copy">
          <h1 id="market-heading">
            {t("Preloved finds")}
            <br />
            <em>{t("in Malaysia.")}</em>
          </h1>
          <p>{t("Buy from people nearby or list something you’re ready to pass on.")}</p>
          <div className="intro-links">
            <Button variant="primary" onClick={() => browse({ section: 'Explore' })}>
              {t("Explore listings")} <ArrowRight />
            </Button>
            <Button variant="plain" onClick={() => browse({ section: 'Help', topic: 'buy' })}>
              {t("How it works")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

type Root = Pick<Category, 'name' | 'slug'>
function Categories({ roots, browse }: { roots: Root[]; browse: Browse }) {
  const t = useT()
  return (
    <section aria-label={t("Shop by category")} className="category-shelf wrap">
      <div className="section-heading">
        <h2>{t("Shop by category")}</h2>
        <Button
          className="view-all"
          variant="plain"
          onClick={() => browse({ section: 'Explore', sort: 'popular' })}
        >
          {t("Most viewed")} <ArrowUpRight />
        </Button>
      </div>
      <div className="categories">
        {roots.map(({ slug, name }) => (
          <Button key={slug} variant="plain" onClick={() => browse({ category: slug })}>
            <span data-category={slug}>
              <CategoryIcon slug={slug} />
            </span>
            {t(name)}
          </Button>
        ))}
      </div>
    </section>
  )
}

function SellPrompt({ browse }: { browse: Browse }) {
  const t = useT()
  return (
    <section className="sell-prompt" data-moment="word-highlight">
      <div className="wrap">
        <div className="sell-content">
          <div>
            <WordHighlight text={t("That camera you hardly use could take someone else’s first roll of film.")} />
            <Button variant="primary" onClick={() => browse({ section: 'Sell' })}>
              {t("List an item")} <ArrowUpRight />
            </Button>
          </div>
          <img src="/market.webp" alt="" loading="lazy" />
        </div>
      </div>
    </section>
  )
}

export function Home({
  status,
  items,
  categories,
  roots,
  browse,
  refresh,
  ...actions
}: ListingActions & {
  status: React.ReactNode
  items: Listing[]
  categories: Category[]
  roots: Root[]
  browse: Browse
  refresh: () => void
}) {
  const t = useT()
  const collections = categories.filter((c) => c.cover)
  return (
    <>
      <MarketIntro browse={browse} />
      {!!roots.length && <Categories roots={roots} browse={browse} />}
      {status ? (
        <div className="wrap home-status">{status}</div>
      ) : (
        <section className="shelves" aria-label={t("Marketplace listings")}>
          <div className="wrap">
            {items.length ? (
              <section aria-labelledby="recent-heading">
                <div className="section-heading">
                  <h2 id="recent-heading">{t("Recently listed")}</h2>
                  <Button
                    variant="plain"
                    className="view-all"
                    onClick={() => browse({ section: 'Explore' })}
                  >
                    {t("View all")}
                    <ChevronRight />
                  </Button>
                </div>
                <div className={items.length === 1 ? 'single-find' : undefined}>
                  <ListingGrid items={items.slice(0, 10)} {...actions} />
                </div>
              </section>
            ) : (
              <EmptyListings state="market" browse={refresh} />
            )}
            {collections.length >= 2 && (
              <CollectionGrid
                collections={collections}
                onSelect={(category) => browse({ category })}
              />
            )}
          </div>
        </section>
      )}
      <SellPrompt browse={browse} />
    </>
  )
}
