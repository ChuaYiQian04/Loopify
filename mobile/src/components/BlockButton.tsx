import { useT } from '../i18n';
import { useBlockUser, useBlockStatus } from '../hooks/useBlockUser';
import type { BlockTarget } from '../services/userService';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ban, LockOpen } from 'lucide-react-native';

import { Button, color, s } from './ui';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(25,46,37,0.45)',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: color.paper,
    borderRadius: 20,
    overflow: 'hidden',
    flexShrink: 1,
  },
  body: { padding: 20, gap: 16 },
});

type Props = {
  target: BlockTarget;
  name: string;
  blocked: boolean;

  chat?: boolean;
  disabled?: boolean;
};
export function BlockButton({ target, name, blocked, chat, disabled }: Props) {
  const t = useT();
  const [open, show] = useState(false);
  const { busy, error, confirm, reset } = useBlockUser(target, blocked);
  const action = t(blocked ? 'Unblock' : 'Block');
  function cancel() {
    if (!busy) {
      show(false);
      reset();
    }
  }
  return (
    <>
      <Button
        label={chat ? action : action + t(' user')}
        icon={chat ? undefined : blocked ? LockOpen : Ban}
        kind="plain"
        disabled={busy || disabled}
        onPress={() => show(true)}
      />
      {open && (
        <Modal visible transparent animationType="fade" onRequestClose={cancel}>
          <View style={styles.backdrop}>
            <View style={styles.dialog} accessibilityViewIsModal>
              <ScrollView contentContainerStyle={styles.body}>
                <Text accessibilityRole="header" style={s.heading}>
                  {action} {name}?
                </Text>
                <Text style={s.body}>
                  {blocked
                    ? t(
                        'You can message, make offers and buy from each other again if they haven’t blocked you.',
                      )
                    : t(
                        'Neither of you will be able to message, make offers or buy from each other. Existing orders and chat history will remain.',
                      )}
                </Text>
                {!!error && (
                  <Text accessibilityRole="alert" style={s.error}>
                    {t(error)}
                  </Text>
                )}
                <Button
                  label={t('Confirm ') + action.toLowerCase()}
                  disabled={busy}
                  kind={blocked ? 'primary' : 'danger'}
                  onPress={() => confirm(() => show(false))}
                />
                <Button label={t('Cancel')} kind="plain" disabled={busy} onPress={cancel} />
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

export function ProfileBlock({ id, name }: { id: number; name: string }) {
  const t = useT();
  const { data, error, refresh } = useBlockStatus(id);
  if (error) return <Button kind="plain" label={t('Retry block status')} onPress={refresh} />;
  if (data === undefined) return <Text style={s.muted}>{t('Checking block status…')}</Text>;
  return <BlockButton key={String(data)} name={name} target={{ userId: id }} blocked={data} />;
}
