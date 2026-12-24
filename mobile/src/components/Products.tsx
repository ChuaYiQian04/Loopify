import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { navigation } from '../navigation';
import { Heart } from 'lucide-react-native';
import { request, problem, money, type Listing } from '../api';
import { useSession } from '../session';
import { Button, IconButton, Photo, s } from './ui';

export function Favourite({ item, refresh }: { item: Listing; refresh: () => void }) {
  const { user } = useSession();
  const [busy, set] = useState(false);
  const [error, report] = useState('');
  async function toggle() {
    if (!user) return navigation.navigate('Login');
    set(true);
    report('');
    try {
      await request('/listings/' + item.id + '/favourite', item.saved ? 'DELETE' : 'PUT');
      refresh();
    } catch (e) {
      report(problem(e));
    } finally {
      set(false);
    }
  }
  return (
    <View>
      {user?.id !== item.sellerId && (
        <IconButton
          icon={Heart}
          label={(item.saved ? 'Unsave ' : 'Save ') + item.title}
          disabled={busy}
          filled={item.saved}
          onPress={toggle}
        />
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
export function openListing(id: number) {
  navigation.navigate('Listing', { id });
}
export function Products({ items, refresh }: { items: Listing[]; refresh: () => void }) {
  return (
    <View style={s.grid}>
      {items.map((item) => (
        <View key={item.id} style={s.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title + ', ' + money(item.price)}
            onPress={() => openListing(item.id)}
            style={({ pressed }) => [s.cardBody, pressed && s.pressed]}
          >
            <Photo image={item.image} title={item.title} />
            <Text style={[s.strong, s.price]}>{money(item.price)}</Text>
            <Text style={s.body} numberOfLines={2}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={s.muted}>
              {item.condition} · {item.city}
            </Text>
            <Text style={s.muted} numberOfLines={1}>
              {item.seller}
            </Text>
          </Pressable>
          <View style={s.heart}>
            <Favourite item={item} refresh={refresh} />
          </View>
        </View>
      ))}
    </View>
  );
}
export function Pagination({
  page,
  pages,
  change,
}: {
  page: number;
  pages: number;
  change: (n: number) => void;
}) {
  if (pages <= 1 && page <= 1) return null;
  return (
    <View style={s.between}>
      <Button label="Previous" kind="plain" disabled={page <= 1} onPress={() => change(page - 1)} />
      <Text style={s.muted}>
        {page} / {Math.max(page, pages)}
      </Text>
      <Button label="Next" kind="plain" disabled={page >= pages} onPress={() => change(page + 1)} />
    </View>
  );
}
