# Task 004: cserv RBAC Validation

## Overview
Implement Role-Based Access Control in cserv to validate user permissions before routing RPC calls to target functions.

## Dependencies
- Task 001: Shared utilities (for errors)
- Task 002: RPC proxy (to integrate RBAC checks)
- Task 003: JWT auth (for user context)

## Acceptance Criteria
- [ ] Functions can specify required permissions
- [ ] User roles checked against function requirements
- [ ] 403 Forbidden returned for unauthorized calls
- [ ] Admin role bypasses all permission checks
- [ ] User context forwarded to destination for additional checks

## Files to Modify/Create

### New Files
- `apps/cserv/src/auth/rbac.ts` - RBAC validation logic
- `apps/cserv/src/auth/rbac.test.ts` - RBAC tests

### Modified Files
- `apps/cserv/src/rpc/proxy.ts` - Add RBAC check before forwarding
- `packages/shared/src/types/index.ts` - Add permission types

## Implementation Details

### Permission Model
```typescript
interface FunctionRegistration {
  name: string;
  tags: string[];
  permissions?: string[];  // Required permissions
  requireAuth?: boolean;   // Default: true
}

interface RBACConfig {
  adminRole: string;       // Role that bypasses checks
  defaultPermissions: string[];  // Permissions for authenticated users
}
```

### RBAC Check Flow
```
1. RPC request received with user context
2. Look up function registration
3. Get required permissions for function
4. Check if user has required permissions:
   - Admin role → always allowed
   - Has all required permissions → allowed
   - Missing any permission → 403 Forbidden
5. Forward request with user context to destination
```

### Standard Roles
- `admin` - Full access to all functions
- `user` - Standard functions, own data only

### Permission Categories
- `authenticated` - Any logged-in user
- `admin` - Admin role only
- `data.read` - Read data operations
- `data.write` - Write data operations
- `llm.execute` - Execute LLM requests
- `mcp.execute` - Execute MCP tools

## Unit Tests
- [ ] Admin role bypasses all checks
- [ ] User with correct permissions is allowed
- [ ] User missing permissions gets 403
- [ ] Anonymous user blocked from auth-required functions
- [ ] Function without permissions allows any authenticated user
- [ ] Multiple required permissions all checked

**Coverage Target: 80%**

## E2E Tests
- [ ] Admin can call any function
- [ ] User can call permitted functions
- [ ] User blocked from admin-only functions
- [ ] Anonymous user blocked from authenticated functions

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cserv
```

## On Completion
Update `docs/progress.md`:
- Mark task 004 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
