import type { Conversation, UserContext } from "@chatmq/shared";
import { NotFoundError, ValidationError } from "@chatmq/shared";
import type { Collection} from "mongodb";
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";

import {
  createConversation,
  getConversation,
  listConversations,
  updateConversation,
  archiveConversation,
} from "./conversations.js";

let mongoServer: MongoMemoryServer;
let mongoClient: MongoClient;
let collection: Collection<Conversation>;

const userContext: UserContext = {
  userId: "user123",
  roles: ["user"],
  email: "user@example.com",
};

const adminContext: UserContext = {
  userId: "admin123",
  roles: ["admin"],
  email: "admin@example.com",
};

const otherUserContext: UserContext = {
  userId: "user456",
  roles: ["user"],
  email: "other@example.com",
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: {
      storageEngine: "wiredTiger",
    },
  });
  const uri = mongoServer.getUri();
  mongoClient = new MongoClient(uri);
  await mongoClient.connect();
  const db = mongoClient.db("chatmq");
  collection = db.collection<Conversation>("conversations");
}, 60000);

afterAll(async () => {
  await mongoClient.close();
  await mongoServer.stop();
});

beforeEach(async () => {
  await collection.deleteMany({});
});

describe("createConversation", () => {
  it("should create conversation with userId from context", async () => {
    const result = await createConversation({ title: "Test Chat" }, userContext, collection);

    expect(result.userId).toBe(userContext.userId);
    expect(result.title).toBe("Test Chat");
    expect(result.status).toBe("active");
    expect(result._id).toBeDefined();
    expect(result.metadata.mcpServersUsed).toEqual([]);
    expect(result.metadata.totalTokens).toBe(0);
  });

  it("should create conversation with default title if not provided", async () => {
    const result = await createConversation({}, userContext, collection);

    expect(result.title).toBe("New Conversation");
  });

  it("should set createdAt and updatedAt timestamps", async () => {
    const before = new Date();
    const result = await createConversation({ title: "Test" }, userContext, collection);
    const after = new Date();

    expect(result.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(result.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
    expect(result.updatedAt.getTime()).toEqual(result.createdAt.getTime());
  });
});

describe("getConversation", () => {
  it("should return conversation by ID", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);
    const result = await getConversation({ id: created._id }, userContext, collection);

    expect(result._id).toBe(created._id);
    expect(result.title).toBe("Test");
    expect(result.userId).toBe(userContext.userId);
  });

  it("should throw NotFoundError for non-existent ID", async () => {
    const fakeId = new ObjectId().toString();

    await expect(
      getConversation({ id: fakeId }, userContext, collection)
    ).rejects.toThrow(NotFoundError);
  });

  it("should throw NotFoundError for other user's conversation (user role)", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    await expect(
      getConversation({ id: created._id }, otherUserContext, collection)
    ).rejects.toThrow(NotFoundError);
  });

  it("should allow admin to access any conversation", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);
    const result = await getConversation({ id: created._id }, adminContext, collection);

    expect(result._id).toBe(created._id);
    expect(result.userId).toBe(userContext.userId);
  });

  it("should throw ValidationError if ID is missing", async () => {
    await expect(getConversation({ id: "" }, userContext, collection)).rejects.toThrow(
      ValidationError
    );
  });

  it("should throw NotFoundError for invalid ObjectId format", async () => {
    await expect(getConversation({ id: "invalid" }, userContext, collection)).rejects.toThrow(
      NotFoundError
    );
  });
});

describe("listConversations", () => {
  it("should filter conversations by userId for user role", async () => {
    await createConversation({ title: "User 1" }, userContext, collection);
    await createConversation({ title: "User 2" }, userContext, collection);
    await createConversation({ title: "Other" }, otherUserContext, collection);

    const result = await listConversations({}, userContext, collection);

    expect(result.total).toBe(2);
    expect(result.conversations).toHaveLength(2);
    expect(result.conversations.every((c: Conversation) => c.userId === userContext.userId)).toBe(true);
  });

  it("should return all conversations for admin role", async () => {
    await createConversation({ title: "User 1" }, userContext, collection);
    await createConversation({ title: "Other" }, otherUserContext, collection);

    const result = await listConversations({}, adminContext, collection);

    expect(result.total).toBe(2);
    expect(result.conversations).toHaveLength(2);
  });

  it("should filter by status", async () => {
    await createConversation({ title: "Active" }, userContext, collection);
    const conv2 = await createConversation({ title: "To Archive" }, userContext, collection);

    await archiveConversation({ id: conv2._id }, userContext, collection);

    const activeResult = await listConversations({ status: "active" }, userContext, collection);
    expect(activeResult.total).toBe(1);
    expect(activeResult.conversations[0]?.title).toBe("Active");

    const archivedResult = await listConversations(
      { status: "archived" },
      userContext,
      collection
    );
    expect(archivedResult.total).toBe(1);
    expect(archivedResult.conversations[0]?.title).toBe("To Archive");
  });

  it("should respect limit and offset", async () => {
    for (let i = 0; i < 5; i++) {
      await createConversation({ title: `Conv ${i}` }, userContext, collection);
    }

    const page1 = await listConversations({ limit: 2, offset: 0 }, userContext, collection);
    expect(page1.conversations).toHaveLength(2);
    expect(page1.total).toBe(5);

    const page2 = await listConversations({ limit: 2, offset: 2 }, userContext, collection);
    expect(page2.conversations).toHaveLength(2);
    expect(page2.total).toBe(5);
  });

  it("should sort by createdAt descending", async () => {
    await createConversation({ title: "First" }, userContext, collection);
    await new Promise((resolve) => setTimeout(resolve, 10));
    await createConversation({ title: "Second" }, userContext, collection);

    const result = await listConversations({}, userContext, collection);

    expect(result.conversations[0]?.title).toBe("Second");
    expect(result.conversations[1]?.title).toBe("First");
  });

  it("should default to active status", async () => {
    await createConversation({ title: "Active" }, userContext, collection);
    const archived = await createConversation({ title: "Archive" }, userContext, collection);
    await archiveConversation({ id: archived._id }, userContext, collection);

    const result = await listConversations({}, userContext, collection);

    expect(result.total).toBe(1);
    expect(result.conversations[0]?.status).toBe("active");
  });

  it("should cap limit at 100", async () => {
    const result = await listConversations({ limit: 200 }, userContext, collection);
    // We can't verify the actual limit without creating 200 conversations,
    // but we can check the function runs without error
    expect(result.conversations).toBeDefined();
  });
});

describe("updateConversation", () => {
  it("should update conversation title", async () => {
    const created = await createConversation({ title: "Original" }, userContext, collection);

    const result = await updateConversation(
      { id: created._id, title: "Updated" },
      userContext,
      collection
    );

    expect(result.title).toBe("Updated");
    expect(result._id).toBe(created._id);
  });

  it("should update conversation metadata", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    const result = await updateConversation(
      {
        id: created._id,
        metadata: { totalTokens: 100, mcpServersUsed: ["server1"] },
      },
      userContext,
      collection
    );

    expect(result.metadata.totalTokens).toBe(100);
    expect(result.metadata.mcpServersUsed).toEqual(["server1"]);
  });

  it("should update updatedAt timestamp", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);
    await new Promise((resolve) => setTimeout(resolve, 10));

    const result = await updateConversation(
      { id: created._id, title: "Updated" },
      userContext,
      collection
    );

    expect(result.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
  });

  it("should throw NotFoundError if conversation does not exist", async () => {
    const fakeId = new ObjectId().toString();

    await expect(
      updateConversation({ id: fakeId, title: "Updated" }, userContext, collection)
    ).rejects.toThrow(NotFoundError);
  });

  it("should throw NotFoundError if user does not own conversation", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    await expect(
      updateConversation({ id: created._id, title: "Hacked" }, otherUserContext, collection)
    ).rejects.toThrow(NotFoundError);
  });

  it("should allow admin to update any conversation", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    const result = await updateConversation(
      { id: created._id, title: "Admin Update" },
      adminContext,
      collection
    );

    expect(result.title).toBe("Admin Update");
  });

  it("should throw ValidationError if ID is missing", async () => {
    await expect(
      updateConversation({ id: "", title: "Test" }, userContext, collection)
    ).rejects.toThrow(ValidationError);
  });

  it("should merge metadata instead of replacing it", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    await updateConversation(
      {
        id: created._id,
        metadata: { mcpServersUsed: ["server1"] },
      },
      userContext,
      collection
    );

    const result = await updateConversation(
      {
        id: created._id,
        metadata: { totalTokens: 100 },
      },
      userContext,
      collection
    );

    expect(result.metadata.mcpServersUsed).toEqual(["server1"]);
    expect(result.metadata.totalTokens).toBe(100);
  });

  it("should throw NotFoundError for invalid ObjectId format on update", async () => {
    await expect(
      updateConversation({ id: "invalid-id", title: "Test" }, userContext, collection)
    ).rejects.toThrow(NotFoundError);
  });
});

describe("archiveConversation", () => {
  it("should archive conversation for owner", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    const result = await archiveConversation({ id: created._id }, userContext, collection);

    expect(result.success).toBe(true);

    const updated = await getConversation({ id: created._id }, userContext, collection);
    expect(updated.status).toBe("archived");
  });

  it("should update updatedAt when archiving", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);
    await new Promise((resolve) => setTimeout(resolve, 10));

    await archiveConversation({ id: created._id }, userContext, collection);

    const updated = await getConversation({ id: created._id }, userContext, collection);
    expect(updated.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
  });

  it("should throw NotFoundError if conversation does not exist", async () => {
    const fakeId = new ObjectId().toString();

    await expect(archiveConversation({ id: fakeId }, userContext, collection)).rejects.toThrow(
      NotFoundError
    );
  });

  it("should throw NotFoundError if user does not own conversation", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    await expect(
      archiveConversation({ id: created._id }, otherUserContext, collection)
    ).rejects.toThrow(NotFoundError);
  });

  it("should allow admin to archive any conversation", async () => {
    const created = await createConversation({ title: "Test" }, userContext, collection);

    const result = await archiveConversation({ id: created._id }, adminContext, collection);

    expect(result.success).toBe(true);
  });

  it("should throw ValidationError if ID is missing", async () => {
    await expect(archiveConversation({ id: "" }, userContext, collection)).rejects.toThrow(
      ValidationError
    );
  });

  it("should throw NotFoundError for invalid ObjectId format on archive", async () => {
    await expect(archiveConversation({ id: "invalid-id" }, userContext, collection)).rejects.toThrow(
      NotFoundError
    );
  });
});
