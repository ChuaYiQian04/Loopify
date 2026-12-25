import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { s, color } from './ui';
import { money } from '../api';

export function Summary({ subtotal, shipping }: { subtotal: number; shipping: number }) {
  return (
    <View style={s.group}>
      <View style={s.between}>
        <Text style={s.muted}>Subtotal</Text>
        <Text style={s.body}>{money(subtotal)}</Text>
      </View>
      <View style={s.between}>
        <Text style={s.muted}>Delivery</Text>
        <Text style={s.body}>{money(shipping)}</Text>
      </View>
      <View style={s.between}>
        <Text style={s.strong}>Total</Text>
        <Text style={s.heading}>{money(subtotal + shipping)}</Text>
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
  const Icon = selected ? CheckCircle2 : Circle;
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[s.row, styles.option, selected && s.secondary, disabled && s.pressed]}
    >
      <Icon size={20} color={selected ? color.green : color.muted} />
      <View style={s.grow}>
        <Text style={s.strong}>{label}</Text>
        {!!detail && <Text style={s.muted}>{detail}</Text>}
      </View>
    </Pressable>
  );
}
