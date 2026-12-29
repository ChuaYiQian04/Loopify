import { LiveProvider } from './live';
import { BrowsingHistoryProvider } from './hooks/useBrowsingHistory';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { userService } from './services/userService';
import { problem } from './utils/errors';
import type { Profile, Login } from './types/user';
import * as api from './api/client';

type SessionState = {
  user?: Profile;
  signIn: (input: Login) => Promise<void>;
  updateUser: (profile: Profile) => void;
  signOut: () => Promise<void>;
};
const Session = createContext<SessionState | null>(null);
export function useSession() {
  return useContext(Session)!;
}
export function SessionProvider({
  children,
  loading,
  failure,
}: {
  children: ReactNode;
  loading: ReactNode;
  failure: (message: string, retry: () => void, clear: () => void) => ReactNode;
}) {
  const client = useQueryClient();
  const clear = useCallback(() => {
    client.clear();
    setUser(undefined);
  }, [client]);
  const [user, setUser] = useState<Profile>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let here = true;
    async function start() {
      try {
        const active = await api.restore(clear);
        const profile = active ? await userService.profile() : undefined;
        if (here) {
          setUser(profile);
          setReady(true);
        }
      } catch (e) {
        if (here) setError(problem(e));
      }
    }
    start();
    return () => {
      here = false;
    };
  }, [attempt, clear]);
  function updateUser(profile: Profile) {
    setUser((current) =>
      current?.id === profile.id && current.version <= profile.version ? profile : current,
    );
  }
  async function signIn(input: Login) {
    await api.login(input);
    try {
      const profile = await userService.profile();
      client.clear();
      setUser(profile);
    } catch (e) {
      await api.logout().catch(() => {});
      throw e;
    }
  }
  async function signOut() {
    try {
      await api.logout();
    } finally {
      clear();
    }
  }
  if (!ready)
    return error
      ? failure(
          error,
          () => {
            setError('');
            retry((n) => n + 1);
          },
          () => {
            setError('');
            signOut()
              .catch(() => {})
              .finally(() => setReady(true));
          },
        )
      : loading;
  return (
    <Session.Provider value={{ user, signIn, signOut, updateUser }}>
      <BrowsingHistoryProvider account={user?.id}>
        <LiveProvider userId={user?.id}>{children}</LiveProvider>
      </BrowsingHistoryProvider>
    </Session.Provider>
  );
}
