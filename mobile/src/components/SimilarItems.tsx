import { Text, View } from 'react-native';
import { type Catalogue } from '../api';
import { navigation } from '../navigation';
import { useResource } from '../session';
import { Products } from './Products';
import { Button, State, s } from './ui';

export function SimilarItems({ id, category }: { id: number; category: string }) {
  const { data, error, refresh } = useResource<Catalogue>(
    '/listings?category=' + encodeURIComponent(category),
  );
  const items = data?.items.filter((item) => item.id !== id).slice(0, 4);
  if (items && !items.length) return null;
  return (
    <View style={s.section}>
      <Text accessibilityRole="header" style={s.heading}>
        Similar items
      </Text>
      {items ? (
        <Products items={items} refresh={refresh} />
      ) : (
        <State error={error} refresh={refresh} />
      )}
      <Button
        label="Browse similar items"
        kind="secondary"
        onPress={() =>
          navigation.navigate('Tabs', {
            screen: 'Explore',
            params: { category, start: Date.now() },
          })
        }
      />
    </View>
  );
}
