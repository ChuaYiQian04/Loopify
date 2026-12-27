import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { TabRoutes } from '../navigation';
import { Browse } from '../components/Browse';
export default function Explore({ route }: BottomTabScreenProps<TabRoutes, 'Explore'>) {
  return (
    <Browse
      popular={route.params?.popular}
      key={route.params?.start}
      category={route.params?.category}
    />
  );
}
