import type { PoolClient } from "pg";

/**
 * Create users table with email index
 */
export async function up(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(255) PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      preferences JSONB DEFAULT '{"defaultMcpServers": [], "theme": "light"}',
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
  `);
}

/**
 * Drop users table
 */
export async function down(client: PoolClient): Promise<void> {
  await client.query("DROP TABLE IF EXISTS users");
}
