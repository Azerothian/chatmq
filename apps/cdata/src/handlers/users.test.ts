import type { UserContext } from "@chatmq/shared";
import { AuthorizationError, ValidationError } from "@chatmq/shared";
import { Pool } from "pg";
import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { getUser, updateUser } from "./users.js";

describe("User Handlers", () => {
  let pool: Pool;
  let testContext: UserContext;

  beforeEach(async () => {
    // Create a test pool
    pool = new Pool({
      connectionString: process.env.POSTGRES_URI || "postgresql://chatmq:chatmq_dev@localhost:5432/chatmq",
    });

    // Create tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        preferences JSONB DEFAULT '{"defaultMcpServers": [], "theme": "light"}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Clear test data
    await pool.query("DELETE FROM users");

    // Setup test context
    testContext = {
      userId: "test-user-123",
      email: "test@example.com",
      roles: [],
    };
  });

  afterEach(async () => {
    // Clean up
    await pool.query("DELETE FROM users");
    await pool.end();
  });

  describe("getUser", () => {
    it("should auto-create user if not exists", async () => {
      const user = await getUser({}, testContext, pool);

      expect(user).toBeDefined();
      expect(user.id).toBe("test-user-123");
      expect(user.email).toBe("test@example.com");
      expect(user.preferences).toEqual({
        defaultMcpServers: [],
        theme: "light",
      });
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it("should return existing user profile", async () => {
      // Create user first
      await pool.query(
        "INSERT INTO users (id, email, preferences) VALUES ($1, $2, $3)",
        ["test-user-123", "test@example.com", { defaultMcpServers: ["server1"], theme: "dark" }]
      );

      const user = await getUser({}, testContext, pool);

      expect(user.id).toBe("test-user-123");
      expect(user.email).toBe("test@example.com");
      expect(user.preferences).toEqual({
        defaultMcpServers: ["server1"],
        theme: "dark",
      });
    });

    it("should allow user to get their own profile by ID", async () => {
      const user = await getUser({ id: "test-user-123" }, testContext, pool);

      expect(user.id).toBe("test-user-123");
      expect(user.email).toBe("test@example.com");
    });

    it("should throw error when user tries to access another user's profile", async () => {
      await expect(
        getUser({ id: "other-user-456" }, testContext, pool)
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow admin to access any user profile", async () => {
      // Create another user
      await pool.query(
        "INSERT INTO users (id, email) VALUES ($1, $2)",
        ["other-user-456", "other@example.com"]
      );

      const adminContext: UserContext = {
        userId: "admin-user",
        email: "admin@example.com",
        roles: ["admin"],
      };

      const user = await getUser({ id: "other-user-456" }, adminContext, pool);

      expect(user.id).toBe("other-user-456");
      expect(user.email).toBe("other@example.com");
    });

    it("should throw error when user ID is missing", async () => {
      const contextWithoutUserId: UserContext = {
        userId: "",
        roles: [],
      };

      await expect(
        getUser({}, contextWithoutUserId, pool)
      ).rejects.toThrow(ValidationError);
    });

    it("should throw error when creating user without email", async () => {
      const contextWithoutEmail: UserContext = {
        userId: "new-user",
        roles: [],
      };

      await expect(
        getUser({}, contextWithoutEmail, pool)
      ).rejects.toThrow(ValidationError);
    });
  });

  describe("updateUser", () => {
    it("should update user preferences", async () => {
      // Create user first
      await getUser({}, testContext, pool);

      const updatedUser = await updateUser(
        {
          preferences: {
            theme: "dark",
            defaultMcpServers: ["server1", "server2"],
          },
        },
        testContext,
        pool
      );

      expect(updatedUser.preferences).toEqual({
        theme: "dark",
        defaultMcpServers: ["server1", "server2"],
      });
    });

    it("should preserve unmodified fields", async () => {
      // Create user first
      await getUser({}, testContext, pool);

      // Update only theme
      const updatedUser = await updateUser(
        {
          preferences: {
            theme: "dark",
          },
        },
        testContext,
        pool
      );

      expect(updatedUser.preferences).toEqual({
        theme: "dark",
        defaultMcpServers: [], // Should be preserved
      });
    });

    it("should allow partial preference updates", async () => {
      // Create user with custom preferences
      await pool.query(
        "INSERT INTO users (id, email, preferences) VALUES ($1, $2, $3)",
        ["test-user-123", "test@example.com", { defaultMcpServers: ["server1"], theme: "dark" }]
      );

      // Update only defaultMcpServers
      const updatedUser = await updateUser(
        {
          preferences: {
            defaultMcpServers: ["server2", "server3"],
          },
        },
        testContext,
        pool
      );

      expect(updatedUser.preferences).toEqual({
        theme: "dark", // Should be preserved
        defaultMcpServers: ["server2", "server3"],
      });
    });

    it("should auto-create user if not exists during update", async () => {
      const user = await updateUser(
        {
          preferences: {
            theme: "dark",
          },
        },
        testContext,
        pool
      );

      expect(user.id).toBe("test-user-123");
      expect(user.email).toBe("test@example.com");
      expect(user.preferences.theme).toBe("dark");
    });

    it("should throw error when user tries to update another user's profile", async () => {
      await expect(
        updateUser({ id: "other-user-456", preferences: { theme: "dark" } }, testContext, pool)
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow admin to update any user profile", async () => {
      // Create another user
      await pool.query(
        "INSERT INTO users (id, email) VALUES ($1, $2)",
        ["other-user-456", "other@example.com"]
      );

      const adminContext: UserContext = {
        userId: "admin-user",
        email: "admin@example.com",
        roles: ["admin"],
      };

      const user = await updateUser(
        {
          id: "other-user-456",
          preferences: { theme: "dark" },
        },
        adminContext,
        pool
      );

      expect(user.id).toBe("other-user-456");
      expect(user.preferences.theme).toBe("dark");
    });

    it("should return current user if no preferences provided", async () => {
      // Create user first
      await getUser({}, testContext, pool);

      const user = await updateUser({}, testContext, pool);

      expect(user.id).toBe("test-user-123");
      expect(user.preferences).toEqual({
        defaultMcpServers: [],
        theme: "light",
      });
    });

    it("should update the updatedAt timestamp", async () => {
      // Create user first
      const originalUser = await getUser({}, testContext, pool);
      const originalUpdatedAt = originalUser.updatedAt;

      // Wait a bit to ensure timestamp difference
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Update preferences
      const updatedUser = await updateUser(
        {
          preferences: { theme: "dark" },
        },
        testContext,
        pool
      );

      expect(updatedUser.updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });

    it("should throw ValidationError when targetUserId is missing in updateUser", async () => {
      const contextWithoutUserId: UserContext = {
        userId: "",
        roles: [],
      };

      await expect(
        updateUser({ preferences: { theme: "dark" } }, contextWithoutUserId, pool)
      ).rejects.toThrow(ValidationError);
      await expect(
        updateUser({ preferences: { theme: "dark" } }, contextWithoutUserId, pool)
      ).rejects.toThrow("User ID is required");
    });
  });

  describe("Authorization", () => {
    it("should enforce user can only access own profile", async () => {
      const otherContext: UserContext = {
        userId: "other-user",
        email: "other@example.com",
        roles: [],
      };

      await expect(
        getUser({ id: "test-user-123" }, otherContext, pool)
      ).rejects.toThrow(AuthorizationError);
    });

    it("should allow admin role to bypass authorization", async () => {
      // Create test user
      await pool.query(
        "INSERT INTO users (id, email) VALUES ($1, $2)",
        ["test-user-123", "test@example.com"]
      );

      const adminContext: UserContext = {
        userId: "admin-user",
        email: "admin@example.com",
        roles: ["admin"],
      };

      const user = await getUser({ id: "test-user-123" }, adminContext, pool);
      expect(user.id).toBe("test-user-123");
    });
  });
});
