import { useT } from '../i18n';
import { useCatalogue } from '../hooks/useMarketplace';
import { SearchOptions } from './SearchOptions';
import { useBrowsingHistory } from '../hooks/useBrowsingHistory';
import { useState } from 'react';
import {
  Keyboard,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Clock3, Search, Heart, LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react-native';
import { useSession } from '../session';
import { Page, Empty, s, color, Button, State, Gate, Field, IconButton } from './ui';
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
  const t = useT();
  const options = choices.map(([id, name]) => (
    <Pressable
      key={id}
      accessibilityRole="button"
      accessibilityState={{ selected: value === id }}
      style={({ pressed }) => [
        s.button,
        s.compactButton,
        value === id ? s.primary : s.secondary,
        pressed && s.pressed,
      ]}
      onPress={() => select(id)}
    >
      <Text style={[s.link, value === id && s.white]}>{t(name)}</Text>
    </Pressable>
  ));
  return (
    <View style={s.group}>
      <Text style={s.sectionLabel}>{t(label)}</Text>
      {choices.length <= 6 ? (
        <View style={s.choices}>{options}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.compact}
        >
          {options}
        </ScrollView>
      )}
    </View>
  );
}
export function Browse({
  recent = false,
  saved = false,
  category = '',
  popular = false,
}: {
  recent?: boolean;
  saved?: boolean;
  category?: string;
  popular?: boolean;
}) {
  const t = useT();
  const { user } = useSession();
  const { searches } = useBrowsingHistory();
  const [viewed, setViewed] = useState(recent);
  const [filters, setFilters] = useState<Options>({ category, sort: popular ? 'popular' : '' });
  const [draft, edit] = useState<Options>({ category, sort: popular ? 'popular' : '' });
  const [query, type] = useState('');
  const [list, setList] = useState(false);
  const [page, go] = useState(1);
  const [expanded, toggle] = useState(false);
  const section = saved ? 'Favourites' : viewed ? 'Recently viewed' : undefined;
  const { data, loading, refresh, error } = useCatalogue({ ...filters, page }, section);
  const [showOptions, show] = useState(false);
  function search(value: string, options = filters) {
    const q = value.trim();
    if (q) searches.remember(q);
    type(q);
    Keyboard.dismiss();
    apply({ ...options, q });
  }
  function apply(values: Options) {
    show(false);
    setFilters(values);
    edit(values);
    go(1);
    toggle(false);
  }
  function reset() {
    type('');
    apply({});
  }
  function switchHistory() {
    Keyboard.dismiss();
    reset();
    setViewed(!viewed);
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
      <View style={s.tabHeading}>
        <Text accessibilityRole="header" style={[viewed ? s.heading : s.title, s.grow]}>
          {t(section ?? 'Explore')}
        </Text>
        {!saved && (
          <IconButton
            label={viewed ? t('Back to Explore') : t('Recently viewed')}
            icon={viewed ? X : Clock3}
            onPress={switchHistory}
          />
        )}
        {(!saved || user) && (
          <IconButton
            label={list ? t('Show grid') : t('Show list')}
            icon={list ? LayoutGrid : List}
            onPress={() => setList(!list)}
          />
        )}
      </View>
      {(!saved || user) && (
        <>
          <View style={s.row}>
            <View style={[s.row, s.searchRadius, s.grow]}>
              <TextInput
                accessibilityLabel={t('Search listings')}
                placeholder={t('Search listings')}
                placeholderTextColor={color.muted}
                style={[s.field, s.grow, s.searchRadius]}
                value={query}
                onFocus={() => show(true)}
                onPressIn={() => show(true)}
                onChangeText={(v) => {
                  type(v);
                  show(true);
                }}
                returnKeyType="search"
                onSubmitEditing={() => search(query)}
              />
              <IconButton icon={Search} label={t('Search')} onPress={() => search(query)} />
            </View>
            <View style={[s.icon, (active || expanded) && s.secondary]}>
              <IconButton
                icon={expanded ? X : SlidersHorizontal}
                label={t('Filters')}
                onPress={() => {
                  show(false);
                  edit(filters);
                  toggle(!expanded);
                }}
              />
            </View>
          </View>
          {showOptions && (
            <SearchOptions
              query={query}
              history={searches}
              suggestions={data?.items.map((i) => i.title) ?? []}
              submit={(v) => search(v)}
              close={() => show(false)}
            />
          )}
          {expanded && data && (
            <View style={s.section}>
              <Choices
                label={t('Category')}
                value={draft.category || ''}
                choices={[['', 'All'], ...data.categories.map((c) => [c.slug, c.name])]}
                select={select('category')}
              />
              <Choices
                label={t('Sort by')}
                value={draft.sort || ''}
                choices={[
                  ['', viewed ? 'Last viewed' : 'Newest'],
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
                ([k, label, values]) =>
                  values.length > 0 && (
                    <Choices
                      key={k}
                      label={t(label)}
                      choices={[['', 'All'], ...values.map((v) => [v, v])]}
                      value={draft[k] || ''}
                      select={select(k)}
                    />
                  ),
              )}
              <View style={s.row}>
                {['min', 'max'].map((k) => (
                  <View style={s.grow} key={k}>
                    <Field
                      label={k === 'min' ? t('Min (RM)') : t('Max (RM)')}
                      value={draft[k] || ''}
                      keyboardType="decimal-pad"
                      onChangeText={select(k)}
                    />
                  </View>
                ))}
              </View>
              {invalid && <Text style={s.error}>{t('Enter a valid price range.')}</Text>}
              <View style={s.row}>
                <Button label={t('Reset')} kind="plain" onPress={reset} />
                <View style={s.grow}>
                  <Button
                    label={t('Apply filters')}
                    disabled={invalid}
                    onPress={() => search(query, draft)}
                  />
                </View>
              </View>
            </View>
          )}
        </>
      )}
      {saved && !user ? (
        <Gate icon={Heart} title={t('Log in to see your saved items.')} />
      ) : !data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          <View style={s.between}>
            <Text style={[s.label, s.grow]}>
              {filters.sort === 'popular' ? t('Most viewed · ') : ''}
              {data.total} {data.total === 1 ? t('listing') : t('listings')}
            </Text>
            {!expanded && !!(active || filters.q) && (
              <Button kind="plain" label={t('Clear filters')} onPress={reset} />
            )}
          </View>
          {data.items.length ? (
            <Products
              editorial={!list && data.items.length === 1}
              list={list}
              key={user?.id}
              items={data.items}
            />
          ) : (
            <Empty
              icon={saved ? Heart : viewed ? Clock3 : Search}
              title={
                active || filters.q
                  ? t('No matches. Try a different search or filter.')
                  : saved
                  ? t('Tap the heart on a listing to save it here.')
                  : viewed
                  ? t('Listings you open will appear here.')
                  : t('No matches. Try a different search or filter.')
              }
            >
              {!saved && (
                <Button label={t('Show all listings')} onPress={viewed ? switchHistory : reset} />
              )}
            </Empty>
          )}
          <Pagination page={data.page} pages={data.pages} change={go} />
        </>
      )}
    </Page>
  );
}
