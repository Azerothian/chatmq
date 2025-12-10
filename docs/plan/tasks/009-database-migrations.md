# Task 009: Database Migrations Setup

## Overview
Set up database migration system for PostgreSQL schemas and MongoDB indexes to ensure consistent database state across environments.

## Dependencies
- Task 006: Conversations (MongoDB schema)
- Task 007: Messages (MongoDB schema)
- Task 008: Users (PostgreSQL schema)

## Acceptance Criteria
- [ ] PostgreSQL migrations with version tracking
- [ ] MongoDB index creation scripts
- [ ] Migration CLI commands
- [ ] Rollback support for PostgreSQL
- [ ] Idempotent MongoDB index creation

## Files to Modify/Create

### New Files
- `packages/shared/src/db/migrations/` - Migration files
- `packages/shared/src/db/migrate.ts` - Migration runner
- `scripts/migrate.sh` - Migration CLI script
- `apps/cdata/src/db/indexes.ts` - MongoDB index definitions

### Modified Files
- `package.json` - Add migration scripts
- `apps/cdata/package.json` - Add migration deps

## Implementation Details

### PostgreSQL Migrations
```typescript
// packages/shared/src/db/migrations/001_create_users.ts
export const up = async (client: PoolClient) => {
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(255) PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      preferences JSONB DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  `);
};

export const down = async (client: PoolClient) => {
  await client.query('DROP TABLE IF EXISTS users');
};
```

### Migration Tracking
```sql
CREATE TABLE IF NOT EXISTS migrations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP DEFAULT NOW()
);
```

### MongoDB Indexes
```typescript
// apps/cdata/src/db/indexes.ts
export const indexes = {
  conversations: [
    { key: { userId: 1, status: 1 }, name: 'idx_user_status' },
    { key: { updatedAt: -1 }, name: 'idx_updated' },
  ],
  messages: [
    { key: { conversationId: 1, timestamp: 1 }, name: 'idx_conv_time' },
  ],
};

export async function ensureIndexes(db: Db): Promise<void>;
```

### CLI Commands
```bash
# Run all pending migrations
pnpm migrate

# Run migrations for specific environment
pnpm migrate --env production

# Rollback last migration (PostgreSQL only)
pnpm migrate:rollback

# Check migration status
pnpm migrate:status
```

### Scripts
```bash
#!/bin/bash
# scripts/migrate.sh
set -e
pnpm --filter @chatmq/shared run migrate "$@"
```

## Unit Tests
- [ ] Migration runner applies pending migrations
- [ ] Migration runner tracks applied migrations
- [ ] Rollback reverts last migration
- [ ] MongoDB indexes created correctly
- [ ] Idempotent: running twice has no effect

**Coverage Target: 80%**

## E2E Tests
N/A - Manual verification recommended

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm migrate:status  # Verify migrations are tracked
```

## On Completion
Update `docs/progress.md`:
- Mark task 009 as `[x]`
- Mark Unit Tests as `[x]`
- Add regression test row
- Update summary counts
