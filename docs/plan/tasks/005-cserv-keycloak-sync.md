# Task 005: cserv Keycloak Sync

## Overview
Implement synchronization of permission definitions from cserv to Keycloak, ensuring custom permissions registered by clients are available in Keycloak's role system.

## Dependencies
- Task 003: JWT auth (for Keycloak configuration)
- Task 004: RBAC (for permission definitions)

## Acceptance Criteria
- [ ] Client-registered permissions synced to Keycloak
- [ ] Permissions created as client scopes/attributes
- [ ] Sync happens on client registration
- [ ] Removed permissions cleaned up
- [ ] Keycloak admin API authentication working

## Files to Modify/Create

### New Files
- `apps/cserv/src/auth/keycloak-sync.ts` - Keycloak sync logic
- `apps/cserv/src/auth/keycloak-sync.test.ts` - Sync tests
- `apps/cserv/src/auth/keycloak-client.ts` - Keycloak admin API client

### Modified Files
- `apps/cserv/src/index.ts` - Trigger sync on client registration
- `apps/cserv/package.json` - Add Keycloak admin client dep

## Implementation Details

### Keycloak Admin API
```typescript
interface KeycloakConfig {
  baseUrl: string;        // Keycloak server URL
  realm: string;          // Target realm
  clientId: string;       // Admin client ID
  clientSecret: string;   // Admin client secret
}

class KeycloakAdminClient {
  async getClientScopes(): Promise<ClientScope[]>;
  async createClientScope(scope: ClientScope): Promise<void>;
  async deleteClientScope(scopeId: string): Promise<void>;
  async addScopeToClient(clientId: string, scopeId: string): Promise<void>;
}
```

### Sync Flow
```
1. Client registers functions with permissions
2. cserv collects all unique permissions across registered functions
3. cserv compares with existing Keycloak scopes
4. Create new scopes for new permissions
5. Optionally remove scopes for permissions no longer used
```

### Permission to Scope Mapping
- Permission `mcp.github.read` → Scope `chatmq:mcp:github:read`
- Scopes assigned to default client for token inclusion

### Configuration
```typescript
interface SyncConfig {
  enabled: boolean;           // Enable/disable sync
  syncOnRegistration: boolean;// Sync when client registers
  cleanupOrphaned: boolean;   // Remove unused scopes
  scopePrefix: string;        // Prefix for ChatMQ scopes
}
```

## Unit Tests
- [ ] Sync creates new scopes for new permissions
- [ ] Sync skips existing scopes
- [ ] Cleanup removes orphaned scopes
- [ ] Sync handles Keycloak API errors gracefully
- [ ] Scope names formatted correctly

**Coverage Target: 80%**

## E2E Tests
- [ ] Client registration triggers Keycloak sync
- [ ] New permission appears in Keycloak
- [ ] User tokens include new permissions after refresh

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cserv
```

## On Completion
Update `docs/progress.md`:
- Mark task 005 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
