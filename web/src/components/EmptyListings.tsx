import { useT } from '../i18n'
import { Clock3, Heart, SearchX } from 'lucide-react'
import { Button } from './Button'

const states = {
  market: {
    icon: SearchX,
    title: 'No listings yet',
    hint: 'New items will appear here as sellers publish them.',
  },
  login: {
    icon: Heart,
    title: 'Log in to see your favourites',
    hint: 'Save listings to your account to find them on any device.',
  },
  favourites: {
    icon: Heart,
    title: 'No favourites yet',
    hint: 'Tap the heart on a listing to save it here.',
  },
  recent: {
    icon: Clock3,
    title: 'No recently viewed listings',
    hint: 'Listings you open will appear here.',
  },
  results: {
    icon: SearchX,
    title: 'No matching listings',
    hint: 'Try a different search or remove a filter.',
  },
}

export function EmptyListings({ state, browse }: { state: keyof typeof states; browse: () => void }) {
  const t = useT()
  const { icon: Icon, title, hint } = states[state]
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon />
      </div>
      <h2>{t(title)}</h2>
      <p>{t(hint)}</p>
      <Button variant="primary" onClick={browse}>
        {state === 'market' ? t('Refresh') : state === 'login' ? t('Log in') : t('Explore all listings')}
      </Button>
    </div>
  )
}
