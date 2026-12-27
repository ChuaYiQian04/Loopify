import { Pressable, Text, StyleSheet } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { s, color } from './theme';
const styles = StyleSheet.create({
  danger: { color: color.error },
  row: { minHeight: 54, paddingVertical: 8 },
  badge: {
    borderRadius: 16,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: color.wash,
  },
});
export function MenuRow({
  icon: Icon,
  label,
  onPress,
  count = 0,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  count?: number;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? label + ' (' + count + ')' : label}
      onPress={onPress}
      style={({ pressed }) => [s.row, styles.row, pressed && s.pressed]}
    >
      <Icon color={danger ? color.error : color.green} size={20} />
      <Text style={[s.body, s.grow, danger && styles.danger]}>{label}</Text>
      {count > 0 && <Text style={[s.link, styles.badge]}>{count}</Text>}
      <ChevronRight size={17} color={color.muted} />
    </Pressable>
  );
}
