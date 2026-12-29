import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'

// SessionRouter remounts this boundary when the active account changes.
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, networkMode: 'always' },
          mutations: { retry: false, networkMode: 'always', gcTime: 0 },
        },
      })
  )
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
