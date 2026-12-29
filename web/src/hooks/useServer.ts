import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { describeError } from '../utils/errors'
type Domain =
  | 'cart'
  | 'categories'
  | 'catalogue'
  | 'ratings'
  | 'chat'
  | 'inventory'
  | 'photos'
  | 'related'
  | 'admin'
  | 'orders'
  | 'payments'
  | 'notifications'
  | 'blocks'
  | 'reports'
  | 'addresses'
  | 'methods'
export function useData<T>(
  key: readonly [Domain, ...unknown[]],
  load: (signal: AbortSignal) => Promise<T>,
  enabled = true
) {
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => load(signal), enabled })
  const { refetch } = query
  const reload = useCallback(() => {
    void refetch()
  }, [refetch])
  return {
    data: query.data,
    error: query.error ? describeError(query.error) : '',
    reload,
  }
}
export function useAction<A extends unknown[], T>(
  fn: (...args: A) => Promise<T>,
  ...domains: Domain[]
) {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: () => {
      for (const domain of domains) void client.invalidateQueries({ queryKey: [domain] })
    },
  })
  return {
    submit: (args: A, onSuccess: () => void) => mutation.mutate(args, { onSuccess }),
    run: (...args: A) => mutation.mutateAsync(args),
    busy: mutation.isPending,
    error: mutation.error ? describeError(mutation.error) : '',
    reset: mutation.reset,
  }
}
