import { useT } from '../i18n';
import { useReport } from '../hooks/useAccount';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { Button, Field, Page, Gate, s } from '../components/ui';
import { Option } from '../components/PurchaseSummary';
import { useSession } from '../session';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';

const reasons = {
  SPAM: 'Spam',
  SCAM: 'Scam',
  HARASSMENT: 'Harassment',
  PROHIBITED_ITEM: 'Prohibited item',
  OTHER: 'Other',
};
export default function Report({ route, navigation }: NativeStackScreenProps<Routes, 'Report'>) {
  const t = useT();
  const { user } = useSession();
  const { title, ...target } = route.params;
  const [reason, choose] = useState('');
  const [details, write] = useState('');
  const { submit: send, busy } = useReport();
  const [error, report] = useState('');
  const [done, finish] = useState(false);
  function submit() {
    report('');
    send(
      { ...target, reason, details: details.trim() },
      {
        onSuccess: () => finish(true),
        onError: (e) =>
          report(
            stale(e)
              ? 'This item is unavailable or you already have a pending report.'
              : accountError(e),
          ),
      },
    );
  }
  return (
    <Page back title={t('Report')}>
      <Text style={s.heading}>{title}</Text>
      {!user ? (
        <Gate title={t('Log in to submit a report.')} />
      ) : done ? (
        <>
          <Text style={s.body}>{t('Report submitted. Track it in Account settings.')}</Text>
          <Button label={t('Done')} onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <Text style={s.sectionLabel}>{t('Reason for reporting')}</Text>
          <View style={s.fieldGroup}>
            {Object.entries(reasons)
              .filter(([key]) => key !== 'PROHIBITED_ITEM' || 'listingId' in target)
              .map(([key, label]) => (
                <Option
                  label={t(label)}
                  key={key}
                  selected={reason === key}
                  onPress={() => choose(key)}
                />
              ))}
          </View>
          <Field
            label={t('What happened?')}
            multiline
            maxLength={2000}
            value={details}
            onChangeText={write}
          />
          {!!error && (
            <Text style={s.error} accessibilityRole="alert">
              {t(error)}
            </Text>
          )}
          <Button
            label={t('Submit report')}
            disabled={busy || !reason || !details.trim()}
            onPress={submit}
          />
        </>
      )}
    </Page>
  );
}
