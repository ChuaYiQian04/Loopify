import { useT } from '../i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp, ChevronDown, ChevronRight, Search } from 'lucide-react'
import { Button } from '../components/Button'
import { Logo } from '../components/Logo'

const guides = [
  {
    id: 'about',
    name: 'About Loopify',
    questions: [
      [
        'What is Loopify?',
        'Loopify is a secondhand marketplace for people in Malaysia. One account lets you buy and sell. Prices are in Malaysian ringgit. This is a demonstration project. Payments and refunds are simulated.',
      ],
      [
        'How does reuse help?',
        'A used item can stay in service longer when it changes hands. To help someone decide if yours is right for them, include measurements, working parts and anything that needs repair.',
      ],
    ],
  },
  {
    id: 'buy',
    name: 'Buying guide',
    questions: [
      [
        'How do I buy an item?',
        'Open a listing to check its condition, location and delivery options. Use Chat with seller to ask questions. Add it to your cart and check out when you’re ready. Each seller gets a separate order.',
      ],
      [
        'Does an accepted offer reserve the item?',
        'No. You have 24 hours to use the agreed price, but another buyer can still check out first. Checkout holds the item for 15 minutes while you complete the simulated payment.',
      ],
      [
        'Where are my purchases?',
        'Open My orders and select your purchases. You can check the order status, review payment attempts and confirm receipt. After completion you can review the seller.',
      ],
    ],
  },
  {
    id: 'sell',
    name: 'Selling guide',
    questions: [
      [
        'How do I list something?',
        'Sign in and choose Sell. Add photos of the actual item, including any wear. Pick a category, describe its condition, set your price and choose delivery options. Save a draft or publish it.',
      ],
      [
        'How do I handle offers?',
        'Check Messages for offers. Accept, decline or suggest another price. Check the payment status in My orders before arranging delivery.',
      ],
      [
        'Where can I edit my listing?',
        'Open My listings to manage your items. Each listing represents one item. Published items appear in Explore while they are available.',
      ],
    ],
  },
  {
    id: 'shipping',
    name: 'Shipping and pickup',
    questions: [
      [
        'How much does courier delivery cost?',
        'For multiple items from one seller, checkout charges the highest courier fee once. Orders from different sellers have separate delivery fees. Self-pickup is free.',
      ],
      [
        'How do I track a delivery?',
        'Once the seller marks a courier order as shipped, open My orders to see the tracking details. Confirm receipt after the item arrives.',
      ],
      [
        'How does self-pickup work?',
        'Choose self-pickup when it is available. Agree on a public meeting place in Messages. The seller marks the order ready and the buyer confirms after collecting the item.',
      ],
    ],
  },
  {
    id: 'refunds',
    name: 'Cancellations and refunds',
    questions: [
      [
        'Can I cancel an unpaid order?',
        'Open My orders and choose the cancellation option on an unpaid order. If the payment window expires, the reservation ends automatically.',
      ],
      [
        'How do refunds work?',
        'Open the payment details for a paid purchase. If the refund option is available before fulfilment, you can request a full simulated refund. Check the result in My orders. No real money moves.',
      ],
      [
        'Can I return an item?',
        'Loopify has no automated returns or dispute process. Discuss issues with the seller in Messages. Reporting a listing sends it for moderation and does not start a refund.',
      ],
    ],
  },
  {
    id: 'community',
    name: 'Community guidelines',
    questions: [
      [
        'How should I communicate?',
        'Keep conversations about the item. Describe defects honestly, respect decisions on offers and avoid sending repeated unwanted messages.',
      ],
      [
        'How do I report a problem?',
        'Sign in and open a listing or seller profile to report it. Explain what happened so an administrator can review it. You can block or unblock a member from their seller profile or a conversation.',
      ],
      [
        'Does Loopify collect payment?',
        'No. Use only the simulation in My orders. Loopify does not need real bank details or a transfer to complete a demo order.',
      ],
    ],
  },
]
const url = (id: string) => '/?section=Help&topic=' + id
export function Help({ topic }: { topic: string }) {
  const t = useT()
  const [query, search] = useState('')
  const term = query.trim().toLowerCase()
  const current = guides.find((g) => g.id === topic)
  const matches = guides
    .filter((g) => term || !topic || current === g)
    .map((g) => ({
      ...g,
      questions: g.questions.filter((pair) => [g.name, ...pair].map(t).join(' ').toLowerCase().includes(term)),
    }))
    .filter((g) => g.questions.length)
  return (
    <div className="guide">
      <div className="crumbs">
        <Link to="/">{t("Home")}</Link>
        <ChevronRight />
        <Link to="/?section=Help">{t("Help Centre")}</Link>
        {current && (
          <>
            <ChevronRight />
            {t(current.name)}
          </>
        )}
      </div>
      <h1>{current?.name || t('How can we help?')}</h1>
      <label className="guide-search">
        <Search />
        <input
          type="search"
          aria-label={t("Search help")}
          placeholder={t("Search all help topics")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="guide-body">
        <nav aria-label={t("Help topics")}>
          {guides.map((g) => (
            <Link key={g.id} aria-current={!term && g.id === topic ? 'page' : undefined} to={url(g.id)}>
              {t(g.name)}
              <ChevronRight />
            </Link>
          ))}
        </nav>
        <div>
          {!matches.length && (
            <p role="status">{t("No matching answers. Try “offers”, “pickup” or “refunds”.")}</p>
          )}
          {matches.map((g) => (
            <section key={g.id}>
              <h2>{current === g && !term ? t('Frequently asked questions') : t(g.name)}</h2>
              {g.questions.map(([q, a]) => (
                <details key={q} open={term ? true : undefined}>
                  <summary>
                    {t(q)}
                    <ChevronDown />
                  </summary>
                  <p>{t(a)}</p>
                </details>
              ))}
            </section>
          ))}
          <Link className="button primary" to="/?section=Explore">
            {t("Browse the marketplace")} <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  )
}
export function Footer() {
  const t = useT()
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div>
          <Link to="/" aria-label={t("Loopify homepage")}>
            <Logo />
          </Link>
          <p>{t("A second life for everyday things.")}</p>
          <small>{t("Malaysia · MYR")}</small>
        </div>
        <div>
          <strong>{t("Marketplace")}</strong>
          <Link to="/?section=Explore">{t("Browse listings")}</Link>
          <Link to="/?section=Explore&sort=popular">{t("Most viewed")}</Link>
          <Link to="/?section=Sell">{t("Start selling")}</Link>
        </div>
        <div>
          <strong>{t("Guides")}</strong>
          {guides.slice(1, 4).map((g) => (
            <Link key={g.id} to={url(g.id)}>
              {t(g.name)}
            </Link>
          ))}
        </div>
        <div>
          <strong>Loopify</strong>
          <Link to={url('about')}>{t("About Loopify")}</Link>
          <Link to={url('community')}>{t("Community guidelines")}</Link>
          <Link to={url('refunds')}>{t("Cancellations and refunds")}</Link>
          <Link to="/?section=Help">{t("Help Centre")}</Link>
        </div>
        <div className="footnote">
          <small>{t("Demo marketplace. Payments and refunds are simulated.")}</small>
          <Button
            variant="plain"
            onClick={() => {
              window.scrollTo(0, 0)
              document.querySelector<HTMLElement>('.header-inner .brand')?.focus()
            }}
          >
            {t("Back to top")} <ArrowUp />
          </Button>
        </div>
      </div>
    </footer>
  )
}
