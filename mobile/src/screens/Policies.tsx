import { useT } from '../i18n';
import { Text } from 'react-native';
import { Page, s } from '../components/ui';
export default function Policies() {
  const t = useT();
  return (
    <Page back title={t('Terms and privacy')}>
      <Text style={s.sectionLabel}>{t('Loopify development preview')}</Text>
      <Text accessibilityRole="header" style={s.heading}>
        {t('Using the marketplace')}
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        {t(
          'Describe items accurately. Only list items you own and can legally sell. Report scams, harassment and prohibited items from the listing or member profile.',
        )}
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        {t('Orders and payments')}
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        {t(
          'Payments and refunds are simulated. Never send bank details or passwords in chat. An accepted offer lasts 24 hours. Checkout reserves items for 15 minutes.',
        )}
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        {t('What others can see')}
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        {t(
          'Your display name, photo, bio, seller activity and published reviews can appear publicly. Sellers receive delivery information to fulfil paid orders. Moderators can review reported activity.',
        )}
      </Text>
      <Text accessibilityRole="header" style={s.heading}>
        {t('Your data')}
      </Text>
      <Text style={[s.body, s.ruleRow]}>
        {t(
          'Manage your profile and addresses in Account. Account settings lets you review blocks and reports or delete your account. Orders, conversations, reviews and moderation records may remain after deletion.',
        )}
      </Text>
    </Page>
  );
}
