import type { FunctionRegistration, RPCRequest } from "@chatmq/shared";
import { MongoClient } from "mongodb";
import { Pool } from "pg";
import type { AGClientSocket } from "socketcluster-client";
import socketClusterClient from "socketcluster-client";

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
import {
  getUser,
  updateUser,
} from "./handlers/users.js";

interface DataConfig {
  cservHost: string;
  cservPort: number;
  mongoUri: string;
  postgresUri: string;
}

// Function definitions to register on cserv
const functions: FunctionRegistration[] = [
  { name: "data.conversation.create", tags: ["data", "conversation"], permissions: ["authenticated"] },
  { name: "data.conversation.get", tags: ["data", "conversation"], permissions: ["authenticated"] },
  { name: "data.conversation.list", tags: ["data", "conversation"], permissions: ["authenticated"] },
  { name: "data.conversation.update", tags: ["data", "conversation"], permissions: ["authenticated"] },
  { name: "data.conversation.archive", tags: ["data", "conversation"], permissions: ["authenticated"] },
  { name: "data.message.create", tags: ["data", "message"], permissions: ["authenticated"] },
  { name: "data.message.list", tags: ["data", "message"], permissions: ["authenticated"] },
  { name: "data.message.get", tags: ["data", "message"], permissions: ["authenticated"] },
  { name: "data.user.get", tags: ["data", "user"], permissions: ["authenticated"] },
  { name: "data.user.update", tags: ["data", "user"], permissions: ["authenticated"] },
];

async function createClient(config: DataConfig): Promise<{
  socket: AGClientSocket;
  mongo: MongoClient;
  postgres: Pool;
}> {
  // Connect to MongoDB
  const mongo = new MongoClient(config.mongoUri);
  await mongo.connect();
  console.warn("[cdata] Connected to MongoDB");

  // Connect to Postgres
  const postgres = new Pool({ connectionString: config.postgresUri });
  await getPostgresPool(postgres); // Setup tables and test connection
  console.warn("[cdata] Connected to Postgres");

  // Connect to cserv
  const socket = socketClusterClient.create({
    hostname: config.cservHost,
    port: config.cservPort,
  });

  // Wait for connection
  await new Promise<void>((resolve, reject) => {
    (async () => {
      for await (const event of socket.listener("connect")) {
        console.warn("[cdata] Connected to cserv:", event);
        resolve();
        break;
      }
    })();

    (async () => {
      for await (const event of socket.listener("error")) {
        console.error("[cdata] Connection error:", event.error);
        reject(event.error);
        break;
      }
    })();
  });

  // Register with cserv
  const result = await socket.invoke("register", {
    name: "cdata",
    version: "0.0.1",
    functions,
  });
  console.warn("[cdata] Registered with cserv:", result);

  // Get database and collections
  const db = await getDatabase(mongo);
  const collections = getCollections(db);

  // Ensure MongoDB indexes
  await ensureIndexes(db);

  // Register handlers for conversation operations
  (async () => {
    for await (const request of socket.procedure("data.conversation.create")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const conversation = await createConversation(params as any, context, collections.conversations);
        request.end({ success: true, data: conversation });
      } catch (error: any) {
        console.error("[cdata] Error in data.conversation.create:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.conversation.get")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const conversation = await getConversation(params as any, context, collections.conversations);
        request.end({ success: true, data: conversation });
      } catch (error: any) {
        console.error("[cdata] Error in data.conversation.get:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.conversation.list")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const result = await listConversations(params as any, context, collections.conversations);
        request.end({ success: true, data: result });
      } catch (error: any) {
        console.error("[cdata] Error in data.conversation.list:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.conversation.update")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const conversation = await updateConversation(params as any, context, collections.conversations);
        request.end({ success: true, data: conversation });
      } catch (error: any) {
        console.error("[cdata] Error in data.conversation.update:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.conversation.archive")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const result = await archiveConversation(params as any, context, collections.conversations);
        request.end({ success: true, data: result });
      } catch (error: any) {
        console.error("[cdata] Error in data.conversation.archive:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  // Register handlers for message operations
  (async () => {
    for await (const request of socket.procedure("data.message.create")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const message = await createMessage(params as any, context, collections.messages, collections.conversations);
        request.end({ success: true, data: message });
      } catch (error: any) {
        console.error("[cdata] Error in data.message.create:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.message.get")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const message = await getMessage(params as any, context, collections.messages, collections.conversations);
        request.end({ success: true, data: message });
      } catch (error: any) {
        console.error("[cdata] Error in data.message.get:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.message.list")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const result = await listMessages(params as any, context, collections.messages, collections.conversations);
        request.end({ success: true, data: result });
      } catch (error: any) {
        console.error("[cdata] Error in data.message.list:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  // Register handlers for user operations
  (async () => {
    for await (const request of socket.procedure("data.user.get")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const user = await getUser(params as any, context, postgres);
        request.end({ success: true, data: user });
      } catch (error: any) {
        console.error("[cdata] Error in data.user.get:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  (async () => {
    for await (const request of socket.procedure("data.user.update")) {
      try {
        const { params, context } = request.data as RPCRequest;
        const user = await updateUser(params as any, context, postgres);
        request.end({ success: true, data: user });
      } catch (error: any) {
        console.error("[cdata] Error in data.user.update:", error);
        request.end({
          success: false,
          error: {
            code: error.code || "INTERNAL_SERVER_ERROR",
            message: error.message,
          },
        });
      }
    }
  })();

  // Start heartbeat
  setInterval(async () => {
    try {
      await socket.invoke("heartbeat", {});
    } catch (error) {
      console.error("[cdata] Heartbeat failed:", error);
    }
  }, 30000);

  return { socket, mongo, postgres };
}

// Main entry point
const config: DataConfig = {
  cservHost: process.env.CSERV_HOST || "localhost",
  cservPort: parseInt(process.env.CSERV_PORT || "8000", 10),
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/chatmq",
  postgresUri: process.env.POSTGRES_URI || "postgresql://localhost:5432/chatmq",
};

createClient(config).catch((error) => {
  console.error("[cdata] Failed to start:", error);
  process.exit(1);
});
