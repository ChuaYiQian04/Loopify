import { useIsFocused } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSession } from '../session';
import { problem } from '../utils/errors';

export type Domain =
  | 'catalogue'
  | 'categories'
  | 'inventory'
  | 'photos'
  | 'profile'
  | 'reviews'
  | 'cart'
  | 'orders'
  | 'payments'
  | 'addresses'
  | 'chat'
  | 'blocks'
  | 'reports'
  | 'security'
  | 'providers'
  | 'notifications';
type Options = { enabled?: boolean; staleTime?: number; interval?: number; gcTime?: number };
export function useServerQuery<T>(
  key: readonly [Domain, ...unknown[]],
  load: () => Promise<T>,
  options: Options = {},
) {
  const { user } = useSession();
  const focused = useIsFocused();
  const queryKey = [user?.id ?? 'guest', ...key] as const;
  const { data, error, isFetching, refetch, dataUpdatedAt } = useQuery({
    queryKey,
    queryFn: load,
    enabled: focused && options.enabled !== false,
    staleTime: options.staleTime ?? 0,
    refetchInterval: options.interval ?? false,
    gcTime: options.gcTime,
  });
  const refresh = useCallback(() => {
    refetch();
  }, [refetch]);
  return {
    data,
    error: error ? problem(error) : undefined,
    loading: isFetching,
    refresh,
    queryKey,
    dataUpdatedAt,
  };
}

export function useAction<Input, Result>(
  execute: (input: Input) => Promise<Result>,
  domains: Domain[] = [],
  reconcileOnError = false,
) {
  const client = useQueryClient();
  const { user } = useSession();
  const mutation = useMutation({
    mutationFn: execute,
    onSettled: (_, error) => {
      if (error && !reconcileOnError) return;
      for (const domain of domains)
        client.invalidateQueries({ queryKey: [user?.id ?? 'guest', domain] });
    },
  });
  return {
    run: mutation.mutateAsync,
    submit: mutation.mutate,
    busy: mutation.isPending,
    error: mutation.error ? problem(mutation.error) : '',
    reset: mutation.reset,
  };
}
