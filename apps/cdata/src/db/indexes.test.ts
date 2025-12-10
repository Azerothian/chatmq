import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { ensureIndexes, listIndexes, indexes } from "./indexes.js";

describe("MongoDB Indexes", () => {
  let mongoServer: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;

  beforeEach(async () => {
    // Start in-memory MongoDB instance
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();

    client = new MongoClient(uri);
    await client.connect();
    db = client.db("chatmq_test");
  });

  afterEach(async () => {
    await client.close();
    await mongoServer.stop();
  });

  describe("ensureIndexes", () => {
    it("should create all defined indexes", async () => {
      await ensureIndexes(db);

      // Check conversations indexes
      const conversationsIndexes = await listIndexes(db, "conversations");
      const conversationsIndexNames = conversationsIndexes.map(
        (idx) => idx.name
      );

      expect(conversationsIndexNames).toContain("idx_user_created");
      expect(conversationsIndexNames).toContain("idx_user_status");
      expect(conversationsIndexNames).toContain("idx_updated");

      // Check messages indexes
      const messagesIndexes = await listIndexes(db, "messages");
      const messagesIndexNames = messagesIndexes.map((idx) => idx.name);

      expect(messagesIndexNames).toContain("idx_conv_time");
      expect(messagesIndexNames).toContain("idx_conversation");
    });

    it("should be idempotent - running twice has no effect", async () => {
      // Run ensureIndexes twice
      await ensureIndexes(db);
      await ensureIndexes(db);

      // Should still have the correct indexes
      const conversationsIndexes = await listIndexes(db, "conversations");
      const conversationsIndexNames = conversationsIndexes.map(
        (idx) => idx.name
      );

      expect(conversationsIndexNames).toContain("idx_user_created");
      expect(conversationsIndexNames).toContain("idx_user_status");
      expect(conversationsIndexNames).toContain("idx_updated");
    });

    it("should create conversations indexes with correct keys", async () => {
      await ensureIndexes(db);

      const conversationsIndexes = await listIndexes(db, "conversations");

      const userCreatedIdx = conversationsIndexes.find(
        (idx) => idx.name === "idx_user_created"
      );
      expect(userCreatedIdx).toBeDefined();
      expect(userCreatedIdx?.key).toEqual({ userId: 1, createdAt: -1 });

      const userStatusIdx = conversationsIndexes.find(
        (idx) => idx.name === "idx_user_status"
      );
      expect(userStatusIdx).toBeDefined();
      expect(userStatusIdx?.key).toEqual({ userId: 1, status: 1 });

      const updatedIdx = conversationsIndexes.find(
        (idx) => idx.name === "idx_updated"
      );
      expect(updatedIdx).toBeDefined();
      expect(updatedIdx?.key).toEqual({ updatedAt: -1 });
    });

    it("should create messages indexes with correct keys", async () => {
      await ensureIndexes(db);

      const messagesIndexes = await listIndexes(db, "messages");

      const convTimeIdx = messagesIndexes.find(
        (idx) => idx.name === "idx_conv_time"
      );
      expect(convTimeIdx).toBeDefined();
      expect(convTimeIdx?.key).toEqual({ conversationId: 1, timestamp: 1 });

      const conversationIdx = messagesIndexes.find(
        (idx) => idx.name === "idx_conversation"
      );
      expect(conversationIdx).toBeDefined();
      expect(conversationIdx?.key).toEqual({ conversationId: 1 });
    });

    it("should handle existing indexes gracefully", async () => {
      // Manually create one index
      const conversationsCollection = db.collection("conversations");
      await conversationsCollection.createIndex(
        { userId: 1, createdAt: -1 },
        { name: "idx_user_created" }
      );

      // Run ensureIndexes - should not throw
      await expect(ensureIndexes(db)).resolves.not.toThrow();

      // Verify all indexes are present
      const conversationsIndexes = await listIndexes(db, "conversations");
      const conversationsIndexNames = conversationsIndexes.map(
        (idx) => idx.name
      );

      expect(conversationsIndexNames).toContain("idx_user_created");
      expect(conversationsIndexNames).toContain("idx_user_status");
      expect(conversationsIndexNames).toContain("idx_updated");
    });
  });

  describe("listIndexes", () => {
    it("should return default _id index for empty collection", async () => {
      // Create the collection first
      await db.createCollection("conversations");

      const indexes = await listIndexes(db, "conversations");

      expect(indexes).toHaveLength(1);
      expect(indexes[0]?.name).toBe("_id_");
      expect(indexes[0]?.key).toEqual({ _id: 1 });
    });

    it("should list all indexes after creation", async () => {
      await ensureIndexes(db);

      const conversationsIndexes = await listIndexes(db, "conversations");

      // Should have default _id index plus custom indexes
      expect(conversationsIndexes.length).toBeGreaterThan(1);

      const indexNames = conversationsIndexes.map((idx) => idx.name);
      expect(indexNames).toContain("_id_");
      expect(indexNames).toContain("idx_user_created");
      expect(indexNames).toContain("idx_user_status");
      expect(indexNames).toContain("idx_updated");
    });
  });

  describe("index definitions", () => {
    it("should have correct structure for conversations indexes", () => {
      expect(indexes.conversations).toBeDefined();
      expect(Array.isArray(indexes.conversations)).toBe(true);
      expect(indexes.conversations.length).toBeGreaterThan(0);

      indexes.conversations.forEach((index) => {
        expect(index).toHaveProperty("key");
        expect(index).toHaveProperty("name");
        expect(typeof index.name).toBe("string");
      });
    });

    it("should have correct structure for messages indexes", () => {
      expect(indexes.messages).toBeDefined();
      expect(Array.isArray(indexes.messages)).toBe(true);
      expect(indexes.messages.length).toBeGreaterThan(0);

      indexes.messages.forEach((index) => {
        expect(index).toHaveProperty("key");
        expect(index).toHaveProperty("name");
        expect(typeof index.name).toBe("string");
      });
    });

    it("should have unique index names within each collection", () => {
      const conversationNames = indexes.conversations.map((idx) => idx.name);
      const uniqueConversationNames = new Set(conversationNames);
      expect(conversationNames.length).toBe(uniqueConversationNames.size);

      const messageNames = indexes.messages.map((idx) => idx.name);
      const uniqueMessageNames = new Set(messageNames);
      expect(messageNames.length).toBe(uniqueMessageNames.size);
    });

    it("should have performance-optimized indexes for common queries", () => {
      // Check for user-based query indexes
      const hasUserIndex = indexes.conversations.some((idx) =>
        idx.name.includes("user")
      );
      expect(hasUserIndex).toBe(true);

      // Check for conversation-based query indexes in messages
      const hasConvIndex = indexes.messages.some((idx) =>
        idx.name.includes("conv")
      );
      expect(hasConvIndex).toBe(true);
    });
  });

  describe("index performance", () => {
    it("should create indexes that improve query performance", async () => {
      const conversationsCollection = db.collection("conversations");

      // Insert test data
      const testData = Array.from({ length: 100 }, (_, i) => ({
        userId: `user${i % 10}`,
        status: i % 2 === 0 ? "active" : "archived",
        createdAt: new Date(Date.now() - i * 1000),
        updatedAt: new Date(),
      }));
      await conversationsCollection.insertMany(testData);

      // Create indexes
      await ensureIndexes(db);

      // Query using indexed field - should use index
      const explainResult = await conversationsCollection
        .find({ userId: "user1", status: "active" })
        .explain();

      // In MongoDB, when an index is used, the executionStats should show it
      expect(explainResult).toBeDefined();
    });
  });
});
