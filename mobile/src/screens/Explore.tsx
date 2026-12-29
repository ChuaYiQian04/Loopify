import { useState } from 'react';
import { useSession } from '../session';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { TabRoutes } from '../navigation';
import { Browse } from '../components/Browse';
export default function Explore({ route }: BottomTabScreenProps<TabRoutes, 'Explore'>) {
  const { user } = useSession();
  return <ExploreSession key={user?.id ?? 'guest'} route={route} />;
}
function ExploreSession({ route }: Pick<BottomTabScreenProps<TabRoutes, 'Explore'>, 'route'>) {
  const [recent, save] = useState<string[]>([]);
  return (
    <Browse
      history={{ recent, save }}
      popular={route.params?.popular}
      key={route.params?.start}
      category={route.params?.category}
    />
  );
}
