import { mkdir, writeFile, rm } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

import { Pool } from "pg";
import { describe, it, expect, beforeEach, afterEach, beforeAll } from "vitest";

import { migrate, rollback, getMigrationStatus } from "./migrate.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Test database connection
const TEST_DB_URL =
  process.env.TEST_POSTGRES_URI ||
  "postgresql://localhost:5432/chatmq_test";

// Check if database is available
async function isDatabaseAvailable(): Promise<boolean> {
  const pool = new Pool({ connectionString: TEST_DB_URL });
  try {
    const client = await pool.connect();
    client.release();
    await pool.end();
    return true;
  } catch {
    await pool.end();
    return false;
  }
}

let dbAvailable = false;

beforeAll(async () => {
  dbAvailable = await isDatabaseAvailable();
});

describe.skipIf(!dbAvailable)("Database Migrations", () => {
  let pool: Pool;
  let testMigrationsDir: string;

  beforeEach(async () => {
    // Create a test connection pool
    pool = new Pool({ connectionString: TEST_DB_URL });

    // Clean up any existing test data
    const client = await pool.connect();
    try {
      await client.query("DROP TABLE IF EXISTS migrations CASCADE");
      await client.query("DROP TABLE IF EXISTS users CASCADE");
      await client.query("DROP TABLE IF EXISTS test_table_1 CASCADE");
      await client.query("DROP TABLE IF EXISTS test_table_2 CASCADE");
    } finally {
      client.release();
    }

    // Setup test migrations directory
    testMigrationsDir = join(__dirname, "migrations");
    try {
      await mkdir(testMigrationsDir, { recursive: true });
    } catch {
      // Directory might already exist
    }
  });

  afterEach(async () => {
    if (pool) {
      await pool.end();
    }
  });

  describe("migrate", () => {
    it("should create migrations table on first run", async () => {
      await migrate(pool);

      const client = await pool.connect();
      try {
        const result = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'migrations')"
        );
        expect(result.rows[0].exists).toBe(true);
      } finally {
        client.release();
      }
    });

    it("should run pending migrations", async () => {
      // Create a test migration file
      const migrationContent = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY, name VARCHAR(255))');
}

export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(
        join(testMigrationsDir, "001_test_migration.ts"),
        migrationContent
      );

      const applied = await migrate(pool);

      expect(applied).toHaveLength(1);
      expect(applied[0]).toBe("001_test_migration");

      // Verify table was created
      const client = await pool.connect();
      try {
        const result = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        expect(result.rows[0].exists).toBe(true);
      } finally {
        client.release();
      }
    });

    it("should not run already applied migrations", async () => {
      // Create and run first migration
      const migration1 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(
        join(testMigrationsDir, "001_first.ts"),
        migration1
      );

      const firstRun = await migrate(pool);
      expect(firstRun).toHaveLength(1);

      // Run migrations again - should not run any
      const secondRun = await migrate(pool);
      expect(secondRun).toHaveLength(0);
    });

    it("should run multiple migrations in order", async () => {
      const migration1 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;

      const migration2 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_2 (id SERIAL PRIMARY KEY, table1_id INTEGER REFERENCES test_table_1(id))');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_2');
}
`;

      await writeFile(join(testMigrationsDir, "001_first.ts"), migration1);
      await writeFile(join(testMigrationsDir, "002_second.ts"), migration2);

      const applied = await migrate(pool);

      expect(applied).toHaveLength(2);
      expect(applied[0]).toBe("001_first");
      expect(applied[1]).toBe("002_second");

      // Verify both tables exist
      const client = await pool.connect();
      try {
        const result1 = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        const result2 = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_2')"
        );
        expect(result1.rows[0].exists).toBe(true);
        expect(result2.rows[0].exists).toBe(true);
      } finally {
        client.release();
      }
    });

    it("should rollback migration on error", async () => {
      const migration = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
  // This will fail and should rollback the entire migration
  await client.query('INVALID SQL SYNTAX HERE');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(
        join(testMigrationsDir, "001_failing.ts"),
        migration
      );

      await expect(migrate(pool)).rejects.toThrow();

      // Verify table was NOT created due to rollback
      const client = await pool.connect();
      try {
        const result = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        expect(result.rows[0].exists).toBe(false);

        // Verify migration was NOT recorded
        const migrationsResult = await client.query(
          "SELECT COUNT(*) FROM migrations WHERE name = '001_failing'"
        );
        expect(parseInt(migrationsResult.rows[0].count)).toBe(0);
      } finally {
        client.release();
      }
    });

    it("should be idempotent - running twice has no effect", async () => {
      const migration = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(join(testMigrationsDir, "001_test.ts"), migration);

      // Run migrations twice
      const firstRun = await migrate(pool);
      const secondRun = await migrate(pool);

      expect(firstRun).toHaveLength(1);
      expect(secondRun).toHaveLength(0);
    });
  });

  describe("rollback", () => {
    it("should rollback the last applied migration", async () => {
      // Create and apply a migration
      const migration = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(join(testMigrationsDir, "001_test.ts"), migration);
      await migrate(pool);

      // Verify table exists
      const client1 = await pool.connect();
      try {
        const result = await client1.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        expect(result.rows[0].exists).toBe(true);
      } finally {
        client1.release();
      }

      // Rollback the migration
      const rolledBack = await rollback(pool);
      expect(rolledBack).toBe("001_test");

      // Verify table no longer exists
      const client2 = await pool.connect();
      try {
        const result = await client2.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        expect(result.rows[0].exists).toBe(false);
      } finally {
        client2.release();
      }
    });

    it("should return null when no migrations to rollback", async () => {
      const result = await rollback(pool);
      expect(result).toBeNull();
    });

    it("should rollback only the last migration when multiple exist", async () => {
      const migration1 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;

      const migration2 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_2 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_2');
}
`;

      await writeFile(join(testMigrationsDir, "001_first.ts"), migration1);
      await writeFile(join(testMigrationsDir, "002_second.ts"), migration2);
      await migrate(pool);

      // Rollback last migration
      const rolledBack = await rollback(pool);
      expect(rolledBack).toBe("002_second");

      const client = await pool.connect();
      try {
        // First table should still exist
        const result1 = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_1')"
        );
        expect(result1.rows[0].exists).toBe(true);

        // Second table should be gone
        const result2 = await client.query(
          "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'test_table_2')"
        );
        expect(result2.rows[0].exists).toBe(false);
      } finally {
        client.release();
      }
    });
  });

  describe("getMigrationStatus", () => {
    it("should return empty array when no migrations exist", async () => {
      // Remove any existing migration files
      try {
        await rm(testMigrationsDir, { recursive: true, force: true });
        await mkdir(testMigrationsDir, { recursive: true });
      } catch {
        // Directory might not exist
      }

      const status = await getMigrationStatus(pool);
      expect(status).toEqual([]);
    });

    it("should show pending migrations", async () => {
      const migration = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(join(testMigrationsDir, "001_test.ts"), migration);

      const status = await getMigrationStatus(pool);

      expect(status).toHaveLength(1);
      expect(status[0].name).toBe("001_test");
      expect(status[0].appliedAt).toBeNull();
    });

    it("should show applied migrations with timestamp", async () => {
      const migration = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;
      await writeFile(join(testMigrationsDir, "001_test.ts"), migration);
      await migrate(pool);

      const status = await getMigrationStatus(pool);

      expect(status).toHaveLength(1);
      expect(status[0].name).toBe("001_test");
      expect(status[0].appliedAt).toBeInstanceOf(Date);
      expect(status[0].appliedAt).not.toBeNull();
    });

    it("should show mix of applied and pending migrations", async () => {
      const migration1 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_1 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_1');
}
`;

      const migration2 = `
export async function up(client) {
  await client.query('CREATE TABLE IF NOT EXISTS test_table_2 (id SERIAL PRIMARY KEY)');
}
export async function down(client) {
  await client.query('DROP TABLE IF EXISTS test_table_2');
}
`;

      await writeFile(join(testMigrationsDir, "001_first.ts"), migration1);
      await migrate(pool);

      // Add second migration after running first
      await writeFile(join(testMigrationsDir, "002_second.ts"), migration2);

      const status = await getMigrationStatus(pool);

      expect(status).toHaveLength(2);
      expect(status[0].name).toBe("001_first");
      expect(status[0].appliedAt).toBeInstanceOf(Date);
      expect(status[1].name).toBe("002_second");
      expect(status[1].appliedAt).toBeNull();
    });
  });
});
