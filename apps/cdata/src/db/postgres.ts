import type { Pool } from "pg";

export async function setupPostgresTables(pool: Pool): Promise<void> {
  // Create users table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(255) PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      preferences JSONB DEFAULT '{"defaultMcpServers": [], "theme": "light"}',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // Create index on email
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
  `);

  console.warn("[postgres] Tables and indexes created");
}

export async function getPostgresPool(pool: Pool): Promise<Pool> {
  await setupPostgresTables(pool);
  return pool;
}
