# Task 008: cdata User Operations

## Overview
Implement user profile and preferences operations in cdata using PostgreSQL for relational data storage.

## Dependencies
- Task 001: Shared utilities
- Task 002: RPC proxy

## Acceptance Criteria
- [ ] Get user profile
- [ ] Update user preferences
- [ ] Auto-create user on first access
- [ ] PostgreSQL storage
- [ ] Proper authorization checks

## Files to Modify/Create

### New Files
- `apps/cdata/src/handlers/users.ts` - User handlers
- `apps/cdata/src/handlers/users.test.ts` - Handler tests
- `apps/cdata/src/db/postgres.ts` - PostgreSQL helper

### Modified Files
- `apps/cdata/src/index.ts` - Register user handlers

## Implementation Details

### User Schema (PostgreSQL)
```sql
CREATE TABLE users (
  id VARCHAR(255) PRIMARY KEY,  -- Keycloak user ID
  email VARCHAR(255) NOT NULL,
  preferences JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### Preferences Structure
```typescript
interface UserPreferences {
  defaultMcpServers: string[];
  theme: 'light' | 'dark';
}

interface User {
  id: string;
  email: string;
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}
```

### Functions
```typescript
// data.user.get
async function getUser(
  params: { id?: string },  // Defaults to context.userId
  context: UserContext
): Promise<User>;

// data.user.update
async function updateUser(
  params: {
    id?: string;  // Defaults to context.userId
    preferences?: Partial<UserPreferences>;
  },
  context: UserContext
): Promise<User>;
```

### Auto-Creation
- If user not found in DB, create from Keycloak context
- Extract email from JWT claims
- Initialize with default preferences

### Authorization
- Users can only access/update their own profile
- Admin can access/update any user
- Return 403 for unauthorized access

## Unit Tests
- [ ] Get user returns correct profile
- [ ] Get user auto-creates if not exists
- [ ] Update user modifies preferences
- [ ] Update user preserves unmodified fields
- [ ] User cannot access other user's profile
- [ ] Admin can access any user profile

**Coverage Target: 80%**

## E2E Tests
- [ ] New user profile created on first login
- [ ] User can update preferences
- [ ] Preferences persist across sessions

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/cdata
```

## On Completion
Update `docs/progress.md`:
- Mark task 008 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
