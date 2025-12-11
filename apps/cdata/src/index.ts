import type { FunctionRegistration } from "@chatmq/shared";
import {
  createServiceClient,
  getCservConfigFromEnv,
  registerHandler,
} from "@chatmq/shared";
import { MongoClient } from "mongodb";
import { Pool } from "pg";

import { getCollections } from "./db/collections.js";
import { ensureIndexes } from "./db/indexes.js";
import { getDatabase } from "./db/mongodb.js";
import { getPostgresPool } from "./db/postgres.js";
import {
  createConversation,
  getConversation,
  listConversations,
  updateConversation,
  archiveConversation,
} from "./handlers/conversations.js";
import {
  createMessage,
  getMessage,
  listMessages,
} from "./handlers/messages.js";
import { getUser, updateUser } from "./handlers/users.js";

interface DataConfig {
  cservHost: string;
  cservPort: number;
  mongoUri: string;
  postgresUri: string;
}

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  {
    name: "data.conversation.create",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.get",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.list",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.update",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.conversation.archive",
    tags: ["data", "conversation"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.create",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.list",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.message.get",
    tags: ["data", "message"],
    permissions: ["authenticated"],
  },
  {
    name: "data.user.get",
    tags: ["data", "user"],
    permissions: ["authenticated"],
  },
  {
    name: "data.user.update",
    tags: ["data", "user"],
    permissions: ["authenticated"],
  },
];

async function createClient(config: DataConfig): Promise<{
  mongo: MongoClient;
  postgres: Pool;
  stopHeartbeat: () => void;
}> {
  // Connect to MongoDB
  const mongo = new MongoClient(config.mongoUri);
  await mongo.connect();
  console.warn("[cdata] Connected to MongoDB");

  // Connect to Postgres
  const postgres = new Pool({ connectionString: config.postgresUri });
  await getPostgresPool(postgres); // Setup tables and test connection
  console.warn("[cdata] Connected to Postgres");

  // Connect to cserv using shared client utility
  const { socket, stopHeartbeat } = await createServiceClient({
    cservHost: config.cservHost,
    cservPort: config.cservPort,
    serviceName: "cdata",
    serviceVersion: "0.0.1",
    functions,
  });

  // Get database and collections
  const db = await getDatabase(mongo);
  const collections = getCollections(db);

  // Ensure MongoDB indexes
  await ensureIndexes(db);

  const handlerOptions = { serviceName: "cdata" };

  // Register handlers for conversation operations using shared handler utility
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.create",
    (params, context) =>
      createConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.get",
    (params, context) =>
      getConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.list",
    (params, context) =>
      listConversations(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.update",
    (params, context) =>
      updateConversation(params, context, collections.conversations),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.conversation.archive",
    (params, context) =>
      archiveConversation(params, context, collections.conversations),
    handlerOptions
  );

  // Register handlers for message operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.create",
    (params, context) =>
      createMessage(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.get",
    (params, context) =>
      getMessage(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.message.list",
    (params, context) =>
      listMessages(
        params,
        context,
        collections.messages,
        collections.conversations
      ),
    handlerOptions
  );

  // Register handlers for user operations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.user.get",
    (params, context) => getUser(params, context, postgres),
    handlerOptions
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerHandler<any, any>(
    socket,
    "data.user.update",
    (params, context) => updateUser(params, context, postgres),
    handlerOptions
  );

  return { mongo, postgres, stopHeartbeat };
}

// Main entry point
const config: DataConfig = {
  ...getCservConfigFromEnv(),
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/chatmq",
  postgresUri: process.env.POSTGRES_URI || "postgresql://localhost:5432/chatmq",
};

createClient(config).catch((error) => {
  console.error("[cdata] Failed to start:", error);
  process.exit(1);
});
