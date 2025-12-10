import { readdir } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

import type { Pool, PoolClient } from "pg";

export interface Migration {
  name: string;
  up: (client: PoolClient) => Promise<void>;
  down: (client: PoolClient) => Promise<void>;
}

export interface MigrationStatus {
  name: string;
  appliedAt: Date | null;
}

/**
 * Ensure migrations tracking table exists
 */
async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

/**
 * Get list of applied migrations
 */
async function getAppliedMigrations(client: PoolClient): Promise<string[]> {
  await ensureMigrationsTable(client);
  const result = await client.query<{ name: string }>(
    "SELECT name FROM migrations ORDER BY applied_at ASC"
  );
  return result.rows.map((row) => row.name);
}

/**
 * Record a migration as applied
 */
async function recordMigration(
  client: PoolClient,
  name: string
): Promise<void> {
  await client.query(
    "INSERT INTO migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
    [name]
  );
}

/**
 * Remove a migration record
 */
async function removeMigration(
  client: PoolClient,
  name: string
): Promise<void> {
  await client.query("DELETE FROM migrations WHERE name = $1", [name]);
}

/**
 * Load migration files from the migrations directory
 */
async function loadMigrations(): Promise<Migration[]> {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);
  const migrationsDir = join(__dirname, "migrations");

  try {
    const files = await readdir(migrationsDir);
    const migrationFiles = files
      .filter((f) => f.endsWith(".js") || f.endsWith(".ts"))
      .sort();

    const migrations: Migration[] = [];
    for (const file of migrationFiles) {
      const name = file.replace(/\.(js|ts)$/, "");
      const modulePath = join(migrationsDir, file);
      const module = await import(modulePath);

      if (typeof module.up !== "function" || typeof module.down !== "function") {
        throw new Error(
          `Migration ${name} must export 'up' and 'down' functions`
        );
      }

      migrations.push({
        name,
        up: module.up,
        down: module.down,
      });
    }

    return migrations;
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "ENOENT") {
      // Migrations directory doesn't exist yet
      return [];
    }
    throw error;
  }
}

/**
 * Run all pending migrations
 */
export async function migrate(pool: Pool): Promise<string[]> {
  const migrations = await loadMigrations();
  const client = await pool.connect();
  const applied: string[] = [];

  try {
    await ensureMigrationsTable(client);
    const appliedMigrations = await getAppliedMigrations(client);

    for (const migration of migrations) {
      if (!appliedMigrations.includes(migration.name)) {
        // eslint-disable-next-line no-console
        console.log(`Running migration: ${migration.name}`);
        await client.query("BEGIN");
        try {
          await migration.up(client);
          await recordMigration(client, migration.name);
          await client.query("COMMIT");
          applied.push(migration.name);
          // eslint-disable-next-line no-console
          console.log(`Completed migration: ${migration.name}`);
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      }
    }
  } finally {
    client.release();
  }

  return applied;
}

/**
 * Rollback the last applied migration
 */
export async function rollback(pool: Pool): Promise<string | null> {
  const migrations = await loadMigrations();
  const client = await pool.connect();
  let rolledBack: string | null = null;

  try {
    await ensureMigrationsTable(client);
    const appliedMigrations = await getAppliedMigrations(client);

    if (appliedMigrations.length === 0) {
      // eslint-disable-next-line no-console
      console.log("No migrations to rollback");
      return null;
    }

    const lastApplied = appliedMigrations[appliedMigrations.length - 1];
    const migration = migrations.find((m) => m.name === lastApplied);

    if (!migration) {
      throw new Error(
        `Migration file not found for applied migration: ${lastApplied}`
      );
    }

    // eslint-disable-next-line no-console
    console.log(`Rolling back migration: ${migration.name}`);
    await client.query("BEGIN");
    try {
      await migration.down(client);
      await removeMigration(client, migration.name);
      await client.query("COMMIT");
      rolledBack = migration.name;
      // eslint-disable-next-line no-console
      console.log(`Rolled back migration: ${migration.name}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    client.release();
  }

  return rolledBack;
}

/**
 * Get migration status (all migrations and their applied state)
 */
export async function getMigrationStatus(
  pool: Pool
): Promise<MigrationStatus[]> {
  const migrations = await loadMigrations();
  const client = await pool.connect();

  try {
    await ensureMigrationsTable(client);
    const result = await client.query<{ name: string; applied_at: Date }>(
      "SELECT name, applied_at FROM migrations ORDER BY applied_at ASC"
    );

    const appliedMap = new Map(
      result.rows.map((row) => [row.name, row.applied_at])
    );

    return migrations.map((migration) => ({
      name: migration.name,
      appliedAt: appliedMap.get(migration.name) || null,
    }));
  } finally {
    client.release();
  }
}
