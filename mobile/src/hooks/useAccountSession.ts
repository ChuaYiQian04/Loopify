import { useState } from 'react';
import { useSession } from '../session';

export function useAccountSession() {
  const { user, signOut } = useSession();
  const [busy, set] = useState(false);
  const [error, report] = useState('');
  async function leave() {
    set(true);
    report('');
    try {
      await signOut();
    } catch {
      report('Could not confirm sign-out with the server.');
    } finally {
      set(false);
    }
  }

  return { user, busy, error, leave };
}
