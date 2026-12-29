import { useNewPassword } from './useNewPassword';
import { useSecurity } from './useAccount';
import type { SecurityMode } from '../types/user';
import { useState } from 'react';
import { accountError } from '../utils/errors';
import { navigation } from '../navigation';

export function useSecurityForm() {
  const { methods, blocks, reports, save, unblockUser } = useSecurity();
  const [mode, select] = useState<SecurityMode>();
  const needsGoogle =
    mode === 'connect' ||
    mode === 'set-password' ||
    (mode === 'delete' && !methods.data?.hasPassword);
  const needsPassword = mode === 'password' || mode === 'set-password';
  const [current, enter] = useState('');
  const values = useNewPassword();
  const { password } = values;
  const [confirmation, confirm] = useState('');
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  const [blockError, blockIssue] = useState('');
  function reset() {
    select(undefined);
    enter('');
    values.clear();
    confirm('');
    report('');
  }
  async function unblock(id: number) {
    wait(true);
    blockIssue('');
    try {
      await unblockUser(id);
    } catch (e) {
      blockIssue(accountError(e));
    } finally {
      wait(false);
    }
  }
  async function submit(credential?: string) {
    if (!mode || (!credential && busy)) return;
    if (needsGoogle && !credential) return;
    if (mode !== 'set-password' && !(mode === 'delete' && credential) && !current)
      return report('Enter your current password.');
    const issue = needsPassword && values.validate();
    if (issue) return report(issue);
    if (mode === 'delete' && confirmation !== 'DELETE') return report('Type DELETE to confirm.');
    wait(true);
    report('');
    try {
      await save({
        mode,
        current,
        confirmation,
        password: needsPassword ? password : undefined,
        credential,
      });
      if (navigation.getCurrentRoute()?.name === 'Settings') navigation.goBack();
    } catch (e) {
      report(accountError(e));
    } finally {
      wait(false);
    }
  }

  return {
    mode,
    select,
    methods,
    blocks,
    reports,
    needsGoogle,
    needsPassword,
    current,
    enter,
    values,
    confirmation,
    confirm,
    busy,
    wait,
    error,
    report,
    blockError,
    reset,
    unblock,
    submit,
  };
}
