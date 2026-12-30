import { useT } from '../i18n';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CheckCircle2, Circle, Square, SquareCheck } from 'lucide-react-native';
import { s, color } from './ui';
import { money } from '../format';

export function Summary({ subtotal, shipping }: { subtotal: number; shipping: number }) {
  const t = useT();
  return (
    <View style={s.note}>
      <Text style={s.sectionLabel}>{t('Order summary')}</Text>
      <View style={s.between}>
        <Text style={s.muted}>{t('Subtotal')}</Text>
        <Text style={s.body}>{money(subtotal)}</Text>
      </View>
      <View style={s.between}>
        <Text style={s.muted}>{t('Delivery')}</Text>
        <Text style={s.body}>{money(shipping)}</Text>
      </View>
      <View style={s.between}>
        <Text style={s.heading}>{t('Total')}</Text>
        <Text style={s.amount}>{money(subtotal + shipping)}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  option: { minHeight: 48, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: color.line },
});
export function Option({
  label,
  detail,
  selected,
  onPress,
  disabled = false,
  multiple = false,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  multiple?: boolean;
}) {
  const Icon = multiple ? (selected ? SquareCheck : Square) : selected ? CheckCircle2 : Circle;
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.row,
        styles.option,
        selected && s.selected,
        (disabled || pressed) && s.pressed,
      ]}
    >
      <Icon size={20} color={selected ? color.green : color.muted} />
      <View style={s.grow}>
        <Text style={s.strong}>{label}</Text>
        {!!detail && <Text style={s.muted}>{detail}</Text>}
      </View>
    </Pressable>
  );
}
