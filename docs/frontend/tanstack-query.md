# TanStack Query API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating TanStack Query (formerly React Query) into TypeScript projects. TanStack Query is a powerful data-fetching and state management library for server state in React applications.

## Table of Contents

- [Getting Started](#getting-started)
- [Core Concepts](#core-concepts)
- [useQuery](#usequery)
- [useMutation](#usemutation)
- [QueryClient](#queryclient)
- [Query Keys](#query-keys)
- [Query Invalidation](#query-invalidation)
- [Infinite Queries](#infinite-queries)
- [Optimistic Updates](#optimistic-updates)
- [Suspense](#suspense)
- [Server-Side Rendering](#server-side-rendering)
- [TypeScript Integration](#typescript-integration)
- [Best Practices](#best-practices)

---

## Getting Started

### Installation

```bash
npm install @tanstack/react-query
```

### Requirements

- React 18.0 or later
- TypeScript 4.7 or later

### Basic Setup

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30,   // 30 minutes
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <YourApp />
    </QueryClientProvider>
  );
}
```

### DevTools (Optional)

```bash
npm install @tanstack/react-query-devtools
```

```tsx
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <YourApp />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

---

## Core Concepts

### Server State vs Client State

TanStack Query manages **server state** - data that:
- Is persisted remotely
- Requires asynchronous APIs for fetching/updating
- Can be modified by others without your knowledge
- Can become "stale" in your application

### Query States

```typescript
type QueryStatus = 'pending' | 'error' | 'success';
type FetchStatus = 'fetching' | 'paused' | 'idle';
```

| Status | Description |
|--------|-------------|
| `pending` | No data yet, query is loading |
| `error` | Query encountered an error |
| `success` | Query has data |

| FetchStatus | Description |
|-------------|-------------|
| `fetching` | Query function is executing |
| `paused` | Query paused (e.g., offline) |
| `idle` | Query is not fetching |

### Stale vs Fresh Data

- **Fresh**: Data that doesn't need to be refetched
- **Stale**: Data that may need refetching based on configuration
- Controlled by `staleTime` option (default: 0)

---

## useQuery

The primary hook for fetching and caching data.

### Basic Usage

```typescript
import { useQuery } from '@tanstack/react-query';

interface Todo {
  id: number;
  title: string;
  completed: boolean;
}

function Todos() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['todos'],
    queryFn: async (): Promise<Todo[]> => {
      const response = await fetch('/api/todos');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
  });

  if (isPending) return <div>Loading...</div>;
  if (isError) return <div>Error: {error.message}</div>;

  return (
    <ul>
      {data.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  );
}
```

### Query Options

```typescript
interface UseQueryOptions<TData, TError> {
  // Required
  queryKey: QueryKey;                  // Unique key for caching
  queryFn: QueryFunction<TData>;       // Function returning Promise

  // Behavior
  enabled?: boolean;                   // Enable/disable query (default: true)
  staleTime?: number;                  // Time before data becomes stale (default: 0)
  gcTime?: number;                     // Garbage collection time (default: 5 min)
  retry?: boolean | number | RetryFn;  // Retry attempts (default: 3)
  retryDelay?: number | RetryDelayFn;  // Delay between retries
  retryOnMount?: boolean;              // Retry on mount if failed (default: true)

  // Refetching
  refetchOnMount?: boolean | 'always'; // Refetch on mount (default: true)
  refetchOnWindowFocus?: boolean | 'always';  // Refetch on focus (default: true)
  refetchOnReconnect?: boolean | 'always';    // Refetch on reconnect (default: true)
  refetchInterval?: number | false;    // Polling interval
  refetchIntervalInBackground?: boolean;

  // Data
  initialData?: TData | (() => TData); // Initial cache value
  initialDataUpdatedAt?: number;       // Timestamp for initial data
  placeholderData?: TData | PlaceholderDataFn;  // Placeholder while loading
  select?: (data: TData) => TSelected; // Transform data

  // Advanced
  networkMode?: 'online' | 'always' | 'offlineFirst';
  structuralSharing?: boolean;         // Preserve references (default: true)
  throwOnError?: boolean | ThrowOnErrorFn;
  meta?: Record<string, unknown>;      // Custom metadata
}
```

### Return Values

```typescript
interface UseQueryResult<TData, TError> {
  // Data
  data: TData | undefined;             // Query result
  dataUpdatedAt: number;               // Last update timestamp
  error: TError | null;                // Error if failed
  errorUpdatedAt: number;              // Error timestamp

  // Status
  status: 'pending' | 'error' | 'success';
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  isLoading: boolean;                  // isPending && isFetching

  // Fetch status
  fetchStatus: 'fetching' | 'paused' | 'idle';
  isFetching: boolean;
  isRefetching: boolean;
  isPaused: boolean;

  // State
  isStale: boolean;
  isFetched: boolean;
  isFetchedAfterMount: boolean;
  isPlaceholderData: boolean;

  // Failures
  failureCount: number;
  failureReason: TError | null;

  // Actions
  refetch: (options?: RefetchOptions) => Promise<QueryObserverResult>;
}
```

### Conditional Queries

```typescript
// Using enabled option
const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: () => fetchUser(userId),
  enabled: !!userId,  // Only fetch when userId exists
});

// Using skipToken for type safety
import { skipToken } from '@tanstack/react-query';

const { data } = useQuery({
  queryKey: ['user', userId],
  queryFn: userId ? () => fetchUser(userId) : skipToken,
});
```

### Dependent Queries

```typescript
// First query
const { data: user } = useQuery({
  queryKey: ['user', email],
  queryFn: () => getUserByEmail(email),
});

// Dependent query - only runs when user data is available
const { data: projects } = useQuery({
  queryKey: ['projects', user?.id],
  queryFn: () => getProjectsByUser(user!.id),
  enabled: !!user?.id,
});
```

---

## useMutation

Hook for creating, updating, or deleting data.

### Basic Usage

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query';

interface CreateTodoInput {
  title: string;
}

interface Todo {
  id: number;
  title: string;
  completed: boolean;
}

function AddTodo() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (newTodo: CreateTodoInput): Promise<Todo> => {
      const response = await fetch('/api/todos', {
        method: 'POST',
        body: JSON.stringify(newTodo),
      });
      return response.json();
    },
    onSuccess: () => {
      // Invalidate and refetch todos
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  return (
    <button
      onClick={() => mutation.mutate({ title: 'New Todo' })}
      disabled={mutation.isPending}
    >
      {mutation.isPending ? 'Adding...' : 'Add Todo'}
    </button>
  );
}
```

### Mutation Options

```typescript
interface UseMutationOptions<TData, TError, TVariables, TContext> {
  // Required
  mutationFn: (variables: TVariables) => Promise<TData>;

  // Callbacks
  onMutate?: (variables: TVariables) => Promise<TContext> | TContext;
  onSuccess?: (data: TData, variables: TVariables, context: TContext) => void;
  onError?: (error: TError, variables: TVariables, context: TContext) => void;
  onSettled?: (data: TData | undefined, error: TError | null, variables: TVariables, context: TContext) => void;

  // Configuration
  mutationKey?: MutationKey;           // For mutation defaults
  retry?: boolean | number | RetryFn;  // Retry attempts (default: 0)
  retryDelay?: number | RetryDelayFn;
  gcTime?: number;                     // Cache time
  networkMode?: 'online' | 'always' | 'offlineFirst';
  throwOnError?: boolean | ThrowOnErrorFn;
  meta?: Record<string, unknown>;

  // Scoping
  scope?: { id: string };              // Serialize mutations with same scope
}
```

### Return Values

```typescript
interface UseMutationResult<TData, TError, TVariables, TContext> {
  // Data
  data: TData | undefined;
  error: TError | null;
  variables: TVariables | undefined;

  // Status
  status: 'idle' | 'pending' | 'error' | 'success';
  isIdle: boolean;
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  isPaused: boolean;

  // Failures
  failureCount: number;
  failureReason: TError | null;
  submittedAt: number;

  // Actions
  mutate: (variables: TVariables, options?: MutateOptions) => void;
  mutateAsync: (variables: TVariables, options?: MutateOptions) => Promise<TData>;
  reset: () => void;
}
```

### Mutation with Callbacks

```typescript
const mutation = useMutation({
  mutationFn: updateTodo,
  onMutate: async (newTodo) => {
    // Called before mutation
    // Good for optimistic updates
    return { previousData: currentData };
  },
  onSuccess: (data, variables, context) => {
    // Called on success
    console.log('Updated:', data);
  },
  onError: (error, variables, context) => {
    // Called on error
    // context contains data from onMutate
    console.error('Failed:', error);
  },
  onSettled: (data, error, variables, context) => {
    // Called on success or error
    queryClient.invalidateQueries({ queryKey: ['todos'] });
  },
});
```

### Async Mutation

```typescript
async function handleSubmit() {
  try {
    const result = await mutation.mutateAsync({ title: 'New Todo' });
    console.log('Created:', result);
  } catch (error) {
    console.error('Error:', error);
  }
}
```

---

## QueryClient

Central manager for queries and mutations.

### Creating a QueryClient

```typescript
import { QueryClient } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,        // 5 minutes
      gcTime: 1000 * 60 * 30,          // 30 minutes
      retry: 3,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

### Core Methods

```typescript
// Data access
queryClient.getQueryData<TData>(queryKey);           // Get cached data
queryClient.getQueriesData<TData>(filters);          // Get multiple cached data
queryClient.setQueryData<TData>(queryKey, updater);  // Update cache
queryClient.getQueryState(queryKey);                 // Get query metadata

// Fetching
queryClient.fetchQuery<TData>(options);              // Fetch and return data
queryClient.prefetchQuery(options);                  // Prefetch (no return)
queryClient.ensureQueryData<TData>(options);         // Fetch if not cached

// Invalidation & Refetching
queryClient.invalidateQueries(filters);              // Mark stale & refetch
queryClient.refetchQueries(filters);                 // Force refetch
queryClient.cancelQueries(filters);                  // Cancel in-flight
queryClient.removeQueries(filters);                  // Remove from cache
queryClient.resetQueries(filters);                   // Reset to initial state

// Status
queryClient.isFetching(filters);                     // Count fetching queries
queryClient.isMutating(filters);                     // Count pending mutations

// Defaults
queryClient.setQueryDefaults(queryKey, options);     // Set query defaults
queryClient.setMutationDefaults(mutationKey, options);

// Cache
queryClient.getQueryCache();
queryClient.getMutationCache();
queryClient.clear();                                 // Clear all caches
```

### Accessing QueryClient

```typescript
import { useQueryClient } from '@tanstack/react-query';

function Component() {
  const queryClient = useQueryClient();

  const handleClick = () => {
    queryClient.invalidateQueries({ queryKey: ['todos'] });
  };
}
```

### Updating Cache Directly

```typescript
// Set data directly
queryClient.setQueryData(['todo', id], newTodo);

// Update with function (immutable)
queryClient.setQueryData<Todo[]>(['todos'], (oldData) => {
  if (!oldData) return [newTodo];
  return [...oldData, newTodo];
});

// Cancel and update (for optimistic updates)
await queryClient.cancelQueries({ queryKey: ['todos'] });
const previous = queryClient.getQueryData<Todo[]>(['todos']);
queryClient.setQueryData<Todo[]>(['todos'], (old) => [...(old ?? []), optimisticTodo]);
```

---

## Query Keys

Unique identifiers for caching and invalidation.

### Key Structure

```typescript
// Simple key
queryKey: ['todos']

// Key with ID
queryKey: ['todo', todoId]

// Key with filters
queryKey: ['todos', { status: 'active', page: 1 }]

// Hierarchical key
queryKey: ['users', userId, 'posts', postId]
```

### Key Matching

```typescript
// Invalidate all todos queries
queryClient.invalidateQueries({ queryKey: ['todos'] });
// Matches: ['todos'], ['todos', 1], ['todos', { status: 'done' }]

// Exact match only
queryClient.invalidateQueries({ queryKey: ['todos'], exact: true });
// Matches only: ['todos']

// With predicate
queryClient.invalidateQueries({
  predicate: (query) =>
    query.queryKey[0] === 'todos' &&
    (query.queryKey[1] as any)?.status === 'active',
});
```

### Query Key Factory Pattern

```typescript
const todoKeys = {
  all: ['todos'] as const,
  lists: () => [...todoKeys.all, 'list'] as const,
  list: (filters: TodoFilters) => [...todoKeys.lists(), filters] as const,
  details: () => [...todoKeys.all, 'detail'] as const,
  detail: (id: number) => [...todoKeys.details(), id] as const,
};

// Usage
useQuery({
  queryKey: todoKeys.detail(5),
  queryFn: () => fetchTodo(5),
});

// Invalidate all todos
queryClient.invalidateQueries({ queryKey: todoKeys.all });

// Invalidate all lists
queryClient.invalidateQueries({ queryKey: todoKeys.lists() });

// Invalidate specific todo
queryClient.invalidateQueries({ queryKey: todoKeys.detail(5) });
```

---

## Query Invalidation

Mark queries as stale and trigger refetching.

### Basic Invalidation

```typescript
// Invalidate all queries
queryClient.invalidateQueries();

// Invalidate by key prefix
queryClient.invalidateQueries({ queryKey: ['todos'] });

// Invalidate exact key
queryClient.invalidateQueries({ queryKey: ['todos'], exact: true });

// Invalidate with predicate
queryClient.invalidateQueries({
  predicate: (query) => query.queryKey[0] === 'todos',
});
```

### Invalidation After Mutation

```typescript
const mutation = useMutation({
  mutationFn: createTodo,
  onSuccess: () => {
    // Invalidate and refetch
    queryClient.invalidateQueries({ queryKey: ['todos'] });
  },
});
```

### Refetch vs Invalidate

```typescript
// Invalidate: marks stale, refetches if query is active
queryClient.invalidateQueries({ queryKey: ['todos'] });

// Refetch: always refetches, even inactive queries
queryClient.refetchQueries({ queryKey: ['todos'] });

// Refetch options
queryClient.refetchQueries({
  queryKey: ['todos'],
  type: 'active',  // 'all' | 'active' | 'inactive'
});
```

---

## Infinite Queries

For pagination, infinite scroll, and load-more patterns.

### useInfiniteQuery

```typescript
import { useInfiniteQuery } from '@tanstack/react-query';

interface Page {
  data: Todo[];
  nextCursor?: number;
}

function InfiniteTodos() {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    status,
  } = useInfiniteQuery({
    queryKey: ['todos', 'infinite'],
    queryFn: async ({ pageParam }): Promise<Page> => {
      const response = await fetch(`/api/todos?cursor=${pageParam}`);
      return response.json();
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  if (status === 'pending') return <div>Loading...</div>;
  if (status === 'error') return <div>Error loading</div>;

  return (
    <>
      {data.pages.map((page, i) => (
        <React.Fragment key={i}>
          {page.data.map((todo) => (
            <div key={todo.id}>{todo.title}</div>
          ))}
        </React.Fragment>
      ))}
      <button
        onClick={() => fetchNextPage()}
        disabled={!hasNextPage || isFetchingNextPage}
      >
        {isFetchingNextPage
          ? 'Loading more...'
          : hasNextPage
          ? 'Load More'
          : 'Nothing more to load'}
      </button>
    </>
  );
}
```

### Infinite Query Options

```typescript
interface UseInfiniteQueryOptions<TData, TError, TPageParam> {
  // Required
  queryKey: QueryKey;
  queryFn: (context: { pageParam: TPageParam }) => Promise<TData>;
  initialPageParam: TPageParam;
  getNextPageParam: (lastPage: TData, allPages: TData[], lastPageParam: TPageParam) => TPageParam | undefined;

  // Optional
  getPreviousPageParam?: (firstPage: TData, allPages: TData[], firstPageParam: TPageParam) => TPageParam | undefined;
  maxPages?: number;                   // Limit stored pages

  // ...plus all standard query options
}
```

### Infinite Query Return Values

```typescript
interface UseInfiniteQueryResult<TData, TError> {
  data: {
    pages: TData[];                    // Array of page data
    pageParams: TPageParam[];          // Array of page params
  };

  // Pagination
  fetchNextPage: () => Promise<...>;
  fetchPreviousPage: () => Promise<...>;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  isFetchingNextPage: boolean;
  isFetchingPreviousPage: boolean;

  // ...plus standard query result properties
}
```

### Bidirectional Infinite Query

```typescript
const {
  data,
  fetchNextPage,
  fetchPreviousPage,
  hasNextPage,
  hasPreviousPage,
} = useInfiniteQuery({
  queryKey: ['messages'],
  queryFn: ({ pageParam }) => fetchMessages(pageParam),
  initialPageParam: { cursor: null, direction: 'forward' },
  getNextPageParam: (lastPage) =>
    lastPage.hasMore ? { cursor: lastPage.endCursor, direction: 'forward' } : undefined,
  getPreviousPageParam: (firstPage) =>
    firstPage.hasPrevious ? { cursor: firstPage.startCursor, direction: 'backward' } : undefined,
});
```

---

## Optimistic Updates

Update UI immediately before server confirmation.

### Simple UI-Based Optimistic Update

```typescript
function AddTodo() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: createTodo,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  return (
    <>
      <TodoList />
      {/* Show optimistic item while pending */}
      {mutation.isPending && (
        <div style={{ opacity: 0.5 }}>{mutation.variables.title}</div>
      )}
    </>
  );
}
```

### Cache-Based Optimistic Update

```typescript
const mutation = useMutation({
  mutationFn: updateTodo,
  onMutate: async (newTodo) => {
    // Cancel outgoing refetches
    await queryClient.cancelQueries({ queryKey: ['todos', newTodo.id] });

    // Snapshot previous value
    const previousTodo = queryClient.getQueryData<Todo>(['todos', newTodo.id]);

    // Optimistically update cache
    queryClient.setQueryData<Todo>(['todos', newTodo.id], newTodo);

    // Return context for rollback
    return { previousTodo };
  },
  onError: (err, newTodo, context) => {
    // Rollback on error
    if (context?.previousTodo) {
      queryClient.setQueryData(['todos', newTodo.id], context.previousTodo);
    }
  },
  onSettled: (data, error, variables) => {
    // Always refetch after error or success
    queryClient.invalidateQueries({ queryKey: ['todos', variables.id] });
  },
});
```

### Optimistic Update for Lists

```typescript
const mutation = useMutation({
  mutationFn: addTodo,
  onMutate: async (newTodo) => {
    await queryClient.cancelQueries({ queryKey: ['todos'] });

    const previousTodos = queryClient.getQueryData<Todo[]>(['todos']);

    queryClient.setQueryData<Todo[]>(['todos'], (old) => [
      ...(old ?? []),
      { ...newTodo, id: Date.now() },  // Temporary ID
    ]);

    return { previousTodos };
  },
  onError: (err, newTodo, context) => {
    queryClient.setQueryData(['todos'], context?.previousTodos);
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: ['todos'] });
  },
});
```

---

## Suspense

React Suspense integration for data fetching.

### useSuspenseQuery

```typescript
import { useSuspenseQuery } from '@tanstack/react-query';
import { Suspense } from 'react';

function TodoList() {
  // data is guaranteed to be defined (no loading state needed)
  const { data } = useSuspenseQuery({
    queryKey: ['todos'],
    queryFn: fetchTodos,
  });

  return (
    <ul>
      {data.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  );
}

function App() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <TodoList />
    </Suspense>
  );
}
```

### Error Boundaries with Suspense

```typescript
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';

function App() {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <div>
              <p>Error: {error.message}</p>
              <button onClick={resetErrorBoundary}>Retry</button>
            </div>
          )}
        >
          <Suspense fallback={<div>Loading...</div>}>
            <TodoList />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
```

### Suspense Hooks

```typescript
// Standard suspense query
useSuspenseQuery(options);

// Infinite suspense query
useSuspenseInfiniteQuery(options);

// Multiple suspense queries
useSuspenseQueries({
  queries: [
    { queryKey: ['todos'], queryFn: fetchTodos },
    { queryKey: ['users'], queryFn: fetchUsers },
  ],
});
```

---

## Server-Side Rendering

### Next.js Pages Router

```tsx
// pages/_app.tsx
import { QueryClient, QueryClientProvider, HydrationBoundary } from '@tanstack/react-query';
import { useState } from 'react';

export default function App({ Component, pageProps }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <HydrationBoundary state={pageProps.dehydratedState}>
        <Component {...pageProps} />
      </HydrationBoundary>
    </QueryClientProvider>
  );
}

// pages/todos.tsx
import { dehydrate, QueryClient } from '@tanstack/react-query';

export async function getServerSideProps() {
  const queryClient = new QueryClient();

  await queryClient.prefetchQuery({
    queryKey: ['todos'],
    queryFn: fetchTodos,
  });

  return {
    props: {
      dehydratedState: dehydrate(queryClient),
    },
  };
}
```

### Next.js App Router

```tsx
// app/providers.tsx
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

// app/layout.tsx
import Providers from './providers';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### Prefetching

```typescript
// In server component or loader
const queryClient = new QueryClient();

await queryClient.prefetchQuery({
  queryKey: ['todos'],
  queryFn: fetchTodos,
});

// For dependent queries
const user = await queryClient.fetchQuery({
  queryKey: ['user'],
  queryFn: fetchUser,
});

if (user) {
  await queryClient.prefetchQuery({
    queryKey: ['posts', user.id],
    queryFn: () => fetchPosts(user.id),
  });
}

const dehydratedState = dehydrate(queryClient);
```

---

## TypeScript Integration

### Type Inference

```typescript
// Automatic inference from queryFn
const { data } = useQuery({
  queryKey: ['todos'],
  queryFn: async (): Promise<Todo[]> => {
    const res = await fetch('/api/todos');
    return res.json();
  },
});
// data is Todo[] | undefined
```

### queryOptions Helper

Extract and share query configurations with preserved types:

```typescript
import { queryOptions } from '@tanstack/react-query';

function todoQueryOptions(id: number) {
  return queryOptions({
    queryKey: ['todo', id],
    queryFn: () => fetchTodo(id),
    staleTime: 5000,
  });
}

// Usage - types are preserved
useQuery(todoQueryOptions(5));
queryClient.prefetchQuery(todoQueryOptions(5));
queryClient.getQueryData(todoQueryOptions(5).queryKey);  // Todo | undefined
```

### mutationOptions Helper

```typescript
import { mutationOptions } from '@tanstack/react-query';

function todoMutationOptions() {
  return mutationOptions({
    mutationFn: (todo: CreateTodoInput) => createTodo(todo),
    onSuccess: (data) => {
      // data is typed as Todo
    },
  });
}

// Usage
const mutation = useMutation(todoMutationOptions());
```

### Global Type Registration

```typescript
// types/react-query.d.ts
import '@tanstack/react-query';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: Error;               // Default error type
    queryMeta: {
      // Custom meta fields
      requiresAuth?: boolean;
    };
    mutationMeta: {
      // Custom mutation meta
    };
  }
}
```

### Type-Safe Query Keys

```typescript
// Register query key type
declare module '@tanstack/react-query' {
  interface Register {
    queryKey: readonly ['todos'] | readonly ['todo', number];
  }
}

// Now this will type-check
useQuery({ queryKey: ['todos'], ... });      // OK
useQuery({ queryKey: ['todo', 5], ... });    // OK
useQuery({ queryKey: ['invalid'], ... });    // Error!
```

### Error Type Narrowing

```typescript
const { data, error, isError } = useQuery({
  queryKey: ['todos'],
  queryFn: fetchTodos,
});

if (isError) {
  // error is typed as Error (or your registered type)
  console.error(error.message);
}
```

---

## Best Practices

### Query Function Patterns

```typescript
// Typed fetch wrapper
async function fetchApi<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return response.json();
}

// Usage
const { data } = useQuery({
  queryKey: ['todos'],
  queryFn: () => fetchApi<Todo[]>('/api/todos'),
});
```

### Error Handling

```typescript
const { data, error, isError, refetch } = useQuery({
  queryKey: ['todos'],
  queryFn: fetchTodos,
  retry: (failureCount, error) => {
    // Don't retry on 4xx errors
    if (error instanceof HttpError && error.status < 500) {
      return false;
    }
    return failureCount < 3;
  },
});

if (isError) {
  return (
    <div>
      <p>Error: {error.message}</p>
      <button onClick={() => refetch()}>Retry</button>
    </div>
  );
}
```

### Parallel Queries

```typescript
import { useQueries } from '@tanstack/react-query';

function Dashboard({ userIds }: { userIds: number[] }) {
  const queries = useQueries({
    queries: userIds.map((id) => ({
      queryKey: ['user', id],
      queryFn: () => fetchUser(id),
    })),
  });

  const isLoading = queries.some((q) => q.isPending);
  const data = queries.map((q) => q.data);
}
```

### Custom Hooks

```typescript
function useTodos(filters?: TodoFilters) {
  return useQuery({
    queryKey: ['todos', filters],
    queryFn: () => fetchTodos(filters),
    staleTime: 1000 * 60 * 5,
  });
}

function useTodo(id: number) {
  return useQuery({
    queryKey: ['todo', id],
    queryFn: () => fetchTodo(id),
    enabled: id > 0,
  });
}

function useCreateTodo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTodo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });
}
```

### Prefetching on Hover

```typescript
function TodoLink({ id }: { id: number }) {
  const queryClient = useQueryClient();

  const prefetch = () => {
    queryClient.prefetchQuery({
      queryKey: ['todo', id],
      queryFn: () => fetchTodo(id),
      staleTime: 1000 * 60,
    });
  };

  return (
    <Link
      to={`/todos/${id}`}
      onMouseEnter={prefetch}
      onFocus={prefetch}
    >
      Todo {id}
    </Link>
  );
}
```

---

## Resources

- [TanStack Query Documentation](https://tanstack.com/query/latest)
- [TanStack Query GitHub](https://github.com/TanStack/query)
- [TypeScript Guide](https://tanstack.com/query/v5/docs/framework/react/typescript)
- [Migration to v5](https://tanstack.com/query/v5/docs/framework/react/guides/migrating-to-v5)
