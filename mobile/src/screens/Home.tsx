import { logo, hero } from '../images';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Image } from 'react-native';
import { navigation } from '../navigation';
import {
  Plus,
  Search,
  Shirt,
  Bike,
  Camera,
  Sofa,
  Headphones,
  BookOpen,
  Tag,
  type LucideIcon,
} from 'lucide-react-native';
import { type Catalogue } from '../api';
import { useResource } from '../session';
import { Page, s, color, Button, State } from '../components/ui';
import { Products } from '../components/Products';

const icons: Record<string, LucideIcon> = {
  electronics: Headphones,
  fashion: Shirt,
  books: BookOpen,
  'home-living': Sofa,
  'sports-outdoors': Bike,
  hobbies: Camera,
};
function explore(category = '') {
  navigation.navigate('Tabs', { screen: 'Explore', params: { category, start: Date.now() } });
}
export default function Home() {
  const { data, error, loading, refresh } = useResource<Catalogue>('/listings');
  return (
    <Page refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}>
      <View style={s.row}>
        <Image source={logo} style={s.logo} />
        <Text style={[s.title, s.brand, s.grow]}>Loopify</Text>
        <Button
          icon={Plus}
          label="Sell"
          onPress={() => navigation.navigate('MyListings', { create: true })}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => explore()}
        style={[s.row, s.field, s.searchRadius]}
      >
        <Search color={color.muted} size={19} />
        <Text style={s.muted}>Search listings</Text>
      </Pressable>
      <View style={s.banner}>
        <Image source={hero} resizeMode="cover" style={s.hero} />
        <View style={[s.between, s.bannerRow]}>
          <Text style={s.bannerText}>Preloved in Malaysia</Text>
          <Button kind="plain" label="Explore" onPress={() => explore()} />
        </View>
      </View>
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          {!!data.categories.length && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.categoryList}
            >
              {data.categories.map(({ slug, name }) => {
                const Icon = icons[slug] ?? Tag;
                return (
                  <Pressable
                    key={slug}
                    accessibilityRole="button"
                    onPress={() => explore(slug)}
                    style={({ pressed }) => [s.category, pressed && s.pressed]}
                  >
                    <View style={[s.icon, s.categoryIcon]}>
                      <Icon color={color.green} size={24} strokeWidth={1.7} />
                    </View>
                    <Text style={s.muted}>{name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          <View style={s.between}>
            <Text style={s.heading}>Recently listed</Text>
            <Button kind="plain" label="View all" onPress={() => explore()} />
          </View>
          {data.items.length ? (
            <Products items={data.items} refresh={refresh} />
          ) : (
            <Text style={s.body}>No listings yet. Pull down to refresh.</Text>
          )}
        </>
      )}
    </Page>
  );
}
