import { useT } from '../i18n';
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
import { ChevronLeft, UserRound, ImageOff, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { media } from '../api/client';

import { s, color } from './theme';
import { logo } from '../images';
export { s, color, font } from './theme';
const styles = StyleSheet.create({
  brand: { gap: 5 },
  gate: { paddingVertical: 44, paddingHorizontal: 18, gap: 16, alignItems: 'center' },
  gateIcon: { width: 70, height: 70, borderRadius: 35, borderWidth: 1, borderColor: color.line },
  gateActions: { width: '100%', maxWidth: 300 },
  copy: { textAlign: 'center', maxWidth: 270 },
  focus: { borderColor: color.green, backgroundColor: '#F7FCF8' },
  heart: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailing: { position: 'absolute', right: 3, top: 2 },
  inset: { paddingRight: 52 },
});
export function Initial({ name }: { name: string }) {
  return (
    <View style={[s.icon, s.avatar, s.secondary]}>
      <Text style={[s.title, s.brand]}>{Array.from(name.trim())[0]?.toUpperCase()}</Text>
    </View>
  );
}
export function Brand() {
  return (
    <View style={[s.row, styles.brand]}>
      <Image source={logo} style={s.logo} />
      <Text style={s.brand}>Loopify</Text>
    </View>
  );
}
export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.gate}>
      <View style={[s.icon, styles.gateIcon]}>
        <Icon size={28} strokeWidth={1.6} color={color.green} />
      </View>
      <Text style={[s.heading, styles.copy]}>{title}</Text>
      {children}
    </View>
  );
}
export function Page({
  children,
  back = false,
  title,
  action,
  footer,
  onBack,
  refreshControl,
}: {
  children: ReactNode;
  back?: boolean;
  title?: string;
  action?: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
  refreshControl?: React.ReactElement;
}) {
  const t = useT();
  const focused = useIsFocused();
  return (
    <SafeAreaView
      style={s.screen}
      aria-hidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      edges={back ? ['top', 'bottom'] : ['top']}
    >
      {back && (
        <View style={s.header}>
          <IconButton
            icon={ChevronLeft}
            label={t('Back')}
            onPress={onBack ?? (() => navigation.goBack())}
          />
          <Text accessibilityRole="header" style={s.headerTitle} numberOfLines={2}>
            {title}
          </Text>
          {action}
        </View>
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={refreshControl}
        contentContainerStyle={s.content}
      >
        {children}
      </ScrollView>
      {footer && <View style={s.dock}>{footer}</View>}
    </SafeAreaView>
  );
}
type Action = { label: string; onPress: () => void; disabled?: boolean };
export function Button({
  label,
  onPress,
  disabled,
  compact = false,
  kind = 'primary',
  icon: Icon,
}: {
  compact?: boolean;
  kind?: 'primary' | 'secondary' | 'plain' | 'danger';
  icon?: LucideIcon;
} & Action) {
  const t = useT();
  const tint = kind === 'primary' || kind === 'danger' ? 'white' : color.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        s[kind],
        compact && s.compactButton,
        (disabled || pressed) && s.pressed,
      ]}
    >
      {Icon && <Icon color={tint} size={compact ? 17 : 19} />}
      <Text style={[s.link, s.wrapLabel, { color: tint }]}>{t(label)}</Text>
    </Pressable>
  );
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
  disabled,
  filled = false,
  floating = false,
}: { icon: LucideIcon; filled?: boolean; floating?: boolean } & Action) {
  const t = useT();
  return (
    <Pressable
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.icon, (pressed || disabled) && s.pressed]}
    >
      <View style={floating && styles.heart}>
        <Icon
          size={floating ? 18 : 22}
          strokeWidth={1.85}
          color={filled ? color.error : color.ink}
          fill={filled ? color.error : 'transparent'}
        />
      </View>
    </Pressable>
  );
}
export function Field({
  label,
  trailing,
  ...props
}: { label: string; trailing?: ReactNode } & TextInputProps) {
  const t = useT();
  const [focus, set] = useState(false);
  return (
    <View style={s.fieldGroup}>
      <Text style={s.strong}>{t(label)}</Text>
      <View>
        <TextInput
          {...props}
          accessibilityLabel={t(label)}
          onFocus={() => set(true)}
          onBlur={() => set(false)}
          style={[
            s.field,
            props.multiline && s.multiline,
            focus && styles.focus,
            !!trailing && styles.inset,
          ]}
          placeholderTextColor={color.muted}
        />
        {trailing && <View style={styles.trailing}>{trailing}</View>}
      </View>
    </View>
  );
}
export function Photo({
  image,
  title,
  fit = 'cover',
  style,
}: {
  image: string | null;
  fit?: 'cover' | 'contain';
  title: string;
  style?: Pick<
    ViewStyle,
    | 'width'
    | 'height'
    | 'backgroundColor'
    | 'aspectRatio'
    | 'borderRadius'
    | 'borderColor'
    | 'borderWidth'
  >;
}) {
  const [failed, set] = useState<string | null>(null);
  return image && image !== failed ? (
    <Image
      source={{ uri: media(image) }}
      key={image}
      onError={() => set(image)}
      accessibilityLabel={title}
      resizeMode={fit}
      style={[s.photo, style]}
    />
  ) : (
    <View style={[s.photo, style]}>
      <ImageOff color={color.muted} />
    </View>
  );
}
export function State({ error, refresh }: { error?: string; refresh: () => void }) {
  const t = useT();
  return (
    <View style={s.center}>
      {error ? (
        <>
          <Text accessibilityRole="alert" style={s.error}>
            {t(error)}
          </Text>
          <Button label={t('Try again')} kind="secondary" onPress={refresh} />
        </>
      ) : (
        <ActivityIndicator accessibilityLabel={t('Loading')} color={color.green} />
      )}
    </View>
  );
}
export function Gate({ title, icon = UserRound }: { title: string; icon?: LucideIcon }) {
  const t = useT();
  return (
    <Empty title={title} icon={icon}>
      <View style={styles.gateActions}>
        <Button label={t('Log in')} onPress={() => navigation.navigate('Login')} />
      </View>
    </Empty>
  );
}
