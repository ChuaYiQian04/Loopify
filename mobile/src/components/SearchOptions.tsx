import { useT } from '../i18n';
import { Pressable, Text, View } from 'react-native';
import { Clock3, Search, X } from 'lucide-react-native';
import { Button, IconButton, color, s } from './ui';

import type { SearchHistory } from '../hooks/useBrowsingHistory';

export function SearchOptions({
  query,
  history,
  suggestions,
  submit,
  close,
}: {
  query: string;
  history: SearchHistory;
  suggestions: string[];
  submit: (term: string) => void;
  close: () => void;
}) {
  const t = useT();
  const term = query.trim().toLowerCase();
  const { recent, remove, clear } = history;
  const items = term
    ? [...new Set([...recent, ...suggestions])]
        .filter((v) => v.toLowerCase().includes(term) && v.toLowerCase() !== term)
        .slice(0, 5)
    : recent;
  if (!items.length) return null;
  const Icon = term ? Search : Clock3;
  return (
    <View>
      <View style={s.between}>
        <Text style={s.sectionLabel}>{term ? t('Suggestions') : t('Recent searches')}</Text>
        <Button
          kind="plain"
          label={term ? t('Dismiss') : t('Clear history')}
          onPress={term ? close : clear}
        />
      </View>
      {items.map((value) => (
        <View key={value} style={s.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Search for ') + value}
            style={({ pressed }) => [s.row, s.grow, pressed && s.pressed]}
            onPress={() => submit(value)}
          >
            <View style={s.icon}>
              <Icon size={17} color={color.muted} />
            </View>
            <Text numberOfLines={1} style={[s.body, s.grow]}>
              {value}
            </Text>
          </Pressable>
          {!term && (
            <IconButton
              label={t('Remove search ') + value}
              icon={X}
              onPress={() => remove(value)}
            />
          )}
        </View>
      ))}
    </View>
  );
}
