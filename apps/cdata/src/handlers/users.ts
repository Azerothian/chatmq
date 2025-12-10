import type { User, UserContext } from "@chatmq/shared";
import { AuthorizationError, ValidationError } from "@chatmq/shared";
import type { Pool } from "pg";

interface GetUserParams {
  id?: string;
}

interface UpdateUserParams {
  id?: string;
  preferences?: Partial<User["preferences"]>;
}

function isAdmin(context: UserContext): boolean {
  return context.roles?.includes("admin") || false;
}

function checkAuthorization(targetUserId: string, context: UserContext): void {
  if (targetUserId !== context.userId && !isAdmin(context)) {
    throw new AuthorizationError("You can only access your own profile");
  }
}

async function ensureUserExists(
  userId: string,
  email: string | undefined,
  pool: Pool
): Promise<User> {
  // Check if user exists
  const checkResult = await pool.query("SELECT * FROM users WHERE id = $1", [userId]);

  if (checkResult.rows.length > 0) {
    const row = checkResult.rows[0];
    return {
      id: row.id,
      email: row.email,
      preferences: row.preferences,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // User doesn't exist, create them
  if (!email) {
    throw new ValidationError("Email is required to create a new user");
  }

  const insertResult = await pool.query(
    `INSERT INTO users (id, email, preferences, created_at, updated_at)
     VALUES ($1, $2, $3, NOW(), NOW())
     RETURNING *`,
    [userId, email, { defaultMcpServers: [], theme: "light" }]
  );

  const row = insertResult.rows[0];
  return {
    id: row.id,
    email: row.email,
    preferences: row.preferences,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getUser(
  params: GetUserParams,
  context: UserContext,
  pool: Pool
): Promise<User> {
  const targetUserId = params.id || context.userId;

  if (!targetUserId) {
    throw new ValidationError("User ID is required");
  }

  // Check authorization
  checkAuthorization(targetUserId, context);

  // Ensure user exists (auto-create if needed)
  return ensureUserExists(targetUserId, context.email, pool);
}

export async function updateUser(
  params: UpdateUserParams,
  context: UserContext,
  pool: Pool
): Promise<User> {
  const targetUserId = params.id || context.userId;

  if (!targetUserId) {
    throw new ValidationError("User ID is required");
  }

  // Check authorization
  checkAuthorization(targetUserId, context);

  // Ensure user exists first
  const user = await ensureUserExists(targetUserId, context.email, pool);

  // If no preferences to update, return current user
  if (!params.preferences) {
    return user;
  }

  // Merge preferences
  const newPreferences = {
    ...user.preferences,
    ...params.preferences,
  };

  // Update user
  const result = await pool.query(
    `UPDATE users
     SET preferences = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [newPreferences, targetUserId]
  );

  if (result.rows.length === 0) {
    throw new ValidationError("Failed to update user");
  }

  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    preferences: row.preferences,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
