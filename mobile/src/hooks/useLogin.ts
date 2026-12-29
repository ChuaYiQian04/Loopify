import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useSession } from '../session';
import { register, recover } from '../services/authService';
import { problem } from '../utils/errors';
import { useNewPassword } from './useNewPassword';
import { useMutation } from '@tanstack/react-query';
type Mode = 'Log in' | 'Create account' | 'Reset password';
export function useLogin(signedIn: () => void) {
  const { signIn } = useSession();
  const [mode, change] = useState<Mode>('Log in');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const values = useNewPassword();
  const { password } = values;
  const [error, report] = useState('');
  const [message, notify] = useState('');
  const [googleBusy, setBusy] = useState(false);
  const action = useMutation({
    mutationFn: async (address: string) => {
      if (mode === 'Reset password') await recover(address);
      else if (mode === 'Create account') await register(name.trim(), address, password);
      else await signIn({ email: address, password });
    },
  });
  const busy = googleBusy || action.isPending;
  function switchTo(next: Mode) {
    report('');
    notify('');
    change(next);
    values.clear();
  }
  async function submit() {
    if (busy) return;
    const address = email.trim();
    report('');
    notify('');
    if (mode === 'Create account' && !name.trim()) return report('Enter your display name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return report('Enter a valid email address.');
    if (mode === 'Create account') {
      const issue = values.validate();
      if (issue) return report(issue);
    }
    if (mode !== 'Reset password' && !password) return report('Enter your password.');
    try {
      await action.mutateAsync(address);
      if (mode === 'Reset password') {
        switchTo('Log in');
        notify('If this email has a password account, check your inbox for a reset link.');
      } else if (mode === 'Create account') {
        switchTo('Log in');
        notify('Account created. Log in with your new password.');
      } else {
        signedIn();
      }
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : 0;
      report(
        status === 409
          ? 'This email is already registered.'
          : status === 401
          ? 'Check your email and password.'
          : problem(e),
      );
    }
  }
  return {
    mode,
    email,
    setEmail,
    name,
    setName,
    values,
    password,
    error,
    report,
    message,
    busy,
    setBusy,
    switchTo,
    submit,
  };
}
