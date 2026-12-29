import { useSession } from '../session';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { TabRoutes } from '../navigation';
import { Browse } from '../components/Browse';
export default function Explore({ route }: BottomTabScreenProps<TabRoutes, 'Explore'>) {
  const { user } = useSession();
  return (
    <Browse
      recent={route.params?.recent}
      popular={route.params?.popular}
      key={String(user?.id ?? 'guest') + '-' + route.params?.start}
      category={route.params?.category}
    />
  );
}
