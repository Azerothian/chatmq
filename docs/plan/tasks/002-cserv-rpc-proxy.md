# Task 002: cserv RPC Proxy Implementation

## Overview
Implement the RPC proxy in cserv that forwards requests from clients to registered function handlers on target clients.

## Dependencies
- Task 001: Shared utilities (for logging and errors)

## Acceptance Criteria
- [ ] RPC calls are forwarded to the correct target client
- [ ] Responses are returned to the calling client
- [ ] Errors from target clients are propagated correctly
- [ ] Offline client functions return "service unavailable"
- [ ] Request/response logging with correlation IDs

## Files to Modify/Create

### New Files
- `apps/cserv/src/rpc/proxy.ts` - RPC proxy logic
- `apps/cserv/src/rpc/proxy.test.ts` - Proxy tests

### Modified Files
- `apps/cserv/src/index.ts` - Integrate proxy into RPC handler
- `packages/shared/src/types/index.ts` - Add RPC types if needed

## Implementation Details

### RPC Proxy Flow
```
1. Client A calls rpc(method, params, context)
2. cserv looks up method in functionRegistry
3. cserv finds target client (Client B) that registered the method
4. cserv checks Client B is online
5. cserv forwards request to Client B with user context
6. Client B processes and returns response
7. cserv returns response to Client A
```

### Types
```typescript
interface RPCRequest {
  method: string;
  params: unknown;
  context: UserContext;
  correlationId: string;
}

interface RPCResponse {
  success: boolean;
  data?: unknown;
  error?: {
    code: string;
    message: string;
  };
}
```

### Socket Communication
- Use `socket.invoke()` for request/response
- Target client must listen on procedure matching function name
- Timeout handling for unresponsive clients

## Unit Tests
- [ ] Proxy forwards request to correct client
- [ ] Proxy returns response from target client
- [ ] Proxy returns error when function not found
- [ ] Proxy returns error when target client offline
- [ ] Proxy includes correlation ID in logs
- [ ] Proxy handles timeout correctly

**Coverage Target: 80%**

## E2E Tests
- [ ] Client A can call function on Client B via cserv
- [ ] Multiple clients can register same-tagged functions
- [ ] Offline client functions are not callable

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cserv
```

## On Completion
Update `docs/progress.md`:
- Mark task 002 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
