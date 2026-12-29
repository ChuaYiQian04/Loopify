import { useNewPassword } from './useNewPassword';
import { useResetPassword } from './useAccount';
import { useState } from 'react';
import { accountError } from '../utils/errors';

export function useResetForm() {
  const [link, paste] = useState('');
  const values = useNewPassword();
  const { password } = values;
  const { busy, run } = useResetPassword();
  const [done, finish] = useState(false);
  const [error, report] = useState('');
  async function reset() {
    const token = link.trim().match(/#token=([A-Za-z0-9_-]{43})$/)?.[1];
    if (!token) return report('Paste the complete link from your reset email.');
    const issue = values.validate();
    if (issue) return report(issue);

    report('');
    try {
      await run({ token, password });
      finish(true);
      values.clear();
      paste('');
    } catch (e) {
      report(accountError(e));
    }
  }

  return { link, paste, values, busy, done, error, reset };
}
