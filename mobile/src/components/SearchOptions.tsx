import { Pressable, Text, View } from 'react-native';
import { Clock3, Search, X } from 'lucide-react-native';
import { Button, IconButton, color, s } from './ui';

export type History = { recent: string[]; save: (terms: string[]) => void };

export function SearchOptions({
  query,
  history,
  suggestions,
  submit,
  close,
}: {
  query: string;
  history: History;
  suggestions: string[];
  submit: (term: string) => void;
  close: () => void;
}) {
  const term = query.trim().toLowerCase();
  const { recent, save } = history;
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
        <Text style={s.sectionLabel}>{term ? 'Suggestions' : 'Recent searches'}</Text>
        <Button
          kind="plain"
          label={term ? 'Dismiss' : 'Clear history'}
          onPress={term ? close : () => save([])}
        />
      </View>
      {items.map((value) => (
        <View key={value} style={s.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Search for ' + value}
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
              label={'Remove search ' + value}
              icon={X}
              onPress={() => save(recent.filter((v) => v !== value))}
            />
          )}
        </View>
      ))}
    </View>
  );
}
