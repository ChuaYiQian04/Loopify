import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Languages } from 'lucide-react-native';
import { languages, useLanguage, useT, changeLanguage } from '../i18n';
import { s, color } from './theme';

const styles = StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: color.line,
  },
  active: { backgroundColor: color.green, borderColor: color.green },
  light: { color: color.white },
});

export function LanguagePicker() {
  const language = useLanguage();
  const t = useT();
  return (
    <View style={s.group}>
      <View style={s.row}>
        <Languages size={20} color={color.green} />
        <Text style={s.body}>{t('Language')}</Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('Language')}
        style={styles.options}
      >
        {Object.entries(languages).map(([code, name]) => (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityLabel={name}
            accessibilityState={{ checked: language === code }}
            onPress={() => changeLanguage(code)}
            style={[styles.option, language === code && styles.active]}
          >
            <Text style={[s.link, language === code && styles.light]}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
