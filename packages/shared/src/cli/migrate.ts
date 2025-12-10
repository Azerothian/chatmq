#!/usr/bin/env node
import { Pool } from "pg";

import { migrate, rollback, getMigrationStatus } from "../db/migrate.js";

const command = process.argv[2] || "up";
const env = process.env.NODE_ENV || "development";

// Get PostgreSQL connection string from environment
const postgresUri =
  process.env.POSTGRES_URI || "postgresql://localhost:5432/chatmq";

/* eslint-disable no-console */
async function main() {
  const pool = new Pool({ connectionString: postgresUri });

  try {
    console.log(`Running migrations in ${env} environment`);
    console.log(`Database: ${postgresUri.replace(/:[^:@]+@/, ':****@')}`);
    console.log("");

    switch (command) {
      case "up":
      case "migrate": {
        console.log("Running pending migrations...");
        const applied = await migrate(pool);
        if (applied.length === 0) {
          console.log("No pending migrations");
        } else {
          console.log(`Applied ${applied.length} migration(s):`);
          applied.forEach((name) => console.log(`  - ${name}`));
        }
        break;
      }

      case "down":
      case "rollback": {
        console.log("Rolling back last migration...");
        const rolledBack = await rollback(pool);
        if (rolledBack) {
          console.log(`Rolled back: ${rolledBack}`);
        } else {
          console.log("No migrations to roll back");
        }
        break;
      }

      case "status": {
        console.log("Migration status:");
        const status = await getMigrationStatus(pool);
        if (status.length === 0) {
          console.log("  No migrations found");
        } else {
          status.forEach((migration) => {
            const applied = migration.appliedAt
              ? `Applied: ${migration.appliedAt.toISOString()}`
              : "Pending";
            console.log(`  [${applied}] ${migration.name}`);
          });
        }
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        console.log("Usage: migrate [up|down|status]");
        process.exit(1);
    }
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}
/* eslint-enable no-console */

main();
