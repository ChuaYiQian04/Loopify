import { StackActions } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { navigation } from '../navigation';
import { Heart, MapPin } from 'lucide-react-native';
import { request, problem, money, type Listing } from '../api';
import { useSession } from '../session';
import { Button, IconButton, Photo, s, color } from './ui';

export function Favourite({
  item,
  refresh,
  floating = false,
}: {
  floating?: boolean;
  item: Listing;
  refresh: () => void;
}) {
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
          floating={floating}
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
  navigation.dispatch(StackActions.push('Listing', { id }));
}
const styles = StyleSheet.create({
  lead: { width: '100%', gap: 10 },
  leadPhoto: { aspectRatio: 1.32, borderRadius: 12 },
  caption: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 7 },
  location: { gap: 4, flexDirection: 'row', alignItems: 'center' },
});
export function Products({
  items,
  refresh,
  list = false,
  editorial = false,
}: {
  items: Listing[];
  refresh: () => void;
  list?: boolean;
  editorial?: boolean;
}) {
  return (
    <View style={list ? s.group : s.grid}>
      {items.map((item, index) => {
        const lead = editorial && index === 0;
        return (
          <View key={item.id} style={lead ? styles.lead : list ? [s.listItem, s.ruleRow] : s.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title + ', ' + money(item.price)}
              onPress={() => openListing(item.id)}
              style={({ pressed }) => [
                list ? [s.listItem, s.grow] : s.cardBody,
                pressed && s.pressed,
              ]}
            >
              <Photo
                image={item.image}
                title={item.title}
                style={lead ? styles.leadPhoto : list ? s.listPhoto : s.gridPhoto}
              />
              <View style={[s.cardBody, list && s.grow]}>
                <View style={lead ? styles.caption : s.cardBody}>
                  <Text
                    style={lead ? [s.heading, s.grow] : [s.strong, s.productTitle]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  <Text style={lead ? s.amount : [s.link, s.price]}>{money(item.price)}</Text>
                </View>
                <Text style={s.muted} numberOfLines={1}>
                  {item.condition} · {item.seller}
                </Text>
                <View style={styles.location}>
                  <MapPin size={13} color={color.muted} />
                  <Text style={[s.muted, s.grow]} numberOfLines={1}>
                    {item.city}
                  </Text>
                </View>
              </View>
            </Pressable>
            <View style={!list && s.heart}>
              <Favourite floating={!list} item={item} refresh={refresh} />
            </View>
          </View>
        );
      })}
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
