# Task 016: cwebchat Socket.io Client

## Overview
Implement Socket.io client in cwebchat for real-time communication with cserv.

## Dependencies
- Task 015: Auth (for token in socket connection)
- Task 002: RPC proxy (server-side)

## Acceptance Criteria
- [ ] Socket.io connection to cserv
- [ ] JWT token included in connection
- [ ] Automatic reconnection
- [ ] TanStack Query integration
- [ ] Connection status indicator

## Files to Modify/Create

### New Files
- `apps/cwebchat/src/lib/socket.ts` - Socket.io client
- `apps/cwebchat/src/lib/socket-query.ts` - TanStack Query integration
- `apps/cwebchat/src/hooks/useSocket.ts` - Socket hook
- `apps/cwebchat/src/components/ConnectionStatus.tsx`

### Modified Files
- `apps/cwebchat/src/app/providers.tsx` - Add socket provider

## Implementation Details

### Socket Client
```typescript
// apps/cwebchat/src/lib/socket.ts
import { io, Socket } from 'socket.io-client';

interface SocketConfig {
  url: string;
  getToken: () => Promise<string | null>;
}

export function createSocket(config: SocketConfig): Socket {
  const socket = io(config.url, {
    autoConnect: false,
    auth: async (cb) => {
      const token = await config.getToken();
      cb({ token });
    },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  return socket;
}
```

### Socket Context
```typescript
// apps/cwebchat/src/lib/socket-context.tsx
'use client';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  invoke: <T>(event: string, data?: unknown) => Promise<T>;
}

export const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (session?.accessToken) {
      const newSocket = createSocket({
        url: process.env.NEXT_PUBLIC_CSERV_URL!,
        getToken: async () => session.accessToken,
      });

      newSocket.on('connect', () => setIsConnected(true));
      newSocket.on('disconnect', () => setIsConnected(false));
      newSocket.connect();

      setSocket(newSocket);
      return () => { newSocket.disconnect(); };
    }
  }, [session?.accessToken]);

  const invoke = useCallback(async <T,>(event: string, data?: unknown): Promise<T> => {
    if (!socket) throw new Error('Socket not connected');
    return socket.emitWithAck(event, data);
  }, [socket]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, invoke }}>
      {children}
    </SocketContext.Provider>
  );
}
```

### TanStack Query Integration
```typescript
// apps/cwebchat/src/lib/socket-query.ts
import { useSocket } from '@/hooks/useSocket';

export function useSocketQuery<T>(
  queryKey: unknown[],
  event: string,
  params?: unknown
) {
  const { invoke, isConnected } = useSocket();

  return useQuery<T>({
    queryKey,
    queryFn: () => invoke<T>(event, params),
    enabled: isConnected,
  });
}

export function useSocketMutation<TData, TVariables>(
  event: string,
  options?: UseMutationOptions<TData, Error, TVariables>
) {
  const { invoke } = useSocket();

  return useMutation<TData, Error, TVariables>({
    mutationFn: (variables) => invoke<TData>(event, variables),
    ...options,
  });
}
```

### Connection Status Component
```typescript
// apps/cwebchat/src/components/ConnectionStatus.tsx
export function ConnectionStatus() {
  const { isConnected } = useSocket();

  return (
    <div className={`status ${isConnected ? 'connected' : 'disconnected'}`}>
      {isConnected ? 'Connected' : 'Disconnected'}
    </div>
  );
}
```

## Unit Tests
- [ ] Socket connects with token
- [ ] Socket reconnects on disconnect
- [ ] Invoke returns response
- [ ] Query hook fetches data
- [ ] Mutation hook sends data

**Coverage Target: 80%**

## E2E Tests
- [ ] Socket connects after login
- [ ] Connection status shows correctly
- [ ] Data fetched via socket

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cwebchat
```

## On Completion
Update `docs/progress.md`:
- Mark task 016 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
