"use client";

import {
  useQuery,
  useMutation,
  type UseQueryOptions,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { useSocket } from "@/hooks/useSocket";

/**
 * Hook to fetch data via socket using TanStack Query
 * @param queryKey - Query key for caching
 * @param event - Socket event name
 * @param params - Parameters to send with the event
 * @param options - Additional query options
 * @returns TanStack Query result
 */
export function useSocketQuery<TData = unknown, TError = Error>(
  queryKey: unknown[],
  event: string,
  params?: unknown,
  options?: Omit<
    UseQueryOptions<TData, TError>,
    "queryKey" | "queryFn" | "enabled"
  >
) {
  const { invoke, isConnected } = useSocket();

  return useQuery<TData, TError>({
    queryKey,
    queryFn: () => invoke<TData>(event, params),
    enabled: isConnected,
    ...options,
  });
}

/**
 * Hook to send data via socket using TanStack Query mutations
 * @param event - Socket event name
 * @param options - Mutation options
 * @returns TanStack Query mutation result
 */
export function useSocketMutation<TData = unknown, TVariables = unknown>(
  event: string,
  options?: Omit<UseMutationOptions<TData, Error, TVariables>, "mutationFn">
) {
  const { invoke } = useSocket();

  return useMutation<TData, Error, TVariables>({
    mutationFn: (variables) => invoke<TData>(event, variables),
    ...options,
  });
}
