import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Never replay a payment or an account action automatically on reconnect.
          queries: { retry: false, networkMode: 'always', gcTime: 5 * 60_000 },
          mutations: { retry: false, networkMode: 'always', gcTime: 0 },
        },
      }),
  );
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
