import { LiveProvider } from './live';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import * as api from './api';

type SessionState = {
  user?: api.Profile;
  signIn: (input: api.Login) => Promise<void>;
  updateUser: (profile: api.Profile) => void;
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
  const [user, setUser] = useState<api.Profile>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let here = true;
    async function start() {
      try {
        const active = await api.restore(() => setUser(undefined));
        const profile = active ? await api.request<api.Profile>('/users/me') : undefined;
        if (here) {
          setUser(profile);
          setReady(true);
        }
      } catch (e) {
        if (here) setError(api.problem(e));
      }
    }
    start();
    return () => {
      here = false;
    };
  }, [attempt]);
  function updateUser(profile: api.Profile) {
    setUser((current) =>
      current?.id === profile.id && current.version <= profile.version ? profile : current,
    );
  }
  async function signIn(input: api.Login) {
    await api.login(input);
    try {
      setUser(await api.request<api.Profile>('/users/me'));
    } catch (e) {
      await api.logout().catch(() => {});
      throw e;
    }
  }
  async function signOut() {
    try {
      await api.logout();
    } finally {
      setUser(undefined);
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
      <LiveProvider userId={user?.id}>{children}</LiveProvider>
    </Session.Provider>
  );
}

// Refresh when returning from details or switching accounts. Never render another member's data.
export function useResource<T>(path: string | null, signal = 0) {
  const { user } = useSession();
  const [localRevision, reload] = useState(0);
  const revision = localRevision + signal;
  const key = JSON.stringify([path, user?.id]);
  const [result, set] = useState<{ key: string; revision: number; data?: T; error?: string }>();
  const [loading, setLoading] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!path) return;
      let active = true;
      setLoading(true);
      api
        .request<T>(path)
        .then((data) => {
          if (active) set({ key, revision, data });
        })
        .catch((e) => {
          if (active) set({ key, revision, error: api.problem(e) });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [key, path, revision]),
  );
  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.revision === revision ? current.error : undefined,
    loading,
    refresh: () => reload((n) => n + 1),
  };
}
