import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { Search, SlidersHorizontal } from 'lucide-react-native';
import { type Catalogue } from '../api';
import { useResource, useSession } from '../session';
import { Page, s, color, Button, State, Gate, Field, IconButton } from './ui';
import { Pagination, Products } from './Products';
type Options = Record<string, string>;
function Choices({
  label,
  choices,
  value,
  select,
}: {
  label: string;
  choices: string[][];
  value: string;
  select: (v: string) => void;
}) {
  return (
    <View style={s.group}>
      <Text style={s.strong}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.compact}
      >
        {choices.map(([id, name]) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: value === id }}
            style={[s.button, { backgroundColor: value === id ? color.green : color.wash }]}
            onPress={() => select(id)}
          >
            <Text style={[s.link, value === id && s.white]}>{name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
export function Browse({ saved = false, category = '' }: { saved?: boolean; category?: string }) {
  const { user } = useSession();
  const [filters, setFilters] = useState<Options>({ category });
  const [draft, edit] = useState<Options>({ category });
  const [query, type] = useState('');
  const [page, go] = useState(1);
  const [expanded, toggle] = useState(false);
  const args = new URLSearchParams({ page: String(page) });
  if (saved) args.set('section', 'Favourites');
  for (const [key, v] of Object.entries(filters)) if (v) args.set(key, v);
  const { data, loading, refresh, error } = useResource<Catalogue>(
    saved && !user ? null : '/listings?' + args.toString(),
  );
  function apply(values: Options) {
    setFilters(values);
    edit(values);
    go(1);
    toggle(false);
  }
  function reset() {
    type('');
    apply({});
  }
  function select(key: string) {
    return (v: string) => edit({ ...draft, [key]: v });
  }
  const invalid =
    ['min', 'max'].some((k) => draft[k] && !/^\d+(\.\d{1,2})?$/.test(draft[k])) ||
    !!(draft.min && draft.max && Number(draft.min) > Number(draft.max));
  const active = Object.entries(filters).some(([k, v]) => k !== 'q' && v);
  return (
    <Page
      key={page}
      refreshControl={<RefreshControl refreshing={!!data && loading} onRefresh={refresh} />}
    >
      <Text style={s.title}>{saved ? 'Favourites' : 'Explore'}</Text>
      {!saved && (
        <>
          <View style={s.row}>
            <TextInput
              accessibilityLabel="Search listings"
              placeholder="Search listings"
              placeholderTextColor={color.muted}
              style={[s.field, s.grow, s.searchRadius]}
              value={query}
              onChangeText={type}
              returnKeyType="search"
              onSubmitEditing={() => apply({ ...filters, q: query.trim() })}
            />
            <IconButton
              icon={Search}
              label="Search"
              onPress={() => apply({ ...filters, q: query.trim() })}
            />
            <IconButton
              icon={SlidersHorizontal}
              label="Filters"
              onPress={() => {
                edit(filters);
                toggle(!expanded);
              }}
            />
          </View>
          {expanded && data && (
            <>
              <Choices
                label="Category"
                value={draft.category || ''}
                choices={[['', 'All'], ...data.categories.map((c) => [c.slug, c.name])]}
                select={select('category')}
              />
              <Choices
                label="Sort by"
                value={draft.sort || ''}
                choices={[
                  ['', 'Newest'],
                  ['popular', 'Most viewed'],
                  ['1', 'Lowest price'],
                  ['2', 'Highest price'],
                ]}
                select={select('sort')}
              />
              {(
                [
                  ['city', 'City', data.cities],
                  ['condition', 'Condition', data.conditions],
                ] as const
              ).map(
                ([k, label, list]) =>
                  list.length > 0 && (
                    <Choices
                      key={k}
                      label={label}
                      choices={[['', 'All'], ...list.map((v) => [v, v])]}
                      value={draft[k] || ''}
                      select={select(k)}
                    />
                  ),
              )}
              <View style={s.row}>
                {['min', 'max'].map((k) => (
                  <View style={s.grow} key={k}>
                    <Field
                      label={k === 'min' ? 'Min (RM)' : 'Max (RM)'}
                      value={draft[k] || ''}
                      keyboardType="decimal-pad"
                      onChangeText={select(k)}
                    />
                  </View>
                ))}
              </View>
              {invalid && <Text style={s.error}>Enter a valid price range.</Text>}
              <Button
                label="Apply filters"
                disabled={invalid}
                onPress={() => apply({ ...draft, q: query.trim() })}
              />
              <Button label="Reset" kind="plain" onPress={reset} />
            </>
          )}
        </>
      )}
      {saved && !user ? (
        <Gate title="Log in to see your saved items." />
      ) : !data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          <View style={s.between}>
            <Text style={s.strong}>
              {data.total} {data.total === 1 ? 'listing' : 'listings'}
            </Text>
            {!expanded && (active || filters.q) && (
              <Button kind="plain" label="Clear filters" onPress={reset} />
            )}
          </View>
          {data.items.length ? (
            <Products key={user?.id} items={data.items} refresh={refresh} />
          ) : (
            <Text style={s.body}>
              {saved
                ? 'Tap the heart on a listing to save it here.'
                : 'No matches. Try a different search or filter.'}
            </Text>
          )}
          <Pagination page={page} pages={data.pages} change={go} />
        </>
      )}
    </Page>
  );
}
