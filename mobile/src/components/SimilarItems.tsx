import { useT } from '../i18n';
import { useCatalogue } from '../hooks/useMarketplace';
import { Text, View } from 'react-native';
import { navigation } from '../navigation';

import { Products } from './Products';
import { Button, State, s } from './ui';

export function SimilarItems({ id, category }: { id: number; category: string }) {
  const t = useT();
  const { data, error, refresh } = useCatalogue({ category });
  const items = data?.items.filter((item) => item.id !== id).slice(0, 4);
  if (items && !items.length) return null;
  return (
    <View style={s.section}>
      <Text accessibilityRole="header" style={s.heading}>
        {t('Similar items')}
      </Text>
      {items ? <Products items={items} /> : <State error={error} refresh={refresh} />}
      <Button
        label={t('Browse similar items')}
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
