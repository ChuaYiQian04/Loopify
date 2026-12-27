import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { navigation } from '../navigation';
import { ArrowLeft, ImageOff, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { media } from '../api';

export const color = {
  ink: '#18201C',
  green: '#285943',
  muted: '#586660',
  wash: '#E8F1EC',
  paper: '#FAFBFA',
  line: '#DFE5E1',
  error: '#AE2929',
};
export const font = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  bold: 'Inter-SemiBold',
};
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: {
    padding: 18,
    gap: 18,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingBottom: 36,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  grow: { flex: 1 },
  group: { gap: 10 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontFamily: font.bold, color: color.ink, fontSize: 24, letterSpacing: -0.85 },
  heading: { fontFamily: font.bold, color: color.ink, fontSize: 18, letterSpacing: -0.45 },
  body: { fontFamily: font.regular, color: color.ink, fontSize: 15, lineHeight: 22 },
  strong: { fontFamily: font.bold, color: color.ink, fontSize: 15 },
  muted: { fontFamily: font.regular, color: color.muted, fontSize: 13, lineHeight: 19 },
  link: { fontFamily: font.bold, color: color.green, fontSize: 14 },
  error: { fontFamily: font.medium, color: color.error, fontSize: 14 },
  line: { height: 1, backgroundColor: color.line },
  field: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: 'white',
    minHeight: 50,
    paddingHorizontal: 14,
    fontFamily: font.regular,
    fontSize: 16,
    color: color.ink,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  icon: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  pressed: { opacity: 0.6 },
  back: { minHeight: 44, alignSelf: 'flex-start' },
  fieldGroup: { gap: 6 },
  compact: { gap: 8 },
  searchRadius: { borderRadius: 26 },
  logo: { width: 38, height: 38 },
  brand: { color: color.green, fontSize: 26, letterSpacing: -1.3 },
  banner: { borderRadius: 20, overflow: 'hidden', backgroundColor: color.wash },
  hero: { width: '100%', height: undefined, aspectRatio: 2.1 },
  bannerRow: { paddingHorizontal: 14, paddingVertical: 6 },
  bannerText: { fontFamily: font.bold, fontSize: 15, color: color.green, flex: 1 },
  categoryList: { gap: 16 },
  category: { alignItems: 'center', gap: 6 },
  categoryIcon: { width: 54, height: 54, borderRadius: 19, backgroundColor: color.wash },
  avatar: { height: 64, width: 64, borderRadius: 32 },
  cartPhoto: { width: 76 },
  card: { width: '48%', gap: 4 },
  cardBody: { gap: 5 },
  price: { marginTop: 4 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 22,
  },
  heart: {
    position: 'absolute',
    top: 6,
    right: 6,
    borderRadius: 24,
    backgroundColor: 'white',
    maxWidth: '90%',
  },
  selectedPhoto: { width: 62, borderRadius: 12, borderColor: color.green, borderWidth: 2 },
  thumbnail: { width: 62, borderRadius: 12 },
  multiline: { minHeight: 94, textAlignVertical: 'top', paddingVertical: 12 },
  wrapLabel: { flexShrink: 1, textAlign: 'center' },
  white: { color: 'white' },
  primary: { backgroundColor: color.green },
  danger: { backgroundColor: color.error },
  secondary: { backgroundColor: color.wash },
  plain: { paddingHorizontal: 2 },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: color.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
export function Page({
  children,
  back = false,
  onBack,
  refreshControl,
}: {
  children: ReactNode;
  back?: boolean;
  onBack?: () => void;
  refreshControl?: React.ReactElement;
}) {
  const focused = useIsFocused();
  return (
    <SafeAreaView
      style={s.screen}
      aria-hidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      edges={back ? ['top', 'bottom'] : ['top']}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={refreshControl}
        contentContainerStyle={s.content}
      >
        {back && (
          <Pressable
            accessibilityRole="button"
            onPress={onBack ?? (() => navigation.goBack())}
            style={[s.row, s.back]}
          >
            <ArrowLeft color={color.green} size={20} />
            <Text style={s.link}>Back</Text>
          </Pressable>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
type Action = { label: string; onPress: () => void; disabled?: boolean };
export function Button({
  label,
  onPress,
  disabled,
  kind = 'primary',
  icon: Icon,
}: { kind?: 'primary' | 'secondary' | 'plain' | 'danger'; icon?: LucideIcon } & Action) {
  const tint = kind === 'primary' || kind === 'danger' ? 'white' : color.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, s[kind], (disabled || pressed) && s.pressed]}
    >
      {Icon && <Icon color={tint} size={19} />}
      <Text style={[s.link, s.wrapLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
  disabled,
  filled = false,
}: { icon: LucideIcon; filled?: boolean } & Action) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.icon, (pressed || disabled) && s.pressed]}
    >
      <Icon
        size={22}
        color={filled ? color.green : color.ink}
        fill={filled ? color.green : 'transparent'}
      />
    </Pressable>
  );
}
export function Field({ label, ...props }: { label: string } & TextInputProps) {
  const [focus, set] = useState(false);
  return (
    <View style={s.fieldGroup}>
      <Text style={s.strong}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        style={[s.field, props.multiline && s.multiline, focus && { borderColor: color.green }]}
        placeholderTextColor={color.muted}
      />
    </View>
  );
}
export function Photo({
  image,
  title,
  style,
}: {
  image: string | null;
  title: string;
  style?: Pick<ViewStyle, 'width' | 'borderRadius' | 'borderColor' | 'borderWidth'>;
}) {
  const [failed, set] = useState<string | null>(null);
  return image && image !== failed ? (
    <Image
      source={{ uri: media(image) }}
      key={image}
      onError={() => set(image)}
      accessibilityLabel={title}
      resizeMode="cover"
      style={[s.photo, style]}
    />
  ) : (
    <View style={[s.photo, style]}>
      <ImageOff color={color.muted} />
    </View>
  );
}
export function State({ error, refresh }: { error?: string; refresh: () => void }) {
  return (
    <View style={s.center}>
      {error ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
          <Button label="Try again" kind="secondary" onPress={refresh} />
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="Loading" color={color.green} />
      )}
    </View>
  );
}
export function Gate({ title }: { title: string }) {
  return (
    <View style={s.group}>
      <Text style={s.body}>{title}</Text>
      <Button label="Log in" onPress={() => navigation.navigate('Login')} />
    </View>
  );
}
