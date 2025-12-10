# Task 003: cserv JWT Authentication

## Overview
Implement JWT token validation in cserv using Keycloak's JWKS endpoint for verifying incoming connections and RPC calls.

## Dependencies
- Task 001: Shared utilities (for errors)
- Task 002: RPC proxy (to attach auth to requests)

## Acceptance Criteria
- [ ] JWT tokens validated against Keycloak JWKS endpoint
- [ ] Invalid tokens rejected with 401 error
- [ ] Expired tokens rejected with 401 error
- [ ] User context extracted from valid tokens
- [ ] Token validation cached for performance
- [ ] Anonymous connections allowed with restricted context

## Files to Modify/Create

### New Files
- `apps/cserv/src/auth/jwt.ts` - JWT validation logic
- `apps/cserv/src/auth/jwt.test.ts` - JWT tests
- `apps/cserv/src/auth/types.ts` - Auth types

### Modified Files
- `apps/cserv/src/index.ts` - Add auth middleware
- `apps/cserv/package.json` - Add jose or jsonwebtoken deps

## Implementation Details

### JWT Validation
```typescript
interface JWTConfig {
  jwksUri: string;        // Keycloak JWKS endpoint
  issuer: string;         // Expected issuer
  audience?: string;      // Expected audience
  cacheTTL: number;       // JWKS cache duration
}

async function validateToken(token: string): Promise<UserContext>;
function extractUserContext(payload: JWTPayload): UserContext;
```

### User Context
```typescript
interface UserContext {
  userId: string;
  email?: string;
  roles: string[];        // ['admin', 'user']
  permissions: string[];  // Custom permissions
  anonymous: boolean;
}
```

### Connection Flow
```
1. Client connects with JWT in auth header
2. cserv validates JWT against Keycloak JWKS
3. If valid, extract user context and attach to socket
4. If invalid, reject connection or mark as anonymous
5. All RPC calls include user context
```

### Keycloak Integration
- JWKS endpoint: `{keycloak}/realms/{realm}/protocol/openid-connect/certs`
- Issuer: `{keycloak}/realms/{realm}`
- Cache JWKS keys to avoid repeated fetches

## Unit Tests
- [ ] Valid JWT returns correct user context
- [ ] Expired JWT throws AuthenticationError
- [ ] Invalid signature throws AuthenticationError
- [ ] Missing token creates anonymous context
- [ ] Roles extracted correctly from token claims
- [ ] JWKS cache works correctly

**Coverage Target: 80%**

## E2E Tests
- [ ] Authenticated user can connect to cserv
- [ ] Invalid token is rejected
- [ ] Anonymous user has restricted access

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cserv
```

## On Completion
Update `docs/progress.md`:
- Mark task 003 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
